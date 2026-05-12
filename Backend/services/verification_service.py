from sqlalchemy.orm import Session
from fastapi import HTTPException, status
from repositories.verification_repo import (
    create_code, verify_code, get_latest_code
)
from services.email_service import (
    generate_verification_code,
    send_verification_email,
    send_password_reset_email
)
from services.sms_service import (
    send_verification_sms,
    send_password_reset_sms,
    format_phone as format_phone_number
)
from models.user import User


def send_signup_verification(
    db: Session,
    identifier: str,
    full_name: str,
    method: str = "email"
) -> dict:
    """
    Send a signup verification code via email or SMS.

    method: "email" or "sms"
    identifier: email address or phone number
    """
    # Check if email/phone already registered
    if method == "email":
        existing = db.query(User).filter(
            User.email == identifier.lower()
        ).first()
        if existing:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="An account with this email already exists"
            )

    # Generate 6-digit code
    code = generate_verification_code()

    # Save to database
    create_code(db, identifier, code, "signup")

    # Send code
    if method == "email":
        sent = send_verification_email(identifier, code, full_name)
    else:
        phone = format_phone_number(identifier)
        sent = send_verification_sms(phone, code)

    if not sent:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to send verification code via {method}. Check server configuration."
        )

    return {
        "message": f"Verification code sent to {identifier}",
        "method":  method,
        "expires_in_minutes": 10
    }


def confirm_signup_code(
    db: Session,
    identifier: str,
    code: str
) -> dict:
    """
    Confirm a signup verification code.
    Returns success status and message.
    """
    result = verify_code(db, identifier, code, "signup")

    if not result["success"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=result["message"]
        )

    return {
        "verified":   True,
        "identifier": identifier,
        "message":    "Verification successful. You can now complete registration."
    }


def send_password_reset(
    db: Session,
    identifier: str,
    method: str = "email"
) -> dict:
    """
    Send a password reset code.
    Checks that the user exists first.
    """
    # Find user
    if method == "email":
        user = db.query(User).filter(
            User.email == identifier.lower()
        ).first()
    else:
        user = db.query(User).filter(
            User.phone == identifier
        ).first()

    # Always return success to prevent email enumeration
    # (do not reveal if email exists or not)
    if not user:
        return {
            "message": "If an account exists, a reset code has been sent.",
            "method":  method
        }

    code = generate_verification_code()
    create_code(db, identifier, code, "password_reset")

    if method == "email":
        send_password_reset_email(identifier, code, user.full_name)
    else:
        phone = format_phone_number(identifier)
        send_password_reset_sms(phone, code)

    return {
        "message": "If an account exists, a reset code has been sent.",
        "method":  method
    }


def confirm_password_reset(
    db: Session,
    identifier: str,
    code: str,
    new_password: str
) -> dict:
    """
    Verify reset code and update password.
    """
    from security import hash_password

    result = verify_code(db, identifier, code, "password_reset")
    if not result["success"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=result["message"]
        )

    # Find user and update password
    user = db.query(User).filter(
        User.email == identifier.lower()
    ).first()

    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found"
        )

    user.password_hash = hash_password(new_password)
    db.commit()

    return {"message": "Password reset successfully. You can now log in."}
