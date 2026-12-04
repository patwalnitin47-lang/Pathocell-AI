"""
PathoCell AI - Slide Management and Analysis API Routes
Implements FR1, FR3, FR4, FR5, FR6, FR7, FR8, FR9.
"""

import os
from datetime import datetime
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, Query, Response
from fastapi.responses import FileResponse, Response
from sqlalchemy.orm import Session
from sqlalchemy import desc, or_

from backend.app.config import settings
from backend.app.db.database import get_db
from backend.app.db.models import SlideModel, HotspotModel
from backend.app.schemas.slide import SlideResponse, SlideStatusResponse, DoctorReviewRequest, DeleteResponse
from backend.app.services.slide_service import (
    create_slide_record, generate_fhir_json_report, retry_slide_analysis,
    delete_slide_record, delete_patient_record
)
from backend.app.services.dzi_service import DZITileGenerator
from backend.app.services.pdf_service import generate_slide_pdf_report
from backend.app.services.audit_service import log_audit_event
from ml.preprocessing.tiling import SlideReader

router = APIRouter(prefix="/api/slides", tags=["Slides"])


@router.post("", response_model=SlideResponse)
async def upload_slide(
    file: UploadFile = File(...),
    patient_name: Optional[str] = Form("Unnamed Patient"),
    patient_id: Optional[str] = Form(None),
    age: Optional[int] = Form(None),
    sex: Optional[str] = Form(None),
    analysis_mode: Optional[str] = Form("Fast preview"),
    db: Session = Depends(get_db)
):
    """
    Ingest a new Whole Slide Image or standard biopsy image (FR1).
    Accepts .svs, .tif/.tiff, .ndpi, .mrxs, DICOM, .png, .jpg, .webp.
    Rejects other formats with clear clinical feedback.
    """
    file_bytes = await file.read()
    try:
        slide = create_slide_record(
            db=db,
            original_filename=file.filename,
            file_bytes=file_bytes,
            patient_name=patient_name,
            patient_id=patient_id,
            age=age,
            sex=sex,
            analysis_mode=analysis_mode or "Fast preview",
            user_name=settings.DEFAULT_DOCTOR_NAME
        )
        return slide
    except ValueError as ve:
        raise HTTPException(status_code=400, detail=str(ve))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to ingest slide: {str(e)}")


@router.get("", response_model=List[SlideResponse])
def list_slides(
    search: Optional[str] = Query(None, description="Search by Patient Name or Patient ID"),
    status: Optional[str] = Query(None, description="Filter by status"),
    db: Session = Depends(get_db)
):
    """
    Returns patient slides list (FR6) with risk chips and status.
    """
    query = db.query(SlideModel)
    
    if search and search.strip():
        term = f"%{search.strip()}%"
        query = query.filter(or_(
            SlideModel.patient_name.ilike(term),
            SlideModel.patient_id.ilike(term),
            SlideModel.id.ilike(term)
        ))
        
    if status and status.strip():
        query = query.filter(SlideModel.status == status.strip())

    slides = query.order_by(desc(SlideModel.created_at)).all()
    return slides


@router.get("/{slide_id}", response_model=SlideResponse)
def get_slide_detail(slide_id: str, db: Session = Depends(get_db)):
    """Returns complete slide metadata, AI prediction, and hotspots."""
    slide = db.query(SlideModel).filter(SlideModel.id == slide_id).first()
    if not slide:
        raise HTTPException(status_code=404, detail="Slide not found.")
    return slide


@router.get("/{slide_id}/status", response_model=SlideStatusResponse)
def get_slide_status(slide_id: str, db: Session = Depends(get_db)):
    """Fast polling endpoint for slide lifecycle and progress percent."""
    slide = db.query(SlideModel).filter(SlideModel.id == slide_id).first()
    if not slide:
        raise HTTPException(status_code=404, detail="Slide not found.")
    
    return {
        "id": slide.id,
        "status": slide.status,
        "progress_percent": slide.progress_percent,
        "analysis_mode": slide.analysis_mode,
        "error_message": slide.error_message,
        "is_ready": slide.status in ("Ready for Review", "Reviewed")
    }


