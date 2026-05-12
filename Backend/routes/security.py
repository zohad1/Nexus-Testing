"""
NEXUS Security Routes
Handles:
  - Password change via OTP email
  - TOTP 2FA setup and verification
  - Security status
"""
import pyotp
import qrcode
import base64
import secrets
import io
import re
import logging
from datetime import datetime, timedelta
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel

from dependencies import get_db, get_current_user
from models.user import User

router = APIRouter()
logger = logging.getLogger("nexus.security")


# ── Password Change via OTP ────────────────────────────────────

class ChangePasswordRequest(BaseModel):
    otp_code:         str
    new_password:     str
    confirm_password: str


@router.post("/password/request-otp")
def request_password_otp(
    current_user: User    = Depends(get_current_user),
    db:           Session = Depends(get_db),
):
    """Step 1 of password change — send OTP to user email."""
    from services.email_service import send_email, _base_template

    otp        = str(secrets.randbelow(900000) + 100000)
    expires_at = datetime.utcnow() + timedelta(minutes=10)

    current_user.otp_code       = otp
    current_user.otp_expires_at = expires_at
    current_user.otp_type       = "password_change"

    try:
        db.commit()
    except Exception:
        db.rollback()
        raise HTTPException(status_code=500, detail="Failed to generate OTP")

    content = f"""
        <h1>Password Change Request</h1>
        <p>Hi {(current_user.full_name or 'there').split()[0]},</p>
        <p>You requested to change your NEXUS password.
           Use this verification code to proceed.
           It expires in <strong>10 minutes</strong>.</p>

        <div class="code-box">
          <div class="code">{otp}</div>
          <div class="code-expires">Valid for 10 minutes &middot; Do not share this code</div>
        </div>

        <div class="alert-box alert-danger">
          <div class="alert-title">Did not request this?</div>
          <div class="alert-body">
            If you did not request a password change, your account may be at risk.
            Contact us immediately at nexusaiofficial0@gmail.com.
          </div>
        </div>
    """

    try:
        send_email(
            to_email  = current_user.email,
            subject   = "NEXUS: Password Change Verification Code",
            html_body = _base_template(content),
            text_body = f"Your NEXUS password change code: {otp}\nValid for 10 minutes.",
        )
        logger.info(f"Password OTP sent to {current_user.email}")
    except Exception as e:
        logger.error(f"Failed to send OTP email: {e}")

    parts = current_user.email.split("@")
    masked = parts[0][:3] + "***@" + parts[1] if len(parts) == 2 else current_user.email

    return {
        "status":             "sent",
        "message":            f"Verification code sent to {masked}",
        "expires_in_minutes": 10,
    }


@router.post("/password/change")
def change_password(
    body:         ChangePasswordRequest,
    current_user: User    = Depends(get_current_user),
    db:           Session = Depends(get_db),
):
    """Step 2 of password change — verify OTP then set new password."""
    from security import hash_password

    if not current_user.otp_code:
        raise HTTPException(status_code=400, detail="No OTP requested. Request a verification code first.")

    if current_user.otp_type != "password_change":
        raise HTTPException(status_code=400, detail="Invalid OTP type.")

    if not current_user.otp_expires_at or datetime.utcnow() > current_user.otp_expires_at:
        raise HTTPException(status_code=400, detail="Verification code expired. Request a new one.")

    if body.otp_code.strip() != current_user.otp_code:
        raise HTTPException(status_code=400, detail="Invalid verification code.")

    if len(body.new_password) < 8:
        raise HTTPException(status_code=400, detail="Password must be at least 8 characters.")

    if body.new_password != body.confirm_password:
        raise HTTPException(status_code=400, detail="Passwords do not match.")

    if not re.search(r'[A-Z]', body.new_password):
        raise HTTPException(status_code=400, detail="Password must contain at least one uppercase letter.")

    if not re.search(r'[0-9]', body.new_password):
        raise HTTPException(status_code=400, detail="Password must contain at least one number.")

    current_user.password_hash        = hash_password(body.new_password)
    current_user.otp_code             = None
    current_user.otp_expires_at       = None
    current_user.otp_type             = None
    current_user.last_password_change = datetime.utcnow()

    try:
        db.commit()
    except Exception:
        db.rollback()
        raise HTTPException(status_code=500, detail="Failed to update password.")

    # Confirmation email
    try:
        from services.email_service import send_email, _base_template
        content = f"""
            <h1>Password Changed Successfully</h1>
            <p>Hi {(current_user.full_name or 'there').split()[0]},</p>
            <p>Your NEXUS account password was changed on
               <strong>{datetime.utcnow().strftime('%B %d, %Y at %H:%M UTC')}</strong>.</p>
            <div class="alert-box alert-danger">
              <div class="alert-title">Not you?</div>
              <div class="alert-body">
                If you did not make this change, contact us immediately at
                nexusaiofficial0@gmail.com.
              </div>
            </div>
        """
        send_email(
            to_email  = current_user.email,
            subject   = "NEXUS: Your password was changed",
            html_body = _base_template(content),
            text_body = "Your NEXUS password was changed. If not you, contact us immediately.",
        )
    except Exception:
        pass

    logger.info(f"Password changed for {current_user.email}")
    return {"status": "success", "message": "Password changed successfully."}


