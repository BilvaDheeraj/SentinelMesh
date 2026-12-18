"""
Centralised LLM factory for SentinelMesh.

Supports OpenAI (default), Anthropic, and Google Generative AI.
Provider SDKs and model instances are loaded lazily so importing this module
never fails when unused provider packages or API keys are absent.
"""

from __future__ import annotations

from typing import TYPE_CHECKING

from settings import settings

if TYPE_CHECKING:
    from langchain_core.language_models.chat_models import BaseChatModel


def get_llm(
    provider: str | None = None,
    model_name: str | None = None,
    temperature: float | None = None,
    streaming: bool | None = None,
    max_retries: int | None = None,
) -> BaseChatModel:
    _provider = (provider or settings.LLM_PROVIDER).lower()
    _model = model_name or settings.LLM_MODEL
    _temp = temperature if temperature is not None else settings.LLM_TEMPERATURE
    _streaming = streaming if streaming is not None else settings.LLM_STREAMING
    _retries = max_retries if max_retries is not None else settings.LLM_MAX_RETRIES

    if _provider == "openai":
        from langchain_openai import ChatOpenAI

        kwargs: dict = {
            "model": _model or settings.OPENAI_MODEL,
            "api_key": settings.OPENAI_API_KEY or "not-configured",
            "temperature": _temp,
            "streaming": _streaming,
            "max_retries": _retries,
        }
        if settings.OPENAI_BASE_URL:
            kwargs["base_url"] = settings.OPENAI_BASE_URL
        return ChatOpenAI(**kwargs)

    if _provider == "anthropic":
        from langchain_anthropic import ChatAnthropic

        return ChatAnthropic(
            model=_model or settings.ANTHROPIC_MODEL,
            api_key=settings.ANTHROPIC_API_KEY or "not-configured",
            temperature=_temp,
            streaming=_streaming,
            max_retries=_retries,
        )

    if _provider == "google":
        from langchain_google_genai import ChatGoogleGenerativeAI

        return ChatGoogleGenerativeAI(
            model=_model or settings.GOOGLE_MODEL,
            google_api_key=settings.GOOGLE_API_KEY or "not-configured",
            temperature=_temp,
            streaming=_streaming,
            max_retries=_retries,
        )

    raise ValueError(
        f"Unsupported LLM_PROVIDER '{_provider}'. Choose one of: openai, anthropic, google."
    )
