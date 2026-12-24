from typing import Literal

from pydantic import BaseModel

ProbeStatus = Literal["ok", "unavailable", "not_configured"]


class HealthResponse(BaseModel):
    status: Literal["ok", "degraded"]
    app: str
    version: str
    database: ProbeStatus
    supabase: ProbeStatus
