from sqlalchemy import Column, Integer, String, Boolean, DateTime
from database import Base
from datetime import datetime

class VerificationCode(Base):
    __tablename__ = "verification_codes"

    id          = Column(Integer, primary_key=True, index=True)

    # Who this code belongs to
    # Can be email or phone number
    identifier  = Column(String(255), nullable=False, index=True)

    # The 6-digit code
    code        = Column(String(10), nullable=False)

    # Type: email_signup, sms_signup, email_reset, sms_reset
    code_type   = Column(String(50), nullable=False)

    # Has this code been used
    is_used     = Column(Boolean, default=False)

    # Expiry time (10 minutes from creation)
    expires_at  = Column(DateTime, nullable=False)

    # How many times user tried wrong code
    # Block after 5 wrong attempts
    attempts    = Column(Integer, default=0)

    created_at  = Column(DateTime, default=datetime.utcnow)

    def is_expired(self) -> bool:
        return datetime.utcnow() > self.expires_at

    def is_valid(self) -> bool:
        return (
            not self.is_used and
            not self.is_expired() and
            self.attempts < 5
        )

    def __repr__(self):
        return f"<VerificationCode {self.identifier} type={self.code_type}>"
