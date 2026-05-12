from sqlalchemy import Column, Integer, String, Boolean, DateTime, Text
from database import Base
from datetime import datetime


class ExchangeConnection(Base):
    __tablename__ = "exchange_connections"

    id           = Column(Integer, primary_key=True, index=True)
    user_id      = Column(Integer, nullable=False, unique=True, index=True)
    exchange     = Column(String(50), default="binance_testnet")

    # Keys stored encrypted — never plain text
    api_key_encrypted    = Column(Text, nullable=False)
    secret_key_encrypted = Column(Text, nullable=True)

    is_active    = Column(Boolean, default=True)
    is_verified  = Column(Boolean, default=False)

    # Last sync timestamp
    last_synced  = Column(DateTime, nullable=True)

    # Account info cached
    account_type = Column(String(50), nullable=True)

    created_at   = Column(DateTime, default=datetime.utcnow)
    updated_at   = Column(DateTime, default=datetime.utcnow)

    def __repr__(self):
        return f"<ExchangeConnection user={self.user_id} exchange={self.exchange}>"


class TradeOrder(Base):
    __tablename__ = "trade_orders"

    id               = Column(Integer, primary_key=True, index=True)
    user_id          = Column(Integer, nullable=False, index=True)
    exchange         = Column(String(50), default="binance_testnet")

    # Binance order fields
    binance_order_id = Column(String(100), nullable=True, index=True)
    symbol           = Column(String(20),  nullable=False)
    side             = Column(String(10),  nullable=False)  # BUY or SELL
    order_type       = Column(String(20),  nullable=False)  # MARKET or LIMIT
    quantity         = Column(String(50),  nullable=False)
    price            = Column(String(50),  nullable=True)   # None for market orders
    stop_price       = Column(String(50),  nullable=True)

    # Status tracking
    status           = Column(String(20),  default="pending")
    filled_quantity  = Column(String(50),  nullable=True)
    filled_price     = Column(String(50),  nullable=True)
    commission       = Column(String(50),  nullable=True)

    # Raw response from Binance stored for reference
    raw_response     = Column(Text, nullable=True)

    created_at       = Column(DateTime, default=datetime.utcnow)
    updated_at       = Column(DateTime, default=datetime.utcnow)

    def __repr__(self):
        return f"<TradeOrder {self.side} {self.quantity} {self.symbol}>"
