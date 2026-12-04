"""
PathoCell AI - Audit Log API Route
Returns immutable chronological logs of all clinical decisions, uploads, and views.
"""

from typing import List
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import desc

from backend.app.db.database import get_db
from backend.app.db.models import AuditLogModel
from backend.app.schemas.auth import AuditLogResponse

router = APIRouter(prefix="/api/audit-log", tags=["Audit Log"])


@router.get("", response_model=List[AuditLogResponse])
def get_audit_logs(limit: int = 100, db: Session = Depends(get_db)):
    """
    Returns latest immutable audit log entries.
    """
    logs = db.query(AuditLogModel).order_by(desc(AuditLogModel.timestamp)).limit(limit).all()
    return logs
