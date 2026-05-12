from pydantic import BaseModel, EmailStr, validator
from typing import Optional, Literal


class SendCodeRequest(BaseModel):
    full_name:  str
    identifier: str
    method: Literal["email", "sms"] = "email"

    @validator("full_name")
    def validate_name(cls, v):
        if len(v.strip()) < 2:
            raise ValueError("Name must be at least 2 characters")
        return v.strip()

    @validator("identifier")
    def validate_identifier(cls, v):
        v = v.strip()
        if not v:
            raise ValueError("Email or phone is required")
        return v.lower()


class RegisterRequest(BaseModel):
    full_name:   str
    identifier:  str
    password:    str
    role:        Optional[str] = "analyst"
    verify_code: str

    @validator("password")
    def password_strength(cls, v):
        if len(v) < 8:
            raise ValueError("Password must be at least 8 characters")
        if not any(c.isdigit() for c in v):
            raise ValueError("Password must contain at least one number")
        if not any(c.isalpha() for c in v):
            raise ValueError("Password must contain at least one letter")
        return v

    @validator("role")
    def validate_role(cls, v):
        allowed = ["analyst", "trader", "portfolio_manager"]
        if v not in allowed:
            raise ValueError(f"Role must be one of: {', '.join(allowed)}")
        return v

    @validator("verify_code")
    def validate_code(cls, v):
        v = v.strip()
        if not v.isdigit() or len(v) != 6:
            raise ValueError("Verification code must be 6 digits")
        return v


class LoginRequest(BaseModel):
    identifier: str
    password:   str

    @validator("identifier")
    def validate_identifier(cls, v):
        return v.strip().lower()


class TokenResponse(BaseModel):
    access_token:  str
    refresh_token: str
    token_type:    str = "bearer"
    user_id:       int
    email:         Optional[str]
    phone:         Optional[str]
    full_name:     str
    role:          str
    is_verified:   bool


class RefreshRequest(BaseModel):
    refresh_token: str


class UserResponse(BaseModel):
    id:          int
    email:       Optional[str]
    phone:       Optional[str]
    full_name:   str
    role:        str
    is_active:   bool
    is_verified: bool

    class Config:
        from_attributes = True


class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password:     str

    @validator("new_password")
    def password_strength(cls, v):
        if len(v) < 8:
            raise ValueError("Must be at least 8 characters")
        if not any(c.isdigit() for c in v):
            raise ValueError("Must contain at least one number")
        return v


class ForgotPasswordRequest(BaseModel):
    identifier: str
    method: Literal["email", "sms"] = "email"


class ResetPasswordRequest(BaseModel):
    identifier:   str
    code:         str
    new_password: str

    @validator("new_password")
    def password_strength(cls, v):
        if len(v) < 8:
            raise ValueError("Must be at least 8 characters")
        if not any(c.isdigit() for c in v):
            raise ValueError("Must contain at least one number")
        return v
