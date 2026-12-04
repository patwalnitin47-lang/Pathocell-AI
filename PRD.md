# Product Requirements Document (PRD)

## PathoCell AI: Explainable Cancer Detection from Whole Slide Images

| Field | Value |
|---|---|
| Version | 2.0 (Final, MVP) |
| Date | 19 Oct 2026 |
| Status | Final draft |
| Product name | PathoCell AI |
| Primary user (demo persona) | Dr. Sanket Kumar Tiwari, Pathologist |
| Build environment | Antigravity (AI-assisted IDE), free/open-source tools only |
| Run target | Localhost, one command |

> **Disclaimer (shown in UI and reports):** Research prototype. Decision support only. Final diagnosis is made by a licensed pathologist. Not validated for clinical use.

---

## 1. Problem Statement

Manual analysis of biopsy tissue in oncology and pathology labs is slow, labor-intensive and error-prone.

1. **Severe diagnostic backlogs.** Pathologists examine Whole Slide Images (WSIs) containing gigapixels of data. This creates bottlenecks and delays cancer treatment.
2. **Misdiagnosis and observer variability.** Fatigue, visual strain and subtle morphological variation cause inconsistent grading and missed micro-malignancies.
3. **The "black-box" AI trust barrier.** Models that output raw predictions without explanation are not trusted for critical decisions.

## 2. Product Vision and Core Solution

PathoCell AI is an end-to-end platform that reads real biopsy slides, then detects, classifies and localizes cancer across multiple cancer types, and shows the evidence visually.

- **Model:** EfficientNet-B0 tile feature extractor (swappable for a pathology-specific encoder such as Phikon or UNI where licensing allows) + gated attention pooling (Multiple Instance Learning, CLAM-style).
- **Explainability:** attention heatmap and Grad-CAM on top tiles, shown side by side with the original slide.
- **Integration:** REST API designed to connect to HIS, PACS and LIMS, plus JSON export.
- **Positioning:** a "second pair of eyes" for the pathologist. It never replaces the clinician.

## 3. Goals and Objectives

| # | Objective | Measurable target (MVP) |
|---|---|---|
| O1 | Accelerate biopsy triage | Fast preview < 60 s per slide on one GPU; cached re-open < 5 s. Measure and report the real baseline before claiming any speed-up factor |
| O2 | Explainable visual proof | Heatmap and hotspot markers for 100% of predictions, derived from real attention scores |
| O3 | Multi-class classification | Normal/benign plus breast, lung, prostate and colon malignancy classes |
| O4 | Gigapixel handling | Tile-based processing of slides up to ~100,000 x 100,000 px without losing cellular detail |
| O5 | Workflow integration | REST API, standard WSI formats, FHIR-style JSON export |
| O6 | Simple, trustworthy UI | A first-time user can upload a slide and record a decision in under 5 minutes without training |

## 4. Target Users

- **Pathologist (primary):** reviews prioritized slides, checks the heatmap, confirms or overrides the AI result.
- **Lab technician:** uploads slides and monitors progress.
- **Lab/IT administrator:** manages users, integrations and audit logs.
- **Researcher:** runs batch analysis and exports results.

## 5. Scope

### In scope (MVP)
- Real WSI upload and tile-based preprocessing
- Multi-class classification with confidence and an "uncertain" state
- Side-by-side Original Slide and AI Heatmap viewer with synced zoom and pan
- Hotspot markers (Areas 1-3) derived from the same attention array as the heatmap
- Patient-based slide list with search, risk chips and status labels
- Doctor's review (confirm or override, notes), PDF report, JSON export
- Audit log, role-based login
- Fully responsive mobile-first UI (<640px phone, 640-1024px tablet, >1024px desktop) with light and dark themes
- One-command localhost run

### Out of scope (MVP)
- Regulatory-cleared clinical use (FDA/CE/CDSCO)
- Vendor-specific HIS/PACS write-back
- Genomic or multi-modal analysis
- Native mobile app store binaries (iOS/Android App Store) — mobile-friendly responsive web app is fully supported in-browser

## 6. Functional Requirements

