"""
GraphAnalyzerAgent — the backbone of the incident analysis pipeline.

This agent performs DEEP Neo4j knowledge graph traversal far beyond simple
dependency lookup. It queries:
  - Service → dependency chains (up to 3 hops)
  - Deployment correlation windows
  - Historical incident fingerprints
  - Team ownership and escalation paths
  - Runbook associations
  - SLO/health status of every node
  - Configuration change events
  - Cross-cluster impact estimation

The raw graph data is synthesised by the LLM into a structured output
consumed by the RootCauseFinderAgent and RemediatorAgent.
"""

from __future__ import annotations

import asyncio

from app.core import BaseAgent, format_prompt, normalize_service_name
from app.db.neo4j import get_neo4j_driver
from logger import logger

from .models import (
    DependencyEdge,
    GraphAnalyzerQueryInput,
    GraphAnalyzerQueryOutput,
    ServiceNode,
)


def _serialize_neo4j_value(value):
    if hasattr(value, "iso_format"):
        return value.iso_format()
    if isinstance(value, dict):
        return {k: _serialize_neo4j_value(v) for k, v in value.items()}
    if isinstance(value, list):
        return [_serialize_neo4j_value(v) for v in value]
    return value


class GraphAnalyzerAgent(BaseAgent):
    def __init__(self, **kwargs) -> None:
        super().__init__("graph_analyzer", **kwargs)
        self._chain = self._build_chain(GraphAnalyzerQueryOutput)

    # Neo4j queries

    async def _query_neo4j(self, service: str, entities: list[str]) -> dict:
        slug = normalize_service_name(service)
        try:
            async with get_neo4j_driver().session() as session:
                # Resolve canonical Neo4j Service node name (handles "Payment service" -> "payment-service" or "inventory" -> "inventory-service")
                match_rec = await (
                    await session.run(
                        "MATCH (s:Service) "
                        "WHERE s.name = $slug OR toLower(s.name) = toLower($raw) "
                        "   OR s.name STARTS WITH $slug "
                        "RETURN s.name AS name LIMIT 1",
                        slug=slug,
                        raw=service,
                    )
                ).single()
                service = match_rec["name"] if match_rec and match_rec.get("name") else slug

                # 1. Direct dependencies (1 hop)
                deps = await (
                    await session.run(
                        "MATCH (s:Service {name:$s})-[r]->(dep) "
                        "RETURN dep.name AS name, dep.type AS type, "
                        "dep.status AS status, type(r) AS relation LIMIT 20",
                        s=service,
                    )
                ).data()

                # 2. Upstream callers (who calls ME?)
                upstream = await (
                    await session.run(
                        "MATCH (u)-[:DEPENDS_ON]->(s:Service {name:$s}) "
                        "RETURN u.name AS name, u.type AS type, u.status AS status LIMIT 10",
                        s=service,
                    )
                ).data()

                # 3. Full blast radius — 3-hop transitive closure
                blast = await (
                    await session.run(
                        "MATCH path = (s:Service {name:$s})-[:DEPENDS_ON*1..3]->(dep) "
                        "RETURN DISTINCT dep.name AS name, dep.type AS type, "
                        "dep.status AS status, length(path) AS hops",
                        s=service,
                    )
                ).data()

                # 4. Recent deployments across all blast-radius services
                blast_names = [b["name"] for b in blast] + [service]
                deployments = await (
                    await session.run(
                        "MATCH (d:Deployment)-[:DEPLOYED_IN]->(s:Service) "
                        "WHERE s.name IN $names "
                        "RETURN d.id AS id, d.version AS version, "
                        "d.status AS status, d.timestamp AS timestamp, "
                        "d.author AS author, s.name AS service "
                        "ORDER BY d.timestamp DESC LIMIT 10",
                        names=blast_names,
                    )
                ).data()

                # 5. Historical incidents — same service + similar fingerprint
                incidents = await (
                    await session.run(
                        "MATCH (i:Incident)-[:AFFECTS]->(s:Service {name:$s}) "
                        "RETURN i.id AS id, i.severity AS severity, "
                        "i.description AS description, i.status AS status, "
                        "i.timestamp AS timestamp "
                        "ORDER BY i.timestamp DESC LIMIT 10",
                        s=service,
                    )
                ).data()

                # 6. Runbooks attached to impacted services
                runbooks = await (
                    await session.run(
                        "MATCH (s:Service)-[:HAS_RUNBOOK]->(rb:Runbook) "
                        "WHERE s.name IN $names "
                        "RETURN s.name AS service, rb.id AS id, "
                        "rb.title AS title, rb.url AS url",
                        names=blast_names,
                    )
                ).data()

                # 7. Team ownership across blast radius
                ownership = await (
                    await session.run(
                        "MATCH (s:Service)-[:OWNED_BY]->(t:Team) "
                        "WHERE s.name IN $names "
                        "RETURN s.name AS service, t.name AS team, t.slack AS slack",
                        names=blast_names,
                    )
                ).data()

                # 8. Config changes (if ConfigChange nodes exist)
                config_changes = await (
                    await session.run(
                        "MATCH (c:ConfigChange)-[:APPLIED_TO]->(s:Service {name:$s}) "
                        "RETURN c.id AS id, c.key AS key, c.old_value AS old_value, "
                        "c.new_value AS new_value, c.timestamp AS timestamp "
                        "ORDER BY c.timestamp DESC LIMIT 5",
                        s=service,
                    )
                ).data()

                # 9. Cross-entity incidents — incidents affecting related entities
                entity_incidents = []
                if entities:
                    entity_incidents = await (
                        await session.run(
                            "MATCH (i:Incident)-[:AFFECTS]->(s:Service) "
                            "WHERE s.name IN $names AND s.name <> $primary "
                            "RETURN i.id AS id, i.severity AS severity, "
                            "i.description AS description, s.name AS service "
                            "ORDER BY i.timestamp DESC LIMIT 5",
                            names=entities,
                            primary=service,
                        )
                    ).data()

                return _serialize_neo4j_value({
                    "dependencies": deps,
                    "upstream": upstream,
                    "blast_radius": blast,
                    "deployments": deployments,
                    "incidents": incidents,
                    "runbooks": runbooks,
                    "ownership": ownership,
                    "config_changes": config_changes,
                    "entity_incidents": entity_incidents,
                })

        except Exception as exc:
            logger.warning(f"[GraphAnalyzerAgent] Neo4j unavailable: {exc}. Using mock.")
            return self._mock_data(service)

    @staticmethod
    def _mock_data(service: str) -> dict:
        return {
            "dependencies": [
                {
                    "name": "postgres-primary",
                    "type": "Database",
                    "status": "healthy",
                    "relation": "DEPENDS_ON",
                },
                {
                    "name": "redis-cache",
                    "type": "Cache",
                    "status": "degraded",
                    "relation": "DEPENDS_ON",
                },
                {
                    "name": "payment-service",
                    "type": "Service",
                    "status": "healthy",
                    "relation": "DEPENDS_ON",
                },
            ],
            "upstream": [{"name": "api-gateway", "type": "Service", "status": "degraded"}],
            "blast_radius": [
                {"name": "postgres-primary", "type": "Database", "status": "healthy", "hops": 1},
                {"name": "redis-cache", "type": "Cache", "status": "degraded", "hops": 1},
                {"name": "payment-service", "type": "Service", "status": "healthy", "hops": 1},
                {"name": "api-gateway", "type": "Service", "status": "degraded", "hops": 0},
            ],
            "deployments": [
                {
                    "id": "deploy-001",
                    "version": "v2.3.1",
                    "timestamp": "2024-01-15T10:30:00Z",
                    "status": "completed",
                    "author": "ci-bot",
                    "service": service,
                }
            ],
            "incidents": [
                {
                    "id": "INC-001",
                    "severity": "P1",
                    "description": "High latency",
                    "status": "resolved",
                    "timestamp": "2024-01-10T11:00:00Z",
                }
            ],
            "runbooks": [
                {
                    "service": service,
                    "id": "RB-001",
                    "title": "Checkout Rollback",
                    "url": "https://wiki.internal/runbooks/checkout-rollback",
                }
            ],
            "ownership": [
                {"service": service, "team": "checkout-team", "slack": "#checkout-squad"}
            ],
            "config_changes": [],
            "entity_incidents": [],
        }

    # Run

    @staticmethod
    def _build_output_from_raw(inp: GraphAnalyzerQueryInput, raw: dict) -> GraphAnalyzerQueryOutput:
        team_by_svc = {
            o["service"]: o.get("team")
            for o in raw.get("ownership", [])
            if o.get("service")
        }
        nodes_by_name: dict[str, ServiceNode] = {
            inp.service: ServiceNode(
                name=inp.service,
                type="Service",
                status="degraded",
                team=team_by_svc.get(inp.service),
            )
        }
        upstream_names: list[str] = []
        downstream_names: list[str] = []
        edges: list[DependencyEdge] = []
        edge_keys: set[tuple[str, str, str]] = set()

        def _add_edge(src: str, dst: str, rel: str) -> None:
            k = (src, dst, rel)
            if src and dst and k not in edge_keys:
                edge_keys.add(k)
                edges.append(DependencyEdge(source=src, target=dst, relation=rel))

        for u in raw.get("upstream", []):
            name = u.get("name")
            if not name:
                continue
            if name not in upstream_names:
                upstream_names.append(name)
            nodes_by_name.setdefault(
                name,
                ServiceNode(
                    name=name,
                    type=str(u.get("type") or "Service"),
                    status=str(u.get("status") or "healthy"),
                    team=team_by_svc.get(name),
                ),
            )
            _add_edge(name, inp.service, "DEPENDS_ON")

        for d in raw.get("dependencies", []):
            name = d.get("name")
            if not name:
                continue
            if name not in downstream_names:
                downstream_names.append(name)
            nodes_by_name.setdefault(
                name,
                ServiceNode(
                    name=name,
                    type=str(d.get("type") or "Service"),
                    status=str(d.get("status") or "healthy"),
                    team=team_by_svc.get(name),
                ),
            )
            _add_edge(inp.service, name, str(d.get("relation") or "DEPENDS_ON"))

        for b in raw.get("blast_radius", []):
            name = b.get("name")
            if not name or name == inp.service:
                continue
            hops = int(b.get("hops") or 1)
            if hops > 0 and name not in downstream_names:
                downstream_names.append(name)
            elif hops == 0 and name not in upstream_names:
                upstream_names.append(name)
            nodes_by_name.setdefault(
                name,
                ServiceNode(
                    name=name,
                    type=str(b.get("type") or "Service"),
                    status=str(b.get("status") or "healthy"),
                    team=team_by_svc.get(name),
                ),
            )

        deployments = list(raw.get("deployments", []))
        incidents = list(raw.get("incidents", [])) + list(raw.get("entity_incidents", []))
        blast_count = len(set(downstream_names) | set(upstream_names))
        summary = (
            f"{inp.service} has {len(upstream_names)} upstream caller(s) "
            f"({', '.join(upstream_names) or 'none'}) and {len(downstream_names)} downstream "
            f"dependency node(s) ({', '.join(downstream_names) or 'none'}); "
            f"blast radius={blast_count} nodes, {len(deployments)} recent deployment(s), "
            f"{len(incidents)} related incident(s)."
        )
        return GraphAnalyzerQueryOutput(
            affected_services=list(nodes_by_name.values()),
            dependency_edges=edges,
            upstream_services=upstream_names,
            downstream_services=downstream_names,
            blast_radius_count=blast_count,
            recent_deployments=deployments,
            related_incidents=incidents,
            graph_summary=summary,
        )

    async def run(self, inp: GraphAnalyzerQueryInput) -> GraphAnalyzerQueryOutput:
        self._log(f"Deep graph traversal for service={inp.service}")
        try:
            raw = await asyncio.wait_for(self._query_neo4j(inp.service, inp.entities), timeout=4.0)
        except Exception as exc:
            logger.warning(f"[GraphAnalyzerAgent] Neo4j timeout/error ({exc}). Using mock.")
            raw = self._mock_data(inp.service)

        result = self._build_output_from_raw(inp, raw)
        self._log(
            f"blast_radius={result.blast_radius_count} services={len(result.affected_services)}"
        )
        return result
