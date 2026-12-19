"""
CrewAI-powered incident analysis crew.

Two agents run sequentially:
  1. IntelligenceAgent  — searches the web for known issues, CVEs, changelogs.
  2. SynthesisAgent     — synthesises evidence into a structured enrichment report.
"""

from __future__ import annotations

import asyncio
from typing import Any

from app.core.llm import ainvoke_with_google_fallback, get_llm, pick_agent_model
from app.core.utils import extract_text
from logger import logger
from settings import settings

from .utils import WebSearchTool


def _crewai_llm_string() -> str:
    provider = settings.LLM_PROVIDER.lower()
    model = pick_agent_model("crew", settings.LLM_MODEL)

    if provider == "openai":
        return f"openai/{model}"
    if provider == "anthropic":
        return f"anthropic/{model or settings.ANTHROPIC_MODEL}"
    if provider == "google":
        return f"gemini/{model or settings.GOOGLE_MODEL}"

    raise ValueError(
        f"Unsupported LLM_PROVIDER '{provider}' for CrewAI. "
        "Choose one of: openai, anthropic, google."
    )


class IncidentAnalysisCrew:
    def __init__(self) -> None:
        self._search_tool = WebSearchTool()
        self._intelligence_agent: Any | None = None
        self._synthesis_agent: Any | None = None
        self._llm_sig: tuple | None = None

    def _ensure_agents(self) -> tuple[Any, Any]:
        import os
        from crewai import Agent, LLM

        if settings.GOOGLE_API_KEY and not os.environ.get("GEMINI_API_KEY"):
            os.environ["GEMINI_API_KEY"] = settings.GOOGLE_API_KEY

        crewai_llm_name = _crewai_llm_string()
        sig = (
            crewai_llm_name,
            settings.OPENAI_API_KEY,
            settings.OPENAI_BASE_URL,
            settings.ANTHROPIC_API_KEY,
            settings.GOOGLE_API_KEY,
            settings.LLM_TIMEOUT,
        )
        if self._intelligence_agent is None or self._synthesis_agent is None or self._llm_sig != sig:
            crewai_llm: Any = LLM(
                model=crewai_llm_name,
                timeout=max(float(settings.LLM_TIMEOUT or 12.0), 5.0),
                max_retries=1,
            )
            self._intelligence_agent = Agent(
                role="DevOps Intelligence Gatherer",
                goal=(
                    "Search the web for known bugs, CVEs, recent changelog entries, "
                    "community incident reports, and vendor status page updates "
                    "related to the affected service and its dependencies."
                ),
                backstory=(
                    "You are an elite SRE researcher who specialises in rapid context "
                    "gathering during production incidents. You use DuckDuckGo to "
                    "surface relevant external intelligence quickly and concisely."
                ),
                tools=[self._search_tool],
                llm=crewai_llm,
                max_iter=2,
                verbose=False,
                allow_delegation=False,
            )

            self._synthesis_agent = Agent(
                role="Incident Evidence Synthesiser",
                goal=(
                    "Synthesise gathered intelligence into a concise structured "
                    "enrichment report under 200 words for Root Cause Analysis."
                ),
                backstory=(
                    "You are a seasoned incident commander managing urgent P0/P1 incidents "
                    "who writes brief, source-backed summaries."
                ),
                tools=[],
                llm=crewai_llm,
                max_iter=1,
                verbose=False,
                allow_delegation=False,
            )
            self._llm_sig = sig
        return self._intelligence_agent, self._synthesis_agent

    async def _fast_synthesis(
        self,
        service: str,
        incident_type: str,
        query: str,
    ) -> str:
        from app.agents.web_searcher.utils import async_web_search

        results = await async_web_search(
            f"{service} {incident_type} incident", max_results=3, timeout=2.5
        )
        raw_search = (
            "\n".join(f"[{r.url}] {r.title}: {r.snippet}" for r in results)
            if results
            else "No external search matches."
        )
        msg = await ainvoke_with_google_fallback(
            [
                (
                    "system",
                    "Concisely (<140 words) synthesize web signals into: "
                    "## Known Issues, ## Deployment Risk, ## Community Signal, ## Vendor Status.",
                ),
                (
                    "human",
                    f"Service: {service}\nType: {incident_type}\nQuery: {query[:300]}\nWeb:\n{raw_search}",
                ),
            ],
            agent_name="crew",
            timeout=8.0,
        )
        return extract_text(getattr(msg, "content", msg))

    async def run(
        self,
        service: str,
        incident_type: str,
        query: str,
        deployment_version: str | None = None,
        graph_summary: str = "",
    ) -> str:
        logger.info(f"[IncidentAnalysisCrew] Running for service={service}")

        # In Google Free Tier mode, CrewAI's internal LiteLLM sequential loop costs 4-6 RPM calls
        # without per-model rotation. Run our fast async 1-call intelligence synthesis directly so it
        # completes in ~1s without saturating RPM quotas.
        if settings.LLM_PROVIDER.lower() == "google":
            return await self._fast_synthesis(service, incident_type, query)

        try:
            from crewai import Crew, Process, Task
        except ImportError:
            logger.warning("[IncidentAnalysisCrew] crewai package unavailable; using direct synthesis")
            return await self._fast_synthesis(service, incident_type, query)

        intelligence_agent, synthesis_agent = self._ensure_agents()

        search_task = Task(
            description=(
                f"Service: {service} | Type: {incident_type} | Release: {deployment_version or 'unknown'}\n"
                f"Query: {query[:250]}\nGraph: {graph_summary[:250]}\n"
                f"Run at most one web_search for known issues/regressions and list top findings concisely."
            ),
            agent=intelligence_agent,
            expected_output="A brief numbered list of findings with source URLs.",
        )

        synthesis_task = Task(
            description=(
                "Summarise into ## Known Issues, ## Deployment Risk, ## Community Signal, "
                "## Vendor Status in under 200 words."
            ),
            agent=synthesis_agent,
            expected_output="A brief structured markdown report (<200 words).",
            context=[search_task],
        )

        crew = Crew(
            agents=[intelligence_agent, synthesis_agent],
            tasks=[search_task, synthesis_task],
            process=Process.sequential,
            verbose=False,
        )

        try:
            result = await asyncio.wait_for(crew.kickoff_async(), timeout=7.5)
            output: str = str(result)
            logger.info(f"[IncidentAnalysisCrew] Completed, {len(output)} chars")
            return output
        except Exception as exc:
            logger.warning(f"[IncidentAnalysisCrew] Timed out or failed ({exc}); using fast synthesis")
            try:
                return await self._fast_synthesis(service, incident_type, query)
            except Exception as fb_exc:
                logger.warning(f"[IncidentAnalysisCrew] Fast synthesis fallback failed: {fb_exc}")
                return f"Web intelligence gathering failed: {exc}"
