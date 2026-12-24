from datetime import date, datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel

FollowupAnswer = Literal["better", "same", "worse"]


class FollowupResponse(BaseModel):
    id: UUID
    profile_id: UUID
    prescription_id: UUID
    day_number: int
    due_on: date
    due: bool
    answer: str | None
    answered_at: datetime | None
    medicine_names: list[str]
    contact_doctor: bool


class FollowupAnswerRequest(BaseModel):
    answer: FollowupAnswer
