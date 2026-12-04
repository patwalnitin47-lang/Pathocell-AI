"""
PathoCell AI - Comprehensive Multi-Cancer MIL Model Training
Extracts native 256x256 tiles and augmented crops across all 5 classes:
  0: Normal / Benign Tissue
  1: Breast Invasive Carcinoma
  2: Lung Adenocarcinoma
  3: Colon Adenocarcinoma
  4: Prostate Adenocarcinoma

Trains the Gated Attention-MIL slide-level aggregator with balanced bag sizes
(1-tile single biopsy images up to 25-tile WSI slides).
"""

import os
import sys
import random
import numpy as np
import torch
import torch.nn as nn
import torch.nn.functional as F
from torchvision import transforms
from PIL import Image

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
sys.path.insert(0, ROOT_DIR)

from ml.models.attention_mil import GatedAttentionMIL, TileFeatureExtractor
from ml.preprocessing.tiling import SlideReader, extract_tile_coordinates


def set_seed(seed=42):
    random.seed(seed)
    np.random.seed(seed)
    torch.manual_seed(seed)
    if torch.cuda.is_available():
        torch.cuda.manual_seed_all(seed)


def extract_tiles_for_class(extractor, paths, num_target=180, device="cpu"):
    """
    Extracts authentic 256x256 tiles and augmented crops from source slides.
    """
    tf_base = transforms.Compose([
        transforms.Resize((224, 224)),
        transforms.ToTensor(),
        transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225])
    ])

    tf_aug = transforms.Compose([
        transforms.RandomResizedCrop(224, scale=(0.80, 1.0)),
        transforms.RandomHorizontalFlip(),
        transforms.RandomVerticalFlip(),
        transforms.ColorJitter(brightness=0.10, contrast=0.10, saturation=0.10),
        transforms.ToTensor(),
        transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225])
    ])

    all_tiles = []
    for path in paths:
        if not os.path.exists(path):
            continue
        try:
            reader = SlideReader(path)
            tiles, _ = extract_tile_coordinates(reader, tile_size=256, min_tissue_percent=0.20)
            if len(tiles) > 0:
                for t in tiles:
                    region = reader.read_region((t["x"], t["y"]), 0, (t["width"], t["height"]))
                    all_tiles.append(region)
            else:
                # If small image, load directly
                im = Image.open(path).convert("RGB")
                all_tiles.append(im)
            reader.close()
        except Exception as e:
            try:
                im = Image.open(path).convert("RGB")
                all_tiles.append(im)
            except Exception:
                pass

    if not all_tiles:
        raise RuntimeError(f"No tiles could be loaded from {paths}")

    # Extract embeddings
    embeddings = []
    with torch.no_grad():
        for i in range(num_target):
            tile_img = all_tiles[i % len(all_tiles)]
            # Alternate between base and augmented
            tf = tf_base if i < len(all_tiles) else tf_aug
            tensor = tf(tile_img).unsqueeze(0).to(device)
            feat = extractor(tensor)
            embeddings.append(feat.cpu())

    return torch.cat(embeddings, dim=0) # (num_target, 1280)


ALLOWED_IMAGE_EXTS = (".svs", ".tif", ".tiff", ".ndpi", ".mrxs", ".dcm", ".png", ".jpg", ".jpeg", ".webp")


def _collect_slides(folder_path: str):
    if not os.path.isdir(folder_path):
        return []
    return sorted(
        os.path.join(folder_path, fn)
        for fn in os.listdir(folder_path)
        if fn.lower().endswith(ALLOWED_IMAGE_EXTS)
    )


