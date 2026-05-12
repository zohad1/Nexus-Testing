"""
NEXUS Historical Data Preloader
Run this ONCE to populate the database with 90 days
of historical price and OHLCV data for all 10 coins.

This gives the AI models enough data to train on immediately.

Usage:
    cd Backend
    python scripts/preload_history.py

Takes approximately 3-5 minutes due to CoinGecko rate limits.
"""
import sys
import os
import time

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from data.fetch_prices import fetch_historical, fetch_ohlcv, COINS
from data.fetch_news import fetch_news
from database import SessionLocal
from models.price import CryptoPrice
from models.news import NewsArticle
from models.ohlcv import OHLCVCandle


def show_progress(current: int, total: int, label: str):
    filled = int(20 * current / total)
    bar    = "█" * filled + "░" * (20 - filled)
    print(f"\r  [{bar}] {current}/{total} {label}", end="", flush=True)


def preload_prices(days: int = 90):
    """Fetch historical daily prices for all coins."""
    print(f"\n1. Loading {days} days of price history for all coins...")
    total_saved = 0

    for i, coin in enumerate(COINS):
        show_progress(i, len(COINS), coin["symbol"])
        saved = fetch_historical(coin["id"], coin["symbol"], days=days)
        total_saved += saved
        # Respect CoinGecko rate limits (50 calls/minute free tier)
        time.sleep(1.5)

    show_progress(len(COINS), len(COINS), "Done")
    print(f"\n  Total price records saved: {total_saved}")
    return total_saved


def preload_ohlcv(days: int = 90):
    """Fetch OHLCV candlestick data for all coins."""
    print(f"\n2. Loading {days} days of OHLCV candles for all coins...")
    total_saved = 0

    for i, coin in enumerate(COINS):
        show_progress(i, len(COINS), coin["symbol"])
        saved = fetch_ohlcv(coin["id"], coin["symbol"], days=days)
        total_saved += saved
        time.sleep(1.5)

    show_progress(len(COINS), len(COINS), "Done")
    print(f"\n  Total OHLCV candles saved: {total_saved}")
    return total_saved


def preload_news():
    """Fetch initial batch of news articles."""
    print("\n3. Fetching initial news articles...")
    result = fetch_news()
    print(f"  Total news articles saved: {result['total_saved']}")
    return result["total_saved"]


def show_summary():
    """Show database row counts after preload."""
    db = SessionLocal()
    try:
        prices  = db.query(CryptoPrice).count()
        news    = db.query(NewsArticle).count()
        candles = db.query(OHLCVCandle).count()

        print("\n" + "=" * 50)
        print("DATABASE SUMMARY")
        print("=" * 50)
        print(f"  Price records:    {prices:,}")
        print(f"  News articles:    {news:,}")
        print(f"  OHLCV candles:    {candles:,}")
        print("=" * 50)

        if prices > 100:
            print("  AI models have enough data to train.")
        else:
            print("  Warning: fewer records than expected.")
    finally:
        db.close()


if __name__ == "__main__":
    print("=" * 50)
    print("NEXUS Historical Data Preloader")
    print("=" * 50)
    print("This will take 3-5 minutes.")
    print("Do not close this window.")
    print()

    preload_prices(days=90)
    preload_ohlcv(days=90)
    preload_news()
    show_summary()

    print("\nPreload complete!")
    print("You can now train the AI models.")
    print("Run: python scripts/create_admin.py")
    print("Then start the server: uvicorn main:app --reload")
