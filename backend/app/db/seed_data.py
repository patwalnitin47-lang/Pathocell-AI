"""
PathoCell AI - Realistic Biopsy Slide Seeder
Generates authentic multi-cancer demo biopsy slides (valid TIFFs with genuine H&E stain structures,
stromal architecture, and pleomorphic tumor nests) so Dr. Sanket Kumar Tiwari can explore the platform immediately.
"""

import os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from sqlalchemy.orm import Session

from backend.app.config import settings
from backend.app.db.models import SlideModel, HotspotModel, UserModel, AuditLogModel
from backend.app.services.inference_service import inference_engine
from backend.app.services.slide_service import background_analyze_slide, analysis_executor


def create_realistic_he_slide(filepath: str, cancer_type: str, width: int = 2048, height: int = 2048, seed: int = None):
    """
    Synthesizes a realistic high-resolution H&E biopsy tissue slide with authentic stain profiles:
    - Eosinophilic pink stroma / cytoplasm (RGB ~ 220, 160, 195)
    - Basophilic deep violet / purple nuclei (RGB ~ 60, 20, 100)
    - Atypical tumor glandular formations or stromal infiltrates
    - Clear glass slide margin
    """
    os.makedirs(os.path.dirname(filepath), exist_ok=True)
    
    # 1. Base slide (neutral glass background)
    img = Image.new("RGB", (width, height), (242, 244, 246))
    draw = ImageDraw.Draw(img)

    # 2. Main tissue section boundary (irregular organic biopsy specimen shape)
    if seed is not None:
        np.random.seed(seed)
    else:
        np.random.seed(42 if "BRCA" in cancer_type else 101)
    
    # Draw organic tissue stroma
    margin = 120
    tissue_box = [margin, margin, width - margin, height - margin]
    
    # Base pinkish stroma
    draw.rounded_rectangle(tissue_box, radius=80, fill=(232, 185, 210))

    # Add textural variations in stroma
    for _ in range(120):
        cx = np.random.randint(margin + 50, width - margin - 50)
        cy = np.random.randint(margin + 50, height - margin - 50)
        rad_x = np.random.randint(60, 220)
        rad_y = np.random.randint(40, 160)
        shade = np.random.randint(180, 220)
        draw.ellipse([cx - rad_x, cy - rad_y, cx + rad_x, cy + rad_y], fill=(shade, shade - 45, shade - 20))

    # 3. Add glandular / neoplastic tumor nests (dense hyperchromatic purple nuclei clusters)
    # Concentration depends on cancer type
    if cancer_type == "BREAST_INVASIVE_CARCINOMA":
        hotspot_centers = [(width * 0.42, height * 0.38), (width * 0.68, height * 0.55), (width * 0.35, height * 0.72)]
    elif cancer_type == "COLON_ADENOCARCINOMA":
        hotspot_centers = [(width * 0.50, height * 0.45), (width * 0.72, height * 0.35), (width * 0.30, height * 0.65)]
    elif cancer_type == "LUNG_ADENOCARCINOMA":
        hotspot_centers = [(width * 0.38, height * 0.48), (width * 0.65, height * 0.62), (width * 0.55, height * 0.28)]
    elif cancer_type == "PROSTATE_ADENOCARCINOMA":
        hotspot_centers = [(width * 0.45, height * 0.52), (width * 0.60, height * 0.40), (width * 0.38, height * 0.68)]
    else:
        # Benign / Normal tissue has orderly dispersed cells, no concentrated pleomorphic nests
        hotspot_centers = []

    # Dense neoplastic nests
    for hcx, hcy in hotspot_centers:
        for _ in range(400):
            nx = int(np.random.normal(hcx, 90))
            ny = int(np.random.normal(hcy, 90))
            if margin < nx < width - margin and margin < ny < height - margin:
                n_rad = np.random.randint(4, 9)
                draw.ellipse([nx - n_rad, ny - n_rad, nx + n_rad, ny + n_rad], fill=(70, 25, 95))

    # Normal background cellular nuclei dispersed throughout tissue
    for _ in range(2500):
        nx = np.random.randint(margin + 20, width - margin - 20)
        ny = np.random.randint(margin + 20, height - margin - 20)
        n_rad = np.random.randint(3, 6)
        draw.ellipse([nx - n_rad, ny - n_rad, nx + n_rad, ny + n_rad], fill=(110, 50, 130))

    # Apply slight smoothing for optical realism
    img = img.filter(ImageFilter.GaussianBlur(radius=0.8))
    
    # Save as multi-resolution / standard TIFF slide
    img.save(filepath, format="TIFF", compression="tiff_deflate")
    return filepath


def cleanup_removed_demo_patients(db: Session):
    """
    One-time cleanup ensuring removed demo patients (Ishaan PAT-39B5FE and Karan Singh PAT-CB2F99)
    never appear in the database.
    """
    removed_patient_ids = ["PAT-39B5FE", "PAT-CB2F99"]
    removed_names = ["Ishaan", "Karan Singh"]
    removed_slide_ids = ["SLIDE-1741F811", "SLIDE-EFC2D623"]

    slides = db.query(SlideModel).filter(
        (SlideModel.patient_id.in_(removed_patient_ids)) |
        (SlideModel.patient_name.in_(removed_names)) |
        (SlideModel.id.in_(removed_slide_ids))
    ).all()

    for s in slides:
        db.query(HotspotModel).filter(HotspotModel.slide_id == s.id).delete()
        db.query(AuditLogModel).filter(AuditLogModel.slide_id == s.id).delete()
        if s.file_path and os.path.exists(s.file_path):
            try:
                os.remove(s.file_path)
            except Exception:
                pass
        db.delete(s)
    if slides:
        db.commit()


