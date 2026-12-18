from __future__ import annotations

from typing import Any

from settings import settings

_driver: Any | None = None


def get_neo4j_driver() -> Any:
    global _driver
    if _driver is None:
        from neo4j import AsyncGraphDatabase

        _driver = AsyncGraphDatabase.driver(
            settings.NEO4J_URI,
            auth=(settings.NEO4J_USERNAME, settings.NEO4J_PASSWORD),
        )
    return _driver


async def get_neo4j_session():
    driver = get_neo4j_driver()
    async with driver.session() as session:
        yield session
