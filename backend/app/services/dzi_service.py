"""
PathoCell AI - Deep Zoom Image (DZI) Service
Generates DZI XML metadata and high-performance on-demand pyramid tiles for OpenSeadragon.
Supports both multi-level WSI pyramids and standard images with zero pre-generation overhead.
"""

import math
from typing import Tuple, Optional
from PIL import Image
import io
from ml.preprocessing.tiling import SlideReader


class DZITileGenerator:
    """
    High-performance on-the-fly Deep Zoom Image tile generator for OpenSeadragon.
    """
    def __init__(self, slide_reader: SlideReader, tile_size: int = 256, overlap: int = 1):
        self.reader = slide_reader
        self.width, self.height = slide_reader.dimensions
        self.tile_size = tile_size
        self.overlap = overlap
        # Max zoom level in DZI pyramid: ceil(log2(max(width, height)))
        self.max_level = math.ceil(math.log2(max(max(1, self.width), max(1, self.height))))

    def get_dzi_xml(self) -> str:
        """Returns the DZI descriptor XML."""
        return f"""<?xml version="1.0" encoding="UTF-8"?>
<Image xmlns="http://schemas.microsoft.com/deepzoom/2008"
  Format="jpg"
  Overlap="{self.overlap}"
  TileSize="{self.tile_size}">
  <Size Width="{self.width}" Height="{self.height}"/>
</Image>"""

    def get_tile(self, level: int, col: int, row: int) -> bytes:
        """
        Extracts a tile for a given pyramid level and col/row grid coordinate.
        Returns JPEG bytes with optimized quality and speed.
        """
        # Scale of this level relative to level 0 (full resolution)
        scale = 2 ** (level - self.max_level)
        level_w = max(1, math.ceil(self.width * scale))
        level_h = max(1, math.ceil(self.height * scale))

        # Calculate bounding box in level coordinates
        x_start_level = max(0, col * self.tile_size - (self.overlap if col > 0 else 0))
        y_start_level = max(0, row * self.tile_size - (self.overlap if row > 0 else 0))
        
        x_end_level = min(level_w, (col + 1) * self.tile_size + self.overlap)
        y_end_level = min(level_h, (row + 1) * self.tile_size + self.overlap)
        
        crop_w_level = max(1, x_end_level - x_start_level)
        crop_h_level = max(1, y_end_level - y_start_level)
        
        # Map level coordinates to level 0 (full resolution) coordinates
        inv_scale = 1.0 / max(1e-9, scale)
        x0 = int(x_start_level * inv_scale)
        y0 = int(y_start_level * inv_scale)
        w0 = max(1, int(crop_w_level * inv_scale))
        h0 = max(1, int(crop_h_level * inv_scale))
        
        # Clamp to slide boundaries
        x0 = min(max(0, x0), max(0, self.width - 1))
        y0 = min(max(0, y0), max(0, self.height - 1))
        w0 = min(w0, max(1, self.width - x0))
        h0 = min(h0, max(1, self.height - y0))

        # Check if underlying reader is OpenSlide with native pyramid downsamples
        read_level = 0
        read_w, read_h = w0, h0
        if self.reader._backend == "openslide" and hasattr(self.reader._slide, "get_best_level_for_downsample"):
            downsample = inv_scale
            read_level = self.reader._slide.get_best_level_for_downsample(downsample)
            lvl_downsample = self.reader._slide.level_downsamples[read_level]
            read_w = max(1, int(w0 / lvl_downsample))
            read_h = max(1, int(h0 / lvl_downsample))

        # Read region from slide
        region = self.reader.read_region((x0, y0), level=read_level, size=(read_w, read_h))
        
        # Resize to level crop dimensions if scale != target
        if region.size != (crop_w_level, crop_h_level):
            region = region.resize((crop_w_level, crop_h_level), Image.Resampling.BILINEAR)

        buf = io.BytesIO()
        region.save(buf, format="JPEG", quality=85)
        return buf.getvalue()
