from __future__ import annotations

from unittest.mock import AsyncMock, MagicMock

import pytest
from httpx import ASGITransport, AsyncClient

from app.agents.classifier import ClassifierAgent
from app.agents.conversationalist import ConversationalistAgent
from app.agents.document_processor import DocumentProcessorAgent, DocumentProcessorInput
from app.agents.entity_extractor import EntityExtractorAgent
from app.agents.graph_analyzer import GraphAnalyzerAgent
from app.agents.ops_analyst import OpsAnalystAgent
from app.agents.orchestrator import IncidentOrchestrator
from app.agents.remediator import RemediatorAgent
from app.agents.repo_scouter import RepoScoutAgent
from app.agents.root_cause_finder import RootCauseFinderAgent
from app.agents.terraform_scouter import TerraformScoutAgent
from app.agents.web_searcher import WebSearcherAgent


def test_all_12_agents_and_orchestrator_instantiate():
    orchestrator = IncidentOrchestrator()
    assert isinstance(orchestrator._document_processor, DocumentProcessorAgent)
    assert isinstance(orchestrator._classifier, ClassifierAgent)
    assert isinstance(orchestrator._extractor, EntityExtractorAgent)
    assert isinstance(orchestrator._repo_scout, RepoScoutAgent)
    assert isinstance(orchestrator._terraform_scout, TerraformScoutAgent)
    assert isinstance(orchestrator._graph, GraphAnalyzerAgent)
    assert isinstance(orchestrator._web_searcher, WebSearcherAgent)
    assert isinstance(orchestrator._ops_analyst, OpsAnalystAgent)
    assert isinstance(orchestrator._root_cause, RootCauseFinderAgent)
    assert isinstance(orchestrator._remediator, RemediatorAgent)
    assert isinstance(orchestrator._conversationalist, ConversationalistAgent)
    assert orchestrator._crew is not None


@pytest.mark.asyncio
async def test_document_processor_inline_mode():
    agent = DocumentProcessorAgent()
    out = await agent.run(
        DocumentProcessorInput(
            file_path="__inline__",
            filename="trace.md",
            inline_content="# Stack Trace\nTimeoutError at payment-service",
        )
    )
    assert out.characters > 0
    assert "payment-service" in out.markdown


@pytest.mark.asyncio
async def test_orchestrator_off_topic_stream():
    orchestrator = IncidentOrchestrator()
    orchestrator._classifier.run = AsyncMock(
        return_value=MagicMock(
            service="none",
            severity="P3",
            incident_type="none",
            affected_components=[],
            trigger_event=None,
            confidence=0.1,
            model_dump=lambda: {
                "service": "none",
                "severity": "P3",
                "incident_type": "none",
                "confidence": 0.1,
            },
        )
    )
    orchestrator._conversationalist.run = AsyncMock(
        return_value=MagicMock(
            natural_response="Hello! Describe a cloud incident to analyze.",
            is_incident_relevant=False,
            summary_for_history="Greeting",
        )
    )
    events = [
        ev
        async for ev in orchestrator.run_with_stream(
            "Hello there", "00000000-0000-0000-0000-000000000001"
        )
    ]
    types = [e.event for e in events]
    assert "step" in types
    assert "result" in types
    assert events[-1].data["is_incident_relevant"] is False


