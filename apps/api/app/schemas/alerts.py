from datetime import date, datetime
from typing import Annotated, Literal, Self
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator

from app.schemas.common import HttpUrl, PastDate

Product = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]
Batch = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
City = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)]
Manufacturer = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)
]
Reason = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=2000)]
Note = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=2000)]
PhotoPath = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=500)]
ReportStatus = Literal["open", "reviewing", "resolved", "dismissed"]


class DrugAlertResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    product: str
    batch: str
    manufacturer: str | None
    reason: str
    source_url: str
    alert_date: date
    created_at: datetime


class AlertReportCreate(BaseModel):
    product: Product
    batch: Batch
    city: City
    note: Note | None = None
    photo_path: PhotoPath | None = None


class AlertReportResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    user_id: UUID
    product: str
    batch: str
    city: str
    note: str | None
    photo_path: str | None
    status: ReportStatus
    created_at: datetime


class AlertImportRow(BaseModel):
    product: Product
    batch: Batch
    manufacturer: Manufacturer | None = None
    reason: Reason
    source_url: HttpUrl
    alert_date: PastDate


class AlertImportRequest(BaseModel):
    rows: list[AlertImportRow] = Field(default_factory=list, max_length=1000)
    csv: str | None = Field(default=None, max_length=1000000)

    @model_validator(mode="after")
    def require_rows_or_csv(self) -> Self:
        if not self.rows and not (self.csv and self.csv.strip()):
            raise ValueError("provide rows or csv")
        return self


class AlertImportResponse(BaseModel):
    imported: int


class AlertReportUpdate(BaseModel):
    status: ReportStatus
