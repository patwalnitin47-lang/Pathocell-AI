import React, { useState } from 'react';
import { CheckCircle, AlertTriangle, FileText, Download, Save, Info, ArrowUpRight, AlertOctagon, RefreshCw, Loader2, X, Trash2 } from 'lucide-react';
import { getDatasetSourceLinks, formatTileProofMeta } from '../utils/datasetSources';

export default function ResultPanel({
  slide,
  activeHotspot,
  onSelectHotspot,
  onSaveDecision,
  isSavingDecision,
  onRetrySlide,
  isRetrying,
  isMobile = false,
  mobileSection = 'all', // 'result' | 'review' | 'all'
  isTabletSlideOver = false,
  onCloseSlideOver,
  onPreviewPDF,
  onDeletePatient
}) {
  const [decision, setDecision] = useState(slide?.doctor_decision || 'Confirmed');
  const [overrideDiagnosis, setOverrideDiagnosis] = useState(slide?.override_diagnosis || '');
  const [notes, setNotes] = useState(slide?.doctor_notes || '');

  React.useEffect(() => {
    if (slide) {
      setDecision(slide.doctor_decision || 'Confirmed');
      setOverrideDiagnosis(slide.override_diagnosis || '');
      setNotes(slide.doctor_notes || '');
    }
  }, [slide?.id, slide?.doctor_decision, slide?.override_diagnosis, slide?.doctor_notes]);

  if (!slide) {
    return (
      <aside
        style={{
          width: isMobile ? '100%' : '380px',
          backgroundColor: 'var(--panel)',
          borderLeft: isMobile ? 'none' : '1px solid var(--border)',
          padding: '24px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'var(--muted)',
          fontSize: '13px'
        }}
      >
        Select a slide to view AI results and clinician review.
      </aside>
    );
  }

  const isAnalysed = slide.status === 'Ready for Review' || slide.status === 'Reviewed';
  const isFailed = slide.status === 'Failed';
  const isAnalysing = slide.status === 'Analysing';
  const isWaiting = slide.status === 'Waiting';

  const isMalignant = slide.risk_level === 'High';
  const confidencePercent = slide.confidence ? Math.round(slide.confidence * 100) : 0;
  const confidenceDisplay = slide.confidence_display || `AI is ${confidencePercent}% sure`;

  const handleSave = (e) => {
    e.preventDefault();
    onSaveDecision({
      doctor_decision: decision,
      override_diagnosis: decision === 'Overridden' ? overrideDiagnosis : null,
      doctor_notes: notes,
      doctor_name: 'Dr. Sanket Kumar Tiwari'
    });
  };

  const handleDownloadPDF = () => {
    window.open(`/api/slides/${slide.id}/pdf`, '_blank');
  };

  const handleDownloadJSON = () => {
    window.open(`/api/slides/${slide.id}/fhir-json`, '_blank');
  };

  const showResult = !isMobile || mobileSection === 'result' || mobileSection === 'all';
  const showReview = !isMobile || mobileSection === 'review' || mobileSection === 'all';

  const panelContent = (
    <div
      style={{
        width: isMobile ? '100%' : '380px',
        height: '100%',
        backgroundColor: 'var(--panel-card)',
        borderLeft: isMobile ? 'none' : '1px solid var(--border)',
        display: 'flex',
        flexDirection: 'column',
        flexShrink: 0,
        overflowY: 'auto',
        position: 'relative'
      }}
    >
      {/* Slide-over header for tablet */}
      {isTabletSlideOver && (
        <div
          style={{
            padding: '12px 16px',
            borderBottom: '1px solid var(--border)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            backgroundColor: 'var(--panel)'
          }}
        >
          <div style={{ fontWeight: '600', fontSize: '14px', color: 'var(--text)' }}>
            Clinical Results & Review
          </div>
          <button
            type="button"
            onClick={onCloseSlideOver}
            aria-label="Close results panel"
            style={{ background: 'none', border: 'none', color: 'var(--muted)', cursor: 'pointer', padding: '4px' }}
            id="btn-close-results-slideover"
          >
            <X size={18} />
          </button>
        </div>
      )}

      {/* 1. Top Status / Summary Alert */}
      {showResult && (
        <>
          {isFailed ? (
            <div
              style={{
                backgroundColor: 'var(--danger-bg)',
                borderBottom: '1px solid var(--danger-border)',
                padding: '12px 16px',
                display: 'flex',
                alignItems: 'flex-start',
                gap: '10px'
              }}
            >
              <AlertOctagon size={18} style={{ color: 'var(--danger)', flexShrink: 0, marginTop: '2px' }} />
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: '13px', fontWeight: '700', color: 'var(--danger-text)' }}>
                  Slide analysis failed
                </div>
                <div style={{ fontSize: '11px', color: 'var(--danger-text)', opacity: 0.9, marginTop: '2px' }}>
                  {slide.error_message || "Encountered an error during tiling or model inference."}
                </div>
                {onRetrySlide && (
                  <button
                    type="button"
                    onClick={() => onRetrySlide(slide.id)}
                    className="btn-primary btn-sm"
                    style={{ marginTop: '8px', fontSize: '11px', padding: '4px 10px' }}
                    disabled={isRetrying}
                  >
                    <RefreshCw size={12} className={isRetrying ? 'animate-spin' : ''} />
                    <span>{isRetrying ? 'Retrying...' : 'Retry Analysis'}</span>
                  </button>
                )}
              </div>
            </div>
          ) : isAnalysing ? (
            <div
              style={{
                backgroundColor: 'var(--info-bg)',
                borderBottom: '1px solid var(--info-border)',
                padding: '12px 16px',
                display: 'flex',
                alignItems: 'center',
                gap: '10px'
              }}
            >
              <Loader2 size={16} className="animate-spin" style={{ color: 'var(--primary)', flexShrink: 0 }} />
              <div>
                <div style={{ fontSize: '13px', fontWeight: '700', color: 'var(--info-text)' }}>
                  Analysis in progress ({slide.progress_percent || 10}%)
                </div>
                <div style={{ fontSize: '11px', color: 'var(--info-text)', opacity: 0.9 }}>
                  Extracting tissue features and attention weights...
                </div>
              </div>
            </div>
          ) : isWaiting ? (
            <div
              style={{
                backgroundColor: 'var(--pending-bg)',
                borderBottom: '1px solid var(--pending-border)',
                padding: '12px 16px',
                display: 'flex',
                alignItems: 'center',
                gap: '10px'
              }}
            >
              <Info size={16} style={{ color: 'var(--muted)', flexShrink: 0 }} />
              <div>
                <div style={{ fontSize: '13px', fontWeight: '600', color: 'var(--text)' }}>
                  Awaiting clinical analysis
                </div>
                <div style={{ fontSize: '11px', color: 'var(--muted)' }}>
                  Slide preview is ready. Triage analysis will start shortly.
                </div>
              </div>
            </div>
          ) : isAnalysed ? (
            /* Real AI Result Summary Alert */
            <div
              style={{
                backgroundColor: isMalignant ? 'var(--danger-bg)' : 'var(--success-bg)',
                borderBottom: `1px solid ${isMalignant ? 'var(--danger-border)' : 'var(--success-border)'}`,
                padding: '12px 16px',
                display: 'flex',
                alignItems: 'flex-start',
                gap: '10px'
              }}
            >
              {isMalignant ? (
                <AlertTriangle size={18} style={{ color: 'var(--danger)', flexShrink: 0, marginTop: '2px' }} />
              ) : (
                <CheckCircle size={18} style={{ color: 'var(--success)', flexShrink: 0, marginTop: '2px' }} />
              )}
              <div>
                <div
                  style={{
                    fontSize: '13px',
                    fontWeight: '700',
                    color: isMalignant ? 'var(--danger-text)' : 'var(--success-text)',
                    lineHeight: 1.3
                  }}
                >
                  {slide.summary_text || (isMalignant ? 'Likely cancer found. Please review the red areas.' : 'No overt malignancy detected.')}
                </div>
                {slide.is_uncertain && (
                  <div style={{ fontSize: '11px', color: 'var(--warning-text)', marginTop: '2px', fontWeight: '600' }}>
                    Uncertain confidence threshold &mdash; thorough pathologist review advised.
                  </div>
                )}
              </div>
            </div>
          ) : null}
        </>
      )}

      <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '20px', flex: 1 }}>
        {/* 2. AI Result Section */}
        {showResult && (
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
              <h3 style={{ fontSize: '12px', color: 'var(--muted)', fontWeight: '700' }}>
                AI Result
              </h3>
              {isAnalysed && slide.risk_level && (
                <span className={`chip ${isMalignant ? 'chip-high' : 'chip-low'}`}>
                  {slide.risk_level} Risk
                </span>
              )}
            </div>

            <div
              style={{
                backgroundColor: 'var(--panel)',
                border: '1px solid var(--border)',
                borderRadius: 'var(--radius-md)',
                padding: '12px'
              }}
            >
              {!isAnalysed ? (
                <div style={{ padding: '8px 0' }}>
                  <div style={{ fontSize: '14px', fontWeight: '600', color: 'var(--text)' }}>
                    Not analysed yet
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--muted)', marginTop: '4px' }}>
                    {isFailed
                      ? "Analysis could not complete. Original slide can be viewed on the left."
                      : "Slide is queued for Multiple Instance Learning triage."}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '12px', color: 'var(--muted)', marginTop: '8px' }}>
                    <span>Slide Dimensions:</span>
                    <span>{slide.slide_width ? `${slide.slide_width} × ${slide.slide_height} px` : "Reading..."}</span>
                  </div>
                </div>
              ) : (
                <>
                  <div style={{ fontSize: '16px', fontWeight: '700', color: 'var(--text)', marginBottom: '4px' }}>
                    {slide.predicted_class_name || 'Analysis complete'}
                  </div>
                  
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '13px', color: 'var(--muted)' }}>
                    <span>Diagnostic Confidence:</span>
                    <span style={{ fontWeight: '700', color: 'var(--primary)' }}>
                      {confidenceDisplay}
                    </span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '12px', color: 'var(--muted)', marginTop: '4px' }}>
                    <span>Analysed Bio-Tiles:</span>
                    <span>{slide.total_tissue_tiles || 500} tiles (20x)</span>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* 3. Areas to Check First (Only if analysed) */}
        {showResult && isAnalysed && (slide.hotspots || []).length > 0 && (
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
              <h3 style={{ fontSize: '12px', color: 'var(--muted)', fontWeight: '700' }}>
                Areas to Check First
              </h3>
              <span style={{ fontSize: '11px', color: 'var(--muted)' }}>
                Top 3 Attention Peaks
              </span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {(slide.hotspots || []).map((hs) => {
                const isSelected = activeHotspot?.rank === hs.rank;
                const focusPct = Math.round(hs.relative_focus_pct || 0);
                const legacyPrefix = "The AI focused most on this region.";
                const reasonText =
                  hs.tooltip && !hs.tooltip.startsWith(legacyPrefix)
                    ? hs.tooltip
                    : hs.rank === 1
                      ? "Primary AI trigger: highest attention region driving this classification."
                      : "Margin / contrast region sampled at ≥3-tile spacing for verification.";
                const proofLinks = getDatasetSourceLinks(slide.predicted_class_code);
                const tileProofMeta = formatTileProofMeta(hs);
                return (
                  <div
                    key={hs.rank}
                    onClick={() => onSelectHotspot(hs)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectHotspot(hs);
                      }
                    }}
                    role="button"
                    tabIndex={0}
                    style={{
                      backgroundColor: isSelected ? 'var(--panel-hover)' : 'var(--panel)',
                      border: `1px solid ${isSelected ? 'var(--primary)' : 'var(--border)'}`,
                      borderLeft: isSelected ? '3px solid var(--primary)' : '1px solid var(--border)',
                      borderRadius: 'var(--radius-md)',
                      padding: '9px 10px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '6px',
                      cursor: 'pointer',
                      transition: 'all 150ms ease'
                    }}
                    id={`area-check-${hs.rank}`}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <div
                          style={{
                            width: '22px',
                            height: '22px',
                            borderRadius: '50%',
                            backgroundColor: isSelected ? 'var(--primary)' : (isMalignant ? 'var(--danger)' : 'var(--success)'),
                            color: '#FFFFFF',
                            fontSize: '11px',
                            fontWeight: '700',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0
                          }}
                        >
                          {hs.rank}
                        </div>
                        <div>
                          <div style={{ fontSize: '13px', fontWeight: '600', color: 'var(--text)' }}>
                            {hs.area_label}
                          </div>
                          <div style={{ fontSize: '11px', color: 'var(--muted)' }}>
                            Relative Focus: {focusPct}%
                          </div>
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '11px', color: 'var(--primary)', fontWeight: '600', flexShrink: 0 }}>
                        <span>{isSelected ? 'Zoomed' : 'Zoom'}</span>
                        <ArrowUpRight size={13} />
                      </div>
                    </div>

                    <div
                      style={{
                        fontSize: '11.5px',
                        lineHeight: 1.38,
                        color: 'var(--text)',
                        backgroundColor: isSelected ? 'var(--tint)' : 'var(--panel-card)',
                        border: '1px solid var(--border)',
                        borderRadius: 'var(--radius-sm)',
                        padding: '5px 8px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '4px'
                      }}
                      id={`area-reason-${hs.rank}`}
                    >
                      <div>
                        <span style={{ fontWeight: '600', color: 'var(--primary)' }}>Why zoomed: </span>
                        <span style={{ color: 'var(--text)', opacity: 0.92 }}>{reasonText}</span>
                      </div>
                      <div
                        style={{
                          fontSize: '10.5px',
                          color: 'var(--muted)',
                          borderTop: '1px dashed var(--border)',
                          paddingTop: '4px',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '3px',
                          wordBreak: 'break-word'
                        }}
                        id={`area-source-${hs.rank}`}
                      >
                        <span style={{ fontWeight: '600', color: 'var(--text)' }}>Medical Source / Clinical Proof:</span>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                          {proofLinks.map((lnk) => (
                            <a
                              key={lnk.url}
                              href={lnk.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              title={lnk.url}
                              style={{
                                color: 'var(--primary)',
                                textDecoration: 'underline',
                                fontWeight: '600',
                                fontSize: '10.5px'
                              }}
                            >
                              {lnk.label} ↗
                            </a>
                          ))}
                        </div>
                        <span style={{ fontSize: '10px', opacity: 0.9 }}>{tileProofMeta}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            
            <div style={{ fontSize: '11px', color: 'var(--muted)', marginTop: '6px', fontStyle: 'italic', display: 'flex', alignItems: 'center', gap: '4px' }}>
              <Info size={12} style={{ flexShrink: 0 }} />
              <span>Focus scores are relative within this slide; not clinical chance of cancer.</span>
            </div>
          </div>
        )}

        {/* 4. Doctor's Review Form */}
        {showReview && (
          <form
            onSubmit={handleSave}
            style={{
              borderTop: showResult ? '1px solid var(--border)' : 'none',
              paddingTop: showResult ? '16px' : 0,
              display: 'flex',
              flexDirection: 'column',
              flex: 1
            }}
          >
            <h3 style={{ fontSize: '12px', color: 'var(--muted)', fontWeight: '700', marginBottom: '8px' }}>
              Doctor's Review
            </h3>

            <div style={{ marginBottom: '12px' }}>
              <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--text)', display: 'block', marginBottom: '6px' }}>
                Clinical Decision:
              </label>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  type="button"
                  onClick={() => setDecision('Confirmed')}
                  style={{
                    flex: 1,
                    padding: '8px 10px',
                    borderRadius: 'var(--radius-md)',
                    border: `1px solid ${decision === 'Confirmed' ? 'var(--primary)' : 'var(--border)'}`,
                    backgroundColor: decision === 'Confirmed' ? 'var(--tint)' : 'var(--panel)',
                    color: decision === 'Confirmed' ? 'var(--primary)' : 'var(--text)',
                    fontWeight: '600',
                    fontSize: '13px',
                    cursor: 'pointer',
                    minHeight: '44px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                  id="btn-decision-confirm"
                >
                  Confirm AI
                </button>
                <button
                  type="button"
                  onClick={() => setDecision('Overridden')}
                  style={{
                    flex: 1,
                    padding: '8px 10px',
                    borderRadius: 'var(--radius-md)',
                    border: `1px solid ${decision === 'Overridden' ? 'var(--danger)' : 'var(--border)'}`,
                    backgroundColor: decision === 'Overridden' ? 'var(--danger-bg)' : 'var(--panel)',
                    color: decision === 'Overridden' ? 'var(--danger-text)' : 'var(--text)',
                    fontWeight: '600',
                    fontSize: '13px',
                    cursor: 'pointer',
                    minHeight: '44px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                  id="btn-decision-override"
                >
                  Override AI
                </button>
              </div>
            </div>

            {decision === 'Overridden' && (
              <div style={{ marginBottom: '12px' }}>
                <label style={{ fontSize: '12px', color: 'var(--text)', fontWeight: '600', display: 'block', marginBottom: '4px' }}>
                  Pathologist Override Diagnosis:
                </label>
                <select
                  className="input-field"
                  value={overrideDiagnosis}
                  onChange={(e) => setOverrideDiagnosis(e.target.value)}
                  style={{ fontSize: '13px' }}
                  id="select-override-diagnosis"
                >
                  <option value="">Select alternative diagnosis...</option>
                  <option value="Normal / Benign Tissue">Normal / Benign Tissue</option>
                  <option value="Breast Invasive Carcinoma">Breast Invasive Carcinoma</option>
                  <option value="Lung Adenocarcinoma">Lung Adenocarcinoma</option>
                  <option value="Colon Adenocarcinoma">Colon Adenocarcinoma</option>
                  <option value="Prostate Adenocarcinoma">Prostate Adenocarcinoma</option>
                  <option value="Atypical Hyperplasia / Non-diagnostic">Atypical Hyperplasia / Non-diagnostic</option>
                </select>
              </div>
            )}

            <div style={{ marginBottom: '16px' }}>
              <label style={{ fontSize: '12px', color: 'var(--text)', fontWeight: '600', display: 'block', marginBottom: '4px' }}>
                Doctor's Notes & Findings:
              </label>
              <textarea
                className="input-field"
                rows={3}
                placeholder="Record histology impressions, cellular margins, nuclear atypia..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                style={{ fontSize: '13px', resize: 'vertical' }}
                id="textarea-doctor-notes"
              />
            </div>

            {/* Sticky Save Bar on Mobile, standard on Desktop */}
            <div
              className="sticky-save-bar"
              style={{
                marginTop: 'auto',
                position: isMobile ? 'sticky' : 'static',
                bottom: 0,
                backgroundColor: 'var(--panel-card)',
                paddingTop: '8px',
                paddingBottom: isMobile ? 'calc(8px + var(--sab))' : 0,
                borderTop: isMobile ? '1px solid var(--border)' : 'none',
                zIndex: 10
              }}
            >
              <button
                type="submit"
                className="btn-primary touch-target"
                style={{ width: '100%', padding: '11px 16px', fontSize: '14px', fontWeight: '600' }}
                disabled={isSavingDecision}
                id="btn-save-decision"
              >
                <Save size={16} />
                <span>{isSavingDecision ? 'Saving...' : "Save Doctor's Decision"}</span>
              </button>

              {slide.doctor_reviewed_at && (
                <div style={{ marginTop: '8px', fontSize: '11px', color: 'var(--success)', textAlign: 'center', fontWeight: '500' }}>
                  Signed by Dr. Sanket Kumar Tiwari on {new Date(slide.doctor_reviewed_at).toLocaleDateString()}
                </div>
              )}
            </div>
          </form>
        )}

        {/* 5. Reporting & Export Actions */}
        {showResult && (
          <div style={{ borderTop: '1px solid var(--border)', paddingTop: '16px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                type="button"
                onClick={handleDownloadPDF}
                className="btn-secondary touch-target"
                style={{ flex: 1, fontSize: '13px' }}
                id="btn-download-pdf"
              >
                <FileText size={15} />
                <span>Download PDF Report</span>
              </button>
              {onPreviewPDF && (
                <button
                  type="button"
                  onClick={() => onPreviewPDF(slide)}
                  className="btn-secondary touch-target"
                  style={{ padding: '0 12px', fontSize: '13px' }}
                  title="Preview PDF"
                  id="btn-preview-pdf"
                >
                  Preview
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={handleDownloadJSON}
              className="btn-secondary touch-target"
              style={{ width: '100%', fontSize: '13px' }}
              id="btn-export-fhir-json"
            >
              <Download size={15} />
              <span>Export Data (JSON)</span>
            </button>

            {onDeletePatient && (
              <button
                type="button"
                onClick={() => onDeletePatient(slide)}
                className="btn-secondary touch-target"
                style={{
                  width: '100%',
                  fontSize: '13px',
                  color: 'var(--danger-text)',
                  borderColor: 'var(--border)',
                  marginTop: '4px'
                }}
                id="btn-delete-patient-detail"
              >
                <Trash2 size={15} />
                <span>Delete Patient Record</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );

  // If in tablet slide-over mode
  if (isTabletSlideOver) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Clinical Results Slide-Over"
        style={{
          position: 'fixed',
          inset: 0,
          backgroundColor: 'var(--modal-backdrop)',
          zIndex: 85,
          display: 'flex',
          justifyContent: 'flex-end'
        }}
        onClick={onCloseSlideOver}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          style={{
            width: '420px',
            maxWidth: '90vw',
            height: '100%',
            boxShadow: 'var(--shadow-lg)'
          }}
        >
          {panelContent}
        </div>
      </div>
    );
  }

  return panelContent;
}
