from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel

TimelineKind = Literal["document", "vital", "medicine"]


class TimelineEvent(BaseModel):
    kind: TimelineKind
    id: UUID
    occurred_at: datetime
    title: str
    detail: str | None
    ref_id: UUID | None
