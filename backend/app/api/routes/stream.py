from __future__ import annotations

import json
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

try:
    from sse_starlette.sse import EventSourceResponse as _EventSourceResponse
except ImportError:
    _EventSourceResponse = None


def _sse_response(generator_fn):
    if _EventSourceResponse is not None:
        return _EventSourceResponse(generator_fn())

    async def _raw_sse():
        async for chunk in generator_fn():
            ev = chunk.get("event", "message")
            data = chunk.get("data", "")
            yield f"event: {ev}\ndata: {data}\n\n"

    return StreamingResponse(_raw_sse(), media_type="text/event-stream")

from app.api.deps import get_optional_user
from app.api.uris import StreamURIs
from app.core.guardrails import GuardrailViolation, apply_all as apply_guardrails
from app.db.models import Chat, User
from app.db.postgres import get_db
from app.schemas.chat import ChatCreate, MessageCreate
from app.services.chat_service import ChatService
from logger import logger

# Lazy-loaded on first request so FastAPI boots in <1s; kept at module scope for test patching.
IncidentOrchestrator = None


def _get_orchestrator_cls():
    if IncidentOrchestrator is not None:
        return IncidentOrchestrator
    from app.agents.orchestrator.graph import IncidentOrchestrator as _Orch

    return _Orch

router = APIRouter()


class StreamIncidentBody(BaseModel):
    query: str = Field(..., description="Raw incident description")
    session_id: str | None = Field(None, description="Existing session UUID")
    document_context: str | None = Field(None, description="Markdown from uploaded documents")
    document_filenames: list[str] = Field(default_factory=list)
    enabled_agents: list[str] | None = Field(None)


async def _run_stream(
    *,
    query: str,
    session_id: str | None,
    document_context: str | None,
    parsed_filenames: list[str],
    enabled: set[str] | None,
    db: AsyncSession,
    current_user: User | None,
):
    try:
        safe_query = apply_guardrails(query)
        safe_document_context = (
            apply_guardrails(document_context or "") if document_context else ""
        )
    except GuardrailViolation as exc:
        error_detail = str(exc)

        async def _error_gen():
            yield {
                "event": "error_event",
                "data": json.dumps({"detail": error_detail, "code": "GUARDRAIL_VIOLATION"}),
            }

        return _sse_response(_error_gen)

    chat_svc = ChatService(db)
    user_id = current_user.id if current_user else None

    if session_id:
        try:
            parsed_sid = uuid.UUID(session_id)
        except ValueError as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid session_id UUID."
            ) from exc

        existing = await chat_svc.get_chat(str(parsed_sid), user_id=user_id)
        if not existing:
            new_chat = Chat(id=parsed_sid, user_id=user_id, title=safe_query[:80])
            db.add(new_chat)
            await db.commit()
            await db.refresh(new_chat)
        session_id = str(parsed_sid)
    else:
        chat = await chat_svc.create_chat(ChatCreate(title=safe_query[:80]), user_id=user_id)
        session_id = str(chat.id)

    message_content = safe_query
    if safe_document_context:
        message_content = (
            f"{safe_query}\n\n=== Uploaded Document Context ===\n{safe_document_context}"
        )

    await chat_svc.add_message(session_id, MessageCreate(role="user", content=message_content))
    prior_messages = await chat_svc.get_messages(session_id)
    history_dicts = [{"role": m.role, "content": m.content} for m in prior_messages[:-1]]

    async def generator():
        yield {"event": "session", "data": json.dumps({"session_id": session_id})}

        result_data: dict = {}
        active_agents = enabled
        if safe_document_context:
            active_agents = (active_agents or set()) | {"document_processor"}

        try:
            orchestrator = _get_orchestrator_cls()()
            async for event in orchestrator.run_with_stream(
                safe_query,
                session_id,
                document_context=safe_document_context,
                document_filenames=parsed_filenames,
                enabled_agents=active_agents,
                chat_history=history_dicts,
            ):
                yield {"event": event.event, "data": json.dumps(event.model_dump(), default=str)}
                await chat_svc.record_execution(
                    session_id,
                    event.step or "unknown",
                    event.status or "running",
                    json.dumps(event.data, default=str) if event.data else None,
                    commit=False,
                )
                if event.event == "result":
                    result_data = event.data if isinstance(event.data, dict) else {}

            if result_data:
                assistant_content = json.dumps(
                    {
                        "natural_response": result_data.get("natural_response", ""),
                        "conversation_summary": result_data.get("conversation_summary", ""),
                        "is_incident_relevant": result_data.get("is_incident_relevant", True),
                    }
                )
                await chat_svc.add_message(
                    session_id,
                    MessageCreate(role="assistant", content=assistant_content),
                )
            else:
                await db.commit()

            yield {"event": "done", "data": json.dumps({"session_id": session_id})}
            logger.info(f"[Stream] Done session={session_id}")
        except Exception as exc:
            logger.error(f"[Stream] Pipeline error session={session_id}: {exc}", exc_info=True)
            yield {
                "event": "error_event",
                "data": json.dumps({"detail": str(exc), "code": "STREAM_ERROR"}),
            }

    return _sse_response(generator)


@router.get(
    StreamURIs.INCIDENT,
    summary="Stream incident analysis via GET Server-Sent Events",
)
async def stream_incident_get(
    query: str = Query(..., description="Raw incident description"),
    session_id: str | None = Query(None, description="Existing session UUID"),
    document_context: str | None = Query(None, description="Converted document markdown"),
    document_filenames: str | None = Query(None, description="Comma-separated filenames"),
    enabled_agents: str | None = Query(None, description="Comma-separated enabled agent keys"),
    db: AsyncSession = Depends(get_db),
    current_user: User | None = Depends(get_optional_user),
):
    parsed_filenames = (
        [f.strip() for f in document_filenames.split(",") if f.strip()]
        if document_filenames
        else []
    )
    enabled = {a.strip() for a in enabled_agents.split(",") if a.strip()} if enabled_agents else None
    return await _run_stream(
        query=query,
        session_id=session_id,
        document_context=document_context,
        parsed_filenames=parsed_filenames,
        enabled=enabled,
        db=db,
        current_user=current_user,
    )


@router.post(
    StreamURIs.INCIDENT,
    summary="Stream incident analysis via POST Server-Sent Events (supports large payloads & headers)",
)
async def stream_incident_post(
    body: StreamIncidentBody,
    db: AsyncSession = Depends(get_db),
    current_user: User | None = Depends(get_optional_user),
):
    enabled = set(body.enabled_agents) if body.enabled_agents else None
    return await _run_stream(
        query=body.query,
        session_id=body.session_id,
        document_context=body.document_context,
        parsed_filenames=body.document_filenames,
        enabled=enabled,
        db=db,
        current_user=current_user,
    )
