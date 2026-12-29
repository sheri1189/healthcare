from datetime import date, datetime
from typing import Annotated, Any, Literal, Self
from uuid import UUID

from pydantic import (
    AliasChoices,
    BaseModel,
    ConfigDict,
    Field,
    StringConstraints,
    field_validator,
    model_validator,
)

from app.schemas.medicine import Frequency, MedicineName, Strength, Timing

ReviewDecision = Literal["approve", "correct", "unreadable"]
Note = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=2000)]


class QueueItemFields(BaseModel):
    id: UUID
    name: str
    strength: str | None
    frequency: Frequency
    interval_hours: int | None
    weekday: int | None
    timing: Timing | None
    duration_days: int | None
    quantity: int | None
    confirmed_at: datetime | None


class PharmacistQueueEntry(BaseModel):
    id: UUID
    prescription_id: UUID
    document_id: UUID | None
    document_image_url: str | None
    image_url: str | None
    is_sample: bool
    review_requested_at: datetime
    claimed: bool = False
    claimed_by_me: bool = False
    claimed_at: datetime | None = None
    items: list[QueueItemFields]


class ReviewChange(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    item_id: UUID = Field(validation_alias=AliasChoices("item_id", "id"))
    name: MedicineName | None = None
    strength: Strength | None = None
    frequency: Frequency | None = None
    timing: Timing | None = None
    duration_days: int | None = Field(default=None, ge=1, le=365)

    @model_validator(mode="after")
    def check_required_fields_not_null(self) -> Self:
        if "name" in self.model_fields_set and self.name is None:
            raise ValueError("name cannot be empty")
        if "frequency" in self.model_fields_set and self.frequency is None:
            raise ValueError("frequency cannot be empty")
        return self


class PharmacistReviewCreate(BaseModel):
    prescription_id: UUID
    decision: ReviewDecision
    changes: list[ReviewChange] = Field(default_factory=list, max_length=10)
    items: list[ReviewChange] | None = Field(default=None, max_length=10)
    note: Note | None = None

    @field_validator("changes", mode="before")
    @classmethod
    def unwrap_changes(cls, value: Any) -> Any:
        if isinstance(value, dict):
            return value.get("items", [])
        return value

    @model_validator(mode="after")
    def fill_changes_from_items(self) -> Self:
        if not self.changes and self.items:
            self.changes = self.items
        return self


class PharmacistReviewResponse(BaseModel):
    id: UUID
    prescription_id: UUID
    decision: ReviewDecision
    changes: list[dict[str, Any]]
    note: str | None
    reviewed_at: datetime


class PharmacistHistoryEntry(BaseModel):
    id: UUID
    prescription_id: UUID
    decision: ReviewDecision
    changes: list[dict[str, Any]]
    note: str | None
    reviewed_at: datetime
    document_id: UUID | None
    document_image_url: str | None
    image_url: str | None
    is_sample: bool
    review_requested_at: datetime | None
    items: list[QueueItemFields]


class ReviewsPerDay(BaseModel):
    date: date
    count: int


class PharmacistAnalytics(BaseModel):
    queue_size: int
    oldest_waiting_minutes: float | None
    verified_today: int
    reviews_per_day: list[ReviewsPerDay]
