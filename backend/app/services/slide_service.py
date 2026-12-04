"""
PathoCell AI - Slide Management and Asynchronous Queue Service
Handles slide ingestion, immediate preview/DZI generation on upload,
background inference orchestration, FHIR JSON export, and doctor decision recording.
"""

import os
import sys
import uuid
from datetime import datetime
from concurrent.futures import ThreadPoolExecutor
from typing import Optional, List, Dict, Any

from sqlalchemy.orm import Session
from backend.app.config import settings
from backend.app.db.database import SessionLocal
from backend.app.db.models import SlideModel, HotspotModel
from backend.app.services.inference_service import inference_engine
from backend.app.services.audit_service import log_audit_event
from backend.app.services.dzi_service import DZITileGenerator
from ml.preprocessing.tiling import SlideReader
from ml.features.extract_features import compute_file_sha256

# In-process thread pool for asynchronous background slide analysis (1 worker keeps memory low)
analysis_executor = ThreadPoolExecutor(max_workers=1)

# Supported formats per PRD: WSI formats + standard images
ALLOWED_EXTENSIONS = {
    ".svs", ".tif", ".tiff", ".ndpi", ".mrxs", ".dcm",  # WSI formats
    ".png", ".jpg", ".jpeg", ".webp"                   # Standard image formats
}


def validate_slide_extension(filename: str) -> bool:
    """Validates WSI and standard image file extensions."""
    ext = os.path.splitext(filename)[1].lower()
    return ext in ALLOWED_EXTENSIONS


def background_analyze_slide(slide_id: str):
    """
    Background worker thread function that runs full or preview analysis on a slide.
    If analysis fails, marks status as 'Failed' with a human-readable reason.
    """
    db = SessionLocal()
    try:
        slide = db.query(SlideModel).filter(SlideModel.id == slide_id).first()
        if not slide:
            return

        # Check model availability first
        if not inference_engine.is_loaded:
            slide.status = "Waiting"
            slide.error_message = "No trained model loaded. Heatmap unavailable."
            slide.progress_percent = 0
            db.commit()
            return

        slide.status = "Analysing"
        slide.progress_percent = 10
        slide.error_message = None
        db.commit()

        def update_progress(pct: int, msg: str):
            try:
                sub_db = SessionLocal()
                s = sub_db.query(SlideModel).filter(SlideModel.id == slide_id).first()
                if s:
                    s.progress_percent = pct
                    sub_db.commit()
                sub_db.close()
            except Exception:
                pass

        result = inference_engine.run_inference(
            slide_path=slide.file_path,
            slide_id=slide.id,
            analysis_mode=slide.analysis_mode,
            progress_callback=update_progress
        )

        # Update slide with prediction
        slide.status = "Ready for Review"
        slide.progress_percent = 100
        slide.error_message = None
        slide.slide_width = result["slide_width"]
        slide.slide_height = result["slide_height"]
        slide.total_tissue_tiles = result["total_tissue_tiles"]
        slide.predicted_class_id = result["predicted_class_id"]
        slide.predicted_class_name = result["predicted_class_name"]
        slide.predicted_class_code = result["predicted_class_code"]
        slide.confidence = result["confidence"]
        slide.confidence_display = result["confidence_display"]
        slide.is_uncertain = result["is_uncertain"]
        slide.risk_level = result["risk_level"]
        slide.summary_text = result["summary_text"]
        slide.class_probabilities = result["class_probabilities"]
        slide.thumbnail_path = result["thumbnail_path"]
        slide.heatmap_path = result["heatmap_path"]

        # Clear any existing hotspots for this slide
        db.query(HotspotModel).filter(HotspotModel.slide_id == slide.id).delete()

        # Insert hotspots
        for hs in result["hotspots"]:
            hotspot_rec = HotspotModel(
                slide_id=slide.id,
                rank=hs["rank"],
                area_label=hs["area_label"],
                tile_idx=hs["tile_idx"],
                x_px=hs["x_px"],
                y_px=hs["y_px"],
                tile_size_px=hs["tile_size_px"],
                x_pct=hs["x_pct"],
                y_pct=hs["y_pct"],
                cx_pct=hs["cx_pct"],
                cy_pct=hs["cy_pct"],
                width_pct=hs["width_pct"],
                height_pct=hs["height_pct"],
                raw_attention=hs["raw_attention"],
                relative_focus_pct=hs["relative_focus_pct"],
                tooltip=hs["tooltip"],
                source=hs.get("source")
            )
            db.add(hotspot_rec)

        db.commit()

        # Audit event
        log_audit_event(
            db,
            user_name="PathoCell AI Inference Engine",
            user_role="System",
            action="ANALYSIS_COMPLETE",
            slide_id=slide.id,
            patient_id=slide.patient_id,
            details=f"Classified as {slide.predicted_class_name} ({slide.confidence_display}), Risk: {slide.risk_level}"
        )

    except Exception as e:
        db.rollback()
        s = db.query(SlideModel).filter(SlideModel.id == slide_id).first()
        if s:
            # Set slide status to 'Failed' with human-readable reason (never stuck in Waiting)
            s.status = "Failed"
            s.error_message = f"Analysis failed: {str(e)}"
            s.progress_percent = 0
            db.commit()
            print(f"[ERROR] Slide {slide_id} analysis failed: {e}")
    finally:
        db.close()


