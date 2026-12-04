"""
PathoCell AI - WSI & Standard Biopsy Slide Reader and Tiling
Supports OpenSlide (.svs, .tif/.tiff, .ndpi, .mrxs), tiffslide, tifffile,
and Pillow (.png, .jpg, .jpeg, .webp) with automated uint16 normalization.
"""

import os
from typing import List, Tuple, Dict, Any, Optional
import numpy as np
from PIL import Image
import h5py

try:
    import openslide
    HAS_OPENSLIDE = True
except (ImportError, Exception):
    openslide = None
    HAS_OPENSLIDE = False

try:
    import tiffslide
    HAS_TIFFSLIDE = True
except ImportError:
    tiffslide = None
    HAS_TIFFSLIDE = False

try:
    import tifffile
    HAS_TIFFFILE = True
except ImportError:
    tifffile = None
    HAS_TIFFFILE = False

from ml.preprocessing.tissue_mask import get_tissue_mask, compute_tile_tissue_ratio


def normalize_image_array(arr: np.ndarray) -> np.ndarray:
    """Converts multi-channel / 16-bit array to uint8 RGB."""
    if arr.dtype == np.uint16:
        arr = (arr / 256).astype(np.uint8)
    elif arr.dtype in (np.float32, np.float64):
        if arr.max() <= 1.0:
            arr = (arr * 255.0).astype(np.uint8)
        else:
            arr = np.clip(arr, 0, 255).astype(np.uint8)
    elif arr.dtype != np.uint8:
        arr = np.clip(arr, 0, 255).astype(np.uint8)

    # Handle single channel grayscale or alpha
    if arr.ndim == 2:
        arr = np.stack([arr, arr, arr], axis=-1)
    elif arr.ndim == 3:
        if arr.shape[2] == 1:
            arr = np.concatenate([arr, arr, arr], axis=-1)
        elif arr.shape[2] == 4:
            arr = arr[:, :, :3]
    return arr


class SlideReader:
    """
    Robust Slide Reader supporting gigapixel WSI formats and standard images.
    Tries OpenSlide -> tiffslide -> tifffile -> Pillow in order.
    """
    def __init__(self, slide_path: str):
        self.slide_path = os.path.abspath(slide_path)
        self._slide = None
        self._backend = None
        self.dimensions = (0, 0)
        self._pil_img = None
        self._open()

    def _open(self):
        if not os.path.exists(self.slide_path):
            raise FileNotFoundError(f"Slide file not found at: {self.slide_path}")

        # 1. Try OpenSlide (best for .svs, .ndpi, .mrxs, multi-level TIFF)
        if HAS_OPENSLIDE:
            try:
                self._slide = openslide.OpenSlide(self.slide_path)
                self._backend = "openslide"
                self.dimensions = self._slide.dimensions
                return
            except Exception:
                pass

        # 2. Try tiffslide
        if HAS_TIFFSLIDE:
            try:
                self._slide = tiffslide.TiffSlide(self.slide_path)
                # Verify reading dimensions doesn't throw Aperio tag parsing errors
                dims = self._slide.dimensions
                # Verify get_thumbnail works
                _ = self._slide.get_thumbnail((64, 64))
                self._backend = "tiffslide"
                self.dimensions = dims
                return
            except Exception:
                self._slide = None

        # 3. Try Pillow (for .png, .jpg, .jpeg, single-page .tif)
        try:
            im = Image.open(self.slide_path)
            # Ensure image is loaded in memory for fast region slicing
            im.load()
            if im.mode != "RGB":
                arr = np.array(im)
                arr = normalize_image_array(arr)
                im = Image.fromarray(arr, mode="RGB")
            self._pil_img = im
            self._backend = "pil"
            self.dimensions = (im.width, im.height)
            return
        except Exception:
            pass

        # 4. Try tifffile directly for unusual TIFF encodings
        if HAS_TIFFFILE:
            try:
                data = tifffile.imread(self.slide_path)
                data = normalize_image_array(data)
                im = Image.fromarray(data, mode="RGB")
                self._pil_img = im
                self._backend = "pil"
                self.dimensions = (im.width, im.height)
                return
            except Exception:
                pass

        raise RuntimeError(f"Unable to open slide '{self.slide_path}'. Format not supported or image corrupted.")

    @property
    def backend(self) -> str:
        return self._backend

    def get_thumbnail(self, max_size: Tuple[int, int] = (2048, 2048)) -> Image.Image:
        """
        Extracts preview thumbnail up to max_size (default 2048x2048).
        Guaranteed to return an RGB PIL Image.
        """
        if self._backend == "openslide":
            thumb = self._slide.get_thumbnail(max_size)
            if thumb.mode != "RGB":
                thumb = thumb.convert("RGB")
            return thumb
        elif self._backend == "tiffslide":
            try:
                thumb = self._slide.get_thumbnail(max_size)
                if thumb.mode != "RGB":
                    arr = np.array(thumb)
                    arr = normalize_image_array(arr)
                    thumb = Image.fromarray(arr, mode="RGB")
                return thumb
            except Exception:
                pass

        # Fallback using PIL image
        if self._pil_img is not None:
            thumb = self._pil_img.copy()
            thumb.thumbnail(max_size, Image.Resampling.LANCZOS)
            if thumb.mode != "RGB":
                thumb = thumb.convert("RGB")
            return thumb

        raise RuntimeError("Failed to generate preview thumbnail.")

    def read_region(self, location: Tuple[int, int], level: int, size: Tuple[int, int]) -> Image.Image:
        """
        Read a tile region (x, y) at given level and tile dimensions (w, h).
        Returns RGB PIL Image.
        """
        x, y = location
        w, h = size
        if self._backend == "openslide":
            tile = self._slide.read_region((x, y), level, (w, h))
            if tile.mode != "RGB":
                tile = tile.convert("RGB")
            return tile
        elif self._backend == "tiffslide":
            try:
                tile = self._slide.read_region((x, y), level, (w, h))
                if tile.mode != "RGB":
                    arr = np.array(tile)
                    arr = normalize_image_array(arr)
                    tile = Image.fromarray(arr, mode="RGB")
                return tile
            except Exception:
                pass

        # Fallback to PIL crop
        if self._pil_img is not None:
            crop_box = (x, y, min(self.dimensions[0], x + w), min(self.dimensions[1], y + h))
            tile = self._pil_img.crop(crop_box)
            if tile.size != (w, h):
                # Pad with white/glass background if edge tile
                padded = Image.new("RGB", (w, h), (245, 245, 245))
                padded.paste(tile, (0, 0))
                tile = padded
            elif tile.mode != "RGB":
                tile = tile.convert("RGB")
            return tile

        blank = Image.new("RGB", (w, h), (240, 240, 240))
        return blank

    def close(self):
        if self._slide is not None and hasattr(self._slide, "close"):
            try:
                self._slide.close()
            except Exception:
                pass
        if self._pil_img is not None:
            try:
                self._pil_img.close()
            except Exception:
                pass


