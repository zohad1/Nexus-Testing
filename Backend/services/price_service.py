from sqlalchemy.orm import Session
from repositories import price_repo


def get_latest_prices(db: Session) -> list:
    rows = price_repo.get_latest_prices(db)
    return [
        {
            "symbol": r.symbol,
            "coin_id": r.coin_id,
            "price": r.price,
            "volume_24h": r.volume_24h,
            "price_change_24h": r.price_change_24h,
            "market_cap": r.market_cap,
            "timestamp": r.timestamp,
        }
        for r in rows
    ]


def get_price_history(db: Session, symbol: str, days: int = 30) -> dict:
    limit = days * 24
    rows = price_repo.get_price_history(db, symbol, limit)
    return {
        "symbol": symbol.upper(),
        "days": days,
        "data": [{"price": r.price, "timestamp": r.timestamp} for r in rows],
        "total_records": len(rows),
    }
