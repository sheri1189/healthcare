from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict

ConsentType = Literal[
    "terms",
    "privacy",
    "upload_documents",
    "share_record",
    "caregiver_alerts",
    "ai_extraction",
    "clinician_alerts",
    "student_matching",
]


class ConsentCreate(BaseModel):
    type: ConsentType
    profile_id: UUID | None = None


class ConsentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    type: ConsentType
    version: str
    profile_id: UUID | None
    granted_at: datetime
    revoked_at: datetime | None
