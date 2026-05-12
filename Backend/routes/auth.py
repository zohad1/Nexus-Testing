import httpx
import secrets
from urllib.parse import urlencode, quote

from fastapi import APIRouter, Depends, HTTPException, status, Request
from fastapi.responses import RedirectResponse
from sqlalchemy.orm import Session

from dependencies import get_db, get_current_user
from models.user import User
from schemas.auth import (
    RegisterRequest, LoginRequest, TokenResponse,
    RefreshRequest, UserResponse,
    ChangePasswordRequest, ForgotPasswordRequest,
    ResetPasswordRequest
)
from security import (
    hash_password, verify_password,
    create_access_token, create_refresh_token, decode_token
)
from repositories.verification_repo import verify_code
from services.email_service import send_welcome_email
from services.verification_service import (
    send_signup_verification,
    send_password_reset
)
from slowapi import Limiter
from slowapi.util import get_remote_address

router  = APIRouter()
limiter = Limiter(key_func=get_remote_address)

GOOGLE_AUTH_URL  = "https://accounts.google.com/o/oauth2/v2/auth"
GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token"
GOOGLE_USER_URL  = "https://www.googleapis.com/oauth2/v2/userinfo"
FRONTEND_URL     = "http://localhost:5173"


def _get_identifier_type(identifier: str) -> str:
    """Determine if identifier is email or phone."""
    if "@" in identifier:
        return "email"
    return "phone"


@router.post("/send-code")
@limiter.limit("3/minute")
def send_verification_code(
    request: Request,
    full_name:  str,
    identifier: str,
    method:     str = "email",
    db: Session = Depends(get_db)
):
    """
    Step 1 of signup flow.
    Send a 6-digit verification code to email or phone.
    Call this when user clicks Get Started and submits their details.
    """
    return send_signup_verification(
        db         = db,
        identifier = identifier.strip().lower(),
        full_name  = full_name.strip(),
        method     = method
    )


@router.post("/register", response_model=TokenResponse, status_code=201)
@limiter.limit("5/minute")
def register(
    request:     Request,
    body:        RegisterRequest,
    db: Session  = Depends(get_db)
):
    """
    Step 2 of signup flow.
    Called after user has entered and verified their 6-digit code.
    Verifies the code then creates the account.
    """
    identifier = body.identifier.strip().lower()
    id_type    = _get_identifier_type(identifier)

    # Verify the code first
    result = verify_code(db, identifier, body.verify_code, "signup")
    if not result["success"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=result["message"]
        )

    # Check account does not already exist
    if id_type == "email":
        existing = db.query(User).filter(User.email == identifier).first()
    else:
        existing = db.query(User).filter(User.phone == identifier).first()

    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="An account with this email or phone already exists"
        )

    # ALWAYS create as analyst — upgrade requests are submitted separately
    new_user = User(
        full_name     = body.full_name,
        password_hash = hash_password(body.password),
        role          = "analyst",
        is_active     = True,
        is_verified   = True,
        verify_method = id_type,
    )

    if id_type == "email":
        new_user.email = identifier
    else:
        new_user.phone = identifier

    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    # Welcome email always uses Analyst plan — upgrade email sent separately
    if id_type == "email":
        send_welcome_email(identifier, new_user.full_name, "Analyst")

    # Generate tokens
    token_data    = {"user_id": new_user.id, "role": new_user.role}
    access_token  = create_access_token(token_data)
    refresh_token = create_refresh_token(token_data)

    return TokenResponse(
        access_token  = access_token,
        refresh_token = refresh_token,
        user_id       = new_user.id,
        email         = new_user.email,
        phone         = new_user.phone,
        full_name     = new_user.full_name,
        role          = new_user.role,
        is_verified   = new_user.is_verified,
    )


@router.post("/login", response_model=TokenResponse)
@limiter.limit("5/minute")
def login(
    request: Request,
    body:    LoginRequest,
    db: Session = Depends(get_db)
):
    """
    Login with email/phone and password.
    Returns JWT access and refresh tokens.
    """
    identifier = body.identifier.strip().lower()
    id_type    = _get_identifier_type(identifier)

    # Find user by email or phone
    if id_type == "email":
        user = db.query(User).filter(User.email == identifier).first()
    else:
        user = db.query(User).filter(User.phone == identifier).first()

    invalid_error = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )

    if not user:
        raise invalid_error

    if not verify_password(body.password, user.password_hash):
        raise invalid_error

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account disabled. Contact administrator."
        )

    if not user.is_verified:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account not verified. Please complete email or SMS verification."
        )

    token_data    = {"user_id": user.id, "role": user.role}
    access_token  = create_access_token(token_data)
    refresh_token = create_refresh_token(token_data)

    try:
        from services.notification_service import create_login_notification
        create_login_notification(
            db         = db,
            user_id    = user.id,
            email      = user.email,
            method     = "email",
            ip_address = request.client.host if request.client else None,
        )
    except Exception:
        pass

    return TokenResponse(
        access_token  = access_token,
        refresh_token = refresh_token,
        user_id       = user.id,
        email         = user.email,
        phone         = user.phone,
        full_name     = user.full_name,
        role          = user.role,
        is_verified   = user.is_verified,
    )


