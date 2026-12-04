"""
PathoCell AI - Slide and Patient Deletion Tests
Tests DELETE /api/slides/{slide_id} and DELETE /api/slides/patient/{patient_id}
"""

import sys
import os
import uuid
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..")))

from fastapi.testclient import TestClient
from backend.app.main import app
from backend.app.db.database import SessionLocal
from backend.app.db.models import SlideModel, HotspotModel, AuditLogModel

client = TestClient(app)


def test_delete_slide_api():
    db = SessionLocal()
    test_id = f"TEST-SLIDE-{uuid.uuid4().hex[:8]}"
    test_patient_id = f"PAT-TEST-{uuid.uuid4().hex[:6]}"
    
    # Create test slide record
    slide = SlideModel(
        id=test_id,
        patient_name="Test Delete Subject",
        patient_id=test_patient_id,
        original_filename="test_biopsy.png",
        file_path="storage/uploads/nonexistent_test.png",
        file_hash="dummy_hash_12345",
        status="Ready for Review"
    )
    db.add(slide)
    db.commit()

    # Add hotspot
    hs = HotspotModel(
        slide_id=test_id,
        rank=1,
        area_label="Area 1",
        tile_idx=0,
        x_px=100,
        y_px=100,
        x_pct=10.0,
        y_pct=10.0,
        cx_pct=15.0,
        cy_pct=15.0,
        width_pct=5.0,
        height_pct=5.0,
        raw_attention=0.95,
        relative_focus_pct=100.0,
        tooltip="Test hotspot"
    )
    db.add(hs)
    db.commit()
    db.close()

    # Call DELETE /api/slides/{slide_id}
    res = client.delete(f"/api/slides/{test_id}")
    assert res.status_code == 200
    data = res.json()
    assert data["success"] is True
    assert data["deleted_id"] == test_id

    # Verify slide and hotspot are gone
    db_verify = SessionLocal()
    assert db_verify.query(SlideModel).filter(SlideModel.id == test_id).first() is None
    assert db_verify.query(HotspotModel).filter(HotspotModel.slide_id == test_id).first() is None

    # Verify audit log was recorded
    audit = db_verify.query(AuditLogModel).filter(
        AuditLogModel.slide_id == test_id,
        AuditLogModel.action == "DELETE_SLIDE"
    ).first()
    assert audit is not None
    db_verify.close()

    # Calling DELETE again should return 404
    res_404 = client.delete(f"/api/slides/{test_id}")
    assert res_404.status_code == 404


def test_delete_patient_api():
    db = SessionLocal()
    test_patient_id = f"PAT-MULTI-{uuid.uuid4().hex[:6]}"
    slide1_id = f"TEST-SLD1-{uuid.uuid4().hex[:6]}"
    slide2_id = f"TEST-SLD2-{uuid.uuid4().hex[:6]}"

    s1 = SlideModel(
        id=slide1_id,
        patient_name="Multi Slide Patient",
        patient_id=test_patient_id,
        original_filename="slide1.png",
        file_path="storage/uploads/test_p1.png",
        file_hash="dummy1",
        status="Ready for Review"
    )
    s2 = SlideModel(
        id=slide2_id,
        patient_name="Multi Slide Patient",
        patient_id=test_patient_id,
        original_filename="slide2.png",
        file_path="storage/uploads/test_p2.png",
        file_hash="dummy2",
        status="Ready for Review"
    )
    db.add_all([s1, s2])
    db.commit()
    db.close()

    # Delete entire patient
    res = client.delete(f"/api/slides/patient/{test_patient_id}")
    assert res.status_code == 200
    data = res.json()
    assert data["success"] is True
    assert data["patient_id"] == test_patient_id
    assert slide1_id in data["deleted_id"]
    assert slide2_id in data["deleted_id"]

    # Verify both slides are gone
    db_verify = SessionLocal()
    assert db_verify.query(SlideModel).filter(SlideModel.patient_id == test_patient_id).count() == 0

    # Verify audit log recorded DELETE_PATIENT
    audit = db_verify.query(AuditLogModel).filter(
        AuditLogModel.patient_id == test_patient_id,
        AuditLogModel.action == "DELETE_PATIENT"
    ).first()
    assert audit is not None
    db_verify.close()

    # Deleting non-existent patient should return 404
    res_404 = client.delete(f"/api/slides/patient/{test_patient_id}")
    assert res_404.status_code == 404
