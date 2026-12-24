from datetime import datetime
from uuid import UUID

from pydantic import BaseModel

from app.ai.types import ExtractionResult


class ExtractionResponse(BaseModel):
    id: UUID
    document_id: UUID
    status: str
    cached: bool
    provider: str
    result: ExtractionResult | None
    error: str | None
    created_at: datetime


class SampleResponse(BaseModel):
    id: str
    title: str
    description: str


class SampleDocumentRequest(BaseModel):
    profile_id: UUID
    sample_id: str