@router.post("/logout")
def logout(current_user: User = Depends(get_current_user)):
    """Logout. Client should delete stored tokens."""
    return {"message": "Logged out successfully"}


@router.get("/me")
def get_me(
    current_user: User    = Depends(get_current_user),
    db:           Session = Depends(get_db),
):
    """Get current user profile with all fields."""
    try:
        db.refresh(current_user)
    except Exception:
        pass

    return {
        "id":            current_user.id,
        "full_name":     current_user.full_name     or "",
        "display_name":  getattr(current_user, "display_name",  None) or "",
        "email":         current_user.email          or "",
        "phone":         getattr(current_user, "phone",         None) or "",
        "job_title":     getattr(current_user, "job_title",     None) or "",
        "company":       getattr(current_user, "company",       None) or "",
        "bio":           getattr(current_user, "bio",           None) or "",
        "location":      getattr(current_user, "location",      None) or "",
        "avatar_url":    getattr(current_user, "avatar_url",    None) or "",
        "timezone":      getattr(current_user, "timezone",      None) or "PKT",
        "currency":      getattr(current_user, "currency",      None) or "USD",
        "date_format":   getattr(current_user, "date_format",   None) or "MM/DD/YYYY",
        "linkedin_url":  getattr(current_user, "linkedin_url",  None) or "",
        "twitter_url":   getattr(current_user, "twitter_url",   None) or "",
        "github_url":    getattr(current_user, "github_url",    None) or "",
        "website_url":   getattr(current_user, "website_url",   None) or "",
        "role":          current_user.role           or "analyst",
        "is_verified":   current_user.is_verified    or False,
        "is_active":     current_user.is_active      or False,
        "verify_method": getattr(current_user, "verify_method", "email") or "email",
        "created_at":    current_user.created_at.isoformat() if current_user.created_at else None,
    }


@router.post("/refresh", response_model=TokenResponse)
def refresh_token(body: RefreshRequest, db: Session = Depends(get_db)):
    """Get new access token using refresh token."""
    token_data = decode_token(body.refresh_token)

    if token_data["payload"].get("type") != "refresh":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid refresh token"
        )

    user = db.query(User).filter(User.id == token_data["user_id"]).first()
    if not user or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found or disabled"
        )

    new_data      = {"user_id": user.id, "role": user.role}
    access_token  = create_access_token(new_data)
    refresh_token = create_refresh_token(new_data)

    return TokenResponse(
        access_token  = access_token,
        refresh_token = refresh_token,
        user_id       = user.id,
        email         = user.email,
        phone         = user.phone,
        full_name     = user.full_name,
        role          = user.role,
        is_verified   = user.is_verified,
    )


@router.post("/forgot-password")
@limiter.limit("3/minute")
def forgot_password(
    request: Request,
    body:    ForgotPasswordRequest,
    db: Session = Depends(get_db)
):
    """
    Send password reset code to email or SMS.
    Always returns success to prevent user enumeration.
    """
    return send_password_reset(
        db         = db,
        identifier = body.identifier.strip().lower(),
        method     = body.method
    )


@router.post("/reset-password")
def reset_password(body: ResetPasswordRequest, db: Session = Depends(get_db)):
    """
    Verify reset code and set new password.
    """
    from services.verification_service import confirm_password_reset
    return confirm_password_reset(
        db           = db,
        identifier   = body.identifier.strip().lower(),
        code         = body.code,
        new_password = body.new_password
    )


@router.put("/change-password")
def change_password(
    body:         ChangePasswordRequest,
    current_user: User    = Depends(get_current_user),
    db:           Session = Depends(get_db)
):
    """Change password for authenticated user."""
    if not verify_password(body.current_password, current_user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect"
        )
    current_user.password_hash = hash_password(body.new_password)
    db.commit()
    return {"message": "Password changed successfully"}


# ── Google OAuth ──────────────────────────────────────────────────────────────

@router.get("/google/login")
def google_login():
    """Returns Google OAuth authorization URL. Frontend redirects user to this URL."""
    from config import settings

    if not settings.GOOGLE_CLIENT_ID:
        raise HTTPException(
            status_code=503,
            detail="Google OAuth not configured. Add GOOGLE_CLIENT_ID to .env"
        )

    params = {
        "client_id":     settings.GOOGLE_CLIENT_ID,
        "redirect_uri":  settings.GOOGLE_REDIRECT_URI,
        "response_type": "code",
        "scope":         "openid email profile",
        "access_type":   "offline",
        "prompt":        "select_account",
    }

    auth_url = f"{GOOGLE_AUTH_URL}?{urlencode(params)}"
    print(f"[Google OAuth] Auth URL generated")
    return {"url": auth_url}


