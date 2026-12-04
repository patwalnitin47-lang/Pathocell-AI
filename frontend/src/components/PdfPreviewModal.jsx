import React from 'react';
import { X, FileText, Download, ExternalLink } from 'lucide-react';

export default function PdfPreviewModal({ isOpen, onClose, slide }) {
  if (!isOpen || !slide) return null;

  const pdfUrl = `/api/slides/${slide.id}/pdf`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Clinical Pathology PDF Report Preview"
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'var(--modal-backdrop)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 100,
        backdropFilter: 'blur(3px)',
        padding: 'clamp(0px, 2vw, 24px)'
      }}
      onClick={onClose}
    >
      <div
        className="modal-sheet"
        onClick={(e) => e.stopPropagation()}
        style={{
          backgroundColor: 'var(--panel-card)',
          borderRadius: 'var(--radius-lg)',
          width: '900px',
          maxWidth: '96vw',
          height: '90vh',
          maxHeight: '90vh',
          border: '1px solid var(--border)',
          boxShadow: 'var(--shadow-lg)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden'
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: '14px 18px',
            borderBottom: '1px solid var(--border)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            backgroundColor: 'var(--panel)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                width: '32px',
                height: '32px',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'var(--tint)',
                color: 'var(--primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <FileText size={18} />
            </div>
            <div>
              <h2 style={{ fontSize: '15px', fontWeight: '700', color: 'var(--text)' }}>
                Clinical Diagnostic Report Preview
              </h2>
              <p style={{ fontSize: '11px', color: 'var(--muted)' }}>
                {slide.patient_name} • {slide.patient_id} • {slide.id}
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <a
              href={pdfUrl}
              target="_blank"
              rel="noreferrer"
              className="btn-secondary touch-target"
              style={{ padding: '6px 12px', fontSize: '12px', textDecoration: 'none' }}
              title="Open in new window"
              id="btn-pdf-external"
            >
              <ExternalLink size={14} />
              <span>Open Tab</span>
            </a>
            <a
              href={pdfUrl}
              download={`PathoCell_Report_${slide.id}.pdf`}
              className="btn-primary touch-target"
              style={{ padding: '6px 12px', fontSize: '12px', textDecoration: 'none' }}
              id="btn-pdf-download"
            >
              <Download size={14} />
              <span>Download</span>
            </a>
            <button
              type="button"
              onClick={onClose}
              className="touch-target"
              aria-label="Close PDF preview"
              style={{
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                color: 'var(--muted)',
                padding: '6px'
              }}
              id="btn-close-pdf-preview"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* PDF Frame */}
        <div style={{ flex: 1, backgroundColor: 'var(--panel)', position: 'relative' }}>
          <iframe
            src={pdfUrl}
            title={`Clinical Report - ${slide.patient_name}`}
            style={{
              width: '100%',
              height: '100%',
              border: 'none',
              backgroundColor: 'var(--panel)'
            }}
          />
        </div>
      </div>
    </div>
  );
}