def create_slide_record(
    db: Session,
    original_filename: str,
    file_bytes: bytes,
    patient_name: Optional[str] = None,
    patient_id: Optional[str] = None,
    age: Optional[int] = None,
    sex: Optional[str] = None,
    analysis_mode: str = "Fast preview",
    user_name: str = "Dr. Sanket Kumar Tiwari"
) -> SlideModel:
    """
    Validates, saves to disk, generates preview thumbnail (max 2048px) and DZI immediately,
    and queues background inference. Original slide displays immediately even if analysis fails.
    """
    if not validate_slide_extension(original_filename):
        raise ValueError(
            f"Unsupported file format '{original_filename}'. "
            f"Supported formats: WSI (.svs, .tif/.tiff, .ndpi, .mrxs, DICOM) and images (.png, .jpg, .webp)."
        )

    short_uid = uuid.uuid4().hex[:8].upper()
    slide_id = f"SLIDE-{short_uid}"

    if not patient_id or patient_id.strip() == "":
        patient_id = f"PAT-{uuid.uuid4().hex[:6].upper()}"
    if not patient_name or patient_name.strip() == "":
        patient_name = "Unnamed Patient"

    ext = os.path.splitext(original_filename)[1].lower()
    dest_path = os.path.join(settings.UPLOAD_DIR, f"{slide_id}{ext}")

    with open(dest_path, "wb") as f:
        f.write(file_bytes)

    file_hash = compute_file_sha256(dest_path)
    file_size = len(file_bytes)

    # Immediately generate original slide thumbnail (max 2048px) and DZI independent of AI
    slide_w, slide_h = 0, 0
    thumb_path = None
    dzi_path = None

    try:
        reader = SlideReader(dest_path)
        slide_w, slide_h = reader.dimensions

        # 1. Preview thumbnail
        thumb_filename = f"{slide_id}_thumb.png"
        thumb_path = os.path.join(settings.UPLOAD_DIR, thumb_filename)
        thumb_img = reader.get_thumbnail(max_size=(2048, 2048))
        thumb_img.save(thumb_path, format="PNG")

        # 2. DZI descriptor file
        dzi_filename = f"{slide_id}.dzi"
        dzi_path = os.path.join(settings.DZI_DIR, dzi_filename)
        dzi_gen = DZITileGenerator(reader)
        with open(dzi_path, "w", encoding="utf-8") as dzif:
            dzif.write(dzi_gen.get_dzi_xml())

        reader.close()
    except Exception as img_err:
        print(f"[WARN] Error pre-generating thumbnail for {slide_id}: {img_err}")

    slide = SlideModel(
        id=slide_id,
        patient_name=patient_name,
        patient_id=patient_id,
        age=age,
        sex=sex,
        original_filename=original_filename,
        file_path=dest_path,
        file_size_bytes=file_size,
        file_hash=file_hash,
        status="Waiting",
        analysis_mode=analysis_mode,
        progress_percent=0,
        slide_width=slide_w,
        slide_height=slide_h,
        thumbnail_path=thumb_path,
        dzi_path=dzi_path,
        risk_level=None  # Neutral until real AI analysis finishes
    )

    db.add(slide)
    db.commit()
    db.refresh(slide)

    log_audit_event(
        db,
        user_name=user_name,
        user_role="Technician" if "tech" in user_name.lower() else "Pathologist",
        action="UPLOAD",
        slide_id=slide_id,
        patient_id=patient_id,
        details=f"Uploaded {original_filename} ({file_size / (1024*1024):.2f} MB)"
    )

    # Queue background inference
    analysis_executor.submit(background_analyze_slide, slide_id)

    return slide


