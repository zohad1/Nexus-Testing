from sqlalchemy import Column, Integer, String, Float, DateTime, Text
from database import Base
from datetime import datetime


class ModelTrainingHistory(Base):
    __tablename__ = "model_training_history"

    id          = Column(Integer,   primary_key=True, index=True)
    model_name  = Column(String(50), nullable=False)
    trigger     = Column(String(20), default="manual")
    records     = Column(Integer,    nullable=True)
    accuracy    = Column(Float,      nullable=True)
    duration_s  = Column(Float,      nullable=True)
    status      = Column(String(20), default="success")
    notes       = Column(Text,       nullable=True)
    metrics     = Column(Text,       nullable=True)
    created_at  = Column(DateTime,   default=datetime.utcnow)
