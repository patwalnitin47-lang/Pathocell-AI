"""
PathoCell AI - Tile Feature Extraction and Hashing Cache
Extracts 1280-dimensional embeddings using frozen EfficientNet-B0.
Supports disk caching by slide SHA-256 hash for sub-5-second slide reopening.
"""

import os
import sys
import gc
import hashlib
from typing import List, Dict, Any, Tuple, Optional
import numpy as np
import torch
from torch.utils.data import Dataset, DataLoader
from torchvision import transforms
from PIL import Image

# Ensure root in sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..")))

from ml.preprocessing.tiling import SlideReader, extract_tile_coordinates
from ml.models.attention_mil import TileFeatureExtractor


def compute_file_sha256(filepath: str, chunk_size: int = 65536) -> str:
    """Computes SHA-256 hash of a file for caching."""
    hasher = hashlib.sha256()
    with open(filepath, "rb") as f:
        while chunk := f.read(chunk_size):
            hasher.update(chunk)
    return hasher.hexdigest()


class WSITileDataset(Dataset):
    """PyTorch Dataset that lazy-loads tiles from a Whole Slide Image."""
    def __init__(self, slide_reader: SlideReader, tiles: List[Dict[str, Any]], transform=None):
        self.slide_reader = slide_reader
        self.tiles = tiles
        self.transform = transform or transforms.Compose([
            transforms.Resize((224, 224)),
            transforms.ToTensor(),
            transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225])
        ])

    def __len__(self) -> int:
        return len(self.tiles)

    def __getitem__(self, idx: int) -> Tuple[torch.Tensor, int]:
        t = self.tiles[idx]
        region = self.slide_reader.read_region(
            location=(t["x"], t["y"]),
            level=0,
            size=(t["width"], t["height"])
        )
        tensor = self.transform(region)
        return tensor, idx


def extract_slide_features(
    slide_path: str,
    cache_dir: str = "storage/cache",
    tile_size: int = 256,
    max_preview_tiles: Optional[int] = 500,
    batch_size: int = 8,
    device: str = "auto"
) -> Tuple[torch.Tensor, List[Dict[str, Any]], Dict[str, Any]]:
    """
    Extracts or loads cached tile embeddings for a Whole Slide Image.
    
    Returns:
        features: (N, 1280) float32 Tensor
        tiles: List of tile coordinate dicts
        metadata: Dict with timing, hash, preview info
    """
    os.makedirs(cache_dir, exist_ok=True)
    slide_hash = compute_file_sha256(slide_path)
    preview_tag = f"_prev{max_preview_tiles}" if max_preview_tiles else "_full"
    cache_filename = f"{slide_hash}{preview_tag}.pt"
    cache_path = os.path.join(cache_dir, cache_filename)

    # Check cache hit
    if os.path.exists(cache_path):
        cached = torch.load(cache_path, map_location="cpu", weights_only=False)
        return cached["features"], cached["tiles"], cached["metadata"]

    # Select compute device
    if device == "auto":
        torch_device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    else:
        torch_device = torch.device(device)

    # Open slide and segment tiles
    reader = SlideReader(slide_path)
    tiles, summary = extract_tile_coordinates(
        reader, 
        tile_size=tile_size, 
        min_tissue_percent=0.50,
        max_preview_tiles=max_preview_tiles
    )

    if len(tiles) == 0:
        reader.close()
        raise ValueError(f"No valid diagnostic tissue tiles found in slide: {slide_path}")

    # Limit PyTorch CPU thread pools so multi-core containers don't bloat memory
    try:
        torch.set_num_threads(1)
    except Exception:
        pass

    # Load encoder ephemerally and free immediately after extracting embeddings
    encoder = TileFeatureExtractor(pretrained=True).to(torch_device)
    encoder.eval()

    dataset = WSITileDataset(reader, tiles)
    # Windows DataLoader works best with num_workers=0 to avoid multiprocessing spawn overhead
    dataloader = DataLoader(dataset, batch_size=max(1, min(batch_size, 8)), shuffle=False, num_workers=0)

    feature_list = []
    with torch.inference_mode():
        for batch_imgs, _ in dataloader:
            batch_imgs = batch_imgs.to(torch_device)
            emb = encoder(batch_imgs)
            feature_list.append(emb.cpu())

    features = torch.cat(feature_list, dim=0) # (N, 1280)
    reader.close()
    del encoder, dataset, dataloader, feature_list
    gc.collect()

    metadata = {
        "slide_hash": slide_hash,
        "slide_dimensions": (summary["slide_width"], summary["slide_height"]),
        "tile_size": tile_size,
        "num_tiles": len(tiles),
        "is_preview": summary["is_preview"],
        "cached": True
    }

    # Save to disk cache
    torch.save({
        "features": features,
        "tiles": tiles,
        "metadata": metadata
    }, cache_path)

    return features, tiles, metadata
