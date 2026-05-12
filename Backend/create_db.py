"""
NEXUS Database Setup Script
Run this once to create all database tables.

Usage:
    cd Backend
    python create_db.py
"""
import sys
import os

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from database import engine, Base

# Import ALL models so SQLAlchemy knows about them
# Existing models
from models.user import User
from models.price import CryptoPrice
from models.news import NewsArticle
from models.alert import AnomalyAlert

# New models
from models.audit import AuditLog
from models.portfolio import Portfolio
from models.holding import Holding
from models.notification import NotificationPreference, Notification
from models.settings import UserSettings
from models.report import Report
from models.verification import VerificationCode
from models.ohlcv import OHLCVCandle
from models.exchange import ExchangeConnection, TradeOrder
from models.upgrade_request import UpgradeRequest
from models.model_history import ModelTrainingHistory


def create_tables():
    print("Creating database tables...")
    Base.metadata.create_all(bind=engine)
    print("All tables created successfully.")


def show_tables():
    from sqlalchemy import inspect

    inspector = inspect(engine)
    tables = inspector.get_table_names()
    print(f"\nTables in database ({len(tables)} total):")
    for t in sorted(tables):
        cols = inspector.get_columns(t)
        print(f"  {t} ({len(cols)} columns)")


if __name__ == "__main__":
    create_tables()
    show_tables()