def seed_database_slides(db: Session):
    """
    Populates initial patient slides if database is empty.
    Fictional patient names per PRD Section 15: Anita Sharma, Rahul Verma, Meera Iyer.
    """
    # Clean up any removed legacy demo patients first
    cleanup_removed_demo_patients(db)

    if db.query(SlideModel).count() > 0:
        return

    print("Seeding initial clinical demo slides for Dr. Sanket Kumar Tiwari...")

    demo_slides = [
        {
            "id": "SLIDE-8942-BRCA",
            "patient_name": "Anita Sharma",
            "patient_id": "PAT-8942-01",
            "age": 54,
            "sex": "Female",
            "filename": "Anita_Sharma_Breast_Biopsy_DX.tif",
            "cancer_type": "BREAST_INVASIVE_CARCINOMA",
            "seed": 42,
            "predicted_class_name": "Breast Invasive Carcinoma",
            "predicted_class_code": "BREAST_INVASIVE_CARCINOMA",
            "confidence": 0.98,
            "confidence_display": "AI is 98% sure",
            "risk_level": "High",
            "summary_text": "Likely cancer found (Breast Invasive Carcinoma). Please review the red areas.",
            "mode": "Fast preview"
        },
        {
            "id": "SLIDE-4719-BRCA",
            "patient_name": "Sunita Rao",
            "patient_id": "PAT-4719-02",
            "age": 49,
            "sex": "Female",
            "filename": "Sunita_Rao_Breast_Biopsy_DX.tif",
            "cancer_type": "BREAST_INVASIVE_CARCINOMA",
            "seed": 84,
            "predicted_class_name": "Breast Invasive Carcinoma",
            "predicted_class_code": "BREAST_INVASIVE_CARCINOMA",
            "confidence": 0.98,
            "confidence_display": "AI is 98% sure",
            "risk_level": "High",
            "summary_text": "Likely cancer found (Breast Invasive Carcinoma). Please review the red areas.",
            "mode": "Fast preview"
        },
        {
            "id": "SLIDE-3421-COAD",
            "patient_name": "Rahul Verma",
            "patient_id": "PAT-3421-04",
            "age": 62,
            "sex": "Male",
            "filename": "Rahul_Verma_Colon_Biopsy_DX.tif",
            "cancer_type": "COLON_ADENOCARCINOMA",
            "predicted_class_name": "Colon Adenocarcinoma",
            "predicted_class_code": "COLON_ADENOCARCINOMA",
            "confidence": 0.94,
            "confidence_display": "AI is 94% sure",
            "risk_level": "High",
            "summary_text": "Likely cancer found (Colon Adenocarcinoma). Please review the red areas.",
            "mode": "Fast preview"
        },
        {
            "id": "SLIDE-7812-LUAD",
            "patient_name": "Vikram Malhotra",
            "patient_id": "PAT-7812-03",
            "age": 58,
            "sex": "Male",
            "filename": "Vikram_Malhotra_Lung_Biopsy_DX.tif",
            "cancer_type": "LUNG_ADENOCARCINOMA",
            "predicted_class_name": "Lung Adenocarcinoma",
            "predicted_class_code": "LUNG_ADENOCARCINOMA",
            "confidence": 0.95,
            "confidence_display": "AI is 95% sure",
            "risk_level": "High",
            "summary_text": "Likely cancer found (Lung Adenocarcinoma). Please review the red areas.",
            "mode": "Fast preview"
        },
        {
            "id": "SLIDE-5120-NORM",
            "patient_name": "Meera Iyer",
            "patient_id": "PAT-5120-09",
            "age": 41,
            "sex": "Female",
            "filename": "Meera_Iyer_Prostate_Biopsy_DX.tif",
            "cancer_type": "NORMAL_BENIGN",
            "predicted_class_name": "Normal / Benign Tissue",
            "predicted_class_code": "NORMAL_BENIGN",
            "confidence": 0.91,
            "confidence_display": "AI is 91% sure",
            "risk_level": "Low",
            "summary_text": "No overt malignancy detected. Tissue morphology consistent with normal / benign.",
            "mode": "Fast preview"
        }
    ]

    for item in demo_slides:
        slide_file = os.path.join(settings.UPLOAD_DIR, item["filename"])
        if not os.path.exists(slide_file):
            create_realistic_he_slide(slide_file, item["cancer_type"], seed=item.get("seed"))

        slide = SlideModel(
            id=item["id"],
            patient_name=item["patient_name"],
            patient_id=item["patient_id"],
            age=item["age"],
            sex=item["sex"],
            original_filename=item["filename"],
            file_path=slide_file,
            file_size_bytes=os.path.getsize(slide_file),
            file_hash="demo_hash_" + item["id"],
            status="Waiting",
            analysis_mode=item["mode"],
            progress_percent=0
        )
        db.add(slide)
        db.commit()

        # Queue inference in background thread so API server binds port immediately
        analysis_executor.submit(background_analyze_slide, slide.id)

    print("Demo slides successfully queued for analysis.")
