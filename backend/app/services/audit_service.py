"""
PathoCell AI - Audit Log Service
Records immutable audit trail for clinical governance and DPDP/HIPAA traceability.
"""

from datetime import datetime
from sqlalchemy.orm import Session
from backend.app.db.models import AuditLogModel


def log_audit_event(
    db: Session,
    user_name: str,
    user_role: str,
    action: str,
    slide_id: str = None,
    patient_id: str = None,
    details: str = None
):
    """Creates an immutable audit log record."""
    try:
        entry = AuditLogModel(
            timestamp=datetime.utcnow(),
            user_name=user_name,
            user_role=user_role,
            action=action,
            slide_id=slide_id,
            patient_id=patient_id,
            details=details
        )
        db.add(entry)
        db.commit()
    except Exception as e:
        db.rollback()
        print(f"Error writing audit log: {e}")
