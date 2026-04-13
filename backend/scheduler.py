import logging
from apscheduler.schedulers.background import BackgroundScheduler
from apscheduler.triggers.cron import CronTrigger

logger = logging.getLogger(__name__)
_scheduler: BackgroundScheduler = None  # type: ignore


def setup_scheduler() -> BackgroundScheduler:
    global _scheduler

    def hourly_notifications():
        logger.info("[Scheduler] Hourly notification check starting...")
        try:
            from backend.database import action_items_db
            from backend.notifications import check_and_send_notifications

            items = action_items_db.get_all()
            check_and_send_notifications(items)
        except Exception as exc:
            logger.error("[Scheduler] Notification job failed: %s", exc)

    def nightly_compaction():
        logger.info("[Scheduler] Nightly FAISS compaction starting...")
        try:
            from backend.database import meetings_db, action_items_db

            meetings_db.compact()
            action_items_db.compact()
            logger.info("[Scheduler] Compaction complete.")
        except Exception as exc:
            logger.error("[Scheduler] Compaction job failed: %s", exc)

    _scheduler = BackgroundScheduler(daemon=True)
    _scheduler.add_job(
        hourly_notifications,
        CronTrigger(minute=0),
        id="hourly_notifications",
        replace_existing=True,
    )
    _scheduler.add_job(
        nightly_compaction,
        CronTrigger(hour=2, minute=0),
        id="nightly_compaction",
        replace_existing=True,
    )
    _scheduler.start()
    logger.info("[Scheduler] Started — hourly notifications + nightly compaction registered.")
    return _scheduler


def shutdown_scheduler():
    global _scheduler
    if _scheduler and _scheduler.running:
        _scheduler.shutdown(wait=False)
