from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from pydantic import BaseModel, EmailStr, validator
from typing import Optional, Literal

from dependencies import get_db, get_current_user
from services.verification_service import (
    send_signup_verification,
    confirm_signup_code,
    send_password_reset,
    confirm_password_reset
)
from models.user import User

router = APIRouter()


# ── Request Schemas ────────────────────────────────────────────

class SendCodeRequest(BaseModel):
    """Request to send a verification code."""
    identifier: str        # email or phone number
    full_name:  str        # user full name (for email greeting)
    method: Literal["email", "sms"] = "email"

    @validator("full_name")
    def validate_name(cls, v):
        if len(v.strip()) < 2:
            raise ValueError("Name must be at least 2 characters")
        return v.strip()

    @validator("identifier")
    def validate_identifier(cls, v, values):
        v = v.strip()
        if not v:
            raise ValueError("Email or phone number is required")
        return v


class VerifyCodeRequest(BaseModel):
    """Request to verify a submitted code."""
    identifier: str   # email or phone
    code:       str   # 6-digit code

    @validator("code")
    def validate_code(cls, v):
        v = v.strip()
        if not v.isdigit() or len(v) != 6:
            raise ValueError("Code must be 6 digits")
        return v


class PasswordResetRequest(BaseModel):
    """Request to send password reset code."""
    identifier: str
    method: Literal["email", "sms"] = "email"


class ConfirmResetRequest(BaseModel):
    """Request to confirm reset code and set new password."""
    identifier:   str
    code:         str
    new_password: str

    @validator("new_password")
    def validate_password(cls, v):
        if len(v) < 8:
            raise ValueError("Password must be at least 8 characters")
        if not any(c.isdigit() for c in v):
            raise ValueError("Password must contain at least one number")
        return v

    @validator("code")
    def validate_code(cls, v):
        if not v.strip().isdigit() or len(v.strip()) != 6:
            raise ValueError("Code must be 6 digits")
        return v.strip()


# ── Endpoints ──────────────────────────────────────────────────

@router.post("/send-signup-code")
def send_signup_code(
    request: SendCodeRequest,
    db: Session = Depends(get_db)
):
    """
    Send a 6-digit verification code for signup.

    Call this BEFORE creating the account.
    The user enters their email or phone, clicks Send Code,
    then enters the code on the verification page.
    """
    return send_signup_verification(
        db         = db,
        identifier = request.identifier,
        full_name  = request.full_name,
        method     = request.method
    )


@router.post("/verify-signup-code")
def verify_signup_code(
    request: VerifyCodeRequest,
    db: Session = Depends(get_db)
):
    """
    Verify the 6-digit signup code.

    If correct: returns verified=True
    Frontend then calls POST /auth/register to create the account.
    If wrong: returns error with remaining attempts.
    """
    return confirm_signup_code(
        db         = db,
        identifier = request.identifier,
        code       = request.code
    )


@router.post("/send-reset-code")
def send_reset_code(
    request: PasswordResetRequest,
    db: Session = Depends(get_db)
):
    """
    Send a password reset code.
    Always returns success to prevent email enumeration.
    """
    return send_password_reset(
        db         = db,
        identifier = request.identifier,
        method     = request.method
    )


@router.post("/confirm-reset")
def confirm_reset(
    request: ConfirmResetRequest,
    db: Session = Depends(get_db)
):
    """
    Verify reset code and update password.
    On success user can login with new password.
    """
    return confirm_password_reset(
        db           = db,
        identifier   = request.identifier,
        code         = request.code,
        new_password = request.new_password
    )


@router.post("/resend-code")
def resend_code(
    request: SendCodeRequest,
    db: Session = Depends(get_db)
):
    """
    Resend a new verification code.
    Invalidates the previous code automatically.
    Rate limited to prevent abuse.
    """
    return send_signup_verification(
        db         = db,
        identifier = request.identifier,
        full_name  = request.full_name,
        method     = request.method
    )
