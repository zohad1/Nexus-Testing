import io
import json
import zipfile
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from typing import Any, Dict, Optional
from pydantic import BaseModel, validator

from dependencies import get_db, get_current_user, require_admin
from models.user import User
from services import user_service
from services.audit_service import log_action
from services.sms_service import send_sms, format_phone
from services.email_service import generate_verification_code
from repositories.verification_repo import create_code, verify_code as _verify_code
from config import settings


class UpdateProfileRequest(BaseModel):
    full_name:    Optional[str] = None
    display_name: Optional[str] = None
    job_title:    Optional[str] = None
    company:      Optional[str] = None
    bio:          Optional[str] = None
    location:     Optional[str] = None
    timezone:     Optional[str] = None
    currency:     Optional[str] = None
    date_format:  Optional[str] = None
    linkedin_url: Optional[str] = None
    twitter_url:  Optional[str] = None
    github_url:   Optional[str] = None
    website_url:  Optional[str] = None
    avatar_url:   Optional[str] = None

    @validator("bio")
    def bio_max_length(cls, v):
        if v and len(v) > 500:
            raise ValueError("Bio must be under 500 characters")
        return v

    @validator("full_name")
    def name_min_length(cls, v):
        if v is not None and len(v.strip()) < 2:
            raise ValueError("Name must be at least 2 characters")
        return v.strip() if v else v

router = APIRouter()


@router.get("/me")
def get_my_profile(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get current user profile."""
    return user_service.get_user_profile(db, current_user.id)


@router.put("/me")
def update_my_profile(
    full_name: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Update current user profile."""
    if len(full_name.strip()) < 2:
        from fastapi import HTTPException, status
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Name must be at least 2 characters"
        )
    current_user.full_name = full_name.strip()
    db.commit()
    log_action(db, "PROFILE_UPDATED", user_id=current_user.id)
    return {"message": "Profile updated", "full_name": current_user.full_name}


