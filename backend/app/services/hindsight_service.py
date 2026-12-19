"""
Hindsight AI Agent Memory service (https://hindsight.vectorize.io/).

Supports both Hindsight Cloud (https://api.hindsight.vectorize.io) and
self-hosted open-source Hindsight instances (e.g. http://localhost:8888).

Uses the official ``hindsight_client`` SDK when installed and seamlessly falls
back to Hindsight's REST API via ``httpx`` otherwise.
"""

from __future__ import annotations

import asyncio
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from typing import Any, AsyncIterator

import httpx

from app.schemas.memory import (
    MemoryItem,
    MemoryRecallResponse,
    MemoryReflectResponse,
    MemoryRetainResponse,
    MemoryStatusResponse,
)
from logger import logger
from settings import settings

_SRE_BANK_MISSION = (
    "Persistent SRE incident intelligence memory for SentinelMesh: "
    "retain root causes, service blast-radius topologies, deployment regressions, "
    "Terraform IaC drift patterns, and verified remediation actions across incidents."
)

# Cache bank creation per process so subsequent turns skip the redundant 3-4s create_bank roundtrip.
_ENSURED_BANKS: set[tuple[str, str]] = set()


def _sdk_available() -> bool:
    try:
        import hindsight_client  # noqa: F401

        return True
    except ImportError:
        return False


