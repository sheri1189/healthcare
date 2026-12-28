from typing import Annotated
from uuid import UUID

from pydantic import BaseModel, Field, StringConstraints

Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]


class DuplicateCheckRequest(BaseModel):
    profile_id: UUID
    names: list[Name] = Field(default_factory=list, max_length=20)


class DuplicateAlert(BaseModel):
    salt: str
    names: list[str]


class DuplicateCheckResponse(BaseModel):
    alerts: list[DuplicateAlert]
    data_source: str
    unknown_names: list[str] = Field(default_factory=list)
    message: str = (
        "These medicines may contain the same salt. Please confirm with a pharmacist "
        "before taking them together."
    )
