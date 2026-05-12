from sqlalchemy import Column, Integer, String, Boolean, DateTime
from database import Base
from datetime import datetime


class UserSettings(Base):
    __tablename__ = "user_settings"
    
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, nullable=False, unique=True, index=True)
    theme = Column(String(20), default="light")
    compact_mode = Column(Boolean, default=False)
    animations = Column(Boolean, default=True)
    chart_style = Column(String(20), default="line")
    currency = Column(String(10), default="USD")
    date_format = Column(String(20), default="MM/DD/YYYY")
    timezone = Column(String(50), default="UTC")
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    def __repr__(self):
        return f"<UserSettings user={self.user_id} theme={self.theme}>"
