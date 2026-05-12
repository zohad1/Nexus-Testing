from sqlalchemy import Column, Integer, String, Float, DateTime, Index
from database import Base
from datetime import datetime

class OHLCVCandle(Base):
    __tablename__ = "ohlcv_candles"

    id         = Column(Integer, primary_key=True, index=True)
    symbol     = Column(String(20),  nullable=False)
    timeframe  = Column(String(10),  nullable=False, default="1D")
    open       = Column(Float,       nullable=False)
    high       = Column(Float,       nullable=False)
    low        = Column(Float,       nullable=False)
    close      = Column(Float,       nullable=False)
    volume     = Column(Float,       nullable=False, default=0.0)
    timestamp  = Column(DateTime,    nullable=False, index=True)
    created_at = Column(DateTime,    default=datetime.utcnow)

    # Composite index for fast queries by symbol + timeframe + time
    __table_args__ = (
        Index(
            'idx_ohlcv_symbol_timeframe_time',
            'symbol', 'timeframe', 'timestamp'
        ),
    )

    def __repr__(self):
        return f"<OHLCV {self.symbol} {self.timeframe} close={self.close}>"
