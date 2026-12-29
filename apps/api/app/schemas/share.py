from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field


class ShareLinkCreate(BaseModel):
    profile_id: UUID
    scope: Literal["view", "manage"] = "view"
    expires_in_hours: int = Field(default=24, ge=1, le=168)


class ShareLinkCreated(BaseModel):
    id: UUID
    profile_id: UUID
    scope: str
    token: str
    expires_at: datetime


class SharedMedicine(BaseModel):
    name: str
    strength: str | None
    frequency: str
    timing: str | None


class SharedProfileSummary(BaseModel):
    name: str
    relation: str
    blood_group: str | None
    allergies: list[str]
    conditions: list[str]
    medicines: list[SharedMedicine]
    expires_at: datetime
