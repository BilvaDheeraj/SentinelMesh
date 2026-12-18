from __future__ import annotations

from unittest.mock import AsyncMock, MagicMock

import pytest
from httpx import ASGITransport, AsyncClient

from app.agents.orchestrator import IncidentOrchestrator
from app.main import app
from app.schemas.memory import (
    MemoryItem,
    MemoryRecallResponse,
    MemoryReflectResponse,
    MemoryRetainResponse,
)
from app.services.hindsight_service import HindsightService


@pytest.mark.asyncio
async def test_hindsight_settings_and_status_endpoint():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        res = await client.post(
            "/api/v1/settings/hindsight",
            json={
                "enabled": True,
                "base_url": "https://api.hindsight.vectorize.io",
                "api_key": "",
                "bank_id": "sentinel-mesh-sre",
                "recall_budget": "mid",
            },
        )
        assert res.status_code == 200
        assert res.json()["status"] == "ok"

        status_res = await client.get("/api/v1/memory/status")
        assert status_res.status_code == 200
        body = status_res.json()
        assert body["enabled"] is True
        assert body["bank_id"] == "sentinel-mesh-sre"


@pytest.mark.asyncio
async def test_hindsight_skip_when_cloud_key_missing():
    svc = HindsightService(
        base_url="https://api.hindsight.vectorize.io",
        api_key="",
        bank_id="test-bank",
        enabled=True,
    )
    retain = await svc.retain("Checkout timeout caused by v2.3.1")
    assert retain.status == "skipped"
    recall = await svc.recall("checkout timeout")
    assert recall.results == []


@pytest.mark.asyncio
async def test_orchestrator_recalls_and_retains_hindsight_memory():
    orchestrator = IncidentOrchestrator()
    orchestrator._hindsight.ensure_bank = AsyncMock()
    orchestrator._hindsight.recall = AsyncMock(
        return_value=MemoryRecallResponse(
            bank_id="sentinel-mesh-sre",
            query="checkout latency",
            results=[MemoryItem(type="experience", text="Prior v2.2.0 Redis pool exhaustion fixed by rollback")],
        )
    )
    orchestrator._hindsight.reflect = AsyncMock(
        return_value=MemoryReflectResponse(
            bank_id="sentinel-mesh-sre",
            query="checkout",
            reflection="Check Redis connection pool limits after checkout deployments.",
        )
    )
    orchestrator._hindsight.retain = AsyncMock(
        return_value=MemoryRetainResponse(
            status="retained",
            bank_id="sentinel-mesh-sre",
            detail="Retained incident summary",
        )
    )

    orchestrator._classifier.run = AsyncMock(
        return_value=MagicMock(
            service="checkout-service",
            severity="P1",
            incident_type="latency",
            affected_components=["checkout-service"],
            trigger_event="deploy v2.3.1",
            confidence=0.95,
            model_dump=lambda: {"service": "checkout-service", "severity": "P1", "confidence": 0.95},
        )
    )
    orchestrator._extractor.run = AsyncMock(
        return_value=MagicMock(
            entities=MagicMock(model_dump=lambda: {"services": ["checkout-service"]}),
            context_summary="checkout-service",
            search_queries=[],
        )
    )
    orchestrator._repo_scout.run = AsyncMock(return_value=MagicMock(summary="ok", tools_used=[]))
    orchestrator._terraform_scout.run = AsyncMock(return_value=MagicMock(summary="ok", tools_used=[]))
    orchestrator._graph.run = AsyncMock(
        return_value=MagicMock(
            model_dump=lambda: {
                "affected_services": ["checkout-service"],
                "upstream_services": ["api-gateway"],
                "downstream_services": ["redis-cache"],
                "blast_radius_count": 2,
                "graph_summary": "api-gateway -> checkout-service -> redis-cache",
            }
        )
    )
    orchestrator._web_searcher.run = AsyncMock(
        return_value=MagicMock(combined_context="none", results=[], queries_used=[])
    )
    orchestrator._ops_analyst.run = AsyncMock(return_value=MagicMock(result="ok", tools_used=[]))
    orchestrator._crew.run = AsyncMock(return_value="ok")
    orchestrator._root_cause.run = AsyncMock(
        return_value=MagicMock(
            primary_cause="Redis pool saturation",
            causal_chain=[],
            deployment_correlation=True,
            deployment_version="v2.3.1",
            timeline_reconstruction=[],
            model_dump=lambda: {"primary_cause": "Redis pool saturation"},
        )
    )
    orchestrator._remediator.run = AsyncMock(
        return_value=MagicMock(
            immediate_actions=[MagicMock(action="kubectl rollout undo deploy/checkout-service")],
            rollback_steps=[MagicMock(action="Revert to v2.3.0")],
            escalation_paths=[],
            runbook_references=[],
            model_dump=lambda: {},
        )
    )
    orchestrator._conversationalist.run = AsyncMock(
        return_value=MagicMock(
            natural_response="Resolved via rollback.",
            is_incident_relevant=True,
            summary_for_history="checkout-service P1 Redis pool saturation",
        )
    )

    events = [
        ev
        async for ev in orchestrator.run_with_stream(
            "checkout latency spike",
            "00000000-0000-0000-0000-000000000009",
        )
    ]

    memory_events = [ev for ev in events if ev.event == "memory"]
    assert [(ev.step, ev.status) for ev in memory_events] == [
        ("hindsight_recall", "running"),
        ("hindsight_recall", "complete"),
        ("hindsight_retain", "complete"),
    ]

    final = events[-1]
    assert final.event == "result"
    assert final.data["hindsight_memory"]["retained"] is True
    assert "Redis connection pool" in final.data["hindsight_memory"]["reflection"]


@pytest.mark.asyncio
async def test_hindsight_sdk_client_lifecycle():
    svc = HindsightService(base_url="http://localhost:8888", api_key="", enabled=True)
    async with svc._sdk_client() as client:
        assert hasattr(client, "aretain")
        assert hasattr(client, "arecall")
        assert hasattr(client, "areflect")
