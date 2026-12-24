from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict

LanguageCode = Literal["en", "de", "ar", "fr", "es", "tr"]
ThemeCode = Literal["system", "light", "dark"]


class OnboardRequest(BaseModel):
    age_confirmed: Literal[True]
    role: Literal["patient"] = "patient"
    language: LanguageCode = "en"
    theme: ThemeCode = "system"


class MeUpdate(BaseModel):
    language: LanguageCode | None = None
    theme: ThemeCode | None = None


class MeResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    email: str | None = None
    role: str
    language: LanguageCode
    theme: ThemeCode
    status: str
    age_confirmed_at: datetime | None
