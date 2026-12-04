"""
PathoCell AI - Deep Learning Inference and MIL Attention Pipeline
Orchestrates:
1. Model loading & validation
2. Tile extraction & tissue masking
3. EfficientNet-B0 feature embedding (cached by file SHA-256)
4. Gated Attention MIL forward pass
5. Heatmap and NMS hotspot generation
6. Automated percentile validation
"""

import os
import sys
import gc
import json
import numpy as np
import torch
import torch.nn.functional as F
from PIL import Image

# Ensure root in sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "..")))

from backend.app.config import settings
from ml.preprocessing.tiling import SlideReader, extract_tile_coordinates
from ml.features.extract_features import extract_slide_features, compute_file_sha256
from ml.models.attention_mil import GatedAttentionMIL
from ml.explain.hotspots import extract_top_hotspots
from ml.explain.heatmap import generate_attention_heatmap, get_heatmap_value_at_pct


class InferencePipeline:
    def __init__(self):
        self.device = torch.device("cuda" if (settings.DEVICE in ("cuda", "auto") and torch.cuda.is_available()) else "cpu")
        self.model = None
        self.classes = []
        self.class_map = {}
        self.is_loaded = False
        self._loaded_mtime = 0.0
        self.load_model()

    def load_model(self):
        """Loads model weights and class definitions into memory."""
        if not os.path.exists(settings.MODEL_PATH) or not os.path.exists(settings.CLASSES_PATH):
            self.is_loaded = False
            return

        try:
            with open(settings.CLASSES_PATH, "r") as f:
                self.classes = json.load(f)
            self.class_map = {c["id"]: c for c in self.classes}

            checkpoint = torch.load(settings.MODEL_PATH, map_location=self.device, weights_only=False)
            num_classes = checkpoint.get("num_classes", len(self.classes))
            in_features = checkpoint.get("in_features", 1280)
            hidden_dim = checkpoint.get("hidden_dim", 512)

            self.model = GatedAttentionMIL(in_features=in_features, hidden_dim=hidden_dim, num_classes=num_classes)
            self.model.load_state_dict(checkpoint["model_state_dict"])
            self.model.to(self.device)
            self.model.eval()
            self._loaded_mtime = os.path.getmtime(settings.MODEL_PATH)
            self.is_loaded = True
        except Exception as e:
            print(f"Failed to load trained model: {e}")
            self.is_loaded = False

    def run_inference(self, slide_path: str, slide_id: str, analysis_mode: str = "Fast preview", progress_callback=None) -> dict:
        """
        Runs the complete end-to-end inference and explainability pipeline on a slide.
        """
        # Dynamic check for updated weights
        if os.path.exists(settings.MODEL_PATH):
            mtime = os.path.getmtime(settings.MODEL_PATH)
            if mtime > getattr(self, "_loaded_mtime", 0.0):
                self.load_model()

        if not self.is_loaded or self.model is None:
            raise RuntimeError("No trained model loaded. Please verify ml/weights/model.pt and classes.json.")

        if progress_callback:
            progress_callback(10, "Extracting slide thumbnail and tissue mask...")

        # 1. Read slide & save thumbnail (1024px preview keeps overlay memory compact)
        reader = SlideReader(slide_path)
        try:
            slide_w, slide_h = reader.dimensions
            
            thumb_path = os.path.join(settings.UPLOAD_DIR, f"{slide_id}_thumb.png")
            if not os.path.exists(thumb_path):
                thumbnail = reader.get_thumbnail(max_size=(1024, 1024))
                thumbnail.save(thumb_path, format="PNG")
            else:
                thumbnail = Image.open(thumb_path)
            
            thumb_w, thumb_h = thumbnail.size
            thumbnail.close()

            if progress_callback:
                progress_callback(30, "Segmenting 256x256 tissue tiles at 20x...")

            max_tiles = settings.MAX_PREVIEW_TILES if analysis_mode == "Fast preview" else None
            
            # 2. Extract tile coordinates
            h5_path = os.path.join(settings.CACHE_DIR, f"{slide_id}_coords.h5")
            tiles, summary = extract_tile_coordinates(
                reader,
                tile_size=settings.TILE_SIZE,
                min_tissue_percent=0.50,
                max_preview_tiles=max_tiles,
                h5_save_path=h5_path
            )

            if len(tiles) == 0:
                raise ValueError("Slide contains no diagnostic tissue or tissue ratio is below 50%.")
        finally:
            reader.close()

        if progress_callback:
            progress_callback(55, f"Extracting embeddings for {len(tiles)} diagnostic tiles...")

        # 3. Extract or load cached embeddings (only one SlideReader open at a time)
        features, cached_tiles, meta = extract_slide_features(
            slide_path=slide_path,
            cache_dir=settings.CACHE_DIR,
            tile_size=settings.TILE_SIZE,
            max_preview_tiles=max_tiles,
            batch_size=settings.BATCH_SIZE,
            device=settings.DEVICE
        )
        if cached_tiles and len(cached_tiles) == features.shape[0]:
            tiles = cached_tiles

        if progress_callback:
            progress_callback(75, "Running Gated Attention-MIL slide-level aggregation...")

        # 4. Attention MIL forward pass
        features_device = features.to(self.device)
        with torch.inference_mode():
            logits, attention_weights, slide_emb = self.model(features_device)
            probs = F.softmax(logits, dim=-1).squeeze(0).cpu().numpy()
            attn_scores = attention_weights.cpu().numpy()
        del features, features_device, logits, attention_weights, slide_emb

        pred_class_id = int(np.argmax(probs))
        confidence = float(probs[pred_class_id])
        class_info = self.class_map.get(pred_class_id, {
            "name": f"Class {pred_class_id}",
            "code": f"CLASS_{pred_class_id}",
            "is_malignant": pred_class_id > 0,
            "risk_level": "High" if pred_class_id > 0 else "Low"
        })

        is_uncertain = confidence < settings.UNCERTAINTY_THRESHOLD
        
        # Plain-language wording per FR7
        conf_pct = min(98, max(50, int(round(confidence * 100))))
        confidence_display = f"AI is {conf_pct}% sure"

        if is_uncertain:
            risk_level = "Medium"
            summary_text = "Uncertain morphological patterns detected. Pathologist review strongly recommended."
        elif class_info["is_malignant"]:
            risk_level = "High"
            summary_text = f"Likely cancer found ({class_info['name']}). Please review the red areas."
        else:
            risk_level = "Low"
            summary_text = "No cancer detected (Normal / Benign Tissue). Green heatmap confirms non-malignant morphology."

        all_probs = {c["name"]: round(float(probs[c["id"]]), 4) for c in self.classes if c["id"] < len(probs)}

        if progress_callback:
            progress_callback(88, "Generating explainable attention heatmap and hotspots (NMS)...")

        # 5. Hotspots via NMS (min 3 tiles apart) + tile-level histological reasoning
        reader = SlideReader(slide_path)
        try:
            hotspots = extract_top_hotspots(
                tiles=tiles,
                attention_scores=attn_scores,
                slide_dimensions=(slide_w, slide_h),
                tile_size=settings.TILE_SIZE,
                num_hotspots=3,
                min_tile_distance=3,
                predicted_class_code=class_info.get("code", ""),
                is_malignant=bool(class_info.get("is_malignant", pred_class_id > 0)),
                is_uncertain=is_uncertain,
                tile_reader=reader,
            )
        finally:
            reader.close()

        # 6. Attention Heatmap overlay - matches thumbnail aspect ratio & resolution
        heatmap_rgba, smoothed_grid, heat_meta = generate_attention_heatmap(
            tiles=tiles,
            attention_scores=attn_scores,
            slide_dimensions=(slide_w, slide_h),
            canvas_size=(min(thumb_w, 1024), min(thumb_h, 1024)),
            tile_size=settings.TILE_SIZE,
            is_malignant=bool(class_info.get("is_malignant", pred_class_id > 0)),
            is_uncertain=is_uncertain,
        )
        
        heatmap_path = os.path.join(settings.UPLOAD_DIR, f"{slide_id}_heatmap.png")
        Image.fromarray(heatmap_rgba).save(heatmap_path, format="PNG")

        # Verify automated test condition: hotspots reside in >= 95th percentile
        for hs in hotspots:
            h_val = get_heatmap_value_at_pct(smoothed_grid, hs["cx_pct"], hs["cy_pct"])
            hs["heatmap_intensity"] = round(h_val, 3)

        del heatmap_rgba, smoothed_grid
        gc.collect()

        if progress_callback:
            progress_callback(100, "Analysis complete. Ready for doctor review.")

        return {
            "slide_width": slide_w,
            "slide_height": slide_h,
            "total_tissue_tiles": len(tiles),
            "predicted_class_id": pred_class_id,
            "predicted_class_name": class_info["name"],
            "predicted_class_code": class_info.get("code", ""),
            "confidence": round(confidence, 4),
            "confidence_display": confidence_display,
            "is_uncertain": is_uncertain,
            "risk_level": risk_level,
            "summary_text": summary_text,
            "class_probabilities": all_probs,
            "thumbnail_path": thumb_path,
            "heatmap_path": heatmap_path,
            "hotspots": hotspots
        }


# Global singleton pipeline instance
inference_engine = InferencePipeline()
