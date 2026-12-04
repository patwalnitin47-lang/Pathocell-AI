"""
PathoCell AI - Authentication and Audit Schemas
"""

from typing import Optional
from datetime import datetime
from pydantic import BaseModel, EmailStr


class LoginRequest(BaseModel):
    email: str
    password: str
    role: Optional[str] = "Pathologist"


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: "UserResponse"


class UserResponse(BaseModel):
    id: int
    email: str
    name: str
    initials: str
    role: str

    class Config:
        from_attributes = True


class AuditLogResponse(BaseModel):
    id: int
    timestamp: datetime
    user_name: str
    user_role: str
    action: str
    slide_id: Optional[str] = None
    patient_id: Optional[str] = None
    details: Optional[str] = None

    class Config:
        from_attributes = True