@pytest.mark.asyncio
async def test_full_12_agent_incident_pipeline_stream():
    orchestrator = IncidentOrchestrator()

    orchestrator._classifier.run = AsyncMock(
        return_value=MagicMock(
            service="checkout-service",
            severity="P1",
            incident_type="latency",
            affected_components=["checkout-service", "redis-cache"],
            trigger_event="deploy v2.3.1",
            confidence=0.95,
            model_dump=lambda: {
                "service": "checkout-service",
                "severity": "P1",
                "incident_type": "latency",
                "confidence": 0.95,
            },
        )
    )
    orchestrator._extractor.run = AsyncMock(
        return_value=MagicMock(
            entities=MagicMock(
                model_dump=lambda: {"services": ["checkout-service", "redis-cache"]}
            ),
            context_summary="Extracted checkout-service and redis-cache",
            search_queries=["MATCH (s:Service {name:'checkout-service'}) RETURN s"],
        )
    )
    orchestrator._repo_scout.run = AsyncMock(
        return_value=MagicMock(summary="Commit 9f32c1 increased pool wait", tools_used=["list_commits"])
    )
    orchestrator._terraform_scout.run = AsyncMock(
        return_value=MagicMock(summary="No drift detected in prod-us", tools_used=["workspace_list"])
    )
    orchestrator._graph.run = AsyncMock(
        return_value=MagicMock(
            model_dump=lambda: {
                "affected_services": ["checkout-service"],
                "upstream_services": ["api-gateway"],
                "downstream_services": ["redis-cache", "postgres-primary"],
                "blast_radius_count": 3,
                "graph_summary": "api-gateway -> checkout-service -> redis-cache",
            }
        )
    )
    orchestrator._web_searcher.run = AsyncMock(
        return_value=MagicMock(
            combined_context="Known Redis connection timeout pattern.",
            results=[MagicMock(title="Redis Timeout Guide", url="https://example.com/redis", snippet="Pool fix")],
            queries_used=["checkout-service latency incident"],
        )
    )
    orchestrator._ops_analyst.run = AsyncMock(
        return_value=MagicMock(result="Error rate 12.4% (HIGH)", tools_used=["calculate_error_rate"])
    )
    orchestrator._crew.run = AsyncMock(return_value="## Known Issues\nPool saturation on v2.3.1")
    orchestrator._root_cause.run = AsyncMock(
        return_value=MagicMock(
            primary_cause="Redis connection pool exhaustion triggered by v2.3.1",
            causal_chain=[MagicMock(model_dump=lambda: {"factor": "v2.3.1 pool leak", "confidence": 0.94})],
            deployment_correlation=True,
            deployment_version="v2.3.1",
            timeline_reconstruction=["10:30 deploy v2.3.1", "10:34 latency spike"],
            model_dump=lambda: {"primary_cause": "Redis connection pool exhaustion triggered by v2.3.1"},
        )
    )
    orchestrator._remediator.run = AsyncMock(
        return_value=MagicMock(
            immediate_actions=[MagicMock(action="kubectl rollout undo deploy/checkout-service")],
            rollback_steps=[MagicMock(action="Revert to v2.3.0")],
            escalation_paths=[MagicMock(model_dump=lambda: {"team": "checkout-team", "channel": "#checkout-squad"})],
            runbook_references=["RB-001"],
            model_dump=lambda: {"immediate_actions": ["kubectl rollout undo deploy/checkout-service"]},
        )
    )
    orchestrator._conversationalist.run = AsyncMock(
        return_value=MagicMock(
            natural_response="### Incident Analysis\nRoot cause: Redis pool exhaustion in v2.3.1.",
            is_incident_relevant=True,
            summary_for_history="checkout-service P1 caused by v2.3.1 pool exhaustion",
        )
    )

    events = [
        ev
        async for ev in orchestrator.run_with_stream(
            "checkout latency spike",
            "00000000-0000-0000-0000-000000000002",
            document_context="ERROR timeout 504",
            document_filenames=["app.log"],
        )
    ]

    agents_seen = {ev.agent for ev in events if ev.agent}
    assert {
        "orchestrator",
        "document_processor",
        "classifier",
        "entity_extractor",
        "repo_scout",
        "terraform_scout",
        "graph_analyzer",
        "web_searcher",
        "ops_analyst",
        "crew",
        "root_cause_finder",
        "remediator",
        "conversationalist",
    }.issubset(agents_seen)

    final = events[-1]
    assert final.event == "result"
    assert final.data["service"] == "checkout-service"
    assert final.data["severity"] == "P1"
    assert final.data["blast_radius"]["count"] == 3
    assert "kubectl rollout undo" in final.data["remediation_steps"][0]


@pytest.mark.asyncio
async def test_post_stream_endpoint_with_sqlite_and_mocked_orchestrator(tmp_path, monkeypatch):
    from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
    from app.db.models import Base
    from app.db.postgres import get_db
    from app.main import app
    from app.api.routes import stream as stream_route

    db_file = tmp_path / "test.db"
    engine = create_async_engine(f"sqlite+aiosqlite:///{db_file}")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    session_maker = async_sessionmaker(engine, expire_on_commit=False)

    async def override_get_db():
        async with session_maker() as s:
            yield s

    class FakeOrch:
        async def run_with_stream(self, query, session_id, **_kwargs):
            from app.schemas.stream import StreamEvent

            yield StreamEvent(event="step", agent="classifier", step="classify", status="complete", data={"service": "checkout-service"})
            yield StreamEvent(
                event="result",
                agent="orchestrator",
                step="complete",
                status="complete",
                data={
                    "session_id": session_id,
                    "is_incident_relevant": True,
                    "natural_response": "Mocked SSE response",
                    "conversation_summary": "Summary",
                },
            )

    app.dependency_overrides[get_db] = override_get_db
    monkeypatch.setattr(stream_route, "IncidentOrchestrator", FakeOrch)
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            res = await client.post(
                "/api/v1/stream/incident",
                json={"query": "checkout service 504 timeout", "enabled_agents": ["classifier"]},
            )
        assert res.status_code == 200
        assert "event: session" in res.text
        assert "event: result" in res.text
        assert "event: done" in res.text
    finally:
        app.dependency_overrides.clear()
        await engine.dispose()
