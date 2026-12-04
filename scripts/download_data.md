# Data Download & Architecture Guide for PathoCell AI

PathoCell AI uses **exclusively four benchmark computational pathology datasets**:
1. **CAMELYON16 / CAMELYON17** (Breast)
2. **PANDA** (Prostate)
3. **TCGA** via GDC Data Portal (Breast, Lung, Colon, Prostate)
4. **LC25000** (Lung and Colon)

> **Disclaimer:** Always review the data use agreements, licensing, and terms of use for each dataset before downloading or training models.

---

## 1. Required Dataset Folder Architecture (`PathoCell_Dataset/`)

Place slides/images from the 4 approved datasets into the unified organ-level `PathoCell_Dataset/` folder structure before running `python ml/train_multicancer.py`:

```text
PathoCell_Dataset/
│
├── Breast/
│   ├── Normal/     <- CAMELYON16/17 benign / negative lymph node & normal breast WSIs
│   └── Cancer/     <- CAMELYON16/17 positive + TCGA-BRCA slides
│
├── Lung/
│   ├── Normal/     <- LC25000 benign lung images + TCGA normal lung
│   └── Cancer/     <- LC25000 lung adenocarcinoma + TCGA-LUAD slides
│
├── Colon/
│   ├── Normal/     <- LC25000 benign colon images + TCGA normal colon
│   └── Cancer/     <- LC25000 colon adenocarcinoma + TCGA-COAD slides
│
└── Prostate/
    ├── Normal/     <- PANDA benign prostate biopsies + TCGA normal prostate
    └── Cancer/     <- PANDA malignant biopsies + TCGA-PRAD slides
```

---

## 2. Approved Public Datasets (Only These 4 Sources)

### 1) CAMELYON16 / CAMELYON17 (Breast Cancer)
- **Target Folders:** `PathoCell_Dataset/Breast/Normal/` & `PathoCell_Dataset/Breast/Cancer/`
- **Format:** OpenSlide-compatible `.tif` Whole Slide Images.
- **Website:** [camelyon17.grand-challenge.org](https://camelyon17.grand-challenge.org/)

### 2) PANDA Challenge (Prostate cANcer graDe Assessment)
- **Target Folders:** `PathoCell_Dataset/Prostate/Normal/` & `PathoCell_Dataset/Prostate/Cancer/`
- **Format:** `.tiff` Whole Slide Images with biopsy Gleason grading.
- **Kaggle:** [prostate-cancer-grade-assessment](https://www.kaggle.com/c/prostate-cancer-grade-assessment)

### 3) TCGA (The Cancer Genome Atlas) via GDC Data Portal
- **Target Folders:** `Breast/Cancer/`, `Lung/Cancer/`, `Colon/Cancer/`, `Prostate/Cancer/` (and matched normal tissue slides)
- **Format:** Diagnostic Whole Slide Images (`.svs` at 20x / 40x magnification) for **BRCA**, **LUAD**, **COAD**, **PRAD**.
- **Portal:** [portal.gdc.cancer.gov](https://portal.gdc.cancer.gov/)
- **GDC Client:** [gdc-client](https://gdc.cancer.gov/access-data/gdc-data-transfer-tool)
  ```bash
  gdc-client download -m gdc_manifest_dx_subset.txt -d PathoCell_Dataset/
  ```

### 4) LC25000 (Lung and Colon Histopathology)
- **Target Folders:** `PathoCell_Dataset/Lung/Normal/`, `PathoCell_Dataset/Lung/Cancer/`, `PathoCell_Dataset/Colon/Normal/`, `PathoCell_Dataset/Colon/Cancer/`
- **Contents:** 25,000 H&E histology images (768x768) across benign and malignant lung and colon tissue.
- **Source:** [Kaggle LC25000](https://www.kaggle.com/datasets/andrewmvd/lung-and-colon-cancer-histopathological-images)
  ```bash
  kaggle datasets download -d andrewmvd/lung-and-colon-cancer-histopathological-images
  unzip lung-and-colon-cancer-histopathological-images.zip -d PathoCell_Dataset/
  ```

---

## 3. Training from `PathoCell_Dataset/`

Run the multi-cancer trainer to extract 256x256 tile embeddings and train the Gated Attention-MIL model:
```bash
python ml/train_multicancer.py
```
Accepted extensions: `.svs`, `.tif`, `.tiff`, `.ndpi`, `.mrxs`, `.dcm`, `.png`, `.jpg`, `.jpeg`, `.webp`.
