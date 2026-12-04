"""
PathoCell AI - Hotspot Non-Maximum Suppression (NMS) & Percentile Validation Tests
Verifies PRD Acceptance Criteria (Section 12 & 18):
- Marker score >= 95th percentile
- Heatmap value >= 0.7
- Markers separated by at least 3 tiles
"""

import sys
import os
import numpy as np

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..")))

from ml.explain.hotspots import extract_top_hotspots
from ml.explain.heatmap import generate_attention_heatmap, get_heatmap_value_at_pct


def test_hotspot_nms_and_percentile():
    tile_size = 256
    slide_w, slide_h = 2048, 2048
    
    # Generate mock grid of 64 tiles (8x8)
    tiles = []
    tile_idx = 0
    for y in range(0, slide_h, tile_size):
        for x in range(0, slide_w, tile_size):
            tiles.append({
                "tile_idx": tile_idx,
                "x": x,
                "y": y,
                "width": tile_size,
                "height": tile_size,
                "tissue_ratio": 0.90
            })
            tile_idx += 1

    num_tiles = len(tiles)
    # Background low attention scores with Gaussian noise
    np.random.seed(42)
    scores = np.random.uniform(0.01, 0.05, size=num_tiles)
    
    # Inject distinct high-attention peaks (well separated by at least 3 tiles)
    peak1_idx = 10  # row 1, col 2
    peak2_idx = 45  # row 5, col 5
    peak3_idx = 58  # row 7, col 2
    
    scores[peak1_idx] = 0.98
    scores[peak2_idx] = 0.92
    scores[peak3_idx] = 0.86
    
    # Normalize scores so they sum to 1.0 (as softmax does)
    scores = scores / np.sum(scores)
    
    # 1. Extract hotspots using NMS
    hotspots = extract_top_hotspots(
        tiles=tiles,
        attention_scores=scores,
        slide_dimensions=(slide_w, slide_h),
        tile_size=tile_size,
        num_hotspots=3,
        min_tile_distance=3
    )

    assert len(hotspots) == 3, f"Expected 3 hotspots, got {len(hotspots)}"
    
    # 2. Check percentile threshold
    percentile_95 = np.percentile(scores, 95)
    for hs in hotspots:
        assert hs["raw_attention"] >= percentile_95, (
            f"Hotspot {hs['area_label']} score {hs['raw_attention']} < 95th percentile {percentile_95}"
        )
        assert hs["is_above_95th_percentile"] is True

    # 3. Check minimum separation (at least 3 tiles apart in Euclidean distance)
    min_dist_px = 3 * tile_size
    for i in range(len(hotspots)):
        for j in range(i + 1, len(hotspots)):
            cx1 = hotspots[i]["x_px"] + tile_size / 2
            cy1 = hotspots[i]["y_px"] + tile_size / 2
            cx2 = hotspots[j]["x_px"] + tile_size / 2
            cy2 = hotspots[j]["y_px"] + tile_size / 2
            dist = np.hypot(cx1 - cx2, cy1 - cy2)
            assert dist >= min_dist_px, f"Hotspots {i+1} and {j+1} too close: {dist}px < {min_dist_px}px"

    # 4. Generate heatmap and check intensity at hotspot centers >= 0.7
    heatmap_rgba, smoothed_grid, meta = generate_attention_heatmap(
        tiles=tiles,
        attention_scores=scores,
        slide_dimensions=(slide_w, slide_h),
        canvas_size=(1024, 1024),
        tile_size=tile_size
    )

    for hs in hotspots:
        heat_val = get_heatmap_value_at_pct(smoothed_grid, hs["cx_pct"], hs["cy_pct"])
        assert heat_val >= 0.70, (
            f"Hotspot {hs['area_label']} heatmap intensity {heat_val:.3f} < 0.70 threshold"
        )
