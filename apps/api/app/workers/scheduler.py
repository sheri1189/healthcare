import logging

from apscheduler.schedulers.asyncio import AsyncIOScheduler

from app.ai.factory import get_extractor
from app.core.config import get_settings
from app.core.db import get_sessionmaker
from app.services.caregiver_alerts import now_utc, scan_missed_doses
from app.services.recalls import scan_due_recalls
from app.services.storage import get_file_store
from app.workers.runner import process_due_jobs

logger = logging.getLogger("shifora.scheduler")

JOB_INTERVAL_SECONDS = 5
ALERT_INTERVAL_SECONDS = 60


async def _tick() -> None:
    try:
        await process_due_jobs(get_sessionmaker(), get_extractor, get_file_store())
    except Exception:
        logger.warning("job tick failed")


async def _alert_tick() -> None:
    try:
        async with get_sessionmaker()() as session:
            await scan_missed_doses(
                session, now_utc(), get_settings().caregiver_alert_delay_minutes
            )
            await scan_due_recalls(session, now_utc())
    except Exception:
        logger.warning("alert scan failed")


def build_scheduler() -> AsyncIOScheduler | None:
    if not get_settings().workers_enabled:
        return None
    scheduler = AsyncIOScheduler()
    scheduler.add_job(_tick, "interval", seconds=JOB_INTERVAL_SECONDS, max_instances=1)
    scheduler.add_job(_alert_tick, "interval", seconds=ALERT_INTERVAL_SECONDS, max_instances=1)
    return scheduler
