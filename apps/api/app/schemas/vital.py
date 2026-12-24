from datetime import UTC, datetime, timedelta
from typing import Literal, Self
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, model_validator

VitalType = Literal["blood_pressure", "sugar", "weight"]

SYSTOLIC_RANGE = (50.0, 300.0)
DIASTOLIC_RANGE = (30.0, 200.0)
SUGAR_RANGE = (20.0, 800.0)
WEIGHT_RANGE = (1.0, 400.0)
FUTURE_TOLERANCE = timedelta(minutes=5)


class VitalCreate(BaseModel):
    profile_id: UUID
    type: VitalType
    value_1: float = Field(gt=0, allow_inf_nan=False)
    value_2: float | None = Field(default=None, gt=0, allow_inf_nan=False)
    measured_at: datetime | None = None

    @model_validator(mode="after")
    def check_values(self) -> Self:
        if self.type == "blood_pressure":
            if self.value_2 is None:
                raise ValueError("diastolic value is required")
            if not SYSTOLIC_RANGE[0] <= self.value_1 <= SYSTOLIC_RANGE[1]:
                raise ValueError("systolic value is out of range")
            if not DIASTOLIC_RANGE[0] <= self.value_2 <= DIASTOLIC_RANGE[1]:
                raise ValueError("diastolic value is out of range")
            if self.value_2 >= self.value_1:
                raise ValueError("systolic must be higher than diastolic")
        else:
            if self.value_2 is not None:
                raise ValueError("value_2 is only for blood pressure")
            low, high = SUGAR_RANGE if self.type == "sugar" else WEIGHT_RANGE
            if not low <= self.value_1 <= high:
                raise ValueError("value is out of range")
        if self.measured_at is not None:
            moment = (
                self.measured_at.replace(tzinfo=UTC)
                if self.measured_at.tzinfo is None
                else self.measured_at
            )
            if moment > datetime.now(UTC) + FUTURE_TOLERANCE:
                raise ValueError("measured_at cannot be in the future")
        return self


class VitalResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    profile_id: UUID
    type: VitalType
    value_1: float
    value_2: float | None
    unit: str
    measured_at: datetime
