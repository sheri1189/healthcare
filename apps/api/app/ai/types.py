from typing import Annotated, Literal

from pydantic import BaseModel, BeforeValidator, Field


def _blank_to_none(value: object) -> object:
    if isinstance(value, str):
        stripped = value.strip()
        return stripped or None
    return value


OptionalText = Annotated[
    Annotated[str, Field(max_length=200)] | None, BeforeValidator(_blank_to_none)
]
Confidence = Literal["low", "medium", "high"]
DocumentKind = Literal["prescription", "lab_report", "unknown"]


class ExtractedItem(BaseModel):
    raw_text: str = Field(max_length=400)
    name: OptionalText = None
    strength: OptionalText = None
    frequency: OptionalText = None
    timing: OptionalText = None
    duration_days: Annotated[int | None, Field(ge=1, le=365)] = None
    confidence: Confidence = "low"


class ExtractionResult(BaseModel):
    document_type: DocumentKind
    items: list[ExtractedItem] = Field(default_factory=list, max_length=30)
    unreadable_parts: list[Annotated[str, Field(max_length=200)]] = Field(
        default_factory=list, max_length=30
    )
