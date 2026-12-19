"""
FastAPI application factory for SentinelMesh.

Mounts the aggregated v1 router and configures CORS, trace IDs,
and global structured error handling.
"""

from __future__ import annotations

import asyncio
from contextlib import asynccontextmanager
import uuid

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api import router as api_router
from logger import logger
from settings import settings


@asynccontextmanager
async def _lifespan(_app: FastAPI):
    # Pre-warm guardrails Presidio engine in the background after port binding so /health is instant
    # and the first query does not pay spaCy model load time.
    async def _warm() -> None:
        try:
            from app.core.guardrails import _get_presidio_engines
            from app.api.routes.stream import _get_orchestrator_cls

            await asyncio.gather(
                asyncio.to_thread(_get_presidio_engines),
                asyncio.to_thread(_get_orchestrator_cls),
            )
        except Exception as exc:
            logger.debug(f"[Warmup] background warmup skipped: {exc}")

    warm_task = asyncio.create_task(_warm())
    try:
        yield
    finally:
        warm_task.cancel()


def create_app() -> FastAPI:
    app = FastAPI(
        title="SentinelMesh",
        description=(
            "Autonomous Multi-Agent Cloud & SRE Incident Command Platform. "
            "12 specialist agents + Orchestrator → Neo4j blast-radius graph → root cause → remediation."
        ),
        version=settings.APP_VERSION,
        docs_url="/docs",
        redoc_url="/redoc",
        lifespan=_lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.allowed_origins_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.middleware("http")
    async def request_tracing(request: Request, call_next):
        trace_id = str(uuid.uuid4())
        request.state.trace_id = trace_id
        logger.info(f"[{trace_id}] {request.method} {request.url.path}")
        response = await call_next(request)
        response.headers["X-Trace-ID"] = trace_id
        return response

    @app.exception_handler(Exception)
    async def global_exception_handler(request: Request, exc: Exception):
        trace_id = getattr(request.state, "trace_id", "unknown")
        logger.error(
            f"[{trace_id}] Unhandled exception on {request.url.path}: {exc}",
            exc_info=True,
        )
        return JSONResponse(
            status_code=500,
            content={
                "detail": "Internal server error",
                "trace_id": trace_id,
                "path": str(request.url.path),
            },
        )

    app.include_router(api_router)
    return app


app = create_app()