# ── 2FA TOTP ───────────────────────────────────────────────────

@router.post("/2fa/setup")
def setup_2fa(
    current_user: User    = Depends(get_current_user),
    db:           Session = Depends(get_db),
):
    """Generate TOTP secret and QR code for Google Authenticator."""
    secret   = pyotp.random_base32()
    totp     = pyotp.TOTP(secret)
    uri      = totp.provisioning_uri(name=current_user.email, issuer_name="NEXUS")

    qr_data_url = None
    try:
        qr = qrcode.QRCode(version=1, error_correction=qrcode.constants.ERROR_CORRECT_L, box_size=8, border=2)
        qr.add_data(uri)
        qr.make(fit=True)
        img    = qr.make_image(fill_color="black", back_color="white")
        buffer = io.BytesIO()
        img.save(buffer, format="PNG")
        buffer.seek(0)
        qr_data_url = f"data:image/png;base64,{base64.b64encode(buffer.read()).decode()}"
    except Exception as e:
        logger.error(f"QR code generation failed: {e}")

    current_user.totp_secret = secret
    try:
        db.commit()
    except Exception:
        db.rollback()
        raise HTTPException(status_code=500, detail="Failed to save 2FA secret.")

    return {
        "secret":  secret,
        "qr_code": qr_data_url,
        "account": current_user.email,
        "issuer":  "NEXUS",
    }


@router.post("/2fa/verify-and-enable")
def verify_and_enable_2fa(
    body:         dict,
    current_user: User    = Depends(get_current_user),
    db:           Session = Depends(get_db),
):
    """Verify TOTP code and enable 2FA."""
    code = str(body.get("code", "")).strip()

    if not current_user.totp_secret:
        raise HTTPException(status_code=400, detail="2FA setup not initiated. Call /setup first.")

    totp = pyotp.TOTP(current_user.totp_secret)
    if not totp.verify(code, valid_window=1):
        raise HTTPException(status_code=400, detail="Invalid code. Make sure your authenticator app is synced.")

    current_user.two_fa_enabled = True
    try:
        db.commit()
    except Exception:
        db.rollback()
        raise HTTPException(status_code=500, detail="Failed to enable 2FA.")

    logger.info(f"2FA enabled for {current_user.email}")
    return {"status": "enabled", "message": "Two-factor authentication is now active."}


@router.post("/2fa/disable")
def disable_2fa(
    body:         dict,
    current_user: User    = Depends(get_current_user),
    db:           Session = Depends(get_db),
):
    """Disable 2FA after verifying current TOTP code."""
    code = str(body.get("code", "")).strip()

    if not getattr(current_user, 'two_fa_enabled', False):
        raise HTTPException(status_code=400, detail="2FA is not enabled.")

    if not current_user.totp_secret:
        raise HTTPException(status_code=400, detail="No 2FA secret found.")

    totp = pyotp.TOTP(current_user.totp_secret)
    if not totp.verify(code, valid_window=1):
        raise HTTPException(status_code=400, detail="Invalid code. Enter the current code from your authenticator app.")

    current_user.two_fa_enabled = False
    current_user.totp_secret    = None
    try:
        db.commit()
    except Exception:
        db.rollback()
        raise HTTPException(status_code=500, detail="Failed to disable 2FA.")

    logger.info(f"2FA disabled for {current_user.email}")
    return {"status": "disabled", "message": "Two-factor authentication has been disabled."}


# ── Security Status ────────────────────────────────────────────

@router.get("/status")
def get_security_status(
    current_user: User    = Depends(get_current_user),
    db:           Session = Depends(get_db),
):
    """Get security status for current user."""
    try:
        db.refresh(current_user)
    except Exception:
        pass

    last_pw = getattr(current_user, 'last_password_change', None)

    return {
        "two_fa_enabled":       bool(getattr(current_user, 'two_fa_enabled', False)),
        "verify_method":        getattr(current_user, 'verify_method', 'email') or 'email',
        "is_google_account":    (getattr(current_user, 'verify_method', '') == 'google'),
        "last_password_change": last_pw.isoformat() if last_pw else None,
        "email_verified":       bool(current_user.is_verified),
        "account_age_days":     (
            (datetime.utcnow() - current_user.created_at).days
            if current_user.created_at else 0
        ),
    }
