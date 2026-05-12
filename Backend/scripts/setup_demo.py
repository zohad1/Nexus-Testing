"""
NEXUS Demo Data Setup Script
Run this ONCE to set up a complete working demo environment.

This script:
  1. Creates all database tables
  2. Creates admin user
  3. Creates demo analyst user with portfolio
  4. Preloads 90 days of historical prices
  5. Trains Isolation Forest anomaly models
  6. Verifies everything is working

Usage:
    cd Backend
    python scripts/setup_demo.py

Takes 5-10 minutes due to API rate limits.
"""
import sys
import os
import time

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))


def step(n, total, title):
    print(f"\n[{n}/{total}] {title}")
    print("-" * 50)


def create_tables():
    step(1, 6, "Creating database tables")
    from database import engine, Base
    from models.user         import User
    from models.price        import CryptoPrice
    from models.news         import NewsArticle
    from models.alert        import AnomalyAlert
    from models.audit        import AuditLog
    from models.portfolio    import Portfolio
    from models.holding      import Holding
    from models.notification import NotificationPreference
    from models.settings     import UserSettings
    from models.report       import Report
    from models.verification import VerificationCode
    from models.ohlcv        import OHLCVCandle

    Base.metadata.create_all(bind=engine)

    from sqlalchemy import inspect
    inspector = inspect(engine)
    tables = inspector.get_table_names()
    print(f"  Tables created: {len(tables)}")
    for t in sorted(tables):
        print(f"    OK  {t}")


def create_users():
    step(2, 6, "Creating admin and demo users")
    from database import SessionLocal
    from models.user import User
    from security import hash_password

    db = SessionLocal()
    try:
        users_to_create = [
            {
                "email":     "admin@nexus.app",
                "password":  "Admin@2026Nexus",
                "full_name": "NEXUS Administrator",
                "role":      "admin",
            },
            {
                "email":     "demo@nexus.app",
                "password":  "Demo@2026",
                "full_name": "Demo Analyst",
                "role":      "analyst",
            },
            {
                "email":     "trader@nexus.app",
                "password":  "Trader@2026",
                "full_name": "Demo Trader",
                "role":      "trader",
            },
        ]

        for u in users_to_create:
            existing = db.query(User).filter(User.email == u["email"]).first()
            if existing:
                print(f"  EXISTS  {u['email']}")
                continue

            user = User(
                email         = u["email"],
                password_hash = hash_password(u["password"]),
                full_name     = u["full_name"],
                role          = u["role"],
                is_active     = True,
                is_verified   = True,
            )
            db.add(user)
            db.commit()
            print(f"  CREATED {u['email']} / {u['password']}")
    finally:
        db.close()


def create_demo_portfolio():
    step(3, 6, "Creating demo portfolio with holdings")
    from database import SessionLocal
    from models.user import User
    from repositories.portfolio_repo import get_or_create_portfolio, create_holding, get_holding_by_symbol

    db = SessionLocal()
    try:
        demo_user = db.query(User).filter(User.email == "demo@nexus.app").first()
        if not demo_user:
            print("  ERROR: Demo user not found")
            return

        portfolio = get_or_create_portfolio(db, demo_user.id, "NEXUS Demo Portfolio")

        demo_holdings = [
            {"symbol": "BTC",  "coin_id": "bitcoin",       "quantity": 0.85,  "entry_price": 52000},
            {"symbol": "ETH",  "coin_id": "ethereum",      "quantity": 8.50,  "entry_price": 2800},
            {"symbol": "SOL",  "coin_id": "solana",        "quantity": 120.0, "entry_price": 145},
            {"symbol": "BNB",  "coin_id": "binancecoin",   "quantity": 20.0,  "entry_price": 520},
            {"symbol": "ADA",  "coin_id": "cardano",       "quantity": 5000,  "entry_price": 0.48},
        ]

        for h in demo_holdings:
            existing = get_holding_by_symbol(db, portfolio.id, h["symbol"])
            if existing:
                print(f"  EXISTS  {h['symbol']} holding")
                continue
            create_holding(
                db           = db,
                portfolio_id = portfolio.id,
                symbol       = h["symbol"],
                coin_id      = h["coin_id"],
                quantity     = h["quantity"],
                entry_price  = h["entry_price"],
            )
            print(f"  CREATED {h['quantity']} {h['symbol']} @ ${h['entry_price']}")
    finally:
        db.close()


