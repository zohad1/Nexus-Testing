from sqlalchemy.orm import Session
from sqlalchemy import func
from models.price import CryptoPrice


def get_latest_prices(db: Session) -> list:
    subquery = (
        db.query(CryptoPrice.symbol, func.max(CryptoPrice.timestamp).label("max_ts"))
        .group_by(CryptoPrice.symbol)
        .subquery()
    )
    results = (
        db.query(CryptoPrice)
        .join(
            subquery,
            (CryptoPrice.symbol == subquery.c.symbol)
            & (CryptoPrice.timestamp == subquery.c.max_ts),
        )
        .all()
    )
    return results


def get_price_history(db: Session, symbol: str, limit: int = 200) -> list:
    return (
        db.query(CryptoPrice)
        .filter(CryptoPrice.symbol == symbol.upper())
        .order_by(CryptoPrice.timestamp.desc())
        .limit(limit)
        .all()
    )


def save_price(
    db: Session,
    coin_id: str,
    symbol: str,
    price: float,
    volume_24h: float,
    price_change_24h: float,
    market_cap: float,
    timestamp=None,
) -> CryptoPrice:
    record = CryptoPrice(
        coin_id=coin_id,
        symbol=symbol.upper(),
        price=price,
        volume_24h=volume_24h,
        price_change_24h=price_change_24h,
        market_cap=market_cap,
        timestamp=timestamp,
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return record