@router.get("/google/callback")
async def google_callback(
    code:  str     = None,
    error: str     = None,
    db:    Session = Depends(get_db),
):
    """
    Google redirects here after user authenticates.
    Exchanges code for user info, creates account or logs in existing user,
    then redirects to frontend /auth/callback with JWT token.
    """
    from config import settings

    if error:
        print(f"[Google OAuth] Error from Google: {error}")
        return RedirectResponse(f"{FRONTEND_URL}/login?error=oauth_denied")

    if not code:
        return RedirectResponse(f"{FRONTEND_URL}/login?error=no_code")

    async with httpx.AsyncClient() as client:

        # Step 1: Exchange code for access token
        try:
            token_res = await client.post(
                GOOGLE_TOKEN_URL,
                data={
                    "code":          code,
                    "client_id":     settings.GOOGLE_CLIENT_ID,
                    "client_secret": settings.GOOGLE_CLIENT_SECRET,
                    "redirect_uri":  settings.GOOGLE_REDIRECT_URI,
                    "grant_type":    "authorization_code",
                },
                headers={"Content-Type": "application/x-www-form-urlencoded"},
                timeout=15,
            )

            if token_res.status_code != 200:
                print(f"[Google OAuth] Token exchange failed: {token_res.text}")
                return RedirectResponse(f"{FRONTEND_URL}/login?error=token_failed")

            tokens       = token_res.json()
            access_token = tokens.get("access_token")

            if not access_token:
                return RedirectResponse(f"{FRONTEND_URL}/login?error=no_access_token")

        except Exception as e:
            print(f"[Google OAuth] Token exchange error: {e}")
            return RedirectResponse(f"{FRONTEND_URL}/login?error=token_exception")

        # Step 2: Get user info from Google
        try:
            user_res = await client.get(
                GOOGLE_USER_URL,
                headers={"Authorization": f"Bearer {access_token}"},
                timeout=10,
            )

            if user_res.status_code != 200:
                return RedirectResponse(f"{FRONTEND_URL}/login?error=userinfo_failed")

            google_user = user_res.json()

        except Exception as e:
            print(f"[Google OAuth] User info error: {e}")
            return RedirectResponse(f"{FRONTEND_URL}/login?error=userinfo_exception")

    google_email   = google_user.get("email", "").strip().lower()
    google_name    = google_user.get("name", "")
    google_id      = google_user.get("id", "")
    email_verified = google_user.get("verified_email", False)

    print(f"[Google OAuth] User: {google_email} verified={email_verified}")

    if not google_email:
        return RedirectResponse(f"{FRONTEND_URL}/login?error=no_email")

    if not email_verified:
        return RedirectResponse(f"{FRONTEND_URL}/login?error=email_not_verified")

    existing_user = db.query(User).filter(User.email == google_email).first()

    if existing_user:
        # ── EXISTING USER: log in ─────────────────────────────────────────────
        if not existing_user.is_active:
            return RedirectResponse(f"{FRONTEND_URL}/login?error=account_disabled")

        if not existing_user.google_id:
            existing_user.google_id = google_id
            try:
                db.commit()
            except Exception:
                db.rollback()

        jwt_token = create_access_token({"user_id": existing_user.id, "role": existing_user.role})

        try:
            from services.audit_service import log_action
            log_action(db, "GOOGLE_LOGIN", user_id=existing_user.id,
                       details=f"Login via Google OAuth ({google_email})")
        except Exception:
            pass

        try:
            from services.notification_service import create_login_notification
            create_login_notification(
                db=db, user_id=existing_user.id,
                email=existing_user.email, method="google",
            )
        except Exception:
            pass

        print(f"[Google OAuth] Existing user logged in: {google_email}")
        safe_name = quote(existing_user.full_name or "")
        return RedirectResponse(
            f"{FRONTEND_URL}/auth/callback"
            f"?token={jwt_token}&name={safe_name}&role={existing_user.role}&new=false"
        )

    else:
        # ── NEW USER: create account ──────────────────────────────────────────
        random_password = secrets.token_urlsafe(32)
        new_user = User(
            full_name     = google_name or google_email.split("@")[0],
            email         = google_email,
            password_hash = hash_password(random_password),
            role          = "analyst",
            is_active     = True,
            is_verified   = True,
            verify_method = "google",
            google_id     = google_id,
        )

        try:
            db.add(new_user)
            db.commit()
            db.refresh(new_user)
        except Exception as e:
            db.rollback()
            print(f"[Google OAuth] Create user error: {e}")
            return RedirectResponse(f"{FRONTEND_URL}/login?error=create_failed")

        try:
            send_welcome_email(google_email, new_user.full_name, "Analyst")
        except Exception as e:
            print(f"[Google OAuth] Welcome email error: {e}")

        try:
            from services.audit_service import log_action
            log_action(db, "GOOGLE_SIGNUP", user_id=new_user.id,
                       details=f"New account via Google OAuth ({google_email})")
        except Exception:
            pass

        jwt_token = create_access_token({"user_id": new_user.id, "role": new_user.role})

        print(f"[Google OAuth] New user created: {google_email}")
        safe_name = quote(new_user.full_name or "")
        return RedirectResponse(
            f"{FRONTEND_URL}/auth/callback"
            f"?token={jwt_token}&name={safe_name}&role={new_user.role}&new=true"
        )
