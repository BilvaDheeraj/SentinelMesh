from __future__ import annotations

from collections.abc import AsyncGenerator
from typing import Any
from urllib.parse import parse_qsl, urlencode, urlparse, urlunparse

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase

from settings import settings


def build_async_db_config(raw_url: str) -> tuple[str, dict[str, Any]]:
    """
    Normalize PostgreSQL / Supabase connection strings for SQLAlchemy + asyncpg.

    - Converts postgres:// or postgresql:// -> postgresql+asyncpg://
    - Strips query params unsupported by asyncpg (e.g. sslmode, pgbouncer)
    - Enables SSL and disables prepared statement cache when targeting Supabase
      or PgBouncer transaction-mode poolers (port 6543).
    """
    url = raw_url.strip()
    if url.startswith("postgres://"):
        url = "postgresql+asyncpg://" + url[len("postgres://") :]
    elif url.startswith("postgresql://"):
        url = "postgresql+asyncpg://" + url[len("postgresql://") :]

    if url.startswith("sqlite"):
        return url, {}

    parsed = urlparse(url)
    query_pairs = parse_qsl(parsed.query, keep_blank_values=True)
    query_dict = {k.lower(): v for k, v in query_pairs}

    host = (parsed.hostname or "").lower()
    is_supabase = "supabase.co" in host or "supabase.com" in host
    is_pooler = "pooler.supabase.com" in host or parsed.port == 6543 or query_dict.get("pgbouncer") == "true"
    sslmode = query_dict.get("sslmode", "").lower()

    filtered_query = [
        (k, v)
        for k, v in query_pairs
        if k.lower() not in {"sslmode", "pgbouncer", "connection_limit"}
    ]
    clean_url = urlunparse(parsed._replace(query=urlencode(filtered_query)))

    connect_args: dict[str, Any] = {}
    if is_supabase or sslmode in {"require", "verify-ca", "verify-full", "prefer"}:
        connect_args["ssl"] = "require"
    if is_pooler:
        connect_args["statement_cache_size"] = 0

    return clean_url, connect_args


_db_url, _connect_args = build_async_db_config(settings.POSTGRES_URL)
_engine_kwargs: dict[str, Any] = {
    "echo": False,
    "pool_pre_ping": True,
}
if _connect_args:
    _engine_kwargs["connect_args"] = _connect_args
if not _db_url.startswith("sqlite"):
    _engine_kwargs["pool_size"] = 10
    _engine_kwargs["max_overflow"] = 10
    _engine_kwargs["pool_recycle"] = 1800

engine = create_async_engine(_db_url, **_engine_kwargs)
async_session_factory = async_sessionmaker(engine, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


async def get_db() -> AsyncGenerator[AsyncSession, None]:
    async with async_session_factory() as session:
        yield session
