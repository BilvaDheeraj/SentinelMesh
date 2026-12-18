from __future__ import annotations

from pydantic import BaseModel, Field


class MemoryItem(BaseModel):
    type: str = "experience"
    text: str
    context: str | None = None
    timestamp: str | None = None


class MemoryRecallRequest(BaseModel):
    query: str = Field(..., min_length=1)
    bank_id: str | None = None
    budget: str | None = None
    max_tokens: int = 1500
    types: list[str] | None = None


class MemoryRecallResponse(BaseModel):
    bank_id: str
    query: str
    results: list[MemoryItem] = Field(default_factory=list)
    source: str = "hindsight"


class MemoryReflectRequest(BaseModel):
    query: str = Field(..., min_length=1)
    bank_id: str | None = None


class MemoryReflectResponse(BaseModel):
    bank_id: str
    query: str
    reflection: str
    source: str = "hindsight"


class MemoryRetainRequest(BaseModel):
    content: str = Field(..., min_length=1)
    bank_id: str | None = None
    context: str = "incident_console"
    tags: list[str] = Field(default_factory=list)


class MemoryRetainResponse(BaseModel):
    status: str
    bank_id: str
    detail: str


class MemoryStatusResponse(BaseModel):
    enabled: bool
    connected: bool
    base_url: str
    bank_id: str
    api_key_set: bool
    sdk_available: bool
    message: str
