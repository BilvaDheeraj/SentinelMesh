"""
BaseAgent — abstract base class for all SentinelMesh specialist agents.
"""

from __future__ import annotations

import abc
import asyncio
from typing import TYPE_CHECKING, Any, TypeVar

from pydantic import BaseModel

if TYPE_CHECKING:
    from langchain_core.language_models.chat_models import BaseChatModel

from app.core.llm import (
    GOOGLE_FAST_FALLBACKS,
    TRANSIENT_LLM_MARKERS,
    get_llm,
    pick_agent_model,
)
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
        settings.LLM_TIMEOUT,
    )


class _DynamicStructuredChain:
    """Rebuilds structured-output runnable automatically when runtime LLM settings change."""

    def __init__(self, agent: "BaseAgent", output_schema: type[BaseModel]) -> None:
        self._agent = agent
        self._output_schema = output_schema
        self._cached_sig: tuple | None = None
        self._cached_chain: Any = None
        self._cached_model: str | None = None

    async def ainvoke(self, messages: Any, **kwargs: Any) -> Any:
        sig = _runtime_llm_signature()
        target_model = self._agent._llm_overrides.get("model_name") or pick_agent_model(
            self._agent.agent_name
        )
        if self._cached_chain is None or self._cached_sig != sig or self._cached_model != target_model:
            llm_instance = (
                self._agent.llm
                if target_model == (self._agent._llm_overrides.get("model_name") or settings.LLM_MODEL)
                else get_llm(
                    **{**self._agent._llm_overrides, "model_name": target_model}
                )
            )
            self._cached_chain = llm_instance.with_structured_output(
                self._output_schema, method="function_calling"
            )
            self._cached_sig = sig
            self._cached_model = target_model

        call_timeout = max(float(settings.LLM_TIMEOUT or 12.0), 5.0) + 3.0
        try:
            return await asyncio.wait_for(
                self._cached_chain.ainvoke(messages, **kwargs),
                timeout=call_timeout,
            )
        except Exception as exc:
            is_google = (
                (self._agent._llm_overrides.get("provider") or settings.LLM_PROVIDER).lower()
                == "google"
            )
            err_str = str(exc)
            is_transient = isinstance(exc, asyncio.TimeoutError) or any(
                m in err_str for m in TRANSIENT_LLM_MARKERS
            )
            if not is_google or not is_transient:
                raise

            for fallback_model in GOOGLE_FAST_FALLBACKS:
                if fallback_model == target_model:
                    continue
                logger.warning(
                    f"[{self._agent.agent_name}] Model '{target_model}' hit {type(exc).__name__}; "
                    f"rotating to '{fallback_model}'"
                )
                try:
                    fb_llm = get_llm(provider="google", model_name=fallback_model)
                    fb_chain = fb_llm.with_structured_output(
                        self._output_schema, method="function_calling"
                    )
                    return await asyncio.wait_for(
                        fb_chain.ainvoke(messages, **kwargs),
                        timeout=call_timeout,
                    )
                except Exception as fb_exc:
                    exc = fb_exc
            raise exc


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