@router.patch("/me")
def patch_my_profile(
    full_name: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Partially update current user profile (used by Google OAuth callback)."""
    from fastapi import HTTPException, status
    if full_name is not None:
        if len(full_name.strip()) < 2:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Name must be at least 2 characters"
            )
        current_user.full_name = full_name.strip()
    db.commit()
    log_action(db, "PROFILE_UPDATED", user_id=current_user.id)
    return {
        "message": "Profile updated",
        "full_name": current_user.full_name,
        "email": current_user.email,
        "role": current_user.role,
    }


@router.get("/")
def list_users(
    role:      Optional[str]  = Query(None),
    is_active: Optional[bool] = Query(None),
    page:      int            = Query(1, ge=1),
    page_size: int            = Query(20, ge=1, le=100),
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    """
    Get all users. Admin only.
    Supports filtering by role and active status.
    """
    return user_service.get_all_users(db, role, is_active, page, page_size)


@router.get("/my-plan")
def get_my_plan(
    current_user: User    = Depends(get_current_user),
    db:           Session = Depends(get_db)
):
    """
    Get current user plan details and feature flags.
    Always refreshes from DB to catch admin role changes.
    """
    from utils.permissions import get_user_features, get_plan_name, get_plan_price
    # Refresh from DB — catches role changes made by admin without re-login
    db.refresh(current_user)
    role = current_user.role or "analyst"
    return {
        "role":       role,
        "plan_name":  get_plan_name(role),
        "plan_price": get_plan_price(role),
        "features":   get_user_features(role),
        "email":      current_user.email,
        "is_active":  current_user.is_active,
    }


# ── Data Export ───────────────────────────────────────────────────────────────

@router.get("/export-data")
def export_user_data(
    current_user: User    = Depends(get_current_user),
    db:           Session = Depends(get_db),
):
    """Export all user data as a downloadable ZIP file."""
    from models.report       import Report
    from models.notification import Notification
    from models.alert        import AnomalyAlert
    from models.holding      import Holding
    from models.portfolio    import Portfolio
    from sqlalchemy          import desc

    try:
        db.refresh(current_user)
    except Exception:
        pass

    export = {
        "exported_at":   datetime.utcnow().isoformat(),
        "nexus_version": "1.0.0",
        "user": {
            "id":           current_user.id,
            "full_name":    current_user.full_name,
            "email":        current_user.email,
            "role":         current_user.role,
            "is_verified":  current_user.is_verified,
            "created_at":   current_user.created_at.isoformat() if current_user.created_at else None,
            "display_name": getattr(current_user, "display_name",  None),
            "job_title":    getattr(current_user, "job_title",     None),
            "company":      getattr(current_user, "company",       None),
            "bio":          getattr(current_user, "bio",           None),
            "location":     getattr(current_user, "location",      None),
            "timezone":     getattr(current_user, "timezone",      None),
            "currency":     getattr(current_user, "currency",      None),
            "website_url":  getattr(current_user, "website_url",   None),
            "linkedin_url": getattr(current_user, "linkedin_url",  None),
            "github_url":   getattr(current_user, "github_url",    None),
        },
        "preferences": {
            "timezone":            getattr(current_user, "timezone",           "UTC"),
            "currency":            getattr(current_user, "currency",           "USD"),
            "date_format":         getattr(current_user, "date_format",        "MM/DD/YYYY"),
            "anomaly_sensitivity": getattr(current_user, "anomaly_sensitivity", 7.0),
            "min_severity_email":  getattr(current_user, "min_severity_email", "high"),
            "quiet_hours_enabled": getattr(current_user, "quiet_hours_enabled", False),
            "quiet_hours_start":   getattr(current_user, "quiet_hours_start",  "22:00"),
            "quiet_hours_end":     getattr(current_user, "quiet_hours_end",    "08:00"),
        },
        "holdings":       [],
        "reports":        [],
        "notifications":  [],
        "anomaly_alerts": [],
    }

    # Holdings — via portfolio join
    try:
        portfolio = db.query(Portfolio).filter(Portfolio.user_id == current_user.id).first()
        if portfolio:
            holdings = db.query(Holding).filter(Holding.portfolio_id == portfolio.id).all()
            export["holdings"] = [{
                "symbol":        h.symbol,
                "quantity":      float(h.quantity),
                "entry_price":   float(h.entry_price),
                "current_value": float(h.current_value or 0),
                "created_at":    h.created_at.isoformat() if h.created_at else None,
            } for h in holdings]
    except Exception:
        pass

    # Reports
    try:
        reports = db.query(Report).filter(
            Report.user_id == current_user.id
        ).order_by(desc(Report.created_at)).limit(100).all()
        export["reports"] = [{
            "report_type": r.report_type,
            "period":      r.period,
            "format":      r.format,
            "file_size":   r.file_size,
            "status":      r.status,
            "created_at":  r.created_at.isoformat() if r.created_at else None,
        } for r in reports]
    except Exception:
        pass

    # Notifications
    try:
        notifs = db.query(Notification).filter(
            Notification.user_id == current_user.id
        ).order_by(desc(Notification.created_at)).limit(200).all()
        export["notifications"] = [{
            "title":      n.title,
            "message":    n.message,
            "type":       n.type,
            "severity":   n.severity,
            "is_read":    n.is_read,
            "created_at": n.created_at.isoformat() if n.created_at else None,
        } for n in notifs]
    except Exception:
        pass

    # Anomaly alerts — global table, recent year
    try:
        cutoff = datetime(datetime.utcnow().year - 1, 1, 1)
        alerts = db.query(AnomalyAlert).filter(
            AnomalyAlert.created_at >= cutoff
        ).order_by(desc(AnomalyAlert.created_at)).limit(500).all()
        export["anomaly_alerts"] = [{
            "coin":        a.coin,
            "severity":    a.severity,
            "score":       float(a.score or 0),
            "description": a.description,
            "alert_type":  a.alert_type,
            "created_at":  a.created_at.isoformat() if a.created_at else None,
        } for a in alerts]
    except Exception:
        pass

    # Build ZIP in memory
    zip_buffer = io.BytesIO()
    with zipfile.ZipFile(zip_buffer, "w", zipfile.ZIP_DEFLATED) as zf:
        zf.writestr(
            "nexus_export/data.json",
            json.dumps(export, indent=2, default=str),
        )
        if export["holdings"]:
            rows = ["Symbol,Quantity,Entry Price,Current Value,Added On"]
            for h in export["holdings"]:
                rows.append(f'{h["symbol"]},{h["quantity"]},{h["entry_price"]},{h["current_value"]},{h["created_at"] or ""}')
            zf.writestr("nexus_export/holdings.csv", "\n".join(rows))
        if export["notifications"]:
            rows = ["Title,Type,Severity,Read,Date"]
            for n in export["notifications"]:
                title = n["title"].replace('"', "'")
                rows.append(f'"{title}",{n["type"]},{n["severity"]},{n["is_read"]},{n["created_at"] or ""}')
            zf.writestr("nexus_export/notifications.csv", "\n".join(rows))
        readme = (
            f"NEXUS Data Export\n=================\n"
            f"Exported: {datetime.utcnow().strftime('%B %d, %Y at %H:%M UTC')}\n"
            f"Account:  {current_user.email}\n\n"
            f"Files included:\n"
            f"  data.json         — Complete account data in JSON format\n"
            f"  holdings.csv      — Portfolio positions (if any)\n"
            f"  notifications.csv — Alert and notification history (if any)\n\n"
            f"For questions contact: nexusaiofficial0@gmail.com\n"
        )
        zf.writestr("nexus_export/README.txt", readme)

    zip_buffer.seek(0)
    filename = (
        f"nexus_export_{current_user.email.split('@')[0]}_"
        f"{datetime.utcnow().strftime('%Y%m%d')}.zip"
    )
    return StreamingResponse(
        zip_buffer,
        media_type = "application/zip",
        headers    = {"Content-Disposition": f"attachment; filename={filename}"},
    )


# ── Delete Account ────────────────────────────────────────────────────────────

class DeleteAccountRequest(BaseModel):
    password:     str
    confirm_text: str


@router.post("/delete-account")
def delete_account(
    body:         DeleteAccountRequest,
    current_user: User    = Depends(get_current_user),
    db:           Session = Depends(get_db),
):
    """Permanently delete user account and all associated data."""
    from security import verify_password

    if body.confirm_text.strip().upper() != "DELETE":
        raise HTTPException(status_code=400, detail='Type "DELETE" exactly to confirm account deletion')

    verify_method = getattr(current_user, "verify_method", "email")
    if verify_method != "google":
        if not body.password:
            raise HTTPException(status_code=400, detail="Password is required to delete your account")
        if not verify_password(body.password, current_user.password_hash):
            raise HTTPException(status_code=400, detail="Incorrect password")

    user_email = current_user.email
    user_id    = current_user.id

    try:
        from models.holding      import Holding
        from models.report       import Report
        from models.notification import Notification
        from models.portfolio    import Portfolio

        portfolio = db.query(Portfolio).filter(Portfolio.user_id == user_id).first()
        if portfolio:
            db.query(Holding).filter(
                Holding.portfolio_id == portfolio.id
            ).delete(synchronize_session=False)
            db.delete(portfolio)

        db.query(Report).filter(
            Report.user_id == user_id
        ).delete(synchronize_session=False)

        db.query(Notification).filter(
            Notification.user_id == user_id
        ).delete(synchronize_session=False)

        db.delete(current_user)
        db.commit()

        log_action(db, "ACCOUNT_DELETED", user_id=user_id, details=f"Self-deleted: {user_email}")

        try:
            from services.email_service import send_nexus_email
            send_nexus_email(
                to_email     = user_email,
                subject      = "Your NEXUS account has been deleted",
                title        = "Account Deleted",
                subtitle     = f"Your account ({user_email}) has been permanently deleted.",
                badge_text   = "ACCOUNT DELETED",
                badge_color  = "badge-red",
                body_text    = (
                    f"Your NEXUS account and all associated data were permanently deleted on "
                    f"{datetime.utcnow().strftime('%B %d, %Y at %H:%M UTC')}. "
                    f"This action cannot be undone. If you did not request this, "
                    f"contact nexusaiofficial0@gmail.com immediately."
                ),
            )
        except Exception:
            pass

        return {"status": "deleted", "message": "Account permanently deleted"}

    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Deletion failed: {str(e)}")


# ── Admin: get user by ID (wildcard — MUST stay after specific routes) ────────

@router.get("/{user_id}")
def get_user(
    user_id: int,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    """Get single user by ID. Admin only."""
    return user_service.get_user_profile(db, user_id)


@router.put("/{user_id}/role")
def change_role(
    user_id:  int,
    new_role: str,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    """Change user role. Admin only."""
    result = user_service.change_user_role(
        db, user_id, new_role, current_user.id
    )
    log_action(
        db, "ROLE_CHANGED",
        user_id=current_user.id,
        details=f"Changed user {user_id} role to {new_role}"
    )
    return result


@router.put("/{user_id}/toggle-status")
def toggle_status(
    user_id: int,
    current_user: User = Depends(require_admin),
    db: Session = Depends(get_db)
):
    """Enable or disable user account. Admin only."""
    result = user_service.toggle_user_status(
        db, user_id, current_user.id
    )
    log_action(
        db, "USER_STATUS_CHANGED",
        user_id=current_user.id,
        details=f"Toggled status for user {user_id}"
    )
    return result


@router.patch("/update-profile")
def update_profile(
    body:         UpdateProfileRequest,
    current_user: User    = Depends(get_current_user),
    db:           Session = Depends(get_db),
):
    """Update user profile fields."""
    updatable = [
        "full_name", "display_name", "job_title", "company",
        "bio", "location", "timezone", "currency", "date_format",
        "linkedin_url", "twitter_url", "github_url", "website_url",
        "avatar_url",
    ]

    updated_fields = []
    for field in updatable:
        value = getattr(body, field, None)
        if value is not None and hasattr(current_user, field):
            setattr(current_user, field, value)
            updated_fields.append(field)

    if not updated_fields:
        return {"status": "no_changes", "message": "No fields to update"}

    try:
        db.commit()
        db.refresh(current_user)
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Update failed: {str(e)}")

    log_action(db, "PROFILE_UPDATED", user_id=current_user.id,
               details=f"Updated fields: {', '.join(updated_fields)}")

    return {
        "status":         "success",
        "updated_fields": updated_fields,
        "full_name":      current_user.full_name,
        "display_name":   getattr(current_user, "display_name", "") or "",
        "avatar_url":     getattr(current_user, "avatar_url", "") or "",
    }


# ── Phone verification ────────────────────────────────────────────────────────

class PhoneSendRequest(BaseModel):
    phone:        str
    country_code: str = "+1"

    @validator("phone")
    def clean_phone(cls, v):
        v = v.strip().replace(" ", "").replace("-", "").replace("(", "").replace(")", "")
        if not v:
            raise ValueError("Phone number is required")
        return v


class PhoneVerifyRequest(BaseModel):
    phone: str
    code:  str

    @validator("code")
    def validate_code(cls, v):
        v = v.strip()
        if not v.isdigit() or len(v) != 6:
            raise ValueError("Code must be exactly 6 digits")
        return v


@router.post("/send-phone-otp")
def send_phone_otp(
    body:         PhoneSendRequest,
    current_user: User    = Depends(get_current_user),
    db:           Session = Depends(get_db),
):
    """Send OTP to a phone number for verification."""
    # Build E.164 number
    raw = body.phone
    cc  = body.country_code.strip()
    if not cc.startswith("+"):
        cc = "+" + cc

    # Strip leading 0 from local number if country code provided
    if raw.startswith("0"):
        raw = raw[1:]

    e164 = cc + raw if not raw.startswith("+") else raw

    # Check number not already taken by another user
    existing = db.query(User).filter(
        User.phone == e164,
        User.id    != current_user.id,
    ).first()
    if existing:
        raise HTTPException(status_code=400, detail="This phone number is already registered to another account")

    code = generate_verification_code()
    create_code(db, e164, code, "phone_verify")

    message = f"NEXUS verification code: {code}\nValid for 10 minutes. Do not share this code."
    sent = send_sms(e164, message)

    if not sent:
        # Always fall back to dev mode when SMS fails — log code to server console
        print(f"[DEV] Phone OTP for {e164}: {code}")
        return {
            "status":   "sent",
            "message":  f"Code sent to {e164} (SMS unavailable — check server logs)",
            "dev_code": code,
        }

    return {
        "status":  "sent",
        "message": f"Verification code sent to {e164}",
    }


@router.post("/verify-phone-otp")
def verify_phone_otp(
    body:         PhoneVerifyRequest,
    current_user: User    = Depends(get_current_user),
    db:           Session = Depends(get_db),
):
    """Verify OTP and save phone number to user profile."""
    raw  = body.phone.strip()
    # Normalise — accept whatever format was sent originally
    e164 = format_phone(raw) if not raw.startswith("+") else raw

    result = _verify_code(db, e164, body.code, "phone_verify")

    if not result["success"]:
        attempts_left = settings.MAX_VERIFICATION_ATTEMPTS
        msg = result["message"]
        exhausted = "Too many attempts" in msg
        raise HTTPException(
            status_code=400,
            detail={
                "message":   msg,
                "exhausted": exhausted,
            }
        )

    # Save phone to user record
    current_user.phone = e164
    try:
        db.commit()
        db.refresh(current_user)
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Could not save phone: {e}")

    log_action(db, "PHONE_VERIFIED", user_id=current_user.id, details=f"Phone verified: {e164}")

    return {
        "status": "verified",
        "phone":  e164,
        "message": "Phone number verified and saved successfully",
    }

