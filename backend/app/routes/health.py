"""
PathoCell AI - Health and Environment Diagnostics Route
Per FR11: reports API status, OpenSlide availability, model loaded (yes/no), device, versions.
"""

import sys
import torch
from fastapi import APIRouter
from backend.app.config import settings
from backend.app.services.inference_service import inference_engine
from ml.preprocessing.tiling import HAS_TIFFSLIDE, HAS_OPENSLIDE

router = APIRouter(tags=["Health & Diagnostics"])


@router.get("/health")
def health_check():
    """
    Returns system diagnostic status:
    - API operational status
    - Model loaded (boolean)
    - OpenSlide / Tiffslide WSI support
    - Compute hardware (CUDA / CPU)
    - Software versions
    """
    cuda_available = torch.cuda.is_available()
    device_name = torch.cuda.get_device_name(0) if cuda_available else "CPU (Host)"

    # Status: green if model is loaded and ready, amber if missing weights
    status_indicator = "green" if inference_engine.is_loaded else "amber"

    return {
        "status": "healthy",
        "indicator": status_indicator,
        "app_name": settings.PROJECT_NAME,
        "version": settings.VERSION,
        "model_loaded": inference_engine.is_loaded,
        "model_path": settings.MODEL_PATH,
        "classes_count": len(inference_engine.classes),
        "device": str(inference_engine.device),
        "device_name": device_name,
        "cuda_available": cuda_available,
        "wsi_backend": {
            "tiffslide_available": HAS_TIFFSLIDE,
            "openslide_available": HAS_OPENSLIDE,
            "formats_supported": [".svs", ".tif", ".tiff", ".ndpi", ".mrxs", ".dcm"]
        },
        "python_version": sys.version.split(" ")[0],
        "torch_version": torch.__version__,
        "disclaimer": "Research prototype. Decision support only. Final diagnosis is made by a licensed pathologist. Not validated for clinical use."
    }