@router.post("/{slide_id}/retry", response_model=SlideResponse)
def retry_slide(slide_id: str, db: Session = Depends(get_db)):
    """Re-queues analysis for a failed or waiting slide."""
    try:
        slide = retry_slide_analysis(db, slide_id)
        return slide
    except ValueError as ve:
        raise HTTPException(status_code=404, detail=str(ve))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/{slide_id}/result")
def get_slide_result(slide_id: str, db: Session = Depends(get_db)):
    """Returns AI result and decision support payload per FR7."""
    slide = db.query(SlideModel).filter(SlideModel.id == slide_id).first()
    if not slide:
        raise HTTPException(status_code=404, detail="Slide not found.")
        
    return {
        "slide_id": slide.id,
        "patient_name": slide.patient_name,
        "patient_id": slide.patient_id,
        "status": slide.status,
        "predicted_class_name": slide.predicted_class_name,
        "confidence": slide.confidence,
        "confidence_display": slide.confidence_display,
        "is_uncertain": slide.is_uncertain,
        "risk_level": slide.risk_level,
        "summary_text": slide.summary_text,
        "class_probabilities": slide.class_probabilities,
        "hotspots": [h for h in slide.hotspots],
        "doctor_decision": slide.doctor_decision,
        "doctor_notes": slide.doctor_notes
    }


@router.get("/{slide_id}/thumbnail")
def get_slide_thumbnail(slide_id: str, db: Session = Depends(get_db)):
    """
    Returns the overview thumbnail image (max 2048px).
    Guaranteed to generate on-the-fly if missing so original slide displays immediately.
    """
    slide = db.query(SlideModel).filter(SlideModel.id == slide_id).first()
    if not slide or not os.path.exists(slide.file_path):
        raise HTTPException(status_code=404, detail="Slide file not found.")

    thumb_path = slide.thumbnail_path
    if not thumb_path or not os.path.exists(thumb_path):
        # On-the-fly thumbnail generation fallback
        try:
            reader = SlideReader(slide.file_path)
            thumb = reader.get_thumbnail(max_size=(2048, 2048))
            thumb_filename = f"{slide.id}_thumb.png"
            thumb_path = os.path.join(settings.UPLOAD_DIR, thumb_filename)
            thumb.save(thumb_path, format="PNG")
            reader.close()

            # Update DB
            slide.thumbnail_path = thumb_path
            db.commit()
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"Failed to generate thumbnail: {str(e)}")

    with open(thumb_path, "rb") as f:
        thumb_bytes = f.read()

    return Response(
        content=thumb_bytes,
        media_type="image/png",
        headers={"Cache-Control": "public, max-age=3600"}
    )


@router.get("/{slide_id}/heatmap")
def get_slide_heatmap(slide_id: str, db: Session = Depends(get_db)):
    """
    Returns the transparent attention heatmap overlay PNG.
    Returns 404 if slide is not analysed yet or heatmap is not available.
    """
    slide = db.query(SlideModel).filter(SlideModel.id == slide_id).first()
    if not slide or not slide.heatmap_path or not os.path.exists(slide.heatmap_path):
        raise HTTPException(status_code=404, detail="Heatmap overlay not available yet.")

    # Ensure heatmap matches thumbnail dimensions exactly
    if slide.thumbnail_path and os.path.exists(slide.thumbnail_path):
        try:
            from PIL import Image
            with Image.open(slide.thumbnail_path) as t_img, Image.open(slide.heatmap_path) as h_img:
                if t_img.size != h_img.size:
                    resized = h_img.resize(t_img.size, Image.Resampling.BILINEAR)
                    resized.save(slide.heatmap_path, format="PNG")
        except Exception as e:
            print(f"[WARN] Failed to auto-adjust heatmap dimensions: {e}")

    with open(slide.heatmap_path, "rb") as f:
        heatmap_bytes = f.read()

    return Response(
        content=heatmap_bytes,
        media_type="image/png",
        headers={"Cache-Control": "public, max-age=3600"}
    )


