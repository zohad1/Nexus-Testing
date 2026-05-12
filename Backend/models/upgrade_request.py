from sqlalchemy import Column, Integer, String, DateTime, Boolean
from database import Base
from datetime import datetime

class UpgradeRequest(Base):
    __tablename__ = "upgrade_requests"

    id             = Column(Integer, primary_key=True, index=True)
    user_id        = Column(Integer, nullable=False, index=True)
    user_email     = Column(String(255), nullable=False)
    user_name      = Column(String(255), nullable=False)
    current_role   = Column(String(50), nullable=False)
    requested_role = Column(String(50), nullable=False)
    status         = Column(String(20), default="pending")
    # pending / approved / rejected
    admin_note     = Column(String(500), nullable=True)
    reviewed_by    = Column(Integer, nullable=True)
    reviewed_at    = Column(DateTime, nullable=True)
    created_at     = Column(DateTime, default=datetime.utcnow)

    def __repr__(self):
        return f"<UpgradeRequest {self.user_email} → {self.requested_role}>"
