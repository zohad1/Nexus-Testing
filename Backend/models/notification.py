from sqlalchemy import (
    Column, Integer, String, Boolean,
    DateTime, Text, ForeignKey
)
from sqlalchemy.orm import relationship
from database import Base
from datetime import datetime


class Notification(Base):
    __tablename__ = "notifications"

    id         = Column(Integer, primary_key=True, index=True)
    user_id    = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)

    title      = Column(String(200), nullable=False)
    message    = Column(Text,        nullable=False)
    type       = Column(String(50),  nullable=False, default="info")

    coin       = Column(String(20),  nullable=True)
    severity   = Column(String(20),  nullable=True)
    action_url = Column(String(200), nullable=True)

    is_read    = Column(Boolean,  default=False, index=True)
    is_emailed = Column(Boolean,  default=False)

    created_at = Column(DateTime, default=datetime.utcnow, index=True)
    read_at    = Column(DateTime, nullable=True)

    user = relationship("User", foreign_keys=[user_id])


class NotificationPreference(Base):
    __tablename__ = "notification_preferences"

    id                = Column(Integer, primary_key=True, index=True)
    user_id           = Column(Integer, nullable=False, index=True)
    channel           = Column(String(20), nullable=False)
    alert_type        = Column(String(50), nullable=False)
    enabled           = Column(Boolean, default=True)
    min_severity      = Column(String(20), default="medium")
    quiet_hours_start = Column(String(5), nullable=True)
    quiet_hours_end   = Column(String(5), nullable=True)
    created_at        = Column(DateTime, default=datetime.utcnow)
    updated_at        = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    def __repr__(self):
        return f"<NotificationPref user={self.user_id} {self.channel}/{self.alert_type}>"
