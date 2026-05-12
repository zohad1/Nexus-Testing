from pydantic import BaseModel, validator
from typing import Optional
from datetime import datetime


class UpgradeRequestCreate(BaseModel):
    requested_role: str

    @validator("requested_role")
    def validate_role(cls, v):
        allowed = ["trader", "portfolio_manager", "admin"]
        if v not in allowed:
            raise ValueError(f"Role must be one of: {', '.join(allowed)}")
        return v


class UpgradeRequestResponse(BaseModel):
    id:             int
    user_id:        int
    user_email:     str
    user_name:      str
    current_role:   str
    requested_role: str
    status:         str
    admin_note:     Optional[str]
    created_at:     datetime

    class Config:
        from_attributes = True


class ReviewUpgradeRequest(BaseModel):
    status:     str
    admin_note: Optional[str] = None

    @validator("status")
    def validate_status(cls, v):
        if v not in ["approved", "rejected"]:
            raise ValueError("Status must be approved or rejected")
        return v
