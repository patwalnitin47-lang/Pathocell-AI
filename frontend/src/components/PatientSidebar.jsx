import React from 'react';
import { Search, Loader2, CheckCircle2, AlertOctagon, Plus, X, Trash2 } from 'lucide-react';

export default function PatientSidebar({
  slides,
  selectedSlide,
  onSelectSlide,
  searchTerm,
  onSearchChange,
  isMobile = false,
  isTablet = false,
  isOpen = true,
  onClose,
  onUploadClick,
  onDeletePatient
}) {
  const getRiskChip = (risk, status) => {
    if (status === 'Failed') {
      return <span className="chip chip-failed">Failed</span>;
    }
    if (!risk || status === 'Waiting' || status === 'Analysing') {
      return <span className="chip chip-pending">Pending</span>;
    }
    switch (risk) {
      case 'High':
        return <span className="chip chip-high">High Risk</span>;
      case 'Medium':
        return <span className="chip chip-medium">Medium Risk</span>;
      case 'Low':
        return <span className="chip chip-low">Low Risk</span>;
      default:
        return null;
    }
  };

  const getStatusBadge = (status, progress) => {
    switch (status) {
      case 'Analysing':
        return (
          <span className="badge-status badge-analysing">
            <Loader2 size={10} className="animate-spin" />
            <span>{progress || 10}% Analysing</span>
          </span>
        );
      case 'Reviewed':
        return (
          <span className="badge-status badge-reviewed">
            <CheckCircle2 size={10} />
            <span>Reviewed</span>
          </span>
        );
      case 'Ready for Review':
        return <span className="badge-status badge-ready">Ready for Review</span>;
      case 'Failed':
        return (
          <span className="badge-status badge-failed">
            <AlertOctagon size={10} />
            <span>Failed</span>
          </span>
        );
      default:
        return <span className="badge-status badge-waiting">Waiting</span>;
    }
  };

  const sidebarContent = (
    <aside
      style={{
        width: isMobile ? '100%' : '320px',
        height: '100%',
        backgroundColor: 'var(--panel)',
        borderRight: isMobile ? 'none' : '1px solid var(--border)',
        display: 'flex',
        flexDirection: 'column',
        flexShrink: 0
      }}
    >
      {/* Title & Search bar */}
      <div
        style={{
          padding: '16px',
          borderBottom: '1px solid var(--border)',
          backgroundColor: 'var(--panel-card)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
          <h2 style={{ fontSize: '15px', fontWeight: '600', color: 'var(--text)' }}>
            Patient Slides
          </h2>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span
              id="patient-slide-count"
              style={{ fontSize: '12px', color: 'var(--muted)', fontWeight: '600' }}
            >
              {slides.length} {slides.length === 1 ? 'slide' : 'slides'}
            </span>
            {(isMobile || isTablet) && onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close slide list"
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'var(--muted)',
                  cursor: 'pointer',
                  padding: '4px',
                  display: 'flex',
                  alignItems: 'center'
                }}
              >
                <X size={18} />
              </button>
            )}
          </div>
        </div>

        <div style={{ position: 'relative' }}>
          <Search size={15} style={{ position: 'absolute', left: '10px', top: '12px', color: 'var(--muted)' }} />
          <input
            type="text"
            className="input-field"
            placeholder="Search patient name or ID..."
            value={searchTerm}
            onChange={(e) => onSearchChange(e.target.value)}
            style={{ paddingLeft: '34px', fontSize: '13px' }}
            id="input-patient-search"
            aria-label="Search patient slides by name or ID"
          />
        </div>
      </div>

      {/* Slide Cards List */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '12px' }}>
        {slides.length === 0 ? (
          <div
            style={{
              textAlign: 'center',
              padding: '40px 16px',
              color: 'var(--muted)',
              fontSize: '13px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '12px'
            }}
            id="patient-empty-state"
          >
            <div>
              {searchTerm
                ? 'No matching patient slides found.'
                : 'No slides yet. Upload a slide to begin.'}
            </div>
            {onUploadClick && (
              <button
                type="button"
                onClick={onUploadClick}
                className="btn-primary btn-sm"
                id="btn-empty-upload-slide"
              >
                <Plus size={14} />
                <span>Upload Slide</span>
              </button>
            )}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {slides.map((s) => {
              const isSelected = selectedSlide?.id === s.id;
              return (
                <div
                  key={s.id}
                  onClick={() => onSelectSlide(s)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectSlide(s);
                    }
                  }}
                  style={{
                    backgroundColor: isSelected ? 'var(--panel-hover)' : 'var(--panel-card)',
                    border: `1px solid ${isSelected ? 'var(--primary)' : 'var(--border)'}`,
                    borderLeft: isSelected ? '4px solid var(--primary)' : '1px solid var(--border)',
                    borderRadius: 'var(--radius-md)',
                    padding: '12px',
                    cursor: 'pointer',
                    boxShadow: isSelected ? 'var(--shadow-md)' : 'var(--shadow-sm)',
                    transition: 'all 150ms ease'
                  }}
                  id={`patient-card-${s.id}`}
                  aria-selected={isSelected}
                  aria-label={`${s.patient_name}, ${s.patient_id}, Risk: ${s.risk_level || 'pending'}`}
                >
                  {/* Card Header: Patient Name & Risk Chip & Delete Button */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      justifyContent: 'space-between',
                      gap: '8px',
                      marginBottom: '6px'
                    }}
                  >
                    <div
                      style={{
                        fontWeight: '600',
                        fontSize: '14px',
                        color: 'var(--text)',
                        lineHeight: 1.25,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                        flex: 1
                      }}
                      title={s.patient_name}
                    >
                      {s.patient_name}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                      {getRiskChip(s.risk_level, s.status)}
                      {onDeletePatient && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeletePatient(s);
                          }}
                          title={`Delete patient ${s.patient_name}`}
                          aria-label={`Delete patient ${s.patient_name}`}
                          id={`btn-delete-patient-${s.id}`}
                          style={{
                            background: 'none',
                            border: 'none',
                            cursor: 'pointer',
                            color: 'var(--muted)',
                            padding: '4px',
                            borderRadius: 'var(--radius-sm)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            transition: 'all 150ms ease',
                            minWidth: '28px',
                            minHeight: '28px'
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.color = 'var(--danger-text)';
                            e.currentTarget.style.backgroundColor = 'var(--danger-bg)';
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.color = 'var(--muted)';
                            e.currentTarget.style.backgroundColor = 'transparent';
                          }}
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Patient ID, Age, Sex: Wrapped cleanly */}
                  <div
                    style={{
                      fontSize: '12px',
                      color: 'var(--muted)',
                      marginBottom: '8px',
                      display: 'flex',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      gap: '4px'
                    }}
                  >
                    <span style={{ fontWeight: '500' }}>{s.patient_id}</span>
                    <span>•</span>
                    <span>{s.age ? `${s.age} yrs` : 'Age N/A'}</span>
                    {s.sex && (
                      <>
                        <span>•</span>
                        <span>{s.sex}</span>
                      </>
                    )}
                  </div>

                  {/* Diagnosis summary preview & Status Badge */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      paddingTop: '6px',
                      borderTop: '1px solid var(--border-subtle)',
                      gap: '6px'
                    }}
                  >
                    <div
                      style={{
                        fontSize: '11px',
                        color: s.status === 'Failed' ? 'var(--danger-text)' : (s.predicted_class_name ? 'var(--text)' : 'var(--muted)'),
                        fontWeight: '500',
                        flex: 1,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap'
                      }}
                    >
                      {s.status === 'Failed' ? 'Analysis failed' : (s.predicted_class_name || 'Awaiting analysis')}
                    </div>
                    <div style={{ flexShrink: 0 }}>
                      {getStatusBadge(s.status, s.progress_percent)}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </aside>
  );

  // If mobile or tablet drawer mode
  if (isMobile) {
    return sidebarContent;
  }

  if (isTablet) {
    if (!isOpen) return null;
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Patient Slides Drawer"
        style={{
          position: 'fixed',
          inset: 0,
          backgroundColor: 'var(--modal-backdrop)',
          zIndex: 80,
          display: 'flex'
        }}
        onClick={onClose}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          style={{
            width: '320px',
            maxWidth: '85vw',
            height: '100%',
            boxShadow: 'var(--shadow-lg)'
          }}
        >
          {sidebarContent}
        </div>
      </div>
    );
  }

  // Desktop (> 1024px)
  return sidebarContent;
}
