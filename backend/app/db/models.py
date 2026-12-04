"""
PathoCell AI - SQLAlchemy Database Models
"""

import os
from typing import Optional
from datetime import datetime
from sqlalchemy import Column, String, Integer, Float, Boolean, DateTime, Text, ForeignKey, JSON
from sqlalchemy.orm import relationship
from backend.app.db.database import Base


class SlideModel(Base):
    __tablename__ = "slides"

    id = Column(String(64), primary_key=True, index=True)
    patient_name = Column(String(128), nullable=False, default="Unnamed Patient")
    patient_id = Column(String(64), nullable=False, index=True)
    age = Column(Integer, nullable=True)
    sex = Column(String(16), nullable=True)  # "Female", "Male", "Other"
    
    # File details
    original_filename = Column(String(256), nullable=False)
    file_path = Column(String(512), nullable=False)
    file_size_bytes = Column(Integer, default=0)
    file_hash = Column(String(64), nullable=False, index=True)
    
    # Lifecycle status: "Waiting", "Analysing", "Ready for Review", "Reviewed", "Error"
    status = Column(String(32), default="Waiting", index=True)
    analysis_mode = Column(String(32), default="Fast preview") # "Fast preview" or "Full analysis"
    progress_percent = Column(Integer, default=0)
    error_message = Column(Text, nullable=True)
    
    # Slide dimensions & tiling
    slide_width = Column(Integer, nullable=True)
    slide_height = Column(Integer, nullable=True)
    total_tissue_tiles = Column(Integer, nullable=True)
    dzi_path = Column(String(512), nullable=True)
    thumbnail_path = Column(String(512), nullable=True)
    heatmap_path = Column(String(512), nullable=True)

    # ML Inference Results
    predicted_class_id = Column(Integer, nullable=True)
    predicted_class_name = Column(String(128), nullable=True)
    predicted_class_code = Column(String(64), nullable=True)
    confidence = Column(Float, nullable=True)           # e.g. 0.96
    confidence_display = Column(String(32), nullable=True) # "AI is 96% sure"
    is_uncertain = Column(Boolean, default=False)
    risk_level = Column(String(16), default="Low")     # "Low", "Medium", "High"
    summary_text = Column(String(256), nullable=True)  # Plain language 1-line summary
    class_probabilities = Column(JSON, nullable=True)

    # Doctor Review (FR7)
    # plain language: "Doctor's Review", "Save Doctor's Decision"
    doctor_decision = Column(String(32), nullable=True) # "Confirmed", "Overridden", etc.
    override_diagnosis = Column(String(128), nullable=True)
    doctor_notes = Column(Text, nullable=True)
    doctor_name = Column(String(128), nullable=True)
    doctor_initials = Column(String(8), nullable=True)
    doctor_reviewed_at = Column(DateTime, nullable=True)

    # Timestamps
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Computed URLs for frontend consumption
    @property
    def thumbnail_url(self) -> str:
        return f"/api/slides/{self.id}/thumbnail"

    @property
    def heatmap_url(self) -> Optional[str]:
        if self.heatmap_path and os.path.exists(self.heatmap_path):
            return f"/api/slides/{self.id}/heatmap"
        return None

    # Relationships
    hotspots = relationship("HotspotModel", back_populates="slide", cascade="all, delete-orphan", order_by="HotspotModel.rank")


class HotspotModel(Base):
    __tablename__ = "hotspots"

    id = Column(Integer, primary_key=True, autoincrement=True)
    slide_id = Column(String(64), ForeignKey("slides.id", ondelete="CASCADE"), index=True)
    
    rank = Column(Integer, nullable=False) # 1, 2, 3
    area_label = Column(String(32), nullable=False) # "Area 1", "Area 2", "Area 3"
    tile_idx = Column(Integer, nullable=False)
    x_px = Column(Integer, nullable=False)
    y_px = Column(Integer, nullable=False)
    tile_size_px = Column(Integer, default=256)
    
    # Percentage coordinates for viewport-independent rendering
    x_pct = Column(Float, nullable=False)
    y_pct = Column(Float, nullable=False)
    cx_pct = Column(Float, nullable=False)
    cy_pct = Column(Float, nullable=False)
    width_pct = Column(Float, nullable=False)
    height_pct = Column(Float, nullable=False)
    
    raw_attention = Column(Float, nullable=False)
    relative_focus_pct = Column(Float, nullable=False) # 0 - 100%
    tooltip = Column(String(512), nullable=False)
    source = Column(String(512), nullable=True)

    slide = relationship("SlideModel", back_populates="hotspots")


class AuditLogModel(Base):
    __tablename__ = "audit_logs"

    id = Column(Integer, primary_key=True, autoincrement=True)
    timestamp = Column(DateTime, default=datetime.utcnow, index=True)
    user_name = Column(String(128), nullable=False)
    user_role = Column(String(32), nullable=False) # "Pathologist", "Technician", "Admin"
    action = Column(String(64), nullable=False, index=True) # "UPLOAD", "ANALYSIS", "VIEW", "DECISION_SAVE", etc.
    slide_id = Column(String(64), nullable=True, index=True)
    patient_id = Column(String(64), nullable=True)
    details = Column(Text, nullable=True)


class UserModel(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, autoincrement=True)
    email = Column(String(128), unique=True, index=True, nullable=False)
    name = Column(String(128), nullable=False)
    initials = Column(String(8), nullable=False)
    role = Column(String(32), nullable=False) # "Pathologist", "Technician", "Admin"
    hashed_password = Column(String(256), nullable=False)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)