def preload_price_data():
    step(4, 6, "Preloading 90 days of historical price data")
    print("  This takes 3-5 minutes. Please wait...")

    from data.fetch_prices import fetch_historical, fetch_ohlcv, COINS

    for i, coin in enumerate(COINS):
        print(f"  [{i+1}/{len(COINS)}] {coin['symbol']}...", end=" ", flush=True)
        p = fetch_historical(coin["id"], coin["symbol"], days=90)
        o = fetch_ohlcv(coin["id"], coin["symbol"], days=90)
        print(f"prices={p} candles={o}")
        time.sleep(1.5)

    from database import SessionLocal
    from models.price import CryptoPrice
    from models.ohlcv import OHLCVCandle
    db = SessionLocal()
    prices  = db.query(CryptoPrice).count()
    candles = db.query(OHLCVCandle).count()
    db.close()
    print(f"\n  Total price records: {prices:,}")
    print(f"  Total OHLCV candles: {candles:,}")


def fetch_initial_news():
    step(5, 6, "Fetching initial news articles")
    from data.fetch_news import fetch_news
    result = fetch_news()
    print(f"  Articles saved: {result['total_saved']}")


def verify_setup():
    step(6, 6, "Verifying complete setup")
    from database import SessionLocal, engine
    from sqlalchemy import inspect
    from models.user      import User
    from models.price     import CryptoPrice
    from models.portfolio import Portfolio
    from models.holding   import Holding
    from models.news      import NewsArticle
    from models.ohlcv     import OHLCVCandle

    db = SessionLocal()

    users      = db.query(User).count()
    prices     = db.query(CryptoPrice).count()
    portfolios = db.query(Portfolio).count()
    holdings   = db.query(Holding).count()
    news       = db.query(NewsArticle).count()
    candles    = db.query(OHLCVCandle).count()

    db.close()

    inspector = inspect(engine)
    tables    = inspector.get_table_names()

    print()
    print("  DATABASE SUMMARY")
    print("  " + "=" * 40)
    print(f"  Tables:        {len(tables)}")
    print(f"  Users:         {users}")
    print(f"  Price records: {prices:,}")
    print(f"  OHLCV candles: {candles:,}")
    print(f"  Portfolios:    {portfolios}")
    print(f"  Holdings:      {holdings}")
    print(f"  News articles: {news}")
    print()

    all_ok = True
    checks = [
        (users >= 2,        "Users created"),
        (prices > 500,      "Price history loaded"),
        (candles > 100,     "OHLCV data loaded"),
        (holdings > 0,      "Demo portfolio created"),
        (len(tables) >= 10, "All tables created"),
    ]

    for ok, label in checks:
        status = "OK" if ok else "FAIL"
        print(f"  [{status}] {label}")
        if not ok:
            all_ok = False

    print()
    if all_ok:
        print("  SETUP COMPLETE — NEXUS is ready for demo!")
        print()
        print("  Start the server:")
        print("    uvicorn main:app --reload --port 8000")
        print()
        print("  Login credentials:")
        print("    Admin:  admin@nexus.app  /  Admin@2026Nexus")
        print("    Demo:   demo@nexus.app   /  Demo@2026")
        print("    Trader: trader@nexus.app /  Trader@2026")
    else:
        print("  SETUP INCOMPLETE — Check errors above")


if __name__ == "__main__":
    print("=" * 50)
    print("NEXUS Demo Setup Script v1.0")
    print("=" * 50)

    create_tables()
    create_users()
    create_demo_portfolio()
    preload_price_data()
    fetch_initial_news()
    verify_setup()