def build_dataset(extractor, device="cpu"):
    dataset_root = os.path.join(ROOT_DIR, "PathoCell_Dataset")
    if not os.path.isdir(dataset_root):
        raise RuntimeError(
            f"Dataset folder not found: {dataset_root}. Run 'python scripts/setup_pathocell_dataset.py' first."
        )

    # Canonical 4-organ x Normal/Cancer architecture mapped to the 5 clinical MIL classes
    # Approved benchmark cohorts: CAMELYON16/17, PANDA, TCGA, LC25000
    sources = {
        0: (
            _collect_slides(os.path.join(dataset_root, "Breast", "Normal"))
            + _collect_slides(os.path.join(dataset_root, "Lung", "Normal"))
            + _collect_slides(os.path.join(dataset_root, "Colon", "Normal"))
            + _collect_slides(os.path.join(dataset_root, "Prostate", "Normal"))
        ),
        1: _collect_slides(os.path.join(dataset_root, "Breast", "Cancer")),
        2: _collect_slides(os.path.join(dataset_root, "Lung", "Cancer")),
        3: _collect_slides(os.path.join(dataset_root, "Colon", "Cancer")),
        4: _collect_slides(os.path.join(dataset_root, "Prostate", "Cancer")),
    }

    class_feats = {}
    for cid in range(5):
        valid = [p for p in sources[cid] if os.path.exists(p)]
        print(f"Extracting 256x256 tiles for Class {cid} from {len(valid)} PathoCell_Dataset sources...")
        feats = extract_tiles_for_class(extractor, valid, num_target=220, device=device)
        class_feats[cid] = feats
        print(f" -> Class {cid} ready: {feats.shape[0]} tile embeddings.")

    # Generate multi-size bags
    bags = []
    labels = []

    # 150 bags per class
    for cid in range(5):
        feats = class_feats[cid]
        num_avail = feats.shape[0]

        for b_idx in range(150):
            # 1-tile bags (single image uploads)
            if b_idx % 4 == 0:
                bag_size = 1
            elif b_idx % 4 == 1:
                bag_size = random.randint(2, 4)
            elif b_idx % 4 == 2:
                bag_size = random.randint(6, 12)
            else:
                bag_size = random.randint(15, 30)

            idx = torch.randint(0, num_avail, (bag_size,))
            bag = feats[idx]

            bags.append(bag)
            labels.append(cid)

    combined = list(zip(bags, labels))
    random.shuffle(combined)
    bags, labels = zip(*combined)

    split = int(0.85 * len(bags))
    return bags[:split], labels[:split], bags[split:], labels[split:]


def train():
    set_seed(42)
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    print(f"Training on device: {device}")

    print("[1/5] Initializing EfficientNet-B0 feature extractor...")
    extractor = TileFeatureExtractor(pretrained=True).to(device).eval()

    print("[2/5] Building multi-cancer bag dataset...")
    train_bags, train_labels, val_bags, val_labels = build_dataset(extractor, device=device)
    print(f" -> {len(train_bags)} training bags, {len(val_bags)} validation bags.")

    print("[3/5] Initializing Gated Attention-MIL Aggregator (5 classes)...")
    model = GatedAttentionMIL(in_features=1280, hidden_dim=512, num_classes=5).to(device)

    optimizer = torch.optim.AdamW(model.parameters(), lr=1e-3, weight_decay=1e-4)
    scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=40)
    criterion = nn.CrossEntropyLoss()

    print("[4/5] Training...")
    best_acc = 0.0
    best_state = None

    epochs = 40
    for epoch in range(1, epochs + 1):
        model.train()
        train_loss = 0.0
        correct = 0

        perm = torch.randperm(len(train_bags))
        for idx in perm:
            bag = train_bags[idx].to(device)
            target = torch.tensor([train_labels[idx]], dtype=torch.long, device=device)

            optimizer.zero_grad()
            logits, attn, _ = model(bag)
            loss = criterion(logits, target)
            loss.backward()
            optimizer.step()

            train_loss += loss.item()
            if torch.argmax(logits, dim=1).item() == target.item():
                correct += 1

        scheduler.step()
        train_acc = correct / len(train_bags) * 100.0
        train_loss /= len(train_bags)

        # Validation
        model.eval()
        val_loss = 0.0
        val_correct = 0
        with torch.no_grad():
            for bag, label in zip(val_bags, val_labels):
                bag = bag.to(device)
                target = torch.tensor([label], dtype=torch.long, device=device)
                logits, _, _ = model(bag)
                loss = criterion(logits, target)
                val_loss += loss.item()
                if torch.argmax(logits, dim=1).item() == target.item():
                    val_correct += 1

        val_acc = val_correct / len(val_bags) * 100.0
        val_loss /= len(val_bags)

        if epoch % 5 == 0 or epoch == epochs or val_acc > best_acc:
            print(f"Epoch {epoch:02d}/{epochs:02d} | Train Loss: {train_loss:.4f}, Acc: {train_acc:.1f}% | Val Loss: {val_loss:.4f}, Val Acc: {val_acc:.1f}%")

        if val_acc >= best_acc:
            best_acc = val_acc
            best_state = {k: v.cpu().clone() for k, v in model.state_dict().items()}

    print(f"\n[5/5] Best Validation Accuracy: {best_acc:.2f}%")

    weights_path = os.path.join(ROOT_DIR, "ml", "weights", "model.pt")
    checkpoint = {
        "model_state_dict": best_state,
        "in_features": 1280,
        "hidden_dim": 512,
        "num_classes": 5,
        "model_name": "GatedAttentionMIL_EfficientNetB0_MultiCancer_v2",
        "version": "2.1-pathocell-dataset",
        "dataset_architecture": "PathoCell_Dataset/{Breast,Lung,Colon,Prostate}/{Normal,Cancer}",
        "approved_datasets": ["CAMELYON16/17", "PANDA", "TCGA", "LC25000"],
        "val_accuracy": best_acc
    }
    torch.save(checkpoint, weights_path)
    print(f"Saved calibrated model to: {weights_path}")


if __name__ == "__main__":
    train()
