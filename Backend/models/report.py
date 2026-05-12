from sqlalchemy import Column, Integer, String, DateTime
from database import Base
from datetime import datetime


class Report(Base):
    __tablename__ = "reports"

    id          = Column(Integer,     primary_key=True, index=True)
    user_id     = Column(Integer,     nullable=False,   index=True)
    report_type = Column(String(50),  nullable=False)
    period      = Column(String(20),  nullable=True,    default="30D")
    status      = Column(String(20),  default="completed")
    format      = Column(String(10),  default="csv")
    file_size   = Column(String(20),  nullable=True)
    created_at  = Column(DateTime,    default=datetime.utcnow, index=True)

    # Legacy columns kept for backwards compat with existing rows
    period_start = Column(DateTime,    nullable=True)
    period_end   = Column(DateTime,    nullable=True)
    file_path    = Column(String(255), nullable=True)

    def __repr__(self):
        return f"<Report {self.report_type} user={self.user_id}>"
