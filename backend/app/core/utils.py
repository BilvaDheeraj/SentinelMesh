from __future__ import annotations

import os
from functools import lru_cache

import yaml


@lru_cache(maxsize=64)
def load_prompt(agent_name: str) -> dict[str, str]:
    base_dir = os.path.dirname(os.path.dirname(__file__))
    prompt_path = os.path.join(base_dir, "agents", agent_name, "prompts.yaml")

    if not os.path.exists(prompt_path):
        raise FileNotFoundError(f"Prompt file not found for agent '{agent_name}': {prompt_path}")

    with open(prompt_path, encoding="utf-8") as fh:
        data = yaml.safe_load(fh)

    return {key: value or "" for key, value in data.items()}


def format_prompt(template: str, **kwargs: object) -> str:
    try:
        return template.format(**kwargs)
    except KeyError as exc:
        raise ValueError(f"Missing prompt variable: {exc}") from exc


def build_neo4j_hints(service: str, entities: list[str]) -> list[str]:
    hints: list[str] = [
        f"MATCH (s:Service {{name: '{service}'}}) RETURN s",
        f"MATCH (s:Service {{name: '{service}'}})-[:DEPENDS_ON]->(dep) RETURN dep",
        (
            f"MATCH (d:Deployment)-[:DEPLOYED_IN]->(s:Service {{name: '{service}'}}) "
            f"RETURN d ORDER BY d.timestamp DESC LIMIT 5"
        ),
        f"MATCH (i:Incident)-[:AFFECTS]->(s:Service {{name: '{service}'}}) "
        f"RETURN i ORDER BY i.timestamp DESC LIMIT 5",
    ]
    for entity in entities:
        if entity != service:
            hints.append(f"MATCH (s:Service {{name: '{entity}'}}) RETURN s")
    return hints


def normalize_service_name(name: str) -> str:
    return name.strip().lower().replace(" ", "-")
