from sqlalchemy.orm import Session
from models.verification import VerificationCode
from datetime import datetime, timedelta
from config import settings


def create_code(
    db: Session,
    identifier: str,
    code: str,
    code_type: str
) -> VerificationCode:
    """
    Save a new verification code to database.
    Deletes any existing unused codes for same identifier and type.
    """
    # Delete old codes for this identifier and type
    db.query(VerificationCode).filter(
        VerificationCode.identifier == identifier.lower(),
        VerificationCode.code_type  == code_type,
        VerificationCode.is_used    == False
    ).delete()

    # Create new code
    expires_at = datetime.utcnow() + timedelta(
        minutes=settings.VERIFICATION_CODE_EXPIRE_MINUTES
    )

    verification = VerificationCode(
        identifier = identifier.lower(),
        code       = code,
        code_type  = code_type,
        expires_at = expires_at,
        is_used    = False,
        attempts   = 0,
    )
    db.add(verification)
    db.commit()
    db.refresh(verification)
    return verification


def get_latest_code(
    db: Session,
    identifier: str,
    code_type: str
) -> VerificationCode | None:
    """Get the most recent unused code for an identifier."""
    return db.query(VerificationCode).filter(
        VerificationCode.identifier == identifier.lower(),
        VerificationCode.code_type  == code_type,
        VerificationCode.is_used    == False
    ).order_by(
        VerificationCode.created_at.desc()
    ).first()


def verify_code(
    db: Session,
    identifier: str,
    code: str,
    code_type: str
) -> dict:
    """
    Verify a submitted code.
    Returns: { success: bool, message: str }
    """
    record = get_latest_code(db, identifier, code_type)

    if not record:
        return {
            "success": False,
            "message": "No verification code found. Please request a new one."
        }

    if record.is_expired():
        return {
            "success": False,
            "message": "Code has expired. Please request a new one."
        }

    if record.attempts >= settings.MAX_VERIFICATION_ATTEMPTS:
        return {
            "success": False,
            "message": "Too many attempts. Please request a new code."
        }

    if record.code != code.strip():
        # Increment attempts counter
        record.attempts += 1
        db.commit()
        remaining = settings.MAX_VERIFICATION_ATTEMPTS - record.attempts
        return {
            "success": False,
            "message": f"Incorrect code. {remaining} attempts remaining."
        }

    # Code is correct — mark as used
    record.is_used = True
    db.commit()

    return {
        "success": True,
        "message": "Code verified successfully."
    }


def cleanup_expired(db: Session) -> int:
    """Delete all expired verification codes. Run periodically."""
    deleted = db.query(VerificationCode).filter(
        VerificationCode.expires_at < datetime.utcnow()
    ).delete()
    db.commit()
    return deleted
