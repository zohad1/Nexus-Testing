from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, Text, Index
from database import Base
from datetime import datetime


class AnomalyAlert(Base):
    __tablename__ = "anomaly_alerts"

    id           = Column(Integer,     primary_key=True, index=True)
    coin         = Column(String(20),  nullable=False,   index=True)
    alert_type   = Column(String(100), nullable=True)
    score        = Column(Float,       nullable=False,   default=0.0)
    severity     = Column(String(20),  nullable=False,   default="low")
    description  = Column(Text,        nullable=True)
    acknowledged = Column(Boolean,     default=False)
    created_at   = Column(DateTime,    default=datetime.utcnow, index=True)

    def __repr__(self):
        return f"<AnomalyAlert {self.coin} score={self.score} severity={self.severity}>"
