from datetime import datetime
from typing import Annotated, Literal
from uuid import UUID

from pydantic import BaseModel, Field, StringConstraints


class AccessCreate(BaseModel):
    expires_in_days: Annotated[int | None, Field(ge=1, le=365)] = None
    scope: Literal["view", "manage"] = "view"


class AccessInvite(BaseModel):
    id: UUID
    code: str
    scope: str = "view"
    invite_expires_at: datetime
    expires_at: datetime | None


class AccessResponse(BaseModel):
    id: UUID
    accepted: bool
    scope: str
    created_at: datetime
    invite_expires_at: datetime | None
    expires_at: datetime | None


class AccessAccept(BaseModel):
    code: Annotated[str, StringConstraints(strip_whitespace=True, min_length=6, max_length=32)]


class SharedProfile(BaseModel):
    access_id: UUID
    profile_id: UUID
    name: str
    relation: str
    scope: str
    expires_at: datetime | None


class CaregiverAlertResponse(BaseModel):
    id: UUID
    profile_id: UUID
    profile_name: str
    medicine_name: str
    due_at: datetime
    kind: Literal["missed", "not_synced"]
    resolved: bool
    seen: bool
    created_at: datetime
