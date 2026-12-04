import React, { useState, useEffect } from 'react';
import { X, ShieldCheck, RefreshCw, Clock, User, FileText } from 'lucide-react';

export default function AuditModal({ isOpen, onClose }) {
  const [logs, setLogs] = useState([]);
  const [isLoading, setIsLoading] = useState(false);

  const fetchLogs = async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/audit-log');
      if (res.ok) {
        const data = await res.json();
        setLogs(data);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchLogs();
    }
  }, [isOpen]);

  // Close on Escape
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const getActionBadge = (action) => {
    if (action.includes('OVERRIDE')) {
      return <span className="chip chip-high">{action}</span>;
    }
    if (action.includes('CONFIRM') || action.includes('SUCCESS')) {
      return <span className="chip chip-low">{action}</span>;
    }
    return <span className="chip chip-pending">{action}</span>;
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Immutable Clinical Audit Log"
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'var(--modal-backdrop)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 100,
        backdropFilter: 'blur(3px)',
        padding: 'clamp(0px, 2vw, 20px)'
      }}
      onClick={onClose}
    >
      <div
        className="modal-sheet"
        onClick={(e) => e.stopPropagation()}
        style={{
          backgroundColor: 'var(--panel-card)',
          borderRadius: 'var(--radius-lg)',
          width: '840px',
          maxWidth: '96vw',
          maxHeight: '85vh',
          height: '85vh',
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
            padding: '16px 20px',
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
                width: '34px',
                height: '34px',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'var(--tint)',
                color: 'var(--primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <ShieldCheck size={20} />
            </div>
            <div>
              <h2 style={{ fontSize: '16px', fontWeight: '700', color: 'var(--text)' }}>
                Immutable Clinical Audit Log
              </h2>
              <p style={{ fontSize: '11px', color: 'var(--muted)' }}>
                Traceability log for clinical governance and HIPAA compliance
              </p>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button 
              type="button"
              onClick={fetchLogs} 
              className="btn-secondary touch-target"
              style={{ padding: '6px 10px', fontSize: '12px' }}
              title="Refresh logs"
              aria-label="Refresh audit logs"
              id="btn-refresh-audit"
            >
              <RefreshCw size={14} className={isLoading ? 'animate-spin' : ''} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="touch-target"
              aria-label="Close audit log modal"
              style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--muted)', padding: '6px' }}
              id="btn-close-audit-modal"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Content Area */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '16px' }}>
          {logs.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '40px', color: 'var(--muted)', fontSize: '13px' }}>
              No audit log events recorded yet.
            </div>
          ) : (
            <>
              {/* Desktop & Tablet Table (>= 640px) */}
              <div className="audit-desktop-table-container">
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px', textAlign: 'left' }}>
                  <thead>
                    <tr style={{ borderBottom: '2px solid var(--border)', color: 'var(--muted)', textTransform: 'uppercase', fontSize: '11px' }}>
                      <th style={{ padding: '10px 8px' }}>Timestamp (UTC)</th>
                      <th style={{ padding: '10px 8px' }}>User / Role</th>
                      <th style={{ padding: '10px 8px' }}>Action</th>
                      <th style={{ padding: '10px 8px' }}>Slide / Patient</th>
                      <th style={{ padding: '10px 8px' }}>Clinical Details</th>
                    </tr>
                  </thead>
                  <tbody>
                    {logs.map((log) => (
                      <tr key={log.id} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                        <td style={{ padding: '10px 8px', color: 'var(--muted)', whiteSpace: 'nowrap' }}>
                          {new Date(log.timestamp).toLocaleString()}
                        </td>
                        <td style={{ padding: '10px 8px', fontWeight: '600', color: 'var(--text)' }}>
                          {log.user_name}
                          <span style={{ fontSize: '11px', color: 'var(--muted)', display: 'block', fontWeight: '400' }}>
                            {log.user_role}
                          </span>
                        </td>
                        <td style={{ padding: '10px 8px' }}>
                          {getActionBadge(log.action)}
                        </td>
                        <td style={{ padding: '10px 8px', color: 'var(--text)' }}>
                          {log.slide_id ? (
                            <>
                              <div style={{ fontWeight: '600', fontSize: '12px' }}>{log.slide_id}</div>
                              <div style={{ fontSize: '11px', color: 'var(--muted)' }}>{log.patient_id}</div>
                            </>
                          ) : '-'}
                        </td>
                        <td style={{ padding: '10px 8px', color: 'var(--muted)', maxWidth: '280px', lineHeight: 1.4 }}>
                          {log.details || '-'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile Stacked Cards (< 640px) */}
              <div className="audit-mobile-cards-container" style={{ display: 'none', flexDirection: 'column', gap: '10px' }}>
                {logs.map((log) => (
                  <div
                    key={`mob-log-${log.id}`}
                    style={{
                      backgroundColor: 'var(--panel)',
                      border: '1px solid var(--border)',
                      borderRadius: 'var(--radius-md)',
                      padding: '12px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '8px'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                      {getActionBadge(log.action)}
                      <span style={{ fontSize: '11px', color: 'var(--muted)' }}>
                        {new Date(log.timestamp).toLocaleTimeString()}
                      </span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', fontWeight: '600', color: 'var(--text)' }}>
                      <User size={13} style={{ color: 'var(--primary)' }} />
                      <span>{log.user_name}</span>
                      <span style={{ fontSize: '11px', color: 'var(--muted)', fontWeight: '400' }}>({log.user_role})</span>
                    </div>

                    {log.slide_id && (
                      <div style={{ fontSize: '12px', color: 'var(--text)', display: 'flex', gap: '6px' }}>
                        <FileText size={13} style={{ color: 'var(--muted)' }} />
                        <span>{log.slide_id} ({log.patient_id})</span>
                      </div>
                    )}

                    {log.details && (
                      <div style={{ fontSize: '12px', color: 'var(--muted)', lineHeight: 1.4, borderTop: '1px solid var(--border)', paddingTop: '6px' }}>
                        {log.details}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      <style>{`
        @media (max-width: 640px) {
          .audit-desktop-table-container { display: none !important; }
          .audit-mobile-cards-container { display: flex !important; }
        }
      `}</style>
    </div>
  );
}
