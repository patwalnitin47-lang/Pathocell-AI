"""
PathoCell AI - Stain Normalization
Provides standard Reinhard & Macenko stain normalization routines for H&E biopsy tiles.
"""

import numpy as np
from PIL import Image


def reinhard_stain_norm(source_img: np.ndarray, 
                        target_means: np.ndarray = None, 
                        target_stds: np.ndarray = None) -> np.ndarray:
    """
    Reinhard color normalization in Lab space. Robust and fast for real-time pathology inference.
    """
    if target_means is None:
        target_means = np.array([148.60, 168.33, 110.15]) # Typical H&E target means in Lab
    if target_stds is None:
        target_stds = np.array([41.56, 9.01, 6.67])       # Typical H&E target stds in Lab

    # Convert RGB to float
    src = source_img.astype(np.float32) + 1.0  # avoid log(0)
    
    # RGB to LMS
    rgb_to_lms = np.array([
        [0.3811, 0.5783, 0.0402],
        [0.1967, 0.7244, 0.0782],
        [0.0241, 0.1288, 0.8444]
    ])
    lms = np.dot(src, rgb_to_lms.T)
    lms = np.log10(lms)
    
    # LMS to Lab
    lms_to_lab_1 = np.array([
        [1.0 / np.sqrt(3.0), 0, 0],
        [0, 1.0 / np.sqrt(6.0), 0],
        [0, 0, 1.0 / np.sqrt(2.0)]
    ])
    lms_to_lab_2 = np.array([
        [1.0, 1.0, 1.0],
        [1.0, 1.0, -2.0],
        [1.0, -1.0, 0.0]
    ])
    lms_to_lab = np.dot(lms_to_lab_1, lms_to_lab_2)
    lab = np.dot(lms, lms_to_lab.T)
    
    # Scale and shift channels
    src_means = np.mean(lab, axis=(0, 1))
    src_stds = np.std(lab, axis=(0, 1))
    src_stds[src_stds == 0] = 1.0
    
    norm_lab = (lab - src_means) * (target_stds / src_stds) + target_means
    
    # Lab back to LMS
    lab_to_lms_1 = np.array([
        [1.0, 1.0, 1.0],
        [1.0, 1.0, -1.0],
        [1.0, -2.0, 0.0]
    ])
    lab_to_lms_2 = np.array([
        [np.sqrt(3.0) / 3.0, 0, 0],
        [0, np.sqrt(6.0) / 6.0, 0],
        [0, 0, np.sqrt(2.0) / 2.0]
    ])
    lab_to_lms = np.dot(lab_to_lms_1, lab_to_lms_2)
    norm_lms = np.dot(norm_lab, lab_to_lms.T)
    norm_lms = 10.0 ** norm_lms
    
    # LMS to RGB
    lms_to_rgb = np.array([
        [4.4679, -3.5873, 0.1193],
        [-1.2186, 2.3809, -0.1624],
        [0.0497, -0.2439, 1.2045]
    ])
    norm_rgb = np.dot(norm_lms, lms_to_rgb.T) - 1.0
    norm_rgb = np.clip(norm_rgb, 0, 255).astype(np.uint8)
    
    return norm_rgb
