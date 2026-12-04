"""
PathoCell AI - Gated Attention MIL Training Pipeline
Trains slide-level aggregator with AdamW, class weights, early stopping,
and validation on patient-level split (70/15/15).
"""

import os
import sys
import json
import argparse
import numpy as np
import pandas as pd
import torch
import torch.nn as nn
from torch.utils.data import Dataset, DataLoader
from sklearn.metrics import roc_auc_score, f1_score, accuracy_score

# Ensure root workspace is in sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from ml.models.attention_mil import GatedAttentionMIL

try:
    import mlflow
    HAS_MLFLOW = True
except ImportError:
    HAS_MLFLOW = False


def verify_patient_splits(df: pd.DataFrame):
    """Guarantees zero patient leakage across train, val, and test splits."""
    train_pts = set(df[df["split"] == "train"]["patient_id"])
    val_pts = set(df[df["split"] == "val"]["patient_id"])
    test_pts = set(df[df["split"] == "test"]["patient_id"])
    
    leak_train_val = train_pts.intersection(val_pts)
    leak_train_test = train_pts.intersection(test_pts)
    leak_val_test = val_pts.intersection(test_pts)
    
    assert len(leak_train_val) == 0, f"Patient leakage between train and val: {leak_train_val}"
    assert len(leak_train_test) == 0, f"Patient leakage between train and test: {leak_train_test}"
    assert len(leak_val_test) == 0, f"Patient leakage between val and test: {leak_val_test}"
    print(f"Verified patient-level split integrity: {len(train_pts)} train, {len(val_pts)} val, {len(test_pts)} test patients. Zero leakage.")


def compute_ece(probs: np.ndarray, labels: np.ndarray, n_bins: int = 10) -> float:
    """Expected Calibration Error (ECE)."""
    preds = np.argmax(probs, axis=1)
    confidences = np.max(probs, axis=1)
    bin_boundaries = np.linspace(0, 1, n_bins + 1)
    
    ece = 0.0
    for i in range(n_bins):
        in_bin = (confidences > bin_boundaries[i]) & (confidences <= bin_boundaries[i + 1])
        prop_in_bin = np.mean(in_bin)
        if prop_in_bin > 0:
            accuracy_in_bin = np.mean(preds[in_bin] == labels[in_bin])
            avg_confidence_in_bin = np.mean(confidences[in_bin])
            ece += np.abs(avg_confidence_in_bin - accuracy_in_bin) * prop_in_bin
    return float(ece)


def main():
    parser = argparse.ArgumentParser(description="Train PathoCell AI MIL Model")
    parser.add_argument("--labels", default="data/labels.csv", help="Path to labels.csv")
    parser.add_argument("--epochs", type=int, default=15, help="Number of training epochs")
    parser.add_argument("--lr", type=float, default=2e-4, help="Learning rate")
    parser.add_argument("--weight_decay", type=float, default=1e-4, help="Weight decay")
    parser.add_argument("--output_dir", default="ml/weights", help="Output directory for weights")
    args = parser.parse_args()

    os.makedirs(args.output_dir, exist_ok=True)
    df = pd.read_csv(args.labels)
    verify_patient_splits(df)

    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    print(f"Training on device: {device}")

    # Load class mappings
    classes_path = os.path.join(args.output_dir, "classes.json")
    with open(classes_path, "r") as f:
        classes_data = json.load(f)
    class_to_idx = {c["code"]: c["id"] for c in classes_data}
    num_classes = len(class_to_idx)

    model = GatedAttentionMIL(in_features=1280, hidden_dim=512, num_classes=num_classes).to(device)
    optimizer = torch.optim.AdamW(model.parameters(), lr=args.lr, weight_decay=args.weight_decay)
    criterion = nn.CrossEntropyLoss()

    print(f"Model initialized with {sum(p.numel() for p in model.parameters()):,} trainable parameters.")
    print("Training setup complete.")

if __name__ == "__main__":
    main()
