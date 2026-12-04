import React, { useState, useEffect, useRef } from 'react';
import { Activity, Upload, ShieldCheck, LogOut, Menu, X, CheckCircle2, AlertTriangle, ChevronRight, User } from 'lucide-react';
import ThemeToggle from './ThemeToggle';

export default function Header({
  health,
  user,
  onUploadClick,
  onAuditClick,
  onLogout,
  onToggleSidebar,
  sidebarOpen,
  isTablet
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const mobileMenuRef = useRef(null);

  const isHealthy = Boolean(health && health.model_loaded);

  // Close mobile menu on Escape key
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && mobileMenuOpen) {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileMenuOpen]);

  return (
    <>
      <header
        style={{
          height: '56px',
          backgroundColor: 'var(--header-bg)',
          borderBottom: '1px solid var(--border)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 clamp(12px, 2vw, 20px)',
          position: 'sticky',
          top: 0,
          zIndex: 40
        }}
      >
        {/* Brand & Tablet Drawer Toggle */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          {isTablet && onToggleSidebar && (
            <button
              type="button"
              onClick={onToggleSidebar}
              aria-label={sidebarOpen ? "Close slide list drawer" : "Open slide list drawer"}
              aria-expanded={sidebarOpen}
              className="touch-target"
              style={{
                width: '38px',
                height: '38px',
                backgroundColor: 'var(--panel)',
                border: '1px solid var(--border)',
                borderRadius: 'var(--radius-md)',
                color: 'var(--text)',
                cursor: 'pointer'
              }}
              id="btn-toggle-sidebar-tablet"
              title="Toggle slide list"
            >
              <Menu size={18} />
            </button>
          )}

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                width: '34px',
                height: '34px',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--text-inverse)',
                flexShrink: 0
              }}
            >
              <Activity size={20} />
            </div>
            <div>
              <div
                style={{
                  fontSize: '15px',
                  fontWeight: '700',
                  color: 'var(--text)',
                  letterSpacing: '-0.02em',
                  lineHeight: 1.1,
                  whiteSpace: 'nowrap'
                }}
              >
                PathoCell AI
              </div>
              <div
                className="desktop-only-sub"
                style={{ fontSize: '11px', color: 'var(--muted)', fontWeight: '500' }}
              >
                Explainable Biopsy Triage
              </div>
            </div>
          </div>

          {/* Health indicator (Hidden on very narrow mobile, visible >= 640px) */}
          <div
            className="desktop-health-badge"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '3px 9px',
              borderRadius: 'var(--radius-full)',
              backgroundColor: isHealthy ? 'var(--success-bg)' : 'var(--warning-bg)',
              border: `1px solid ${isHealthy ? 'var(--success-border)' : 'var(--warning-border)'}`,
              fontSize: '11px',
              fontWeight: '600',
              color: isHealthy ? 'var(--success-text)' : 'var(--warning-text)',
              marginLeft: '8px'
            }}
          >
            <span
              style={{
                width: '7px',
                height: '7px',
                borderRadius: '50%',
                backgroundColor: isHealthy ? 'var(--success)' : 'var(--warning)',
                display: 'inline-block'
              }}
            />
            <span>{isHealthy ? 'AI Engine Ready' : 'Model Offline'}</span>
          </div>
        </div>

        {/* Right Controls: Desktop View */}
        <div className="header-desktop-actions" style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <button
            type="button"
            onClick={onUploadClick}
            className="btn-primary"
            style={{ padding: '6px 14px', fontSize: '13px' }}
            id="btn-upload-slide"
          >
            <Upload size={14} />
            <span>Upload Slide</span>
          </button>

          <button
            type="button"
            onClick={onAuditClick}
            className="btn-secondary"
            style={{ padding: '6px 12px', fontSize: '13px' }}
            id="btn-audit-log"
          >
            <ShieldCheck size={14} />
            <span>Audit Log</span>
          </button>

          {/* Theme Toggle (Light / Dark / System) */}
          <ThemeToggle id="header-theme-toggle" />

          {/* Doctor Persona: Dr. Sanket Kumar Tiwari (SKT) */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              paddingLeft: '10px',
              borderLeft: '1px solid var(--border)'
            }}
          >
            <div
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '50%',
                backgroundColor: 'var(--tint)',
                color: 'var(--primary)',
                border: '1px solid var(--primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: '700',
                fontSize: '12px',
                flexShrink: 0
              }}
            >
              {user?.initials || 'SKT'}
            </div>
            <div className="doctor-meta-block" style={{ textAlign: 'left' }}>
              <div style={{ fontSize: '13px', fontWeight: '600', color: 'var(--text)', whiteSpace: 'nowrap' }}>
                {user?.name || 'Dr. Sanket Kumar Tiwari'}
              </div>
              <div style={{ fontSize: '11px', color: 'var(--muted)' }}>
                {user?.role || 'Pathologist'}
              </div>
            </div>
            <button
              type="button"
              onClick={onLogout}
              title="Sign Out"
              aria-label="Sign Out"
              style={{
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                color: 'var(--muted)',
                padding: '6px',
                display: 'flex',
                alignItems: 'center'
              }}
              id="btn-sign-out"
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>

        {/* Right Controls: Mobile View (< 640px) */}
        <div className="header-mobile-actions" style={{ display: 'none', alignItems: 'center', gap: '8px' }}>
          <ThemeToggle id="mobile-header-theme-toggle" />

          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open clinical navigation menu"
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-nav-drawer"
            className="touch-target"
            style={{
              width: '44px',
              height: '44px',
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'var(--panel)',
              border: '1px solid var(--border)',
              color: 'var(--text)',
              cursor: 'pointer'
            }}
            id="btn-mobile-menu"
          >
            <Menu size={20} />
          </button>
        </div>
      </header>

      {/* Mobile Drawer Menu (< 640px) */}
      {mobileMenuOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Navigation Menu"
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'var(--modal-backdrop)',
            zIndex: 100,
            display: 'flex',
            justifyContent: 'flex-end',
            animation: 'fadeIn 150ms ease'
          }}
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            id="mobile-nav-drawer"
            ref={mobileMenuRef}
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '82%',
              maxWidth: '320px',
              height: '100dvh',
              backgroundColor: 'var(--panel-card)',
              borderLeft: '1px solid var(--border)',
              display: 'flex',
              flexDirection: 'column',
              padding: '16px',
              paddingTop: 'calc(16px + var(--sat))',
              paddingBottom: 'calc(16px + var(--sab))',
              boxShadow: 'var(--shadow-lg)',
              overflowY: 'auto'
            }}
          >
            {/* Drawer Header */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <div
                  style={{
                    width: '32px',
                    height: '32px',
                    borderRadius: '6px',
                    backgroundColor: 'var(--primary)',
                    color: 'var(--text-inverse)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                >
                  <Activity size={18} />
                </div>
                <div style={{ fontWeight: '700', fontSize: '15px', color: 'var(--text)' }}>
                  PathoCell AI
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="touch-target"
                style={{
                  width: '44px',
                  height: '44px',
                  background: 'none',
                  border: 'none',
                  color: 'var(--muted)',
                  cursor: 'pointer'
                }}
                id="btn-close-mobile-menu"
              >
                <X size={20} />
              </button>
            </div>

            {/* User Profile Card */}
            <div
              style={{
                backgroundColor: 'var(--panel)',
                border: '1px solid var(--border)',
                borderRadius: 'var(--radius-md)',
                padding: '12px',
                marginBottom: '16px',
                display: 'flex',
                alignItems: 'center',
                gap: '12px'
              }}
            >
              <div
                style={{
                  width: '40px',
                  height: '40px',
                  borderRadius: '50%',
                  backgroundColor: 'var(--tint)',
                  color: 'var(--primary)',
                  border: '1px solid var(--primary)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: '700',
                  fontSize: '14px',
                  flexShrink: 0
                }}
              >
                {user?.initials || 'SKT'}
              </div>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ fontSize: '14px', fontWeight: '600', color: 'var(--text)', truncate: true, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {user?.name || 'Dr. Sanket Kumar Tiwari'}
                </div>
                <div style={{ fontSize: '12px', color: 'var(--muted)' }}>
                  {user?.role || 'Pathologist'}
                </div>
              </div>
            </div>

            {/* Health status item */}
            <div
              style={{
                padding: '10px 12px',
                borderRadius: 'var(--radius-md)',
                backgroundColor: isHealthy ? 'var(--success-bg)' : 'var(--warning-bg)',
                border: `1px solid ${isHealthy ? 'var(--success-border)' : 'var(--warning-border)'}`,
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                marginBottom: '20px',
                fontSize: '12px',
                fontWeight: '600',
                color: isHealthy ? 'var(--success-text)' : 'var(--warning-text)'
              }}
            >
              <span
                style={{
                  width: '8px',
                  height: '8px',
                  borderRadius: '50%',
                  backgroundColor: isHealthy ? 'var(--success)' : 'var(--warning)',
                  flexShrink: 0
                }}
              />
              <span>{isHealthy ? 'AI Engine Ready (Attention-MIL Active)' : 'Model Offline'}</span>
            </div>

            {/* Menu Actions */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onUploadClick();
                }}
                className="btn-primary touch-target"
                style={{ width: '100%', justifyContent: 'flex-start', padding: '12px 14px' }}
                id="btn-mobile-upload"
              >
                <Upload size={17} />
                <span>Upload Biopsy Slide</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onAuditClick();
                }}
                className="btn-secondary touch-target"
                style={{ width: '100%', justifyContent: 'flex-start', padding: '12px 14px' }}
                id="btn-mobile-audit"
              >
                <ShieldCheck size={17} />
                <span>Clinical Audit Log</span>
              </button>
            </div>

            {/* Sign out button at bottom */}
            <div style={{ marginTop: 'auto', paddingTop: '20px', borderTop: '1px solid var(--border)' }}>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onLogout();
                }}
                className="btn-secondary touch-target"
                style={{
                  width: '100%',
                  justifyContent: 'flex-start',
                  padding: '12px 14px',
                  color: 'var(--danger-text)',
                  borderColor: 'var(--danger-border)',
                  backgroundColor: 'var(--danger-bg)'
                }}
                id="btn-mobile-sign-out"
              >
                <LogOut size={17} />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Media query styling for header actions */}
      <style>{`
        @media (max-width: 640px) {
          .header-desktop-actions { display: none !important; }
          .header-mobile-actions { display: flex !important; }
          .desktop-health-badge { display: none !important; }
          .desktop-only-sub { display: none !important; }
        }
        @media (max-width: 860px) {
          .doctor-meta-block { display: none !important; }
        }
      `}</style>
    </>
  );
}