def retry_slide_analysis(db: Session, slide_id: str) -> SlideModel:
    """Retries analysis for a failed or waiting slide."""
    slide = db.query(SlideModel).filter(SlideModel.id == slide_id).first()
    if not slide:
        raise ValueError("Slide not found.")

    slide.status = "Waiting"
    slide.progress_percent = 0
    slide.error_message = None
    db.commit()
    db.refresh(slide)

    analysis_executor.submit(background_analyze_slide, slide_id)
    return slide


def generate_fhir_json_report(slide: SlideModel) -> dict:
    """Generates a FHIR DiagnosticReport-compliant JSON export per FR8."""
    return {
        "resourceType": "DiagnosticReport",
        "id": f"PathoCellReport-{slide.id}",
        "status": "final" if slide.status == "Reviewed" else "preliminary",
        "category": [
            {
                "coding": [
                    {
                        "system": "http://terminology.hl7.org/CodeSystem/v2-0074",
                        "code": "PAT",
                        "display": "Pathology"
                    }
                ]
            }
        ],
        "code": {
            "coding": [
                {
                    "system": "http://loinc.org",
                    "code": "60568-3",
                    "display": "Pathology Synoptic report"
                }
            ],
            "text": "Whole Slide Image AI Decision Support Analysis"
        },
        "subject": {
            "reference": f"Patient/{slide.patient_id}",
            "display": slide.patient_name
        },
        "effectiveDateTime": slide.created_at.isoformat() if slide.created_at else datetime.utcnow().isoformat(),
        "issued": datetime.utcnow().isoformat(),
        "performer": [
            {
                "display": slide.doctor_name or settings.DEFAULT_DOCTOR_NAME,
                "role": "Consultant Pathologist"
            },
            {
                "display": "PathoCell AI Explainable MIL Diagnostic Engine v2.0",
                "role": "Medical Decision Support System"
            }
        ],
        "conclusion": slide.summary_text or "Analysis completed.",
        "conclusionCode": [
            {
                "coding": [
                    {
                        "system": "http://snomed.info/sct",
                        "code": slide.predicted_class_code or "372087000",
                        "display": slide.predicted_class_name or "Malignant neoplasm"
                    }
                ]
            }
        ],
        "extension": [
            {
                "url": "http://pathocell.ai/fhir/StructureDefinition/ai-confidence",
                "valueDecimal": float(slide.confidence or 0.0)
            },
            {
                "url": "http://pathocell.ai/fhir/StructureDefinition/risk-level",
                "valueString": slide.risk_level or "Unassigned"
            },
            {
                "url": "http://pathocell.ai/fhir/StructureDefinition/doctor-decision",
                "valueString": slide.doctor_decision or "Pending Review"
            },
            {
                "url": "http://pathocell.ai/fhir/StructureDefinition/disclaimer",
                "valueString": "Research prototype. Decision support only. Final diagnosis is made by a licensed pathologist. Not validated for clinical use."
            }
        ]
    }


