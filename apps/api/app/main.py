from fastapi import FastAPI

from app import __version__
from app.core.config import get_settings
from app.core.errors import register_error_handlers
from app.core.logging import configure_logging
from app.routers import health, me

API_PREFIX = "/api/v1"


def create_app() -> FastAPI:
    configure_logging()
    settings = get_settings()
    application = FastAPI(title=f"{settings.app_name} API", version=__version__)
    register_error_handlers(application)
    application.include_router(health.router, prefix=API_PREFIX)
    application.include_router(me.router, prefix=API_PREFIX)
    return application


app = create_app()