@router.get("/{slide_id}/dzi")
def get_dzi_metadata(slide_id: str, db: Session = Depends(get_db)):
    """Returns OpenSeadragon DZI XML descriptor for the slide."""
    slide = db.query(SlideModel).filter(SlideModel.id == slide_id).first()
    if not slide or not os.path.exists(slide.file_path):
        raise HTTPException(status_code=404, detail="Slide file not found.")
    
    # Check if pre-generated DZI file exists
    if slide.dzi_path and os.path.exists(slide.dzi_path):
        with open(slide.dzi_path, "r", encoding="utf-8") as f:
            xml_content = f.read()
    else:
        reader = SlideReader(slide.file_path)
        dzi_gen = DZITileGenerator(reader)
        xml_content = dzi_gen.get_dzi_xml()
        reader.close()

    return Response(
        content=xml_content,
        media_type="application/xml",
        headers={"Cache-Control": "public, max-age=86400"}
    )


@router.get("/{slide_id}/dzi/tile/{level}/{tile_name}")
def get_dzi_tile(slide_id: str, level: int, tile_name: str, db: Session = Depends(get_db)):
    """
    Returns an individual deep zoom tile for OpenSeadragon.
    Format of tile_name: '{col}_{row}.jpg'
    """
    slide = db.query(SlideModel).filter(SlideModel.id == slide_id).first()
    if not slide or not os.path.exists(slide.file_path):
        raise HTTPException(status_code=404, detail="Slide file not found.")
    
    parts = tile_name.replace(".jpg", "").split("_")
    if len(parts) != 2:
        raise HTTPException(status_code=400, detail="Invalid tile format.")
        
    col = int(parts[0])
    row = int(parts[1])
    
    try:
        reader = SlideReader(slide.file_path)
        dzi_gen = DZITileGenerator(reader)
        tile_bytes = dzi_gen.get_tile(level, col, row)
        reader.close()
        return Response(
            content=tile_bytes,
            media_type="image/jpeg",
            headers={"Cache-Control": "public, max-age=86400"}
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to generate tile: {str(e)}")


@router.post("/{slide_id}/review", response_model=SlideResponse)
def submit_doctor_review(
    slide_id: str,
    req: DoctorReviewRequest,
    db: Session = Depends(get_db)
):
    """
    Save Doctor's Decision (FR7).
    Confirm or override AI, record clinical notes, timestamp, doctor identity.
    """
    slide = db.query(SlideModel).filter(SlideModel.id == slide_id).first()
    if not slide:
        raise HTTPException(status_code=404, detail="Slide not found.")

    slide.doctor_decision = req.doctor_decision
    slide.override_diagnosis = req.override_diagnosis
    slide.doctor_notes = req.doctor_notes
    slide.doctor_name = req.doctor_name or settings.DEFAULT_DOCTOR_NAME
    slide.doctor_initials = settings.DEFAULT_DOCTOR_INITIALS
    slide.doctor_reviewed_at = datetime.utcnow()
    slide.status = "Reviewed"

    db.commit()
    db.refresh(slide)

    log_audit_event(
        db,
        user_name=slide.doctor_name,
        user_role="Pathologist",
        action="DECISION_OVERRIDE" if req.doctor_decision == "Overridden" else "DECISION_CONFIRM",
        slide_id=slide.id,
        patient_id=slide.patient_id,
        details=f"Doctor decision: {req.doctor_decision}. Override: {req.override_diagnosis or 'None'}. Notes: {req.doctor_notes or 'None'}"
    )

    return slide


@router.get("/{slide_id}/pdf")
def download_pdf_report(slide_id: str, db: Session = Depends(get_db)):
    """Generates and downloads the clinical PDF report (FR8)."""
    slide = db.query(SlideModel).filter(SlideModel.id == slide_id).first()
    if not slide:
        raise HTTPException(status_code=404, detail="Slide not found.")

    pdf_filename = f"PathoCell_Report_{slide.id}.pdf"
    pdf_path = os.path.join(settings.REPORT_DIR, pdf_filename)

    slide_dict = {
        "id": slide.id,
        "patient_name": slide.patient_name,
        "patient_id": slide.patient_id,
        "age": slide.age,
        "sex": slide.sex,
        "original_filename": slide.original_filename,
        "total_tissue_tiles": slide.total_tissue_tiles,
        "status": slide.status,
        "analysis_mode": slide.analysis_mode,
        "predicted_class_name": slide.predicted_class_name,
        "confidence": slide.confidence,
        "confidence_display": slide.confidence_display,
        "is_uncertain": slide.is_uncertain,
        "risk_level": slide.risk_level or "Unassigned",
        "summary_text": slide.summary_text,
        "doctor_name": slide.doctor_name or settings.DEFAULT_DOCTOR_NAME,
        "doctor_decision": slide.doctor_decision,
        "override_diagnosis": slide.override_diagnosis,
        "doctor_notes": slide.doctor_notes,
        "doctor_reviewed_at": slide.doctor_reviewed_at,
        "hotspots": [
            {
                "area_label": h.area_label,
                "relative_focus_pct": h.relative_focus_pct,
                "cx_pct": h.cx_pct,
                "cy_pct": h.cy_pct
            }
            for h in slide.hotspots
        ]
    }

    generate_slide_pdf_report(slide_dict, pdf_path)

    log_audit_event(
        db,
        user_name=settings.DEFAULT_DOCTOR_NAME,
        user_role="Pathologist",
        action="EXPORT_PDF",
        slide_id=slide.id,
        patient_id=slide.patient_id,
        details=f"Exported diagnostic PDF report {pdf_filename}"
    )

    return FileResponse(
        pdf_path,
        media_type="application/pdf",
        filename=pdf_filename
    )


@router.get("/{slide_id}/fhir-json")
def download_fhir_json(slide_id: str, db: Session = Depends(get_db)):
    """Exports FHIR DiagnosticReport-compliant JSON (FR8)."""
    slide = db.query(SlideModel).filter(SlideModel.id == slide_id).first()
    if not slide:
        raise HTTPException(status_code=404, detail="Slide not found.")

    fhir_doc = generate_fhir_json_report(slide)

    log_audit_event(
        db,
        user_name=settings.DEFAULT_DOCTOR_NAME,
        user_role="Pathologist",
        action="EXPORT_FHIR_JSON",
        slide_id=slide.id,
        patient_id=slide.patient_id,
        details=f"Exported FHIR DiagnosticReport JSON for slide {slide.id}"
    )

    return fhir_doc


@router.delete("/{slide_id}", response_model=DeleteResponse)
def delete_slide(slide_id: str, db: Session = Depends(get_db)):
    """
    Permanently deletes a slide, its associated hotspots, and artifacts (FR1, FR6).
    Records an immutable audit trail entry.
    """
    try:
        res = delete_slide_record(db, slide_id=slide_id, user_name=settings.DEFAULT_DOCTOR_NAME)
        return {
            "success": True,
            "message": res["message"],
            "deleted_id": slide_id,
            "patient_id": res.get("patient_id")
        }
    except ValueError as ve:
        raise HTTPException(status_code=404, detail=str(ve))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to delete slide: {str(e)}")


@router.delete("/patient/{patient_id}", response_model=DeleteResponse)
def delete_patient(patient_id: str, db: Session = Depends(get_db)):
    """
    Permanently deletes all slides and diagnostic data for a patient (FR6).
    Records an immutable audit trail entry.
    """
    try:
        res = delete_patient_record(db, patient_id=patient_id, user_name=settings.DEFAULT_DOCTOR_NAME)
        return {
            "success": True,
            "message": res["message"],
            "deleted_id": ",".join(res.get("deleted_slide_ids", [])),
            "patient_id": patient_id
        }
    except ValueError as ve:
        raise HTTPException(status_code=404, detail=str(ve))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to delete patient: {str(e)}")

