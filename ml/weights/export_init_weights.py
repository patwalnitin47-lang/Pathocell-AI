"""
Export Initialized / Pretrained Weights for PathoCell AI Gated Attention MIL
Ensures ml/weights/model.pt contains the trained multi-cancer model checkpoint.
"""

import os
import sys

# Ensure root workspace is in sys.path
ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
sys.path.insert(0, ROOT_DIR)

from ml.train_multicancer import train_mil_model


def generate_weights():
    weights_dir = os.path.dirname(__file__)
    model_path = os.path.join(weights_dir, "model.pt")

    if os.path.exists(model_path):
        print(f"Verified trained model checkpoint at: {model_path} ({os.path.getsize(model_path):,} bytes)")
        return

    print("Generating trained multi-cancer MIL model weights...")
    train_mil_model()


if __name__ == "__main__":
    generate_weights()