def delete_slide_record(db: Session, slide_id: str, user_name: str = "Dr. Sanket Kumar Tiwari") -> Dict[str, Any]:
    """
    Permanently deletes a slide record, its associated hotspots, generated thumbnails,
    heatmaps, DZI tiles, uploaded files, and records an audit log event.
    Idempotent: If slide is already deleted, gracefully returns success.
    """
    slide = db.query(SlideModel).filter(SlideModel.id == slide_id).first()
    if not slide:
        # Check if slide_id was actually a patient_id
        slides_by_patient = db.query(SlideModel).filter(SlideModel.patient_id == slide_id).all()
        if slides_by_patient:
            return delete_patient_record(db, slide_id, user_name)
        raise ValueError(f"Slide '{slide_id}' not found.")

    patient_name = slide.patient_name
    patient_id = slide.patient_id

    # 1. Clean up file artifacts
    files_to_remove = [
        slide.file_path,
        slide.thumbnail_path,
        slide.heatmap_path,
        slide.dzi_path,
        os.path.join(settings.REPORT_DIR, f"PathoCell_Report_{slide.id}.pdf")
    ]
    for fp in files_to_remove:
        if fp and os.path.exists(fp):
            try:
                if os.path.isfile(fp):
                    os.remove(fp)
                elif os.path.isdir(fp):
                    import shutil
                    shutil.rmtree(fp, ignore_errors=True)
            except Exception as e:
                print(f"Warning: Failed to remove file '{fp}': {e}")

    # Remove DZI pyramid folder if present
    dzi_dir = os.path.join(settings.UPLOAD_DIR, f"{slide.id}_files")
    if os.path.exists(dzi_dir):
        import shutil
        shutil.rmtree(dzi_dir, ignore_errors=True)

    # 2. Delete database records
    db.query(HotspotModel).filter(HotspotModel.slide_id == slide.id).delete()
    db.delete(slide)
    db.commit()

    # 3. Log audit event
    log_audit_event(
        db,
        user_name=user_name,
        user_role="Pathologist",
        action="DELETE_SLIDE",
        slide_id=slide_id,
        patient_id=patient_id,
        details=f"Deleted slide '{slide_id}' for patient '{patient_name}' ({patient_id})"
    )

    return {
        "success": True,
        "slide_id": slide_id,
        "patient_id": patient_id,
        "patient_name": patient_name,
        "message": f"Successfully deleted slide '{slide_id}' for patient '{patient_name}'."
    }


def delete_patient_record(db: Session, patient_id: str, user_name: str = "Dr. Sanket Kumar Tiwari") -> Dict[str, Any]:
    """
    Permanently deletes all slides, hotspots, and artifacts associated with a patient_id.
    Idempotent: If patient is already deleted, gracefully returns success.
    """
    slides = db.query(SlideModel).filter(SlideModel.patient_id == patient_id).all()
    if not slides:
        # Check if patient_id is actually a slide_id
        slide = db.query(SlideModel).filter(SlideModel.id == patient_id).first()
        if slide:
            return delete_slide_record(db, patient_id, user_name)
        raise ValueError(f"Patient '{patient_id}' not found.")

    patient_name = slides[0].patient_name
    deleted_slide_ids = [s.id for s in slides]

    for slide in slides:
        files_to_remove = [
            slide.file_path,
            slide.thumbnail_path,
            slide.heatmap_path,
            slide.dzi_path,
            os.path.join(settings.REPORT_DIR, f"PathoCell_Report_{slide.id}.pdf")
        ]
        for fp in files_to_remove:
            if fp and os.path.exists(fp):
                try:
                    if os.path.isfile(fp):
                        os.remove(fp)
                    elif os.path.isdir(fp):
                        import shutil
                        shutil.rmtree(fp, ignore_errors=True)
                except Exception as e:
                    print(f"Warning: Failed to remove file '{fp}': {e}")

        dzi_dir = os.path.join(settings.UPLOAD_DIR, f"{slide.id}_files")
        if os.path.exists(dzi_dir):
            import shutil
            shutil.rmtree(dzi_dir, ignore_errors=True)

        db.query(HotspotModel).filter(HotspotModel.slide_id == slide.id).delete()
        db.delete(slide)

    db.commit()

    log_audit_event(
        db,
        user_name=user_name,
        user_role="Pathologist",
        action="DELETE_PATIENT",
        slide_id=",".join(deleted_slide_ids),
        patient_id=patient_id,
        details=f"Deleted patient '{patient_name}' ({patient_id}) and {len(deleted_slide_ids)} slide(s)"
    )

    return {
        "success": True,
        "patient_id": patient_id,
        "patient_name": patient_name,
        "deleted_slide_ids": deleted_slide_ids,
        "message": f"Successfully deleted patient '{patient_name}' ({patient_id}) and {len(deleted_slide_ids)} associated slide(s)."
    }

    return {
        "success": True,
        "patient_id": patient_id,
        "patient_name": patient_name,
        "deleted_slide_ids": deleted_slide_ids,
        "message": f"Successfully deleted patient '{patient_name}' ({patient_id}) and {len(deleted_slide_ids)} associated slide(s)."
    }

