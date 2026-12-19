from __future__ import annotations

import asyncio

from app.core import BaseAgent, format_prompt

from .models import WebSearchInput, WebSearchOutput
from .utils import async_web_search, search_to_text


class WebSearcherAgent(BaseAgent):
    """
    Enriches incident context with real-time DuckDuckGo web intelligence.
    Runs search queries concurrently with tight timeouts.
    """

    def __init__(self, **kwargs) -> None:
        super().__init__("web_searcher", **kwargs)
        self._chain = self._build_chain(WebSearchOutput)

    async def run(
        self,
        inp: WebSearchInput,
        *,
        service: str = "unknown",
        incident_type: str = "unknown",
        deployment_version: str | None = None,
    ) -> WebSearchOutput:
        self._log(f"Searching for: {inp.query}")

        queries = [
            inp.query,
            f"{service} {incident_type} incident",
        ]
        if deployment_version:
            queries.append(f"{service} {deployment_version} changelog")

        batches = await asyncio.gather(
            *(async_web_search(q, max_results=3, timeout=3.0) for q in queries[: min(inp.max_results, 3)]),
            return_exceptions=True,
        )
        all_results = []
        for batch in batches:
            if isinstance(batch, list):
                all_results.extend(batch)

        seen: set[str] = set()
        unique = []
        for r in all_results:
            if r.url not in seen:
                seen.add(r.url)
                unique.append(r)

        search_context = search_to_text(unique) if unique else "No results found."
        self._log(f"Found {len(unique)} unique results")

        if not unique:
            return WebSearchOutput(
                results=[],
                combined_context="No external web intelligence found for this internal service incident.",
                queries_used=queries,
            )

        user_msg = format_prompt(
            self._prompts["user_template"],
            query=inp.query,
            service=service,
            incident_type=incident_type,
            deployment_version=deployment_version or "N/A",
            search_context=search_context,
        )

        result: WebSearchOutput = await self._chain.ainvoke(
            [
                ("system", self._prompts["system"]),
                ("human", user_msg),
            ]
        )
        result.queries_used = queries
        return result