class HindsightService:
    def __init__(
        self,
        *,
        base_url: str | None = None,
        api_key: str | None = None,
        bank_id: str | None = None,
        enabled: bool | None = None,
    ) -> None:
        self.enabled = settings.HINDSIGHT_ENABLED if enabled is None else enabled
        self.base_url = (base_url or settings.HINDSIGHT_BASE_URL).rstrip("/")
        self.api_key = api_key if api_key is not None else settings.HINDSIGHT_API_KEY
        self.bank_id = bank_id or settings.HINDSIGHT_BANK_ID or "sentinel-mesh-sre"

    def _headers(self) -> dict[str, str]:
        headers = {"Content-Type": "application/json"}
        if self.api_key:
            headers["Authorization"] = f"Bearer {self.api_key}"
        return headers

    def _is_cloud_without_key(self) -> bool:
        return (
            "api.hindsight.ai" in self.base_url or "api.hindsight.vectorize.io" in self.base_url
        ) and not self.api_key

    @asynccontextmanager
    async def _sdk_client(self) -> AsyncIterator[Any]:
        from hindsight_client import Hindsight

        client = Hindsight(
            base_url=self.base_url,
            api_key=self.api_key or None,
        )
        try:
            yield client
        finally:
            aclose = getattr(client, "aclose", None)
            if callable(aclose):
                await aclose()
            else:
                close = getattr(client, "close", None)
                if callable(close):
                    close()

    async def status(self) -> MemoryStatusResponse:
        sdk_ok = _sdk_available()
        if not self.enabled:
            return MemoryStatusResponse(
                enabled=False,
                connected=False,
                base_url=self.base_url,
                bank_id=self.bank_id,
                api_key_set=bool(self.api_key),
                sdk_available=sdk_ok,
                message="Hindsight memory is disabled in Settings.",
            )

        if self._is_cloud_without_key():
            return MemoryStatusResponse(
                enabled=True,
                connected=False,
                base_url=self.base_url,
                bank_id=self.bank_id,
                api_key_set=False,
                sdk_available=sdk_ok,
                message="Hindsight Cloud selected — add your API key in Settings or switch to local Docker (http://localhost:8888).",
            )

        try:
            async with httpx.AsyncClient(timeout=8.0) as client:
                res = await client.get(
                    f"{self.base_url}/v1/default/banks",
                    headers=self._headers(),
                )
                if res.status_code == 404:
                    res = await client.get(
                        f"{self.base_url}/health",
                        headers=self._headers(),
                    )
            connected = res.status_code < 400
            if res.status_code in (401, 403):
                msg = f"Hindsight authentication failed (HTTP {res.status_code}) — check your HINDSIGHT_API_KEY."
            elif connected:
                msg = f"Connected to Hindsight at {self.base_url} (HTTP {res.status_code})."
            else:
                msg = f"Hindsight returned HTTP {res.status_code}."
            return MemoryStatusResponse(
                enabled=True,
                connected=connected,
                base_url=self.base_url,
                bank_id=self.bank_id,
                api_key_set=bool(self.api_key),
                sdk_available=sdk_ok,
                message=msg,
            )
        except Exception as exc:
            return MemoryStatusResponse(
                enabled=True,
                connected=False,
                base_url=self.base_url,
                bank_id=self.bank_id,
                api_key_set=bool(self.api_key),
                sdk_available=sdk_ok,
                message=f"Hindsight unreachable at {self.base_url}: {exc}",
            )

    async def ensure_bank(self, bank_id: str | None = None) -> None:
        target_bank = bank_id or self.bank_id
        if not self.enabled or self._is_cloud_without_key():
            return

        cache_key = (self.base_url, target_bank)
        if cache_key in _ENSURED_BANKS:
            return

        try:
            if _sdk_available():
                async with self._sdk_client() as client:
                    await asyncio.wait_for(
                        client.acreate_bank(
                            bank_id=target_bank,
                            name="SentinelMesh SRE Memory",
                            mission=_SRE_BANK_MISSION,
                        ),
                        timeout=6.0,
                    )
                    _ENSURED_BANKS.add(cache_key)
                    return

            async with httpx.AsyncClient(timeout=6.0) as client:
                await client.post(
                    f"{self.base_url}/v1/default/banks",
                    headers=self._headers(),
                    json={
                        "bank_id": target_bank,
                        "name": "SentinelMesh SRE Memory",
                        "mission": _SRE_BANK_MISSION,
                    },
                )
                _ENSURED_BANKS.add(cache_key)
        except Exception as exc:
            logger.debug(f"[Hindsight] ensure_bank skipped/ignored for {target_bank}: {exc}")

    async def retain(
        self,
        content: str,
        *,
        bank_id: str | None = None,
        context: str = "incident_analysis",
        tags: list[str] | None = None,
    ) -> MemoryRetainResponse:
        target_bank = bank_id or self.bank_id
        if not self.enabled or self._is_cloud_without_key():
            return MemoryRetainResponse(
                status="skipped",
                bank_id=target_bank,
                detail="Hindsight not active (disabled or missing Hindsight Cloud API key).",
            )

        ts = datetime.now(timezone.utc).isoformat()
        try:
            if _sdk_available():
                async with self._sdk_client() as client:
                    await asyncio.wait_for(
                        client.aretain(
                            bank_id=target_bank,
                            content=content,
                            context=context,
                            timestamp=ts,
                            tags=tags or [],
                            retain_async=True,
                        ),
                        timeout=6.0,
                    )
            else:
                async with httpx.AsyncClient(timeout=6.0) as client:
                    res = await client.post(
                        f"{self.base_url}/v1/default/banks/{target_bank}/memories/retain",
                        headers=self._headers(),
                        json={
                            "async": True,
                            "items": [
                                {
                                    "content": content,
                                    "context": context,
                                    "timestamp": ts,
                                    "tags": tags or [],
                                }
                            ],
                        },
                    )
                    res.raise_for_status()

            logger.info(f"[Hindsight] Retained {len(content)} chars in bank={target_bank}")
            return MemoryRetainResponse(
                status="retained",
                bank_id=target_bank,
                detail=f"Retained {len(content)} chars into Hindsight bank '{target_bank}'.",
            )
        except Exception as exc:
            logger.warning(f"[Hindsight] retain failed for bank={target_bank}: {exc}")
            return MemoryRetainResponse(
                status="error",
                bank_id=target_bank,
                detail=str(exc),
            )

    async def recall(
        self,
        query: str,
        *,
        bank_id: str | None = None,
        budget: str | None = None,
        max_tokens: int = 1500,
        types: list[str] | None = None,
    ) -> MemoryRecallResponse:
        target_bank = bank_id or self.bank_id
        if not self.enabled or self._is_cloud_without_key():
            return MemoryRecallResponse(bank_id=target_bank, query=query, results=[])

        recall_budget = budget or settings.HINDSIGHT_RECALL_BUDGET or "low"
        try:
            raw_results: list[Any] = []
            if _sdk_available():
                async with self._sdk_client() as client:
                    res = await asyncio.wait_for(
                        client.arecall(
                            bank_id=target_bank,
                            query=query,
                            budget=recall_budget,
                            max_tokens=min(max_tokens, 800),
                            types=types,
                        ),
                        timeout=6.0,
                    )
                if isinstance(res, dict):
                    raw_results = res.get("results", [])
                else:
                    raw_results = getattr(res, "results", []) or []
            else:
                payload: dict[str, Any] = {
                    "query": query,
                    "budget": recall_budget,
                    "max_tokens": max_tokens,
                }
                if types:
                    payload["types"] = types
                async with httpx.AsyncClient(timeout=15.0) as client:
                    res = await client.post(
                        f"{self.base_url}/v1/default/banks/{target_bank}/memories/recall",
                        headers=self._headers(),
                        json=payload,
                    )
                    res.raise_for_status()
                    raw_results = res.json().get("results", [])

            items: list[MemoryItem] = []
            for r in raw_results:
                if isinstance(r, dict):
                    text = r.get("text") or r.get("content") or ""
                    if text:
                        items.append(
                            MemoryItem(
                                type=str(r.get("type") or "experience"),
                                text=str(text),
                                context=r.get("context"),
                                timestamp=r.get("timestamp"),
                            )
                        )
                else:
                    text = getattr(r, "text", None) or getattr(r, "content", "")
                    if text:
                        items.append(
                            MemoryItem(
                                type=str(getattr(r, "type", "experience")),
                                text=str(text),
                                context=getattr(r, "context", None),
                                timestamp=getattr(r, "timestamp", None),
                            )
                        )

            logger.info(
                f"[Hindsight] Recalled {len(items)} memories from bank={target_bank}"
            )
            return MemoryRecallResponse(bank_id=target_bank, query=query, results=items)
        except Exception as exc:
            logger.warning(f"[Hindsight] recall failed for bank={target_bank}: {exc}")
            return MemoryRecallResponse(bank_id=target_bank, query=query, results=[])

    async def reflect(
        self,
        query: str,
        *,
        bank_id: str | None = None,
    ) -> MemoryReflectResponse:
        target_bank = bank_id or self.bank_id
        if not self.enabled or self._is_cloud_without_key():
            return MemoryReflectResponse(bank_id=target_bank, query=query, reflection="")

        try:
            reflection_text = ""
            if _sdk_available():
                async with self._sdk_client() as client:
                    res = await asyncio.wait_for(
                        client.areflect(
                            bank_id=target_bank,
                            query=query,
                            budget=settings.HINDSIGHT_RECALL_BUDGET or "low",
                        ),
                        timeout=3.0,
                    )
                if isinstance(res, dict):
                    reflection_text = str(res.get("text") or res.get("answer") or res)
                elif hasattr(res, "text"):
                    reflection_text = str(getattr(res, "text"))
                else:
                    reflection_text = str(res)
            else:
                async with httpx.AsyncClient(timeout=3.0) as client:
                    res = await client.post(
                        f"{self.base_url}/v1/default/banks/{target_bank}/reflect",
                        headers=self._headers(),
                        json={"query": query},
                    )
                    res.raise_for_status()
                    body = res.json()
                    reflection_text = str(
                        body.get("text") or body.get("answer") or body.get("reflection") or ""
                    )

            logger.info(
                f"[Hindsight] Reflect completed ({len(reflection_text)} chars) for bank={target_bank}"
            )
            return MemoryReflectResponse(
                bank_id=target_bank,
                query=query,
                reflection=reflection_text,
            )
        except Exception as exc:
            logger.warning(f"[Hindsight] reflect failed for bank={target_bank}: {exc}")
            return MemoryReflectResponse(bank_id=target_bank, query=query, reflection="")
