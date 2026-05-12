from sqlalchemy import Column, Integer, String, Float, DateTime, Index
from datetime import datetime, timezone
from database import Base


class CryptoPrice(Base):
    __tablename__ = "crypto_prices"

    id = Column(Integer, primary_key=True, autoincrement=True)
    coin_id = Column(String(50), nullable=False)
    symbol = Column(String(20), nullable=False)
    price = Column(Float, nullable=False)
    volume_24h = Column(Float, nullable=True)
    price_change_24h = Column(Float, nullable=True)
    market_cap = Column(Float, nullable=True)
    timestamp = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)

    __table_args__ = (
        Index("ix_crypto_prices_symbol_timestamp", "symbol", "timestamp"),
    )
