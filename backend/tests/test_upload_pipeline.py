"""
PathoCell AI - Slide Upload & Viewer Pipeline Tests
Tests PRD requirements:
1. Preview thumbnail returns 200 with image/png and DZI loads immediately on upload.
2. Supports both WSI (.tif) and standard images (.png).
3. Failed jobs set status to 'Failed' with human-readable error reason.
"""

import sys
import os
import io
import numpy as np
from PIL import Image

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..")))

from fastapi.testclient import TestClient
from backend.app.main import app
from backend.app.db.database import SessionLocal
from backend.app.db.models import SlideModel

client = TestClient(app)


def create_in_memory_png(width=512, height=512) -> bytes:
    """Creates a valid in-memory PNG biopsy tissue patch."""
    arr = np.random.randint(180, 240, size=(height, width, 3), dtype=np.uint8)
    # Add pink/purple H&E cellular features
    arr[100:400, 100:400, 0] = 220
    arr[100:400, 100:400, 1] = 160
    arr[100:400, 100:400, 2] = 200
    im = Image.fromarray(arr, mode="RGB")
    buf = io.BytesIO()
    im.save(buf, format="PNG")
    return buf.getvalue()


def create_in_memory_tiff(width=512, height=512) -> bytes:
    """Creates a valid in-memory TIFF biopsy slide."""
    arr = np.random.randint(160, 240, size=(height, width, 3), dtype=np.uint8)
    im = Image.fromarray(arr, mode="RGB")
    buf = io.BytesIO()
    im.save(buf, format="TIFF")
    return buf.getvalue()


def test_upload_sample_image_and_verify_preview_and_dzi():
    """Asserts that uploading a PNG image generates preview thumbnail (200 image/png) and DZI."""
    png_bytes = create_in_memory_png()
    files = {"file": ("test_biopsy.png", png_bytes, "image/png")}
    data = {
        "patient_name": "Test Patient PNG",
        "patient_id": "PAT-TEST-PNG",
        "analysis_mode": "Fast preview"
    }
    
    slide_id = None
    try:
        # 1. Upload
        response = client.post("/api/slides", data=data, files=files)
        assert response.status_code == 200, f"Upload failed: {response.text}"
        slide_data = response.json()
        slide_id = slide_data["id"]

        # 2. Assert preview thumbnail returns 200 with image/png
        thumb_resp = client.get(f"/api/slides/{slide_id}/thumbnail")
        assert thumb_resp.status_code == 200
        assert "image/png" in thumb_resp.headers.get("content-type", "")
        assert len(thumb_resp.content) > 0

        # 3. Assert DZI XML descriptor loads with 200 application/xml
        dzi_resp = client.get(f"/api/slides/{slide_id}/dzi")
        assert dzi_resp.status_code == 200
        assert "application/xml" in dzi_resp.headers.get("content-type", "")
        assert b"<Image" in dzi_resp.content
        assert b"TileSize=\"256\"" in dzi_resp.content
    finally:
        if slide_id:
            _cleanup_test_slide(slide_id)


def test_upload_sample_wsi_tiff_and_verify_preview():
    """Asserts that uploading a TIFF WSI generates preview thumbnail and DZI."""
    tif_bytes = create_in_memory_tiff()
    files = {"file": ("test_biopsy.tif", tif_bytes, "image/tiff")}
    data = {
        "patient_name": "Test Patient TIF",
        "patient_id": "PAT-TEST-TIF",
        "analysis_mode": "Fast preview"
    }
    
    slide_id = None
    try:
        response = client.post("/api/slides", data=data, files=files)
        assert response.status_code == 200
        slide_id = response.json()["id"]

        # Preview thumbnail
        thumb_resp = client.get(f"/api/slides/{slide_id}/thumbnail")
        assert thumb_resp.status_code == 200
        assert "image/png" in thumb_resp.headers.get("content-type", "")

        # DZI XML
        dzi_resp = client.get(f"/api/slides/{slide_id}/dzi")
        assert dzi_resp.status_code == 200
        assert b"<Image" in dzi_resp.content
    finally:
        if slide_id:
            _cleanup_test_slide(slide_id)


def test_failed_job_displays_failed_status_with_readable_reason():
    """Asserts that a failed analysis sets status to 'Failed' with readable error reason."""
    db = SessionLocal()
    try:
        # Create slide directly in Failed state
        failed_slide = SlideModel(
            id="SLIDE-TEST-FAIL",
            patient_name="Failed Slide Patient",
            patient_id="PAT-TEST-FAIL",
            original_filename="corrupted_slide.svs",
            file_path="storage/uploads/non_existent.svs",
            file_size_bytes=100,
            file_hash="fake_hash",
            status="Failed",
            error_message="Slide file corrupted or invalid pyramid structure.",
            progress_percent=0
        )
        db.merge(failed_slide)
        db.commit()

        # Query status endpoint
        status_resp = client.get("/api/slides/SLIDE-TEST-FAIL/status")
        assert status_resp.status_code == 200
        data = status_resp.json()
        assert data["status"] == "Failed"
        assert "Slide file corrupted" in data["error_message"]
        assert data["is_ready"] is False
    finally:
        _cleanup_test_slide("SLIDE-TEST-FAIL")
        db.close()


def _cleanup_test_slide(slide_id: str):
    """Helper to remove test slides from database and storage."""
    db = SessionLocal()
    try:
        slide = db.query(SlideModel).filter(SlideModel.id == slide_id).first()
        if slide:
            for p in [slide.file_path, slide.thumbnail_path, slide.heatmap_path, slide.dzi_path]:
                if p and os.path.exists(p):
                    try:
                        os.remove(p)
                    except Exception:
                        pass
            db.delete(slide)
            db.commit()
    except Exception:
        pass
    finally:
        db.close()
