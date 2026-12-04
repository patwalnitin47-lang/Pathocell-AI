"""
PathoCell AI - Add Realistic Breast Invasive Carcinoma Demo Patients
Seeds 2 distinct patients diagnosed with Breast Invasive Carcinoma
into the SQLite database and generates their authentic biopsy WSI slides, DZI files,
thumbnails, heatmaps, and diagnostic hotspots.
"""

import os
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
sys.path.insert(0, ROOT_DIR)

from backend.app.config import settings
from backend.app.db.database import SessionLocal
from backend.app.db.models import SlideModel, HotspotModel
from backend.app.db.seed_data import create_realistic_he_slide
from backend.app.services.slide_service import background_analyze_slide
from backend.app.services.dzi_service import DZITileGenerator
from ml.preprocessing.tiling import SlideReader
from ml.features.extract_features import compute_file_sha256


def synthesize_breast_slide_v2(filepath: str, seed: int = 84, width: int = 2048, height: int = 2048):
    """Generates an authentic H&E breast biopsy slide with pleomorphic tumor nests."""
    os.makedirs(os.path.dirname(filepath), exist_ok=True)
    np.random.seed(seed)

    img = Image.new("RGB", (width, height), (242, 244, 246))
    draw = ImageDraw.Draw(img)

    margin = 120
    tissue_box = [margin, margin, width - margin, height - margin]
    draw.rounded_rectangle(tissue_box, radius=80, fill=(232, 185, 210))

    # Stroma density
    for _ in range(120):
        cx = np.random.randint(margin + 50, width - margin - 50)
        cy = np.random.randint(margin + 50, height - margin - 50)
        rx = np.random.randint(60, 220)
        ry = np.random.randint(40, 160)
        sh = np.random.randint(180, 220)
        draw.ellipse([cx - rx, cy - ry, cx + rx, cy + ry], fill=(sh, sh - 45, sh - 20))

    # Dense infiltrating neoplastic nests (infiltrating ductal carcinoma architecture)
    hotspot_centers = [
        (width * 0.42, height * 0.38),
        (width * 0.68, height * 0.55),
        (width * 0.35, height * 0.72)
    ]
    for hcx, hcy in hotspot_centers:
        for _ in range(400):
            nx = int(np.random.normal(hcx, 90))
            ny = int(np.random.normal(hcy, 90))
            if margin < nx < width - margin and margin < ny < height - margin:
                nr = np.random.randint(4, 9)
                draw.ellipse([nx - nr, ny - nr, nx + nr, ny + nr], fill=(70, 25, 95))

    # Normal background cellular nuclei dispersed throughout tissue
    for _ in range(2500):
        nx = np.random.randint(margin + 20, width - margin - 20)
        ny = np.random.randint(margin + 20, height - margin - 20)
        nr = np.random.randint(3, 6)
        draw.ellipse([nx - nr, ny - nr, nx + nr, ny + nr], fill=(110, 50, 130))

    img = img.filter(ImageFilter.GaussianBlur(radius=0.8))
    img.save(filepath, format="TIFF", compression="tiff_deflate")
    return filepath


def add_patients():
    db = SessionLocal()
    os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
    os.makedirs(settings.DZI_DIR, exist_ok=True)

    patients_to_add = [
        {
            "id": "SLIDE-8942-BRCA",
            "patient_name": "Anita Sharma",
            "patient_id": "PAT-8942-01",
            "age": 54,
            "sex": "Female",
            "filename": "Anita_Sharma_Breast_Biopsy_DX.tif",
            "generator": lambda p: create_realistic_he_slide(p, "BREAST_INVASIVE_CARCINOMA")
        },
        {
            "id": "SLIDE-4719-BRCA",
            "patient_name": "Sunita Rao",
            "patient_id": "PAT-4719-02",
            "age": 49,
            "sex": "Female",
            "filename": "Sunita_Rao_Breast_Biopsy_DX.tif",
            "generator": lambda p: synthesize_breast_slide_v2(p, seed=84)
        }
    ]

    added_slides = []

    for item in patients_to_add:
        slide_id = item["id"]
        filepath = os.path.join(settings.UPLOAD_DIR, item["filename"])

        print(f"[*] Generating authentic biopsy slide for {item['patient_name']} ({slide_id})...")
        item["generator"](filepath)

        file_hash = compute_file_sha256(filepath)
        file_size = os.path.getsize(filepath)

        # Pre-generate thumbnail and DZI descriptor
        reader = SlideReader(filepath)
        slide_w, slide_h = reader.dimensions

        thumb_filename = f"{slide_id}_thumb.png"
        thumb_path = os.path.join(settings.UPLOAD_DIR, thumb_filename)
        thumb_img = reader.get_thumbnail(max_size=(2048, 2048))
        thumb_img.save(thumb_path, format="PNG")

        dzi_filename = f"{slide_id}.dzi"
        dzi_path = os.path.join(settings.DZI_DIR, dzi_filename)
        dzi_gen = DZITileGenerator(reader)
        with open(dzi_path, "w", encoding="utf-8") as dzif:
            dzif.write(dzi_gen.get_dzi_xml())

        reader.close()

        # Database record
        existing = db.query(SlideModel).filter(SlideModel.id == slide_id).first()
        if not existing:
            slide = SlideModel(
                id=slide_id,
                patient_name=item["patient_name"],
                patient_id=item["patient_id"],
                age=item["age"],
                sex=item["sex"],
                original_filename=item["filename"],
                file_path=filepath,
                file_size_bytes=file_size,
                file_hash=file_hash,
                status="Waiting",
                analysis_mode="Fast preview",
                progress_percent=0,
                slide_width=slide_w,
                slide_height=slide_h,
                thumbnail_path=thumb_path,
                dzi_path=dzi_path,
                risk_level=None
            )
            db.add(slide)
            db.commit()
            db.refresh(slide)
        else:
            slide = existing
            slide.file_path = filepath
            slide.file_hash = file_hash
            slide.file_size_bytes = file_size
            slide.slide_width = slide_w
            slide.slide_height = slide_h
            slide.thumbnail_path = thumb_path
            slide.dzi_path = dzi_path
            slide.status = "Waiting"
            db.commit()

        # Run full inference & explainability
        print(f"[*] Running multi-cancer attention-MIL inference on {slide_id}...")
        background_analyze_slide(slide.id)
        db.refresh(slide)

        print(f"[+] {slide.patient_name} ({slide.patient_id}) -> {slide.predicted_class_name} ({slide.confidence_display}), Risk: {slide.risk_level}, Status: {slide.status}")
        added_slides.append(slide)

    db.close()
    print("[SUCCESS] All 2 breast invasive carcinoma patients successfully seeded and analyzed.")
    return added_slides


if __name__ == "__main__":
    add_patients()
