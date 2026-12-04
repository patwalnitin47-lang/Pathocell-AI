"""
PathoCell AI - Explainable Attention Heatmap Generation
Renders high-resolution attention heatmaps from real MIL attention scores,
smoothed using Gaussian filtering, mapped to a blue-to-red medical palette.
"""

from typing import List, Dict, Any, Tuple, Optional
import numpy as np
import cv2
from PIL import Image
import io
import base64


def generate_attention_heatmap(
    tiles: List[Dict[str, Any]],
    attention_scores: np.ndarray,
    slide_dimensions: Tuple[int, int],
    canvas_size: Optional[Tuple[int, int]] = None,
    tile_size: int = 256,
    blur_sigma: Optional[float] = None,
    colormap: int = cv2.COLORMAP_JET,
    is_malignant: bool = True,
    is_uncertain: bool = False,
) -> Tuple[np.ndarray, np.ndarray, Dict[str, Any]]:
    """
    Renders an explainability heatmap from tile attention scores.
    Preserves exact slide aspect ratio so overlay aligns with histology.
    
    Args:
        tiles: List of tile coordinates
        attention_scores: 1D numpy array of raw attention scores
        slide_dimensions: (slide_width, slide_height) in pixels
        canvas_size: (w, h) of output heatmap image. If None, preserves slide aspect ratio.
        tile_size: original tile dimension in pixels
        blur_sigma: Gaussian kernel sigma for smooth interpolation
        colormap: OpenCV colormap (COLORMAP_JET produces classic blue -> green -> yellow -> red)
        
    Returns:
        heatmap_rgba: (H, W, 4) uint8 RGBA image of the heatmap overlay
        normalized_grid: (H, W) float32 array in [0.0, 1.0] representing normalized attention intensity
        meta: dictionary with intensity statistics
    """
    slide_w, slide_h = slide_dimensions
    slide_w = max(1, int(slide_w))
    slide_h = max(1, int(slide_h))

    # Dynamically compute canvas size preserving the slide aspect ratio if not explicitly given
    if canvas_size is None:
        max_dim = 2048
        if slide_w >= slide_h:
            canvas_w = max_dim
            canvas_h = max(1, int(round(max_dim * slide_h / slide_w)))
        else:
            canvas_h = max_dim
            canvas_w = max(1, int(round(max_dim * slide_w / slide_h)))
        canvas_size = (canvas_w, canvas_h)
    else:
        canvas_w, canvas_h = canvas_size

    scale_x = canvas_w / slide_w
    scale_y = canvas_h / slide_h

    # Proportional blur sigma according to canvas resolution
    if blur_sigma is None:
        base_dim = max(canvas_w, canvas_h)
        blur_sigma = max(8.0, 18.0 * (base_dim / 1024.0))
    
    # Create accumulator grid
    grid = np.zeros((canvas_h, canvas_w), dtype=np.float32)
    count_grid = np.zeros((canvas_h, canvas_w), dtype=np.float32)
    
    scores = np.asarray(attention_scores, dtype=np.float32)
    max_score = float(np.max(scores)) if len(scores) > 0 else 1.0
    min_score = float(np.min(scores)) if len(scores) > 0 else 0.0
    
    # Normalize scores within slide [0, 1]
    if max_score > min_score:
        norm_scores = (scores - min_score) / (max_score - min_score)
    else:
        norm_scores = np.ones_like(scores)

    # Clamp to common length to prevent indexing mismatches
    max_count = min(len(tiles), len(norm_scores))

    # Stamp tile scores onto canvas grid
    for idx in range(max_count):
        tile = tiles[idx]
        score_val = norm_scores[idx]
        x1 = int(tile["x"] * scale_x)
        y1 = int(tile["y"] * scale_y)
        x2 = max(x1 + 1, int((tile["x"] + tile_size) * scale_x))
        y2 = max(y1 + 1, int((tile["y"] + tile_size) * scale_y))
        
        x1 = max(0, min(x1, canvas_w - 1))
        x2 = max(x1 + 1, min(x2, canvas_w))
        y1 = max(0, min(y1, canvas_h - 1))
        y2 = max(y1 + 1, min(y2, canvas_h))
        
        grid[y1:y2, x1:x2] += score_val
        count_grid[y1:y2, x1:x2] += 1.0

    # Average overlaps
    tissue_mask = count_grid > 0
    grid[tissue_mask] = grid[tissue_mask] / count_grid[tissue_mask]
    
    # Gaussian smoothing over tissue area to create fluid heatmap gradients
    ksize = int(blur_sigma * 4) | 1
    smoothed_grid = cv2.GaussianBlur(grid, (ksize, ksize), blur_sigma)
    
    # Normalize smoothed values to [0.0, 1.0] across active region
    if np.max(smoothed_grid) > 0:
        smoothed_grid = smoothed_grid / np.max(smoothed_grid)
    
    # Convert to 8-bit for colormapping
    grid_uint8 = np.clip(smoothed_grid * 255.0, 0, 255).astype(np.uint8)

    dilate_k = max(5, int(15 * max(canvas_w, canvas_h) / 1024.0)) | 1
    dilated_mask = cv2.dilate(tissue_mask.astype(np.uint8), np.ones((dilate_k, dilate_k), np.uint8))

    if not is_malignant and not is_uncertain:
        # Healthy benign tissue palette: mint-green to deep emerald (no red/orange hotspots)
        t = np.clip(smoothed_grid, 0.0, 1.0)
        r_ch = np.clip(115.0 - 100.0 * t, 12.0, 255.0)
        g_ch = np.clip(228.0 - 38.0 * t, 175.0, 255.0)
        b_ch = np.clip(160.0 - 102.0 * t, 55.0, 255.0)
        colored_rgb = np.stack([r_ch, g_ch, b_ch], axis=-1).astype(np.uint8)

        # Keep entire diagnostic tissue shaded healthy green, deeper on higher focus
        alpha = np.clip(120.0 + smoothed_grid * 105.0, 0, 225).astype(np.uint8)
        alpha[dilated_mask == 0] = 0
    else:
        # Malignant / uncertain tissue palette: blue -> green -> yellow -> red hotspots
        colored_bgr = cv2.applyColorMap(grid_uint8, colormap)
        colored_rgb = cv2.cvtColor(colored_bgr, cv2.COLOR_BGR2RGB)

        # Alpha mask: low attention or non-tissue areas fade smoothly
        alpha = np.clip((smoothed_grid - 0.05) / 0.95 * 255.0, 0, 240).astype(np.uint8)
        alpha[dilated_mask == 0] = 0
    
    heatmap_rgba = np.dstack([colored_rgb, alpha])
    
    meta = {
        "max_score": max_score,
        "min_score": min_score,
        "canvas_size": canvas_size,
        "blur_sigma": blur_sigma
    }
    
    return heatmap_rgba, smoothed_grid, meta


def get_heatmap_value_at_pct(smoothed_grid: np.ndarray, cx_pct: float, cy_pct: float) -> float:
    """
    Get the normalized heatmap intensity value [0.0, 1.0] at a relative slide percentage (0-100%).
    """
    h, w = smoothed_grid.shape
    px = int(np.clip(cx_pct / 100.0 * (w - 1), 0, w - 1))
    py = int(np.clip(cy_pct / 100.0 * (h - 1), 0, h - 1))
    return float(smoothed_grid[py, px])


def rgba_to_base64_data_uri(rgba_img: np.ndarray) -> str:
    """
    Encodes an RGBA numpy array to a PNG base64 data URI for direct browser rendering.
    """
    pil_img = Image.fromarray(rgba_img)
    buffer = io.BytesIO()
    pil_img.save(buffer, format="PNG", optimize=True)
    b64_str = base64.b64encode(buffer.getvalue()).decode("utf-8")
    return f"data:image/png;base64,{b64_str}"
