from __future__ import annotations

from fastapi import APIRouter

from app.schemas.memory import (
    MemoryRecallRequest,
    MemoryRecallResponse,
    MemoryReflectRequest,
    MemoryReflectResponse,
    MemoryRetainRequest,
    MemoryRetainResponse,
    MemoryStatusResponse,
)
from app.services.hindsight_service import HindsightService

router = APIRouter()


@router.get("/status", response_model=MemoryStatusResponse, summary="Hindsight connection status")
async def memory_status() -> MemoryStatusResponse:
    return await HindsightService().status()


@router.post("/recall", response_model=MemoryRecallResponse, summary="Recall memories from Hindsight")
async def memory_recall(payload: MemoryRecallRequest) -> MemoryRecallResponse:
    return await HindsightService().recall(
        payload.query,
        bank_id=payload.bank_id,
        budget=payload.budget,
        max_tokens=payload.max_tokens,
        types=payload.types,
    )


@router.post("/reflect", response_model=MemoryReflectResponse, summary="Reflect over Hindsight memories")
async def memory_reflect(payload: MemoryReflectRequest) -> MemoryReflectResponse:
    return await HindsightService().reflect(payload.query, bank_id=payload.bank_id)


@router.post("/retain", response_model=MemoryRetainResponse, summary="Retain an observation into Hindsight")
async def memory_retain(payload: MemoryRetainRequest) -> MemoryRetainResponse:
    return await HindsightService().retain(
        payload.content,
        bank_id=payload.bank_id,
        context=payload.context,
        tags=payload.tags,
    )
