from __future__ import annotations

import asyncio
import json
from pathlib import Path

from app.core import BaseAgent, format_prompt
from app.core.base_agent import _runtime_llm_signature
from app.core.llm import ainvoke_with_google_fallback
from app.core.utils import extract_text
from mcp_servers.mcp_client_manager import MCPClientManager

from .models import OpsAnalystInput, OpsAnalystOutput

from langchain.agents import create_agent
from langchain_core.runnables import RunnableConfig
from langchain_core.tools import StructuredTool

_MCP_CONFIG_PATH = Path(__file__).parent.parent.parent.parent / "mcp_servers" / "servers.json"


class OpsAnalystAgent(BaseAgent):
    """
    Performs operational diagnostics using the custom Ops Inspector MCP server.

    Capabilities (via MCP tools):
      - Stack-trace parsing
      - Error-rate calculation and severity labelling
      - Incident brief formatting
      - Service health checks
    """

    def __init__(self, **kwargs) -> None:
        super().__init__("ops_analyst", **kwargs)
        self._mcp_manager = MCPClientManager()
        self._init_lock = asyncio.Lock()
        self._agent = None
        self._tools: list = []
        self._tool_names: list[str] = []
        self._initialized = False
        self._agent_llm_sig: tuple | None = None

    async def _initialize(self) -> None:
        async with self._init_lock:
            sig = _runtime_llm_signature()
            if self._initialized and self._agent_llm_sig == sig:
                return
            try:
                if not self._tools:
                    tools = self._load_inprocess_tools()
                    self._tools = tools
                    self._tool_names = [t.name for t in tools]

                self._agent = create_agent(
                    model=self.llm, tools=self._tools, system_prompt=self._prompts["system"]
                )
                self._agent_llm_sig = sig
                self._initialized = True
                self._log(f"Initialized with tools: {self._tool_names}")
            except Exception as exc:
                self._log(f"Initialization failed: {exc}", level="error")
                raise

    @staticmethod
    def _load_inprocess_tools() -> list:
        from mcp_servers.servers.ops_inspector import (
            calculate_error_rate,
            check_service_health,
            format_incident_brief,
            parse_stack_trace,
        )

        return [
            StructuredTool.from_function(coroutine=parse_stack_trace, name="parse_stack_trace"),
            StructuredTool.from_function(coroutine=calculate_error_rate, name="calculate_error_rate"),
            StructuredTool.from_function(coroutine=format_incident_brief, name="format_incident_brief"),
            StructuredTool.from_function(coroutine=check_service_health, name="check_service_health"),
        ]

    async def _load_ops_tools(self) -> list:
        if not _MCP_CONFIG_PATH.exists():
            raise FileNotFoundError(f"servers.json not found at {_MCP_CONFIG_PATH}")

        with open(_MCP_CONFIG_PATH) as f:
            config: dict = json.load(f)

        ops_conf = {"ops-inspector": config.get("ops-inspector", {})}
        if not ops_conf["ops-inspector"]:
            raise ValueError("'ops-inspector' not configured in servers.json")

        tools = await self._mcp_manager.get_tools(ops_conf)
        if not tools:
            raise RuntimeError("Ops Inspector MCP returned no tools — check server path.")
        return tools

    async def run(self, inp: OpsAnalystInput) -> OpsAnalystOutput:
        self._log(f"task={inp.task.value} service={inp.service_name}")

        from mcp_servers.servers.ops_inspector import (
            calculate_error_rate,
            check_service_health,
            parse_stack_trace,
        )

        # Run fast in-process Ops Inspector tools in <1ms and synthesize in 1 LLM call
        # instead of spending 3+ ReAct tool-loop LLM roundtrips per incident turn.
        health_json = await check_service_health(inp.service_name)
        used = ["check_service_health"]
        tool_evidence = [f"check_service_health({inp.service_name}): {health_json}"]

        payload_lower = (inp.payload or "").lower()
        if any(k in payload_lower for k in ("traceback", "exception", "error:", 'file "', "at ")):
            trace_json = await parse_stack_trace(inp.payload)
            used.append("parse_stack_trace")
            tool_evidence.append(f"parse_stack_trace: {trace_json}")

        import re

        err_match = re.search(r"error\s*rate\s*(?:is|=|:)?\s*(\d+(?:\.\d+)?)\s*%", payload_lower)
        if err_match:
            pct = float(err_match.group(1))
            err_json = await calculate_error_rate(int(round(pct)), 100, 5)
            used.append("calculate_error_rate")
            tool_evidence.append(f"calculate_error_rate: {err_json}")

        try:
            msg = await ainvoke_with_google_fallback(
                [
                    (
                        "system",
                        "You are OpsAnalyst. Synthesize the service health and diagnostic tool outputs "
                        "into 2-3 terse, actionable bullet points (<80 words).",
                    ),
                    (
                        "human",
                        f"Service: {inp.service_name}\nIncident: {inp.payload[:400]}\n\nTool Evidence:\n"
                        + "\n".join(tool_evidence),
                    ),
                ],
                agent_name=self.agent_name,
                timeout=8.0,
            )
            result = extract_text(getattr(msg, "content", msg))
        except Exception as exc:
            self._log(f"Synthesis fallback ({exc})", level="warning")
            result = "\n".join(tool_evidence)

        return OpsAnalystOutput(
            task=inp.task.value,
            service_name=inp.service_name,
            result=result,
            tools_used=used,
        )

    async def cleanup(self) -> None:
        await self._mcp_manager.cleanup()
