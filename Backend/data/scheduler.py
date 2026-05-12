"""
NEXUS Background Scheduler
Runs automated data pipeline jobs in the background.
Uses APScheduler for reliable job scheduling.
"""
from apscheduler.schedulers.background import BackgroundScheduler
from apscheduler.triggers.interval import IntervalTrigger
from apscheduler.events import EVENT_JOB_ERROR, EVENT_JOB_EXECUTED
from datetime import datetime
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("nexus.scheduler")

_scheduler = None


def job_listener(event):
    """Log job execution results."""
    if event.exception:
        logger.error(f"Job {event.job_id} failed: {event.exception}")
    else:
        logger.info(f"Job {event.job_id} completed successfully")


def run_price_fetch():
    """Fetch latest crypto prices from CoinGecko."""
    try:
        from data.fetch_prices import fetch_and_store
        result = fetch_and_store()
        logger.info(f"Price fetch: {result}")
    except Exception as e:
        logger.error(f"Price fetch error: {e}")


def run_news_fetch():
    """Fetch latest crypto news."""
    try:
        from data.fetch_news import fetch_news
        result = fetch_news()
        logger.info(f"News fetch: {result}")
    except Exception as e:
        logger.error(f"News fetch error: {e}")


def run_sentiment_processing():
    """Process unanalyzed news articles with FinBERT sentiment model."""
    try:
        from ai.sentiment import (
            process_unanalyzed_articles,
            is_model_loaded,
            load_finbert,
        )
        from database import SessionLocal

        if not is_model_loaded():
            logger.info("Sentiment model not loaded — attempting load...")
            if not load_finbert():
                logger.warning("Could not load FinBERT — skipping this cycle")
                return

        db = SessionLocal()
        try:
            result = process_unanalyzed_articles(db)
            if result["processed"] > 0:
                logger.info(
                    f"Sentiment: processed {result['processed']} articles, "
                    f"{result['errors']} errors"
                )
        finally:
            db.close()

    except Exception as e:
        logger.error(f"Sentiment processing error: {e}")


def run_anomaly_detection():
    """Run Isolation Forest anomaly detection on latest prices."""
    try:
        from ai.anomaly import run_detection_all_coins
        from database import SessionLocal
        db = SessionLocal()
        try:
            result = run_detection_all_coins(db)
            logger.info(f"Anomaly detection: {result}")

            # Notify users of high/critical anomalies
            if isinstance(result, dict) and result.get("alerts"):
                from services.notification_service import create_anomaly_notification
                from models.user import User
                users = db.query(User).filter(User.is_active == True).all()
                for alert in result["alerts"]:
                    sev = alert.get("severity", "").lower()
                    if sev in ("critical", "high"):
                        for user in users:
                            try:
                                create_anomaly_notification(
                                    db       = db,
                                    user_id  = user.id,
                                    coin     = alert.get("coin", ""),
                                    severity = sev,
                                    score    = alert.get("score", 0.0),
                                    details  = alert.get("details", ""),
                                )
                            except Exception:
                                pass
        finally:
            db.close()
    except ImportError:
        logger.info("Anomaly AI not yet implemented — skipping")
    except Exception as e:
        logger.error(f"Anomaly detection error: {e}")


def run_notification_cleanup():
    """Delete old read notifications."""
    try:
        from services.notification_service import delete_old_notifications
        from database import SessionLocal
        db = SessionLocal()
        try:
            deleted = delete_old_notifications(db, days=30)
            logger.info(f"Notification cleanup: deleted {deleted} old notifications")
        finally:
            db.close()
    except Exception as e:
        logger.error(f"Notification cleanup error: {e}")


def run_signals_generation():
    """Generate AI fusion signals for all 10 coins."""
    try:
        from ai.signals import generate_all_signals
        from database import SessionLocal
        db = SessionLocal()
        try:
            result = generate_all_signals(db)
            logger.info(
                f"Signals: {result['strong_count']} STRONG, "
                f"{result['mod_count']} MODERATE"
            )
        finally:
            db.close()
    except Exception as e:
        logger.error(f"Signals generation error: {e}")


def run_model_retrain():
    """Retrain Isolation Forest models weekly on fresh data."""
    try:
        from ai.anomaly import train_all_models
        from database import SessionLocal
        db = SessionLocal()
        try:
            result = train_all_models(db)
            logger.info(f"Model retrain: {result}")
        finally:
            db.close()
    except Exception as e:
        logger.error(f"Model retrain error: {e}")


def run_forecast_update():
    """Update Prophet forecasts for all coins weekly."""
    try:
        from ai.forecast import train_all_models
        from database import SessionLocal
        db = SessionLocal()
        try:
            result = train_all_models(db)
            logger.info(
                f"Forecast update: {result['trained']} trained, "
                f"{result['errors']} errors"
            )
        finally:
            db.close()
    except Exception as e:
        logger.error(f"Forecast update error: {e}")


def run_portfolio_refresh():
    """Refresh coin-level sentiment cache for AI Signals / portfolio scoring."""
    try:
        from ai.sentiment import get_sentiment_scores, is_model_loaded
        from database import SessionLocal

        if not is_model_loaded():
            return

        db = SessionLocal()
        try:
            scores = get_sentiment_scores(db)
            # Build a quick lookup dict and store on app state via a module-level cache
            from data import sentiment_cache
            sentiment_cache.update({s["coin"]: s for s in scores})
            logger.info(
                f"Portfolio refresh: cached sentiment for "
                f"{len(scores)} coins"
            )
        finally:
            db.close()

    except Exception as e:
        logger.error(f"Portfolio refresh error: {e}")


