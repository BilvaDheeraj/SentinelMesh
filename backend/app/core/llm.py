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


GOOGLE_FAST_FALLBACKS: tuple[str, ...] = (
    "gemini-3.5-flash-lite",
    "gemini-flash-lite-latest",
    "gemini-3.1-flash-lite-preview",
    "gemini-3.1-flash-lite",
)

# Spread agents across separate Google Flash-Lite models so each turn uses ~3 RPM per model
# instead of saturating the 15 RPM per-model Free Tier limit on a single model.
GOOGLE_AGENT_MODEL_POOL: dict[str, str] = {
    "classifier": "gemini-3.5-flash-lite",
    "entity_extractor": "gemini-flash-lite-latest",
    "web_searcher": "gemini-3.1-flash-lite-preview",
    "ops_analyst": "gemini-3.5-flash-lite",
    "crew": "gemini-3.1-flash-lite-preview",
    "root_cause_finder": "gemini-3.5-flash-lite",
    "remediator": "gemini-flash-lite-latest",
    "conversationalist": "gemini-3.1-flash-lite-preview",
}

TRANSIENT_LLM_MARKERS: tuple[str, ...] = (
    "429",
    "503",
    "504",
    "404",
    "RESOURCE_EXHAUSTED",
    "UNAVAILABLE",
    "DEADLINE_EXCEEDED",
    "high demand",
)


def pick_agent_model(agent_name: str, configured_model: str | None = None) -> str:
    """Return a pooled fast Gemini model when using default Flash-Lite presets."""
    model = configured_model or settings.LLM_MODEL
    if settings.LLM_PROVIDER.lower() == "google" and model in GOOGLE_FAST_FALLBACKS:
        return GOOGLE_AGENT_MODEL_POOL.get(agent_name, model)
    return model


async def ainvoke_with_google_fallback(
    messages: Any,
    *,
    agent_name: str = "agent",
    timeout: float | None = None,
    primary_llm: BaseChatModel | None = None,
) -> Any:
    """Invoke a chat model with timeout and automatic Google Flash-Lite fallback on 429/503/504."""
    import asyncio

    call_timeout = max(float(timeout or settings.LLM_TIMEOUT or 12.0), 4.0) + 3.0
    primary_model = pick_agent_model(agent_name)
    llm = primary_llm or get_llm(model_name=primary_model)
    try:
        return await asyncio.wait_for(llm.ainvoke(messages), timeout=call_timeout)
    except Exception as exc:
        if settings.LLM_PROVIDER.lower() != "google":
            raise
        err_str = str(exc)
        is_transient = isinstance(exc, asyncio.TimeoutError) or any(
            m in err_str for m in TRANSIENT_LLM_MARKERS
        )
        if not is_transient:
            raise
        for fb_model in GOOGLE_FAST_FALLBACKS:
            if fb_model == primary_model:
                continue
            try:
                fb_llm = get_llm(provider="google", model_name=fb_model)
                return await asyncio.wait_for(fb_llm.ainvoke(messages), timeout=call_timeout)
            except Exception as fb_exc:
                exc = fb_exc
        raise exc


def get_llm(
    provider: str | None = None,
    model_name: str | None = None,
    temperature: float | None = None,
    streaming: bool | None = None,
    max_retries: int | None = None,
    timeout: float | None = None,
) -> BaseChatModel:
    _provider = (provider or settings.LLM_PROVIDER).lower()
    _model = model_name or settings.LLM_MODEL
    _temp = temperature if temperature is not None else settings.LLM_TEMPERATURE
    _streaming = streaming if streaming is not None else settings.LLM_STREAMING
    _retries = max_retries if max_retries is not None else settings.LLM_MAX_RETRIES
    _timeout = timeout if timeout is not None else settings.LLM_TIMEOUT

    if _provider == "openai":
        from langchain_openai import ChatOpenAI

        kwargs: dict = {
            "model": _model or settings.OPENAI_MODEL,
            "api_key": settings.OPENAI_API_KEY or "not-configured",
            "temperature": _temp,
            "streaming": _streaming,
            "max_retries": _retries,
            "timeout": _timeout,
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
            timeout=_timeout,
        )

    if _provider == "google":
        from langchain_google_genai import ChatGoogleGenerativeAI

        return ChatGoogleGenerativeAI(
            model=_model or settings.GOOGLE_MODEL,
            google_api_key=settings.GOOGLE_API_KEY or "not-configured",
            temperature=_temp,
            streaming=_streaming,
            max_retries=_retries,
            timeout=_timeout,
        )

    raise ValueError(
        f"Unsupported LLM_PROVIDER '{_provider}'. Choose one of: openai, anthropic, google."
    )
