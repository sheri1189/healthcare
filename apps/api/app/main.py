from fastapi import FastAPI

from app import __version__
from app.core.config import get_settings
from app.core.errors import register_error_handlers
from app.core.logging import configure_logging
from app.routers import (
    analytics,
    consents,
    documents,
    doses,
    health,
    me,
    prescriptions,
    profiles,
    timeline,
    vitals,
)

API_PREFIX = "/api/v1"


def create_app() -> FastAPI:
    configure_logging()
    settings = get_settings()
    application = FastAPI(title=f"{settings.app_name} API", version=__version__)
    register_error_handlers(application)
    application.include_router(health.router, prefix=API_PREFIX)
    application.include_router(me.router, prefix=API_PREFIX)
    application.include_router(profiles.router, prefix=API_PREFIX)
    application.include_router(consents.router, prefix=API_PREFIX)
    application.include_router(documents.router, prefix=API_PREFIX)
    application.include_router(prescriptions.router, prefix=API_PREFIX)
    application.include_router(doses.router, prefix=API_PREFIX)
    application.include_router(vitals.router, prefix=API_PREFIX)
    application.include_router(analytics.router, prefix=API_PREFIX)
    application.include_router(timeline.router, prefix=API_PREFIX)
    return application


app = create_app()
