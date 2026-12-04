"""
PathoCell AI - Pydantic Schemas for Slides, Inference, and Doctor Review
Enforces plain-language terminology per FR7:
- "AI Result"
- "AI is 96% sure"
- "Areas to Check First"
- "Doctor's Review"
- "Save Doctor's Decision"
"""

from typing import List, Optional, Dict, Any
from datetime import datetime
from pydantic import BaseModel, Field


class HotspotResponse(BaseModel):
    id: Optional[int] = None
    rank: int
    area_label: str
    tile_idx: int
    x_px: int
    y_px: int
    tile_size_px: int
    x_pct: float
    y_pct: float
    cx_pct: float
    cy_pct: float
    width_pct: float
    height_pct: float
    raw_attention: float
    relative_focus_pct: float
    tooltip: str
    source: Optional[str] = None

    class Config:
        from_attributes = True


class SlideUploadRequest(BaseModel):
    patient_name: Optional[str] = "Unnamed Patient"
    patient_id: Optional[str] = None
    age: Optional[int] = None
    sex: Optional[str] = None
    analysis_mode: Optional[str] = "Fast preview" # "Fast preview" or "Full analysis"


class DoctorReviewRequest(BaseModel):
    doctor_decision: str = Field(..., description="'Confirmed' or 'Overridden'")
    override_diagnosis: Optional[str] = None
    doctor_notes: Optional[str] = None
    doctor_name: Optional[str] = "Dr. Sanket Kumar Tiwari"


class SlideResponse(BaseModel):
    id: str
    patient_name: str
    patient_id: str
    age: Optional[int] = None
    sex: Optional[str] = None
    original_filename: str
    file_size_bytes: int
    file_hash: str
    status: str
    analysis_mode: str
    progress_percent: int
    error_message: Optional[str] = None
    
    slide_width: Optional[int] = None
    slide_height: Optional[int] = None
    total_tissue_tiles: Optional[int] = None
    dzi_path: Optional[str] = None
    thumbnail_url: Optional[str] = None
    heatmap_url: Optional[str] = None

    # AI Result
    predicted_class_id: Optional[int] = None
    predicted_class_name: Optional[str] = None
    predicted_class_code: Optional[str] = None
    confidence: Optional[float] = None
    confidence_display: Optional[str] = None # e.g. "AI is 96% sure"
    is_uncertain: bool = False
    risk_level: Optional[str] = None
    summary_text: Optional[str] = None
    class_probabilities: Optional[Dict[str, float]] = None

    # Doctor's Review
    doctor_decision: Optional[str] = None
    override_diagnosis: Optional[str] = None
    doctor_notes: Optional[str] = None
    doctor_name: Optional[str] = None
    doctor_initials: Optional[str] = None
    doctor_reviewed_at: Optional[datetime] = None

    created_at: datetime
    updated_at: datetime
    hotspots: List[HotspotResponse] = []

    class Config:
        from_attributes = True


class SlideStatusResponse(BaseModel):
    id: str
    status: str
    progress_percent: int
    analysis_mode: str
    error_message: Optional[str] = None
    is_ready: bool


class DeleteResponse(BaseModel):
    success: bool
    message: str
    deleted_id: Optional[str] = None
    patient_id: Optional[str] = None

