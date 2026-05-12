"""
NEXUS Logging Configuration
Sets up structured logging for all backend services.
Logs are written to logs/nexus.log with daily rotation.
"""
import logging
import logging.handlers
import os
from datetime import datetime


def setup_logging(log_level: str = "INFO") -> None:
    """
    Configure application-wide logging.
    Creates logs/ directory if not exists.
    Rotates log file daily, keeps 7 days.
    """
    # Create logs directory
    logs_dir = os.path.join(
        os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
        "logs"
    )
    os.makedirs(logs_dir, exist_ok=True)

    log_file = os.path.join(logs_dir, "nexus.log")

    # Log format
    fmt = logging.Formatter(
        fmt     = "%(asctime)s | %(levelname)-8s | %(name)-20s | %(message)s",
        datefmt = "%Y-%m-%d %H:%M:%S"
    )

    # Root logger
    root_logger = logging.getLogger()
    root_logger.setLevel(getattr(logging, log_level.upper(), logging.INFO))

    # Console handler
    console_handler = logging.StreamHandler()
    console_handler.setFormatter(fmt)
    console_handler.setLevel(logging.INFO)

    # File handler with daily rotation
    file_handler = logging.handlers.TimedRotatingFileHandler(
        filename    = log_file,
        when        = "midnight",
        interval    = 1,
        backupCount = 7,
        encoding    = "utf-8",
    )
    file_handler.setFormatter(fmt)
    file_handler.setLevel(logging.DEBUG)

    # Remove existing handlers
    root_logger.handlers.clear()
    root_logger.addHandler(console_handler)
    root_logger.addHandler(file_handler)

    # Silence noisy third-party loggers
    logging.getLogger("uvicorn.access").setLevel(logging.WARNING)
    logging.getLogger("apscheduler").setLevel(logging.WARNING)
    logging.getLogger("sqlalchemy.engine").setLevel(logging.WARNING)

    logging.info(f"Logging initialized. Level: {log_level}. File: {log_file}")


def get_logger(name: str) -> logging.Logger:
    """Get a named logger for a module."""
    return logging.getLogger(f"nexus.{name}")
