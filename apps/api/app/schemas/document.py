from datetime import date, datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict

DocumentType = Literal["prescription", "lab", "radiograph", "other"]


class DocumentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    profile_id: UUID
    type: DocumentType
    mime: str
    size: int
    taken_on: date | None
    is_sample: bool
    created_at: datetime


class DocumentDetail(DocumentResponse):
    url: str
    url_expires_in: int
