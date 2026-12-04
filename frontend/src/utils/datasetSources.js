export const DATASET_SOURCE_LINKS = {
  NORMAL_BENIGN: [
    {
      label: 'CAP Pathology Protocols (cap.org)',
      url: 'https://www.cap.org/protocols-and-guidelines',
    },
    {
      label: 'PubMed: Nature Biomed Eng CLAM Study (PMID: 33649564)',
      url: 'https://pubmed.ncbi.nlm.nih.gov/33649564/',
    },
    {
      label: 'NCI GDC Normal Reference (portal.gdc.cancer.gov)',
      url: 'https://portal.gdc.cancer.gov/',
    },
  ],
  BREAST_INVASIVE_CARCINOMA: [
    {
      label: 'PubMed / JAMA: Breast Metastases AI Study (PMID: 29234806)',
      url: 'https://pubmed.ncbi.nlm.nih.gov/29234806/',
    },
    {
      label: 'NCI Clinical Breast Pathology (cancer.gov/types/breast)',
      url: 'https://www.cancer.gov/types/breast',
    },
    {
      label: 'CAP Breast Cancer Protocols (cap.org)',
      url: 'https://www.cap.org/protocols-and-guidelines',
    },
  ],
  LUNG_ADENOCARCINOMA: [
    {
      label: 'PubMed / Nature Biomed Eng: Lung Subtyping MIL (PMID: 33649564)',
      url: 'https://pubmed.ncbi.nlm.nih.gov/33649564/',
    },
    {
      label: 'NCI Clinical Lung Pathology (cancer.gov/types/lung)',
      url: 'https://www.cancer.gov/types/lung',
    },
    {
      label: 'CAP Lung Cancer Protocols (cap.org)',
      url: 'https://www.cap.org/protocols-and-guidelines',
    },
  ],
  COLON_ADENOCARCINOMA: [
    {
      label: 'PubMed / Nature: TCGA Colorectal Carcinoma (PMID: 22810696)',
      url: 'https://pubmed.ncbi.nlm.nih.gov/22810696/',
    },
    {
      label: 'NCI Clinical Colorectal Pathology (cancer.gov/types/colorectal)',
      url: 'https://www.cancer.gov/types/colorectal',
    },
    {
      label: 'CAP Colon Cancer Protocols (cap.org)',
      url: 'https://www.cap.org/protocols-and-guidelines',
    },
  ],
  PROSTATE_ADENOCARCINOMA: [
    {
      label: 'PubMed / Nature Medicine: Prostate Gleason Study (PMID: 35027755)',
      url: 'https://pubmed.ncbi.nlm.nih.gov/35027755/',
    },
    {
      label: 'NCI Clinical Prostate Pathology (cancer.gov/types/prostate)',
      url: 'https://www.cancer.gov/types/prostate',
    },
    {
      label: 'CAP Prostate Cancer Protocols (cap.org)',
      url: 'https://www.cap.org/protocols-and-guidelines',
    },
  ],
};

export function getDatasetSourceLinks(predictedClassCode) {
  return DATASET_SOURCE_LINKS[predictedClassCode] || DATASET_SOURCE_LINKS.NORMAL_BENIGN;
}

export function formatTileProofMeta(hotspot) {
  const tileSize = hotspot.tile_size_px || 256;
  const attn = typeof hotspot.raw_attention === 'number' ? hotspot.raw_attention.toFixed(4) : '0.0000';
  return `Tile #${hotspot.tile_idx} at (${hotspot.x_px}, ${hotspot.y_px})px (${tileSize}x${tileSize}) • Attn ${attn}`;
}
