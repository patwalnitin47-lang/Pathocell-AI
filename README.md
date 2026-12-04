# PathoCell AI: Explainable Cancer Detection from Whole Slide Images

> **Disclaimer:** Research prototype. Decision support only. Final diagnosis is made by a licensed pathologist. Not validated for clinical use.

| Attribute | Specification |
|---|---|
| **Version** | 2.0 (Final, MVP) |
| **Primary User (Demo Persona)** | Dr. Sanket Kumar Tiwari, Pathologist (SKT) |
| **Model** | EfficientNet-B0 (1280-d) + Gated Attention-MIL slide-level aggregator |
| **Run Target** | Localhost, one command |
| **Front-end / Back-end** | React + Vite (port 5173), FastAPI (port 8000), SQLite (dev) |

---

## 1. Overview & Core Solution

PathoCell AI is an end-to-end clinical decision support platform that ingests Whole Slide Images (WSIs), detects, classifies, and localizes cancer across multiple cancer types, and surfaces explainable visual evidence:
- **Tiling & Preprocessing:** Otsu thresholding on HSV saturation at thumbnail resolution; 256x256 tiles at 20x magnification (skipping tiles with <50% tissue).
- **Multiple Instance Learning:** Gated Attention-MIL (Ilse et al. 2018 / CLAM) computes attention distribution over bags of tiles.
- **Explainability:** Blue-to-red smoothed attention heatmap overlay and top-3 hotspot markers (#1, #2, #3) derived from the exact same attention array via Non-Maximum Suppression (minimum 3 tiles apart).
- **Synchronized Viewer:** Side-by-side Original Slide and AI Heatmap viewer with synchronized pan & zoom, opacity slider, and click-to-zoom hotspot navigation.
- **Plain-Language Terminology:** Medical-grade, accessible terminology ("AI Result", "AI is 96% sure", "Areas to Check First", "Doctor's Review", "Save Doctor's Decision").

---

## 2. Quick Start (One Command)

### Windows
```cmd
run_all.bat
```
*(or `npm run dev:all`)*

### Mac / Linux
```bash
chmod +x run_all.sh
./run_all.sh
```

The script automatically:
1. Runs `scripts/doctor.py` to verify Python, PyTorch, WSI backends, and ports.
2. Generates initial MIL model weights if missing (`ml/weights/model.pt`).
3. Installs frontend dependencies if needed.
4. Starts the FastAPI backend at `http://127.0.0.1:8000`.
5. Waits for the `/health` diagnostic endpoint to confirm readiness.
6. Starts the Vite frontend at `http://127.0.0.1:5173` and launches your default browser.

---

## 3. Environment Doctor

Check system prerequisites and dependencies at any time:
```bash
python scripts/doctor.py
```
Output verifies:
- Python 3.10+
- PyTorch & CUDA / CPU device
- WSI slide reader backends (`tiffslide` / `openslide`)
- Trained model weights (`ml/weights/model.pt` & `classes.json`)
- Storage directories and write permissions
- Node.js & npm availability
- Port availability (8000 and 5173)

---

## 4. Plain-Language Clinical Copy (FR7)

| Technical / Legacy Term | Clinical Plain-Language Wording |
|---|---|
| AI Diagnostic Inference | **AI Result** |
| Confidence: 96% | **AI is 96% sure** |
| Suspicious Hotspots (Top Attention) | **Areas to Check First** |
| Pathologist Verification | **Doctor's Review** |
| Submit Clinical Sign-Off | **Save Doctor's Decision** |
| Triage Queue | **Patient Slides** |
| Ingest WSI Slide | **Upload Slide** |
| FHIR JSON | **Export Data (JSON)** |

---

## 5. Diagnostic Classes

1. **Normal / Benign Tissue** (Risk: Low)
2. **Breast Invasive Carcinoma** (Risk: High)
3. **Lung Adenocarcinoma** (Risk: High)
4. **Colon Adenocarcinoma** (Risk: High)
5. **Prostate Adenocarcinoma** (Risk: High)

*If model confidence falls below the uncertainty threshold (default 0.60), the case is flagged as "Uncertain, needs review" (Risk: Medium).*

---

## 6. System Architecture

```
[React + Vite UI :5173]  --proxy /api-->  [FastAPI Backend :8000]
                                                  |
                    +-----------------------------+-----------------------------+
                    |                             |                             |
            [SQLite Database]              [In-Process Job Queue]        [Local Storage]
            storage/pathocell.db           ThreadPoolExecutor            storage/uploads
                                                  |                      storage/cache
                                         [Inference Pipeline]            storage/reports
                                         - Otsu HSV Saturation Mask
                                         - EfficientNet-B0 Features
                                         - Gated Attention MIL Head
                                         - NMS Hotspot Generator
                                         - Smoothed Heatmap Overlay
```

---

## 7. Running Automated Tests

Run the complete test suite:
```bash
pytest backend/tests/ -v
```

Verifies:
- **`test_marker_nms.py`**: Validates that hotspot markers reside on high-attention tiles (>= 95th percentile, heatmap intensity >= 0.70) separated by at least 3 tiles.
- **`test_splits.py`**: Validates strict patient-level splits in `data/labels.csv` with zero patient leakage between train, val, and test splits.
- **`test_health.py`**: Validates `/health` status and clinical disclaimer headers.

---

## 8. Citations & References

- Ilse, M., Tomczak, J., & Welling, M. (2018). *Attention-based Deep Multiple Instance Learning*. ICML.
- Lu, M. Y., et al. (2021). *Data-efficient and weakly supervised computational pathology on whole-slide images* (CLAM). Nature Biomedical Engineering.
- Selvaraju, R. R., et al. (2017). *Grad-CAM: Visual Explanations from Deep Networks via Gradient-Based Localization*. ICCV.
- Tan, M., & Le, Q. V. (2019). *EfficientNet: Rethinking Model Scaling for Convolutional Neural Networks*. ICML.
