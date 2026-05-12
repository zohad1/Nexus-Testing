"""
NEXUS Price Data Fetcher
Fetches live and historical crypto prices from CoinGecko.
No API key needed for free tier.
"""
from pycoingecko import CoinGeckoAPI
from sqlalchemy.orm import Session
from database import SessionLocal
from models.price import CryptoPrice
from models.ohlcv import OHLCVCandle
from datetime import datetime, timezone
import time

cg = CoinGeckoAPI()

# All 10 tracked coins
COINS = [
    {"id": "bitcoin",        "symbol": "BTC"},
    {"id": "ethereum",       "symbol": "ETH"},
    {"id": "binancecoin",    "symbol": "BNB"},
    {"id": "solana",         "symbol": "SOL"},
    {"id": "cardano",        "symbol": "ADA"},
    {"id": "ripple",         "symbol": "XRP"},
    {"id": "dogecoin",       "symbol": "DOGE"},
    {"id": "polygon-ecosystem-token", "symbol": "POL"},
    {"id": "avalanche-2",    "symbol": "AVAX"},
    {"id": "chainlink",      "symbol": "LINK"},
]

COIN_IDS   = [c["id"]     for c in COINS]
SYMBOL_MAP = {c["id"]: c["symbol"] for c in COINS}


def fetch_and_store() -> dict:
    """
    Fetch current prices for all 10 coins from CoinGecko.
    Stores in crypto_prices table.
    Returns summary dict.
    """
    db = SessionLocal()
    saved = 0

    try:
        data = cg.get_coins_markets(
            vs_currency             = "usd",
            ids                     = COIN_IDS,
            order                   = "market_cap_desc",
            per_page                = 50,
            page                    = 1,
            sparkline               = False,
            price_change_percentage = "24h",
        )

        for item in data:
            try:
                record = CryptoPrice(
                    coin_id          = item["id"],
                    symbol           = item["symbol"].upper(),
                    price            = item.get("current_price") or 0.0,
                    volume_24h       = item.get("total_volume") or 0.0,
                    price_change_24h = item.get("price_change_percentage_24h") or 0.0,
                    market_cap       = item.get("market_cap") or 0.0,
                    timestamp        = datetime.utcnow(),
                )
                db.add(record)
                saved += 1
            except Exception as e:
                print(f"Error saving {item.get('id')}: {e}")

        db.commit()
        print(f"[Prices] Saved {saved} records at {datetime.utcnow()}")
        return {"saved": saved, "status": "success"}

    except Exception as e:
        print(f"[Prices] Fetch failed: {e}")
        db.rollback()
        return {"saved": 0, "status": "error", "error": str(e)}

    finally:
        db.close()


def fetch_historical(coin_id: str, symbol: str, days: int = 90) -> int:
    """
    Fetch historical daily prices for a single coin.
    Saves each price point with its ACTUAL historical timestamp.
    Skips duplicates automatically.
    Returns number of records saved.
    """
    db = SessionLocal()
    saved = 0

    try:
        # Get historical market data from CoinGecko
        # Returns: { prices: [[timestamp_ms, price], ...], ... }
        data = cg.get_coin_market_chart_by_id(
            id          = coin_id,
            vs_currency = "usd",
            days        = days,
            interval    = "daily",
        )

        prices  = data.get("prices", [])
        volumes = data.get("total_volumes", [])

        for i, (ts_ms, price) in enumerate(prices):
            # Convert milliseconds timestamp to datetime
            # This is the ACTUAL historical date not current time
            actual_date = datetime.utcfromtimestamp(ts_ms / 1000)

            # Check if record already exists for this coin + date
            # to avoid duplicates
            existing = db.query(CryptoPrice).filter(
                CryptoPrice.symbol    == symbol,
                CryptoPrice.timestamp >= actual_date.replace(
                    hour=0, minute=0, second=0, microsecond=0
                ),
                CryptoPrice.timestamp < actual_date.replace(
                    hour=23, minute=59, second=59, microsecond=999999
                ),
            ).first()

            if existing:
                continue  # Skip duplicate

            # Get volume for this timestamp if available
            volume = 0.0
            if i < len(volumes):
                volume = volumes[i][1] or 0.0

            record = CryptoPrice(
                coin_id          = coin_id,
                symbol           = symbol,
                price            = float(price),
                volume_24h       = float(volume),
                price_change_24h = 0.0,
                market_cap       = 0.0,
                timestamp        = actual_date,  # ACTUAL date not utcnow()
            )
            db.add(record)
            saved += 1

        db.commit()
        print(f"[History] {symbol}: saved {saved} historical records ({days} days)")
        return saved

    except Exception as e:
        print(f"[History] Failed for {coin_id}: {e}")
        db.rollback()
        return 0

    finally:
        db.close()


def fetch_ohlcv(coin_id: str, symbol: str, days: int = 90) -> int:
    """
    Fetch OHLCV candlestick data for a coin.
    Used by the Technical Analysis page.
    Stores in ohlcv_candles table.
    """
    db = SessionLocal()
    saved = 0

    try:
        # CoinGecko returns OHLC data
        ohlc_data = cg.get_coin_ohlc_by_id(
            id          = coin_id,
            vs_currency = "usd",
            days        = days,
        )

        for candle in ohlc_data:
            ts_ms, open_, high, low, close = candle
            actual_date = datetime.utcfromtimestamp(ts_ms / 1000)

            # Check for duplicate
            existing = db.query(OHLCVCandle).filter(
                OHLCVCandle.symbol    == symbol,
                OHLCVCandle.timestamp == actual_date,
            ).first()

            if existing:
                continue

            candle_record = OHLCVCandle(
                symbol    = symbol,
                timeframe = "1D",
                open      = float(open_),
                high      = float(high),
                low       = float(low),
                close     = float(close),
                volume    = 0.0,
                timestamp = actual_date,
            )
            db.add(candle_record)
            saved += 1

        db.commit()
        print(f"[OHLCV] {symbol}: saved {saved} candles")
        return saved

    except Exception as e:
        print(f"[OHLCV] Failed for {coin_id}: {e}")
        db.rollback()
        return 0

    finally:
        db.close()


def get_current_prices() -> dict:
    """
    Get current prices as a dict.
    Used internally by other services.
    Returns: {symbol: price, ...}
    """
    try:
        data = cg.get_coins_markets(
            vs_currency = "usd",
            ids         = COIN_IDS,
        )
        return {item["symbol"].upper(): item["current_price"] for item in data}
    except Exception as e:
        print(f"[Prices] Failed to get current prices: {e}")
        return {}


if __name__ == "__main__":
    print("Testing price fetch...")
    result = fetch_and_store()
    print("Result:", result)
