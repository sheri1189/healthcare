from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import Field, SecretStr, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

APP_NAME = "Shifora"

ENV_FILE = Path(__file__).resolve().parents[2] / ".env"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=ENV_FILE,
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    app_name: str = APP_NAME
    database_url: str = ""
    supabase_url: str = ""
    supabase_secret_key: SecretStr = SecretStr("")
    supabase_storage_bucket: str = "documents"
    gemini_api_key: SecretStr = SecretStr("")
    gemini_model: str = ""
    gemini_tier: Literal["free", "paid"] = "free"
    ai_daily_cap_per_user: int = 10
    ai_provider: Literal["gemini", "mock"] = "gemini"
    ai_max_attempts: int = 5
    caregiver_alert_delay_minutes: int = 60
    blur_threshold: float = Field(default=100.0, ge=0)
    workers_enabled: bool = True
    push_enabled: bool = True
    realtime_enabled: bool = True
    donor_interval_days: int = Field(default=90, ge=1)
    app_env: Literal["development", "production"] = "development"
    cors_allowed_origins: str = "http://localhost:3001,http://127.0.0.1:3001"

    @property
    def cors_origins(self) -> list[str]:
        origins = [item.strip().rstrip("/") for item in self.cors_allowed_origins.split(",")]
        return [origin for origin in origins if origin and origin != "*"]

    @field_validator("database_url")
    @classmethod
    def normalize_database_url(cls, value: str) -> str:
        value = value.strip()
        for prefix in ("postgresql://", "postgres://"):
            if value.startswith(prefix):
                return "postgresql+asyncpg://" + value[len(prefix) :]
        return value

    @field_validator("supabase_url")
    @classmethod
    def strip_supabase_url(cls, value: str) -> str:
        return value.strip().rstrip("/")


@lru_cache
def get_settings() -> Settings:
    return Settings()
