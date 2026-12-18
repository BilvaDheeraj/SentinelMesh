"""
BaseAgent — abstract base class for all SentinelMesh specialist agents.
"""

from __future__ import annotations

import abc
from typing import TYPE_CHECKING, Any, TypeVar

from pydantic import BaseModel

if TYPE_CHECKING:
    from langchain_core.language_models.chat_models import BaseChatModel

from app.core.llm import get_llm
from app.core.utils import load_prompt
from logger import logger
from settings import settings

TInput = TypeVar("TInput", bound=BaseModel)
TOutput = TypeVar("TOutput", bound=BaseModel)


def _runtime_llm_signature() -> tuple:
    return (
        settings.LLM_PROVIDER,
        settings.LLM_MODEL,
        settings.OPENAI_API_KEY,
        settings.OPENAI_BASE_URL,
        settings.ANTHROPIC_API_KEY,
        settings.GOOGLE_API_KEY,
        settings.LLM_TEMPERATURE,
        settings.LLM_MAX_RETRIES,
    )


class _DynamicStructuredChain:
    """Rebuilds structured-output runnable automatically when runtime LLM settings change."""

    def __init__(self, agent: "BaseAgent", output_schema: type[BaseModel]) -> None:
        self._agent = agent
        self._output_schema = output_schema
        self._cached_sig: tuple | None = None
        self._cached_chain: Any = None

    async def ainvoke(self, messages: Any, **kwargs: Any) -> Any:
        sig = _runtime_llm_signature()
        if self._cached_chain is None or self._cached_sig != sig:
            self._cached_chain = self._agent.llm.with_structured_output(
                self._output_schema, method="function_calling"
            )
            self._cached_sig = sig
        return await self._cached_chain.ainvoke(messages, **kwargs)


class BaseAgent(abc.ABC):
    def __init__(
        self,
        agent_name: str,
        *,
        provider: str | None = None,
        model_name: str | None = None,
        temperature: float | None = None,
        streaming: bool | None = None,
        max_retries: int | None = None,
    ) -> None:
        self.agent_name = agent_name
        self._llm_overrides = {
            "provider": provider,
            "model_name": model_name,
            "temperature": temperature,
            "streaming": streaming,
            "max_retries": max_retries,
        }
        self._llm_instance: BaseChatModel | None = None
        self._llm_sig: tuple | None = None
        self._prompts: dict[str, str] = self._load_prompts()

    @property
    def llm(self) -> BaseChatModel:
        sig = _runtime_llm_signature()
        if self._llm_instance is None or self._llm_sig != sig:
            self._llm_instance = get_llm(**self._llm_overrides)
            self._llm_sig = sig
        return self._llm_instance

    def _load_prompts(self) -> dict[str, str]:
        try:
            return load_prompt(self.agent_name)
        except FileNotFoundError:
            logger.warning(f"[{self.agent_name}] prompts.yaml not found — using empty prompts")
            return {"system": "", "user_template": ""}

    def _build_chain(self, output_schema: type[BaseModel]) -> Any:
        return _DynamicStructuredChain(self, output_schema)

    def _log(self, msg: str, level: str = "info") -> None:
        fn = getattr(logger, level, logger.info)
        fn(f"[{self.agent_name}] {msg}")

    @abc.abstractmethod
    async def run(self, inp: Any) -> Any:
        """Execute the agent with a Pydantic input model and return its structured output."""
