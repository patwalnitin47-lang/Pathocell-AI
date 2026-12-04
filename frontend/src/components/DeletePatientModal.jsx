import React, { useEffect } from 'react';
import { X, Trash2, AlertTriangle, Loader2 } from 'lucide-react';

export default function DeletePatientModal({
  isOpen,
  patient,
  onClose,
  onConfirmDelete,
  isDeleting = false
}) {
  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen && !isDeleting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, isDeleting]);

  if (!isOpen || !patient) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-patient-title"
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'var(--modal-backdrop)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 100,
        backdropFilter: 'blur(2px)',
        padding: '16px'
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && !isDeleting) onClose();
      }}
    >
      <div
        style={{
          backgroundColor: 'var(--panel-card)',
          borderRadius: 'var(--radius-lg)',
          width: '460px',
          maxWidth: '100%',
          border: '1px solid var(--border)',
          boxShadow: 'var(--shadow-lg)',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column'
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: '16px 20px',
            borderBottom: '1px solid var(--border)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            backgroundColor: 'var(--danger-bg)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '8px',
                backgroundColor: 'var(--danger)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#FFFFFF'
              }}
            >
              <AlertTriangle size={18} />
            </div>
            <div>
              <h2
                id="delete-patient-title"
                style={{ fontSize: '16px', fontWeight: '700', color: 'var(--danger-text)', margin: 0 }}
              >
                Delete Patient Record
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isDeleting}
            aria-label="Close dialog"
            style={{
              background: 'none',
              border: 'none',
              cursor: isDeleting ? 'not-allowed' : 'pointer',
              color: 'var(--muted)',
              padding: '6px',
              display: 'flex',
              alignItems: 'center',
              borderRadius: 'var(--radius-sm)'
            }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Content */}
        <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <p style={{ fontSize: '14px', color: 'var(--text)', lineHeight: 1.5, margin: 0 }}>
            Are you sure you want to permanently delete patient{' '}
            <strong style={{ color: 'var(--text)' }}>{patient.patient_name}</strong>?
          </p>

          {/* Details Card */}
          <div
            style={{
              backgroundColor: 'var(--panel)',
              border: '1px solid var(--border)',
              borderRadius: 'var(--radius-md)',
              padding: '12px 16px',
              fontSize: '13px',
              display: 'flex',
              flexDirection: 'column',
              gap: '6px'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--muted)' }}>Patient ID:</span>
              <span style={{ fontWeight: '600', color: 'var(--text)' }}>{patient.patient_id}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--muted)' }}>Demographics:</span>
              <span style={{ color: 'var(--text)' }}>
                {patient.age ? `${patient.age} yrs` : 'Age N/A'}{patient.sex ? ` • ${patient.sex}` : ''}
              </span>
            </div>
            {patient.predicted_class_name && (
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--muted)' }}>Diagnosis:</span>
                <span style={{ color: 'var(--text)' }}>{patient.predicted_class_name}</span>
              </div>
            )}
            {patient.risk_level && (
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--muted)' }}>Risk Level:</span>
                <span style={{ fontWeight: '600', color: patient.risk_level === 'High' ? 'var(--danger-text)' : 'var(--text)' }}>
                  {patient.risk_level} Risk
                </span>
              </div>
            )}
          </div>

          <div
            style={{
              fontSize: '12px',
              color: 'var(--muted)',
              lineHeight: 1.4,
              backgroundColor: 'var(--panel-hover)',
              padding: '10px 12px',
              borderRadius: 'var(--radius-sm)',
              borderLeft: '3px solid var(--danger)'
            }}
          >
            This action will permanently delete all whole slide image scans, tile caches, attention heatmaps, and doctor review records for this patient. This event will be recorded in the clinical audit log.
          </div>
        </div>

        {/* Actions */}
        <div
          style={{
            padding: '14px 20px',
            borderTop: '1px solid var(--border)',
            display: 'flex',
            justifyContent: 'flex-end',
            gap: '10px',
            backgroundColor: 'var(--panel)'
          }}
        >
          <button
            type="button"
            onClick={onClose}
            disabled={isDeleting}
            className="btn-secondary"
            style={{ padding: '8px 16px', fontSize: '13px' }}
            id="btn-cancel-delete"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onConfirmDelete(patient)}
            disabled={isDeleting}
            style={{
              backgroundColor: 'var(--danger)',
              color: '#FFFFFF',
              border: 'none',
              borderRadius: 'var(--radius-md)',
              padding: '8px 16px',
              fontSize: '13px',
              fontWeight: '600',
              cursor: isDeleting ? 'not-allowed' : 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              transition: 'opacity 150ms ease'
            }}
            id="btn-confirm-delete"
          >
            {isDeleting ? (
              <>
                <Loader2 size={15} className="animate-spin" />
                <span>Deleting Patient...</span>
              </>
            ) : (
              <>
                <Trash2 size={15} />
                <span>Delete Patient</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
