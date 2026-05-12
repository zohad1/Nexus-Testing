from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime


class PriceResponse(BaseModel):
    coin_id: str
    symbol: str
    price: float
    volume_24h: Optional[float] = None
    price_change_24h: Optional[float] = None
    market_cap: Optional[float] = None
    timestamp: datetime

    class Config:
        from_attributes = True


class PriceHistoryItem(BaseModel):
    price: float
    timestamp: datetime

    class Config:
        from_attributes = True


class PriceHistoryResponse(BaseModel):
    symbol: str
    days: int
    data: List[PriceHistoryItem]

    class Config:
        from_attributes = True
