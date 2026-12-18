from __future__ import annotations

import asyncio

from app.agents.web_searcher.utils import web_search
from app.db.neo4j import get_neo4j_driver
from app.services.neo4j_service import Neo4jService
from app.tasks.celery_app import celery_app
from logger import logger

_MONITORED_SERVICES = [
    "checkout-service",
    "payment-service",
    "inventory-service",
    "api-gateway",
    "user-service",
]


def _run(coro):
    return asyncio.run(coro)


@celery_app.task(
    name="app.tasks.graph_maintenance.refresh_service_health", bind=True, max_retries=3
)
def refresh_service_health(self):
    logger.info("[Task:refresh_service_health] Starting")

    async def _inner():
        async with get_neo4j_driver().session() as session:
            svc = Neo4jService(session)
            for service in _MONITORED_SERVICES:
                try:
                    results = web_search(f"{service} status outage incident", max_results=3)
                    combined = " ".join(r.snippet.lower() for r in results)
                    status = (
                        "degraded"
                        if any(kw in combined for kw in ("outage", "down", "unavailable", "incident"))
                        else "healthy"
                    )
                    await svc.upsert_service_status(service, status)
                except Exception as exc:
                    logger.warning(f"[Task:refresh_service_health] Failed for {service}: {exc}")

    try:
        _run(_inner())
        logger.info("[Task:refresh_service_health] Complete")
    except Exception as exc:
        logger.error(f"[Task:refresh_service_health] Error: {exc}")
        raise self.retry(exc=exc, countdown=60)


@celery_app.task(
    name="app.tasks.graph_maintenance.sync_web_intelligence_to_graph", bind=True, max_retries=3
)
def sync_web_intelligence_to_graph(self):
    logger.info("[Task:sync_web_intelligence] Starting")

    async def _inner():
        async with get_neo4j_driver().session() as session:
            svc = Neo4jService(session)
            for service in _MONITORED_SERVICES:
                try:
                    results = web_search(f"{service} CVE bug known issue", max_results=3)
                    for r in results:
                        if r.url and r.snippet:
                            await svc.write_web_intelligence(
                                service=service,
                                source_url=r.url,
                                summary=r.snippet[:500],
                                label="CVEOrBugReport",
                            )
                except Exception as exc:
                    logger.warning(f"[Task:sync_web_intelligence] Failed for {service}: {exc}")

    try:
        _run(_inner())
        logger.info("[Task:sync_web_intelligence] Complete")
    except Exception as exc:
        logger.error(f"[Task:sync_web_intelligence] Error: {exc}")
        raise self.retry(exc=exc, countdown=60)


@celery_app.task(name="app.tasks.graph_maintenance.prune_stale_incidents")
def prune_stale_incidents(days: int = 90):
    logger.info(f"[Task:prune_stale_incidents] Pruning resolved incidents > {days} days")

    async def _inner():
        async with get_neo4j_driver().session() as session:
            await session.run(
                "MATCH (i:Incident) WHERE i.status = 'resolved' "
                "AND datetime(i.timestamp) < datetime() - duration({days: $days}) "
                "DETACH DELETE i",
                days=days,
            )

    _run(_inner())
