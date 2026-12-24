from datetime import UTC, date, datetime
from typing import Annotated, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, field_validator

Relation = Literal["self", "spouse", "child", "parent", "sibling", "other"]
CreatableRelation = Literal["spouse", "child", "parent", "sibling", "other"]
Sex = Literal["female", "male", "other"]
BloodGroup = Literal["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"]

Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
Tag = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)]
Phone = Annotated[str, StringConstraints(strip_whitespace=True, min_length=5, max_length=24)]


class EmergencyContact(BaseModel):
    name: Name
    phone: Phone


def _check_birth_date(value: date | None) -> date | None:
    if value is not None and value > datetime.now(UTC).date():
        raise ValueError("birth_date cannot be in the future")
    return value


def _dedupe(values: list[str]) -> list[str]:
    seen: set[str] = set()
    result: list[str] = []
    for value in values:
        key = value.casefold()
        if key not in seen:
            seen.add(key)
            result.append(value)
    return result


class ProfileCreate(BaseModel):
    name: Name
    relation: CreatableRelation
    birth_date: date | None = None
    sex: Sex | None = None
    blood_group: BloodGroup | None = None
    allergies: list[Tag] = Field(default_factory=list, max_length=20)
    conditions: list[Tag] = Field(default_factory=list, max_length=20)
    emergency_contacts: list[EmergencyContact] = Field(default_factory=list, max_length=5)

    _birth = field_validator("birth_date")(_check_birth_date)

    @field_validator("allergies", "conditions")
    @classmethod
    def unique(cls, value: list[str]) -> list[str]:
        return _dedupe(value)


class ProfileUpdate(BaseModel):
    name: Name | None = None
    relation: CreatableRelation | None = None
    birth_date: date | None = None
    sex: Sex | None = None
    blood_group: BloodGroup | None = None
    allergies: list[Tag] | None = Field(default=None, max_length=20)
    conditions: list[Tag] | None = Field(default=None, max_length=20)
    emergency_contacts: list[EmergencyContact] | None = Field(default=None, max_length=5)

    _birth = field_validator("birth_date")(_check_birth_date)

    @field_validator("allergies", "conditions")
    @classmethod
    def unique(cls, value: list[str] | None) -> list[str] | None:
        return None if value is None else _dedupe(value)


class ProfileResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    name: str
    relation: Relation
    birth_date: date | None
    sex: Sex | None
    blood_group: BloodGroup | None
    allergies: list[str]
    conditions: list[str]
    emergency_contacts: list[EmergencyContact]
    created_at: datetime
    updated_at: datetime
