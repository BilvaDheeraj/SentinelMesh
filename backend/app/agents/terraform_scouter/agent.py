from __future__ import annotations

import asyncio
import json
from pathlib import Path

from langchain.agents import create_agent
from langchain_core.runnables import RunnableConfig

from app.core import BaseAgent, format_prompt
from app.core.base_agent import _runtime_llm_signature
from app.core.utils import extract_text
from mcp_servers.mcp_client_manager import MCPClientManager
from settings import settings

from .models import TerraformScoutInput, TerraformScoutOutput

_MCP_CONFIG_PATH = Path(__file__).parent.parent.parent.parent / "mcp_servers" / "servers.json"


class TerraformScoutAgent(BaseAgent):
    def __init__(self, **kwargs) -> None:
        super().__init__("terraform_scouter", **kwargs)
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

            if not self._tools:
                with open(_MCP_CONFIG_PATH) as f:
                    config: dict = json.load(f)

                terraform_conf = {"terraform": config.get("terraform", {})}
                if not terraform_conf["terraform"]:
                    raise ValueError("'terraform' not configured in servers.json")

                tools = await self._mcp_manager.get_tools(terraform_conf)
                if not tools:
                    raise RuntimeError("Terraform MCP returned no tools")

                self._tools = tools
                self._tool_names = [tool.name for tool in tools]

            self._agent = create_agent(
                model=self.llm, tools=self._tools, system_prompt=self._prompts["system"]
            )
            self._agent_llm_sig = sig
            self._initialized = True

    async def run(self, inp: TerraformScoutInput) -> TerraformScoutOutput:
        if not settings.TERRAFORM_CLOUD_TOKEN and not settings.TERRAFORM_WORKSPACE:
            return TerraformScoutOutput(
                task=inp.task,
                workspace=inp.workspace,
                summary="Terraform MCP skipped — TERRAFORM_CLOUD_TOKEN / TERRAFORM_WORKSPACE not configured.",
                tools_used=[],
            )

        await self._initialize()

        user_message = format_prompt(
            self._prompts["user_template"],
            task=inp.task,
            workspace=inp.workspace or "default",
            extra_context=inp.extra_context or "No incident context provided.",
        )

        config = RunnableConfig(
            configurable={"thread_id": f"terraform_scout_{inp.workspace}_{inp.task}"},
            recursion_limit=8,
        )

        try:
            response = await asyncio.wait_for(
                self._agent.ainvoke(
                    {
                        "messages": [
                            ("user", user_message),
                        ]
                    },
                    config=config,
                ),
                timeout=12.0,
            )
        except asyncio.TimeoutError:
            return TerraformScoutOutput(
                task=inp.task,
                workspace=inp.workspace,
                summary="TerraformScoutAgent timed out. Check Terraform MCP configuration.",
                tools_used=self._tool_names,
            )

        messages = response.get("messages", [])
        summary = (
            extract_text(messages[-1].content)
            if messages and hasattr(messages[-1], "content")
            else extract_text(response)
        )

        return TerraformScoutOutput(
            task=inp.task,
            workspace=inp.workspace,
            summary=summary,
            tools_used=self._tool_names,
        )

    async def cleanup(self) -> None:
        await self._mcp_manager.cleanup()
