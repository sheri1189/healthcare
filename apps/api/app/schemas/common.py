from datetime import date
from typing import Annotated
from urllib.parse import urlparse

from pydantic import AfterValidator, BaseModel, StringConstraints

from app.services.dosing import karachi_today


class Page[T](BaseModel):
    items: list[T]
    total: int
    page: int
    limit: int


def _http_url(value: str) -> str:
    parsed = urlparse(value)
    if parsed.scheme not in ("http", "https") or not parsed.netloc:
        raise ValueError("source_url must be an http or https URL")
    return value


def _not_future(value: date) -> date:
    if value > karachi_today():
        raise ValueError("date must not be in the future")
    return value


HttpUrl = Annotated[
    str,
    StringConstraints(strip_whitespace=True, min_length=1, max_length=500),
    AfterValidator(_http_url),
]
PastDate = Annotated[date, AfterValidator(_not_future)]
