from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app import __version__
from app.core.config import get_settings
from app.core.errors import register_error_handlers
from app.core.logging import configure_logging
from app.core.security import SecurityHeadersMiddleware
from app.routers import (
    access,
    admin,
    aid,
    alerts,
    analytics,
    clinics,
    consents,
    dental,
    documents,
    donors,
    doses,
    duplicates,
    extractions,
    followups,
    health,
    me,
    pharmacist,
    prescriptions,
    profiles,
    queue,
    share,
    student,
    timeline,
    vitals,
)
from app.workers.scheduler import build_scheduler

API_PREFIX = "/api/v1"


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    scheduler = build_scheduler()
    if scheduler is not None:
        scheduler.start()
    try:
        yield
    finally:
        if scheduler is not None:
            scheduler.shutdown(wait=False)


def create_app() -> FastAPI:
    configure_logging()
    settings = get_settings()
    production = settings.app_env == "production"
    application = FastAPI(
        title=f"{settings.app_name} API",
        version=__version__,
        lifespan=lifespan,
        docs_url=None if production else "/docs",
        redoc_url=None if production else "/redoc",
        openapi_url=None if production else "/openapi.json",
    )
    application.add_middleware(SecurityHeadersMiddleware)
    application.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=False,
        allow_methods=["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type"],
        max_age=600,
    )
    register_error_handlers(application)
    application.include_router(health.router, prefix=API_PREFIX)
    application.include_router(me.router, prefix=API_PREFIX)
    application.include_router(profiles.router, prefix=API_PREFIX)
    application.include_router(consents.router, prefix=API_PREFIX)
    application.include_router(extractions.router, prefix=API_PREFIX)
    application.include_router(documents.router, prefix=API_PREFIX)
    application.include_router(prescriptions.router, prefix=API_PREFIX)
    application.include_router(doses.router, prefix=API_PREFIX)
    application.include_router(duplicates.router, prefix=API_PREFIX)
    application.include_router(followups.router, prefix=API_PREFIX)
    application.include_router(access.router, prefix=API_PREFIX)
    application.include_router(vitals.router, prefix=API_PREFIX)
    application.include_router(analytics.router, prefix=API_PREFIX)
    application.include_router(timeline.router, prefix=API_PREFIX)
    application.include_router(share.router, prefix=API_PREFIX)
    application.include_router(clinics.router, prefix=API_PREFIX)
    application.include_router(queue.router, prefix=API_PREFIX)
    application.include_router(dental.router, prefix=API_PREFIX)
    application.include_router(pharmacist.router, prefix=API_PREFIX)
    application.include_router(alerts.router, prefix=API_PREFIX)
    application.include_router(donors.router, prefix=API_PREFIX)
    application.include_router(aid.router, prefix=API_PREFIX)
    application.include_router(admin.router, prefix=API_PREFIX)
    application.include_router(student.router, prefix=API_PREFIX)
    return application


app = create_app()
