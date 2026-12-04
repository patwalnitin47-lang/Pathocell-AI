"""
PathoCell AI - Tissue Mask Preprocessing
Computes Otsu thresholding on the HSV saturation channel of a Whole Slide Image thumbnail
to segment diagnostic tissue from slide background/glass.
"""

import numpy as np
import cv2
from typing import Tuple, Dict, Any


def get_tissue_mask(thumbnail_rgb: np.ndarray, 
                    blur_ksize: int = 7, 
                    min_tissue_ratio: float = 0.05) -> Tuple[np.ndarray, Dict[str, Any]]:
    """
    Generate a binary tissue mask from an RGB slide thumbnail using Otsu thresholding on HSV saturation.
    
    Args:
        thumbnail_rgb: uint8 RGB numpy array of the slide thumbnail
        blur_ksize: Gaussian blur kernel size to eliminate glass dust/scratches
        min_tissue_ratio: minimum tissue percentage expected
        
    Returns:
        mask: uint8 2D binary array (255 = tissue, 0 = background)
        metadata: dictionary with tissue_ratio, total_pixels, tissue_pixels
    """
    if thumbnail_rgb is None or thumbnail_rgb.size == 0:
        raise ValueError("Invalid thumbnail image provided for tissue masking.")
        
    # Convert RGB to HSV
    hsv = cv2.cvtColor(thumbnail_rgb, cv2.COLOR_RGB2HSV)
    saturation = hsv[:, :, 1]
    
    # Optional slight blur to remove slide dust/specs
    if blur_ksize > 1:
        saturation_blurred = cv2.GaussianBlur(saturation, (blur_ksize, blur_ksize), 0)
    else:
        saturation_blurred = saturation
        
    # Otsu's thresholding on saturation
    thresh_val, mask = cv2.threshold(
        saturation_blurred, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU
    )
    
    # Morphological closing & opening to fill small holes in dense tissue
    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))
    mask = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, kernel, iterations=2)
    mask = cv2.morphologyEx(mask, cv2.MORPH_OPEN, kernel, iterations=1)
    
    total_pixels = mask.size
    tissue_pixels = int(np.count_nonzero(mask))
    tissue_ratio = float(tissue_pixels / total_pixels) if total_pixels > 0 else 0.0
    
    metadata = {
        "otsu_threshold": float(thresh_val),
        "total_pixels": total_pixels,
        "tissue_pixels": tissue_pixels,
        "tissue_ratio": round(tissue_ratio, 4),
        "has_tissue": tissue_ratio >= min_tissue_ratio
    }
    
    return mask, metadata


def compute_tile_tissue_ratio(tile_mask: np.ndarray) -> float:
    """
    Calculates the proportion of tissue in a binary mask crop.
    """
    if tile_mask is None or tile_mask.size == 0:
        return 0.0
    return float(np.count_nonzero(tile_mask) / tile_mask.size)
