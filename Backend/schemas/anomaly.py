from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime


class AlertResponse(BaseModel):
    id: int
    coin: str
    symbol: str
    score: float
    severity: str
    description: Optional[str] = None
    price_at_detection: Optional[float] = None
    acknowledged: int
    created_at: datetime

    class Config:
        from_attributes = True


class AlertListResponse(BaseModel):
    total: int
    alerts: List[AlertResponse]

    class Config:
        from_attributes = True


class AcknowledgeResponse(BaseModel):
    message: str
    alert_id: int

    class Config:
        from_attributes = True
