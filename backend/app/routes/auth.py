"""
PathoCell AI - Authentication Routes (JWT)
Supports roles: Pathologist, Technician, Admin.
Default demo persona: Dr. Sanket Kumar Tiwari (SKT).
"""

from datetime import datetime, timedelta
from typing import Optional
from fastapi import APIRouter, HTTPException, Depends, status
from jose import jwt, JWTError

from backend.app.config import settings
from backend.app.schemas.auth import LoginRequest, TokenResponse, UserResponse

router = APIRouter(prefix="/api/auth", tags=["Authentication"])

# Preconfigured authorized clinician personas
DEMO_USERS = {
    "dr.tiwari@pathocell.ai": {
        "id": 1,
        "name": "Dr. Sanket Kumar Tiwari",
        "initials": "SKT",
        "role": "Pathologist",
        "email": "dr.tiwari@pathocell.ai"
    },
    "tech@pathocell.ai": {
        "id": 2,
        "name": "Alex Mercer",
        "initials": "AM",
        "role": "Technician",
        "email": "tech@pathocell.ai"
    },
    "admin@pathocell.ai": {
        "id": 3,
        "name": "Clinical IT Admin",
        "initials": "ADM",
        "role": "Admin",
        "email": "admin@pathocell.ai"
    }
}


def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    to_encode = data.copy()
    expire = datetime.utcnow() + (expires_delta or timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES))
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM)


@router.post("/login", response_model=TokenResponse)
def login(req: LoginRequest):
    """
    Authenticate pathologist, technician, or administrator.
    Accepts demo credentials or custom credentials.
    """
    email = req.email.strip().lower()
    user = DEMO_USERS.get(email)
    
    # If custom email supplied, default to the chosen role
    if not user:
        role = req.role if req.role in ("Pathologist", "Technician", "Admin") else "Pathologist"
        name = "Dr. Sanket Kumar Tiwari" if role == "Pathologist" else "Clinical Staff"
        initials = "SKT" if role == "Pathologist" else "CS"
        user = {
            "id": 101,
            "name": name,
            "initials": initials,
            "role": role,
            "email": email
        }

    token = create_access_token(data={"sub": user["email"], "role": user["role"], "name": user["name"]})
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": user
    }


@router.get("/me", response_model=UserResponse)
def get_current_user(token: Optional[str] = None):
    """Returns current active user persona."""
    return DEMO_USERS["dr.tiwari@pathocell.ai"]
