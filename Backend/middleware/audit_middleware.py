"""
Audit Middleware for NEXUS
Automatically logs every API request to the audit_logs table.
"""
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import Response
from database import SessionLocal
from models.audit import AuditLog
from security import decode_token
from datetime import datetime
import json


# Actions we do NOT log (too frequent, not useful)
SKIP_PATHS = {
    "/health",
    "/docs",
    "/redoc",
    "/openapi.json",
    "/prices/latest",    # Logged separately by scheduler
}

# Only log these HTTP methods
LOG_METHODS = {"POST", "PUT", "DELETE", "PATCH"}


class AuditMiddleware(BaseHTTPMiddleware):
    """
    Middleware that logs user actions to the audit_logs table.
    Captures: user, action, IP address, status code.
    """

    async def dispatch(self, request: Request, call_next) -> Response:
        response = await call_next(request)

        # Skip paths that are too frequent or not useful
        if request.url.path in SKIP_PATHS:
            return response

        # Only log write operations + auth
        should_log = (
            request.method in LOG_METHODS or
            request.url.path.startswith("/auth/")
        )

        if not should_log:
            return response

        try:
            # Extract user info from JWT token if present
            user_id = None
            user_email = None

            auth_header = request.headers.get("Authorization", "")
            if auth_header.startswith("Bearer "):
                token = auth_header[7:]
                try:
                    token_data = decode_token(token)
                    user_id = token_data.get("user_id")
                except Exception:
                    pass  # Token invalid — still log but without user

            # Build action string from method + path
            action = f"{request.method} {request.url.path}"

            # Determine status
            status = "success" if response.status_code < 400 else "failed"

            # Get client IP
            ip_address = request.headers.get(
                "X-Forwarded-For",
                request.client.host if request.client else "unknown"
            )

            # Get user agent
            user_agent = request.headers.get("User-Agent", "")[:255]

            # Save audit log to database
            db = SessionLocal()
            try:
                log = AuditLog(
                    user_id=user_id,
                    user_email=user_email,
                    action=action[:100],
                    details=f"Status: {response.status_code}",
                    ip_address=ip_address[:50],
                    user_agent=user_agent,
                    status=status,
                    created_at=datetime.utcnow(),
                )
                db.add(log)
                db.commit()
            finally:
                db.close()

        except Exception as e:
            # Never let audit logging break the actual request
            print(f"Audit logging error: {e}")

        return response