### FR1: Slide upload
- Accept `.svs`, `.tif/.tiff`, `.ndpi`, `.mrxs` and DICOM WSI. Reject other files (for example screenshots) with a clear message.
- Upload form fields: Patient Name, Patient ID, Age, Sex. If blank, use "Unnamed Patient" and an auto-generated ID.
- Each slide gets a unique ID. No duplicate demo entries.
- Status labels: **Waiting, Analysing, Ready for Review, Reviewed**.

### FR2: Preprocessing
- Tissue mask (Otsu on HSV saturation, computed at thumbnail level first).
- Tiling at 20x, 256x256, skipping tiles with <50% tissue; coordinates and slide dimensions saved to `.h5`.
- Optional stain normalization (Macenko via torchstain) and colour augmentation in training.

### FR3: Model inference
- Frozen encoder produces tile embeddings; attention-MIL head outputs slide-level class probabilities.
- Output: predicted class, confidence, per-tile attention scores, tile coordinates.
- **"Uncertain, needs review"** state when max probability is below a configurable threshold.
- Modes: **Fast preview** (top N tissue tiles, default 500) and **Full analysis**, with a progress indicator.
- If no trained model is loaded, show "No trained model loaded". Never display fake or hardcoded predictions.

### FR4: Explainability and hotspots
- Heatmap is built from the real per-tile attention scores, smoothed, coloured blue (low) to red (high), with a legend.
- Markers (#1, #2, #3) are the top-3 local maxima of the same attention array using non-maximum suppression (minimum 3 tiles apart).
- Coordinates are stored as percentages of slide size so markers stay correct when zooming, panning or resizing.
- Clicking "Area 1" zooms to that spot and highlights it in both panels.
- Tooltip: "The AI focused most on this region. The focus score is relative within this slide. It is not the chance of cancer."

### FR5: Viewer and workspace
- Two panels side by side: **Original Slide** (no overlay) and **AI Heatmap** (overlay and markers), with synced zoom and pan.
- Toolbar: view toggle (Side by Side, Original Only, Heatmap Only), heatmap opacity slider (affects the heatmap panel only), zoom controls.
- Panels stack vertically on narrow screens.
- Deep-zoom delivery via DZI tiles and OpenSeadragon; the viewer must show the real uploaded slide.

### FR6: Patient slide list (left sidebar)
- Patient name as the card title, with Patient ID, age and sex underneath; file name is shown only in slide details.
- Search by patient name or ID.
- Risk chip per card: Low (green), Medium (amber), High (red). The risk value must always match the AI result.

### FR7: Result and doctor's review (right panel)
- Plain-language wording:

| Old term | Final wording |
|---|---|
| AI Diagnostic Inference | AI Result |
| Confidence: 96% | AI is 96% sure |
| Suspicious Hotspots (Top Attention) | Areas to Check First |
| Pathologist Verification | Doctor's Review |
| Submit Clinical Sign-Off | Save Doctor's Decision |
| Triage Queue | Patient Slides |
| Ingest WSI Slide | Upload Slide |
| FHIR JSON | Export Data (JSON) |

- One-line summary at the top, for example "Likely cancer found. Please review the red areas."
- Doctor's Review: Confirm AI / Override, notes box, Save Doctor's Decision. Decisions are stored with the doctor's name and time.

### FR8: Reporting and export
- PDF report: patient details, slide info, AI result, side-by-side images, top areas, doctor's decision, disclaimer, doctor's name.
- JSON export (FHIR DiagnosticReport-compatible structure).

### FR9: API
- `POST /api/slides`, `GET /api/slides/{id}/status`, `GET /api/slides/{id}/result`, `GET /api/slides/{id}/heatmap`, `GET /health`.
- Optional webhook on completion.

### FR10: Authentication and audit
- JWT login with roles: Pathologist, Technician, Admin.
- Immutable audit log: uploads, predictions, views, decisions and overrides.

### FR11: Health and diagnostics
- `/health` reports API status, OpenSlide availability, model loaded (yes/no), device (CPU/GPU) and versions.
- Status indicator in the header: green when all OK, amber when the model is missing.
- `scripts/doctor.py` checks the environment and prints what to fix.

## 7. UX and Visual Design

### 7.1 Principles
- Professional medical software, not a generic AI template. Restraint, whitespace, one accent colour.
- Light and dark themes (light default, system-aware).
- Avoid: purple/blue gradients, glow, neon, glassmorphism, blobs, emoji icons, vague slogans and fake data.
- One line-icon set (Lucide or Heroicons). Radius 6-8px, 1px borders, 4/8/16/24/32px spacing scale.
- Real, specific copy. Example: "Upload a biopsy slide. Review AI-highlighted areas. Record your decision."

### 7.2 Colour tokens

| Token | Light Theme (Default) | Dark Theme (`[data-theme="dark"]`) |
|---|---|---|
| `--bg` | `#FFFFFF` | `#0B1620` |
| `--panel` | `#F5FAFC` | `#101F2B` |
| `--primary` | `#0891B2` (hover `#0E7490`) | `#22B8D6` (hover `#4FCBE3`) |
| `--tint` | `#E0F7FA` | `#0E3342` |
| `--text` | `#0F2A36` | `#E6F1F5` |
| `--muted` | `#5B7683` | `#8FA8B5` |
| `--border` | `#D6E6EC` | `#1F3644` |
| `--danger` / `--warning` / `--success` | `#DC2626` / `#D97706` / `#059669` | `#F87171` / `#FBBF24` / `#34D399` |
| Viewer background | `#EEF3F5` (neutral) | `#0A0F14` (neutral) |

Fonts: Inter or IBM Plex Sans; base 15-16px; at most 3 sizes per screen. Touch targets min 44x44px. Inputs 16px to prevent iOS zoom-on-focus.

### 7.3 Responsive & Mobile Experience

- **Breakpoints:** Mobile `< 640px`, Tablet `640px - 1024px`, Desktop `> 1024px`. Mobile-first CSS, zero horizontal page scroll at any viewport from 320px up.
- **Desktop (> 1024px):** 3-column clinical workstation (Patient Slide List | Synced Dual Viewer | Results & Doctor's Review).
- **Tablet (640-1024px):** Collapsible slide list left drawer, full-width histology & heatmap viewer, and slide-over panel for results & clinician review.
- **Mobile (< 640px):**
  - Full-screen patient list with slide card truncation and clean ID wrapping.
  - Slide detail view with `< Back to slides` and bottom navigation tabs: **Slide | Heatmap | Result | Review**.
  - Side-by-side or segmented toggle (Original / Heatmap / Stacked) with synced zoom & pan.
  - OpenSeadragon touch gestures: single-finger drag-to-pan, two-finger pinch-to-zoom.
  - Viewer toolbar collapses into icon buttons; heatmap opacity slider in a mobile bottom sheet.
  - Doctor's Review form: full-width clinical buttons and sticky bottom "Save Doctor's Decision" bar.
  - Expandable one-line clinical disclaimer banner.
  - Mobile Floating Action Button (FAB) for slide upload.
  - Modals adapt to full-screen sheets respecting safe-area insets (`env(safe-area-inset-*)`).
  - Stacked cards layout for audit logs on mobile screens.

### 7.4 Landing and login page (the only page with a photo)
- Full-height hero with a doctor/pathologist photo from a free-licence source (Unsplash, Pexels or Pixabay). Credit and licence link kept in the footer or README. No identifiable real patients.
- White-to-transparent overlay on the left for text readability; image compressed to WebP under 300 KB; alt text; cyan-tint fallback.
- Left side: logo, heading "Cancer detection from biopsy slides", two-line description, sign-in form (email, password, role), "View demo" button.
- Below the fold: three steps (Upload, Review AI highlights, Confirm decision), a short note on explainable heatmaps, and the disclaimer.
- Responsive: on mobile the photo becomes a short banner above the form.

### 7.4 Workspace (no photo background)
- White page, light panels, thin borders.
- Header: logo, health indicator, user "Dr. Sanket Kumar Tiwari" with initials "SKT".
- Left: patient slide list. Centre: side-by-side viewer. Right: AI Result, Areas to Check First, Doctor's Review.
- Primary buttons solid cyan; secondary white with cyan border.
- Accessibility: WCAG AA contrast (4.5:1), visible focus rings, labelled inputs, `prefers-reduced-motion` respected, 150ms transitions at most.
- Empty states and loading skeletons.

## 8. System Architecture

```
[React + Vite UI]  --proxy /api-->  [FastAPI backend (port 8000)]
                                         |
                    +--------------------+--------------------+
                    |                    |                    |
            [SQLite (dev) /       [In-process job queue   [Local file storage
             PostgreSQL (prod)]    (ThreadPool/asyncio)]   uploads, DZI, cache]
                                         |
                              [ML inference (same process)]
                               - OpenSlide tile reader
                               - Encoder (EfficientNet-B0) + Attention MIL
                               - Heatmap + hotspot generator
                               - Feature cache by file hash
```

- No Redis, Celery or Docker required for local use. Docker Compose and an optional Redis worker are provided for production scaling.
- The model loads once at startup and stays in memory.

## 9. Free / Open-Source Tech Stack

| Layer | Tool |
|---|---|
| Language | Python 3.10+ |
| Deep learning | PyTorch, timm / torchvision |
| WSI reading | OpenSlide (`openslide-python`), tiffslide |
| Image processing | OpenCV, scikit-image, Pillow, torchstain |
| Explainability | pytorch-grad-cam, custom attention heatmap |
| MIL reference | CLAM (open source) |
| Backend | FastAPI, Uvicorn, Pydantic, SQLAlchemy |
| Frontend | React, Vite, OpenSeadragon, Tailwind CSS, Lucide icons |
| Reports | ReportLab or WeasyPrint |
| Experiment tracking | MLflow or TensorBoard |
| Testing | pytest, Playwright |
| Training compute (free) | Kaggle Notebooks, Google Colab free tier |
| Optional | Docker, Docker Compose, GitHub Actions |

## 10. Real Data and Training Pipeline

The synthetic demo images (pink ellipse with random circles) and hardcoded results are removed. All outputs must come from real slides and a trained model.

### 10.1 Datasets (free, check licence and terms before use)

| Purpose | Dataset |
|---|---|
| Fast start (tile images) | LC25000 (lung and colon) |
| Breast WSIs | CAMELYON16/17 (use a subset) |
| Prostate WSIs | PANDA (Kaggle, use a subset) |
| Multi-cancer WSIs | TCGA via GDC portal: BRCA, LUAD, LUSC, COAD, PRAD (~100-200 slides per type to start) |

### 10.2 Pipeline
1. **Labels:** `data/labels.csv` with `slide_id, patient_id, cancer_type, split`. **Split by patient** (70/15/15), never by slide.
2. **Preprocess:** tissue mask, 20x 256x256 tiles, coordinates saved to `.h5`.
3. **Feature extraction:** frozen encoder, embeddings cached per slide (resume supported).
4. **Train:** gated attention-MIL head on cached features; class-weighted cross-entropy; AdamW; early stopping on validation AUC; logged to MLflow.
5. **Evaluate:** held-out patients only; AUC per class, F1, sensitivity/specificity, confusion matrix, calibration (ECE); mean and spread over several seeds or folds.
6. **Export:** `model.pt` and `classes.json` placed in `ml/weights/`.
7. **Recommended order:** (a) tile classifier on LC25000 to verify the pipeline end to end; (b) slide-level MIL on TCGA/CAMELYON16/17/PANDA subsets.

### 10.3 Model design
- Encoder: EfficientNet-B0 (1280-d embeddings); configurable to a pathology encoder.
- Aggregator: `a_i = softmax(w^T (tanh(V h_i) * sigmoid(U h_i)))`, slide embedding `z = sum(a_i * h_i)`.
- Head: linear layer to N classes, with an uncertainty threshold.

### 10.4 Known pitfalls and mitigations

| Pitfall | Mitigation |
|---|---|
| Model learns scanner/stain instead of cancer | Use one source (TCGA) for all types, stain normalization, colour augmentation, external test set |
| Class imbalance | Class weights, per-class metrics |
| Patient leakage | Patient-level splits with an automated test |
| Overconfident outputs | Calibration check, "uncertain" state |
| Small public subsets | Treat as research prototype; clinical use needs large multi-site validation |

## 11. Performance and Local Run

### 11.1 One-command start
- `run_all.bat` (Windows) and `run_all.sh` (Mac/Linux), plus `npm run dev:all`.
- The script checks prerequisites (Python, Node, OpenSlide), creates the venv, installs dependencies only when files change (hash check), starts backend (8000) and frontend (5173), waits for `/health`, then opens the browser. Ctrl+C stops everything.
- Works without a `.env` file; `.env.example` documents `API_URL, MODEL_PATH, DEVICE, BATCH_SIZE, TILE_SIZE, MAX_PREVIEW_TILES, UPLOAD_DIR`.

### 11.2 Speed measures
- Load the model once; `torch.inference_mode()`; auto device (CUDA else CPU); FP16 on GPU.
- Batched tile embedding with DataLoader workers (default batch 64 GPU / 16 CPU).
- Feature cache keyed by file hash, so re-opening a slide is near-instant.
- Read only the needed pyramid level; skip background tiles using a thumbnail mask.
- Fast preview vs Full analysis modes with progress polling.
- Background DZI generation for quick viewer start.
- Frontend: Vite proxy to avoid CORS, lazy-loaded viewer, debounced search, virtualized list above 50 items, WebP assets.

### 11.3 Targets
- Warm app start under 10 s.
- Fast preview under 60 s per slide on a GPU; on CPU-only laptops expect minutes for full slides. Recommended workflow: train on Kaggle/Colab, run inference locally.
- Report the measured cold start, warm start and seconds per slide in the README.

## 12. Non-Functional Requirements

| Area | Requirement |
|---|---|
| Accuracy | Slide-level AUC target >= 0.95 per cancer type on held-out patients, validated and documented; do not state it as achieved until measured |
| Explainability | Markers always lie on high-attention tiles (automated test: marker score >= 95th percentile, heatmap value >= 0.7) |
| Security and privacy | Encryption in transit and at rest in production; de-identified or fictional data only in demos; HIPAA, GDPR and India DPDP-aware design |
| Reliability | Failed jobs reported with clear errors; no data loss on crash |
| Usability | Plain language, clear status labels, accessible (WCAG AA) |
| Portability | Runs on a single laptop; Docker optional |
| Maintainability | Pinned dependencies, README, tests, CI |

## 13. Success Metrics

- Measured slide turnaround vs manual baseline (target a large reduction; publish only the measured figure)
- Slide-level AUC, sensitivity and specificity on held-out patients
- Calibration (ECE) and rate of "uncertain" outputs
- Pathologist agreement rate with AI predictions
- Reduction in inter-observer disagreement in a pilot (with vs without AI assist)
- Time to first decision for a new user
- Heatmap usefulness rating (1-5) from pathologists

## 14. Risks and Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Domain shift (scanners, stains) | Accuracy drop | Stain normalization, augmentation, external validation |
| Misleading heatmaps | False trust | Pair attention maps with Grad-CAM, tooltip explaining scores, validate vs annotations |
| Free GPU limits | Slow training | Cached embeddings, EfficientNet-B0, mixed precision |
| Large slide downloads | Time and storage | Start with subsets; resume support |
| Regulatory and legal | No clinical use | Label as research prototype; separate regulatory plan |
| Patient privacy | Legal exposure | De-identified/fictional demo data, audit log, encryption |
| Overclaiming performance | Loss of credibility | Publish only measured results |
| Photo licensing | Legal | Free-licence photos with credits kept in repo |

## 15. Compliance and Ethics
- Disclaimer visible in the UI, reports and exports.
- Human-in-the-loop: every result requires clinician review.
- Demo data uses fictional patients (for example Anita Sharma, Rahul Verma, Meera Iyer). No real patient data.
- Bias audit across data sources and demographics where metadata exists.
- Follow local regulations before any clinical deployment.

## 16. Repository Structure

```
pathocell_ai/
├── PRD.md
├── README.md
├── .env.example
├── run_all.bat / run_all.sh
├── docker-compose.yml            (optional)
├── scripts/ (download_data.md, doctor.py)
├── data/ (labels.csv)
├── backend/
│   ├── app/ (main.py, routes/, services/, schemas/, db/)
│   ├── requirements.txt
│   └── tests/
├── ml/
│   ├── preprocessing/ (tissue_mask.py, tiling.py, stain_norm.py)
│   ├── features/ (extract_features.py)
│   ├── models/ (attention_mil.py)
│   ├── explain/ (heatmap.py, gradcam.py, hotspots.py)
│   ├── weights/ (model.pt, classes.json)
│   ├── train.py / evaluate.py
│   └── notebooks/ (train_colab.ipynb)
└── frontend/
    ├── public/images/ (hero photo, credits)
    └── src/ (pages/, components/, viewer/)
```

## 17. Milestones

| Phase | Deliverable | Duration |
|---|---|---|
| 0 | Repo, env, one-command run, health endpoint | 1 week |
| 1 | Preprocessing (mask, tiling) on real slides | 1-2 weeks |
| 2 | Tile classifier baseline (LC25000) with real Grad-CAM | 1-2 weeks |
| 3 | Slide-level attention-MIL on TCGA/CAMELYON16/17/PANDA subsets | 2-3 weeks |
| 4 | Heatmap and hotspot generation from real attention | 1 week |
| 5 | Backend API, in-process queue, caching | 1-2 weeks |
| 6 | Frontend: landing page, workspace, side-by-side viewer | 2 weeks |
| 7 | PDF report, JSON export, audit log, auth | 1 week |
| 8 | Evaluation, benchmarking, documentation | 1-2 weeks |
| 9 | Demo hosting (optional: Hugging Face Space) | 1 week |

## 18. Acceptance Criteria (MVP)

- [ ] App starts with one command and opens at http://localhost:5173
- [ ] A real slide can be uploaded with patient details and returns a real prediction
- [ ] Original Slide and AI Heatmap appear side by side with synced zoom and pan
- [ ] Markers #1-#3 sit inside the high-intensity heatmap area at every zoom level (automated test passes)
- [ ] No hardcoded or fake predictions anywhere; "No trained model loaded" shown if weights are missing
- [ ] Patient names, IDs and risk chips shown in the sidebar; risk always matches the AI result
- [ ] Product name is "PathoCell AI" and the pathologist is "Dr. Sanket Kumar Tiwari" everywhere; no leftover "OncoScan" or "Sarah Chen"
- [ ] White and cyan medical theme; photo only on landing/login; no gradient or glow styling in the workspace
- [ ] Doctor's decision, PDF report and JSON export work
- [ ] Patient-level split test passes (no leakage) and evaluation metrics are documented
- [ ] Disclaimer visible in UI and reports
- [ ] Warm start under 10 s; cold and warm start times and seconds per slide documented

## 19. Antigravity Build Prompts (run in order)

1. **Scaffold and run:** "Create the repo per Section 16 with run_all scripts, `.env.example`, `/health`, and an in-process job queue. No Redis or Docker required."
2. **Rebrand and copy:** "Use the name PathoCell AI and doctor name Dr. Sanket Kumar Tiwari everywhere; apply the plain-language wording table from FR7."
3. **Real data:** "Implement download instructions, labels.csv with patient-level splits, tissue masking and tiling with OpenSlide."
4. **Features and training:** "Extract and cache encoder embeddings; train the gated attention-MIL head; log metrics to MLflow; provide a Colab/Kaggle notebook."
5. **Explainability:** "Build the heatmap from real attention scores and derive markers #1-#3 from the same array by non-maximum suppression; add the marker test."
6. **API and speed:** "Implement the FR9 endpoints, feature caching by file hash, Fast preview and Full analysis modes, progress polling, DZI generation."
7. **Frontend:** "Build the landing page with the doctor photo and the white/cyan workspace with the side-by-side viewer, patient list with search and risk chips."
8. **Reports and audit:** "Add PDF report, JSON export, JWT roles and audit log."
9. **Quality:** "Add tests, README with exact commands, doctor.py, and report measured timings."

## 20. Open Questions
- Which cancer types ship first? (Suggested: breast and colon.)
- Which scanner formats does the pilot lab use?
- On-prem or cloud deployment?
- Are slide-level labels only available, or also pixel-level annotations for validating heatmaps?
- Which pathology encoder is permitted for use (licence and gating)?

## 21. References
- Ilse et al., "Attention-based Deep Multiple Instance Learning" (2018)
- Lu et al., "Data-efficient and weakly supervised computational pathology on whole-slide images" (CLAM, 2021)
- Selvaraju et al., "Grad-CAM" (2017)
- Tan and Le, "EfficientNet" (2019)
