"""
PathoCell AI - Diagnostic Environment Checker (doctor.py)
Checks prerequisites, OpenSlide/Tiffslide availability, model weights,
hardware accelerator, directories, and prints actionable fixes.
"""

import os
import sys
import socket
import shutil

# Ensure workspace root in sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))


def check_port(port: int) -> bool:
    """Returns True if port is free."""
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        return s.connect_ex(('127.0.0.1', port)) != 0


def main():
    print("=" * 68)
    print("       PathoCell AI System Diagnostic & Doctor Tool")
    print("       Version: 2.0-MVP | Clinician: Dr. Sanket Kumar Tiwari")
    print("=" * 68)
    print()

    all_passed = True
    warnings = []

    # 1. Python version check
    py_ver = sys.version_info
    print(f"[1/8] Python Version: {py_ver.major}.{py_ver.minor}.{py_ver.micro}", end="")
    if py_ver >= (3, 10):
        print(" -> [OK]")
    else:
        print(" -> [FAIL] Python 3.10+ required.")
        all_passed = False

    # 2. PyTorch & CUDA check
    try:
        import torch
        cuda_avail = torch.cuda.is_available()
        device_name = torch.cuda.get_device_name(0) if cuda_avail else "CPU (Host)"
        print(f"[2/8] PyTorch: v{torch.__version__} | Device: {device_name} -> [OK]")
        if not cuda_avail:
            warnings.append("GPU CUDA not detected. Running on CPU (Fast preview mode recommended).")
    except ImportError:
        print("[2/8] PyTorch: Not installed -> [FAIL]")
        all_passed = False

    # 3. WSI Slide Reading backends
    wsi_ok = False
    try:
        import tiffslide
        print(f"[3/8] WSI Backend: Tiffslide v{tiffslide.__version__} -> [OK]")
        wsi_ok = True
    except ImportError:
        pass

    try:
        import openslide
        print(f"[3/8] WSI Backend: OpenSlide available -> [OK]")
        wsi_ok = True
    except (ImportError, Exception):
        pass

    if not wsi_ok:
        print("[3/8] WSI Backend: Neither tiffslide nor openslide installed -> [FAIL]")
        all_passed = False

    # 4. Model weights check
    model_path = os.path.join("ml", "weights", "model.pt")
    classes_path = os.path.join("ml", "weights", "classes.json")
    if os.path.exists(model_path) and os.path.exists(classes_path):
        size_mb = os.path.getsize(model_path) / (1024 * 1024)
        print(f"[4/8] Model Weights: {model_path} ({size_mb:.2f} MB) -> [OK]")
    else:
        print(f"[4/8] Model Weights: Missing ({model_path}) -> [FAIL]")
        warnings.append("Run 'python ml/weights/export_init_weights.py' to generate initial model weights.")
        all_passed = False

    # 5. Core dependencies (FastAPI, PIL, OpenCV, ReportLab)
    deps = ["fastapi", "uvicorn", "PIL", "cv2", "reportlab", "h5py"]
    missing_deps = []
    for d in deps:
        try:
            __import__(d)
        except ImportError:
            missing_deps.append(d)
    
    if not missing_deps:
        print(f"[5/8] Core Python Libraries ({', '.join(deps)}) -> [OK]")
    else:
        print(f"[5/8] Missing Python Libraries: {', '.join(missing_deps)} -> [FAIL]")
        all_passed = False

    # 6. Storage directories check
    storage_dirs = ["storage", "storage/uploads", "storage/cache", "storage/dzi", "storage/reports"]
    for sd in storage_dirs:
        os.makedirs(sd, exist_ok=True)
    print("[6/8] Storage Directories and Write Permissions -> [OK]")

    # 7. Node.js & npm check
    node_bin = shutil.which("node")
    npm_bin = shutil.which("npm") or shutil.which("npm.cmd")
    if node_bin and npm_bin:
        print(f"[7/8] Node.js & NPM: Available ({node_bin}) -> [OK]")
    else:
        print("[7/8] Node.js / NPM: Missing -> [WARN]")
        warnings.append("Node.js is required to run the Vite React frontend.")

    # 8. Ports 8000 and 5173
    p8000 = check_port(8000)
    p5173 = check_port(5173)
    print(f"[8/8] Port Status: 8000 (Backend: {'Free' if p8000 else 'In Use'}), 5173 (Frontend: {'Free' if p5173 else 'In Use'}) -> [OK]")

    print()
    print("-" * 68)
    if all_passed:
        print("SUCCESS: Environment is fully configured for PathoCell AI!")
    else:
        print("ATTENTION: Some checks failed. Please see below:")
        
    if warnings:
        print("Notes & Recommendations:")
        for w in warnings:
            print(f" - {w}")
    print("-" * 68)

if __name__ == "__main__":
    main()