def extract_tile_coordinates(
    slide_reader: SlideReader,
    tile_size: int = 256,
    min_tissue_percent: float = 0.50,
    max_preview_tiles: Optional[int] = None,
    h5_save_path: Optional[str] = None
) -> Tuple[List[Dict[str, Any]], Dict[str, Any]]:
    """
    Compute 256x256 diagnostic tile coordinates across the Whole Slide Image.
    Uses the thumbnail Otsu saturation mask for rapid background rejection.
    """
    slide_w, slide_h = slide_reader.dimensions
    
    # 1. Generate thumbnail & tissue mask
    thumbnail = slide_reader.get_thumbnail(max_size=(1024, 1024))
    thumb_w, thumb_h = thumbnail.size
    thumb_np = np.array(thumbnail)
    
    mask, mask_meta = get_tissue_mask(thumb_np)
    
    scale_x = slide_w / thumb_w
    scale_y = slide_h / thumb_h
    
    valid_tiles = []
    tile_idx = 0
    
    # Traverse slide in non-overlapping grid steps
    step = tile_size
    for y in range(0, max(1, slide_h - tile_size + 1), step):
        for x in range(0, max(1, slide_w - tile_size + 1), step):
            mx_start = max(0, int(x / scale_x))
            my_start = max(0, int(y / scale_y))
            mx_end = min(thumb_w, int((x + tile_size) / scale_x))
            my_end = min(thumb_h, int((y + tile_size) / scale_y))
            
            mask_crop = mask[my_start:my_end, mx_start:mx_end]
            ratio = compute_tile_tissue_ratio(mask_crop)
            
            # If slide is small or dense, or ratio >= threshold, accept
            if ratio >= min_tissue_percent or (slide_w <= 2048 and ratio >= 0.15):
                valid_tiles.append({
                    "tile_idx": tile_idx,
                    "x": int(x),
                    "y": int(y),
                    "width": int(tile_size),
                    "height": int(tile_size),
                    "norm_x": float(x / slide_w) if slide_w > 0 else 0.0,
                    "norm_y": float(y / slide_h) if slide_h > 0 else 0.0,
                    "tissue_ratio": float(ratio)
                })
                tile_idx += 1

    # Fallback if strict tissue mask yielded 0 tiles on atypical staining: take center tiles
    if len(valid_tiles) == 0 and slide_w >= tile_size and slide_h >= tile_size:
        cx = max(0, (slide_w - tile_size) // 2)
        cy = max(0, (slide_h - tile_size) // 2)
        valid_tiles.append({
            "tile_idx": 0,
            "x": cx,
            "y": cy,
            "width": tile_size,
            "height": tile_size,
            "norm_x": float(cx / slide_w),
            "norm_y": float(cy / slide_h),
            "tissue_ratio": 1.0
        })

    total_candidate_tiles = len(valid_tiles)
    is_preview = False
    
    if max_preview_tiles and len(valid_tiles) > max_preview_tiles:
        valid_tiles.sort(key=lambda t: t["tissue_ratio"], reverse=True)
        valid_tiles = valid_tiles[:max_preview_tiles]
        valid_tiles.sort(key=lambda t: (t["y"], t["x"]))
        for i, t in enumerate(valid_tiles):
            t["tile_idx"] = i
        is_preview = True

    summary = {
        "slide_width": slide_w,
        "slide_height": slide_h,
        "tile_size": tile_size,
        "total_tissue_tiles": len(valid_tiles),
        "total_candidate_tiles": total_candidate_tiles,
        "is_preview": is_preview,
        "thumbnail_dimensions": (thumb_w, thumb_h),
        "overall_tissue_ratio": mask_meta["tissue_ratio"]
    }

    if h5_save_path and len(valid_tiles) > 0:
        os.makedirs(os.path.dirname(h5_save_path), exist_ok=True)
        coords = np.array([[t["x"], t["y"]] for t in valid_tiles], dtype=np.int32)
        ratios = np.array([t["tissue_ratio"] for t in valid_tiles], dtype=np.float32)
        with h5py.File(h5_save_path, "w") as h5f:
            h5f.create_dataset("coords", data=coords)
            h5f.create_dataset("tissue_ratios", data=ratios)
            h5f.attrs["slide_width"] = slide_w
            h5f.attrs["slide_height"] = slide_h
            h5f.attrs["tile_size"] = tile_size
            h5f.attrs["num_tiles"] = len(valid_tiles)
            h5f.attrs["is_preview"] = is_preview

    return valid_tiles, summary
