from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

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
    caregiver_alert_delay_minutes: int | None = Field(default=None, ge=5, le=1440)


class MeResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    email: str | None = None
    role: str
    language: LanguageCode
    theme: ThemeCode
    status: str
    age_confirmed_at: datetime | None
    caregiver_alert_delay_minutes: int = 60


class PushTokenRequest(BaseModel):
    token: str = Field(min_length=10, max_length=255)
    platform: Literal["ios", "android"]


class PushTokenResponse(BaseModel):
    registered: bool