def run_cleanup():
    """Clean up expired verification codes and old data."""
    try:
        from database import SessionLocal
        from repositories.verification_repo import cleanup_expired
        db = SessionLocal()
        try:
            deleted = cleanup_expired(db)
            logger.info(f"Cleanup: deleted {deleted} expired verification codes")
        finally:
            db.close()
    except Exception as e:
        logger.error(f"Cleanup error: {e}")


def start_scheduler() -> BackgroundScheduler:
    """
    Start the background scheduler with all jobs.
    Returns the scheduler instance.
    """
    global _scheduler

    if _scheduler and _scheduler.running:
        logger.info("Scheduler already running")
        return _scheduler

    scheduler = BackgroundScheduler(timezone="UTC")

    scheduler.add_listener(job_listener, EVENT_JOB_ERROR | EVENT_JOB_EXECUTED)

    # Job 1: Fetch prices every 15 minutes
    scheduler.add_job(
        func             = run_price_fetch,
        trigger          = IntervalTrigger(minutes=15),
        id               = "price_fetch",
        name             = "Fetch Crypto Prices",
        replace_existing = True,
        max_instances    = 1,
    )

    # Job 2: Fetch news every 30 minutes
    scheduler.add_job(
        func             = run_news_fetch,
        trigger          = IntervalTrigger(minutes=30),
        id               = "news_fetch",
        name             = "Fetch Crypto News",
        replace_existing = True,
        max_instances    = 1,
    )

    # Job 3: Process sentiment every 20 minutes
    scheduler.add_job(
        func             = run_sentiment_processing,
        trigger          = IntervalTrigger(minutes=20),
        id               = "sentiment_processing",
        name             = "Process News Sentiment",
        replace_existing = True,
        max_instances    = 1,
    )

    # Job 4: Anomaly detection every 15 minutes
    scheduler.add_job(
        func             = run_anomaly_detection,
        trigger          = IntervalTrigger(minutes=15),
        id               = "anomaly_detection",
        name             = "Run Anomaly Detection",
        replace_existing = True,
        max_instances    = 1,
    )

    # Job 9: Generate AI signals every 15 minutes
    scheduler.add_job(
        func             = run_signals_generation,
        trigger          = "interval",
        minutes          = 15,
        id               = "signals_generation",
        name             = "AI Signals Generation",
        replace_existing = True,
        max_instances    = 1,
    )

    # Job 5: Cleanup expired codes every hour
    scheduler.add_job(
        func             = run_cleanup,
        trigger          = IntervalTrigger(hours=1),
        id               = "cleanup",
        name             = "Cleanup Expired Data",
        replace_existing = True,
        max_instances    = 1,
    )

    # Job 6: Retrain Isolation Forest models weekly
    scheduler.add_job(
        func             = run_model_retrain,
        trigger          = IntervalTrigger(weeks=1),
        id               = "model_retrain",
        name             = "Retrain AI Models",
        replace_existing = True,
        max_instances    = 1,
    )

    # Job 7: Refresh coin-level sentiment cache every 20 minutes (after sentiment job)
    scheduler.add_job(
        func             = run_portfolio_refresh,
        trigger          = IntervalTrigger(minutes=20),
        id               = "portfolio_refresh",
        name             = "Refresh Sentiment Cache",
        replace_existing = True,
        max_instances    = 1,
    )

    # Job 8: Update Prophet forecasts every Sunday at 3am UTC
    scheduler.add_job(
        func             = run_forecast_update,
        trigger          = "cron",
        day_of_week      = "sun",
        hour             = 3,
        minute           = 0,
        id               = "forecast_update",
        name             = "Weekly Forecast Update",
        replace_existing = True,
        max_instances    = 1,
    )

    # Job 10: Clean up old notifications daily at 3am UTC
    scheduler.add_job(
        func             = run_notification_cleanup,
        trigger          = "cron",
        hour             = 3,
        minute           = 0,
        id               = "notification_cleanup",
        name             = "Notification Cleanup",
        replace_existing = True,
        max_instances    = 1,
    )

    scheduler.start()
    _scheduler = scheduler

    logger.info("Scheduler started with 10 jobs:")
    for job in scheduler.get_jobs():
        logger.info(f"  - {job.name} (id: {job.id})")

    return scheduler


def stop_scheduler():
    """Stop the background scheduler."""
    global _scheduler
    if _scheduler and _scheduler.running:
        _scheduler.shutdown(wait=False)
        logger.info("Scheduler stopped")


def get_scheduler_status() -> dict:
    """
    Get current scheduler status.
    Used by admin panel system page.
    """
    global _scheduler

    if not _scheduler or not _scheduler.running:
        return {"running": False, "jobs": []}

    jobs = []
    for job in _scheduler.get_jobs():
        next_run = job.next_run_time
        jobs.append({
            "id":       job.id,
            "name":     job.name,
            "next_run": next_run.isoformat() if next_run else None,
        })

    return {"running": True, "jobs": jobs}


def trigger_job(job_id: str) -> dict:
    """
    Manually trigger a specific job.
    Used by admin panel quick actions.
    """
    global _scheduler

    if not _scheduler or not _scheduler.running:
        return {"success": False, "message": "Scheduler not running"}

    try:
        _scheduler.get_job(job_id).modify(next_run_time=datetime.utcnow())
        return {"success": True, "message": f"Job {job_id} triggered"}
    except Exception as e:
        return {"success": False, "message": str(e)}
