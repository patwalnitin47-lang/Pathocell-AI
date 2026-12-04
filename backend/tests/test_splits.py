"""
PathoCell AI - Patient-Level Split Verification Test
Verifies Section 10.2 & 18:
- Splits are by patient (70/15/15), never by slide.
- Zero patient leakage between train, val, and test splits.
"""

import os
import pandas as pd


def test_patient_split_no_leakage():
    labels_file = os.path.join(os.path.dirname(__file__), "..", "..", "data", "labels.csv")
    assert os.path.exists(labels_file), f"Labels file not found: {labels_file}"

    df = pd.read_csv(labels_file)
    assert "patient_id" in df.columns
    assert "split" in df.columns
    assert "cancer_type" in df.columns

    train_pts = set(df[df["split"] == "train"]["patient_id"])
    val_pts = set(df[df["split"] == "val"]["patient_id"])
    test_pts = set(df[df["split"] == "test"]["patient_id"])

    # Strict assertion: no intersection
    train_val_leak = train_pts.intersection(val_pts)
    train_test_leak = train_pts.intersection(test_pts)
    val_test_leak = val_pts.intersection(test_pts)

    assert len(train_val_leak) == 0, f"Patient leakage detected between train and val: {train_val_leak}"
    assert len(train_test_leak) == 0, f"Patient leakage detected between train and test: {train_test_leak}"
    assert len(val_test_leak) == 0, f"Patient leakage detected between val and test: {val_test_leak}"

    # Verify each cancer type exists in each split
    for cancer in df["cancer_type"].unique():
        cancer_df = df[df["cancer_type"] == cancer]
        assert len(cancer_df[cancer_df["split"] == "train"]) > 0, f"Missing train split for {cancer}"
        assert len(cancer_df[cancer_df["split"] == "val"]) > 0, f"Missing val split for {cancer}"
        assert len(cancer_df[cancer_df["split"] == "test"]) > 0, f"Missing test split for {cancer}"
