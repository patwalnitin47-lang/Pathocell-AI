import React, { useState } from 'react';
import { Activity, ShieldCheck, ArrowRight, Upload, Layers, CheckCircle, FileText, Sun, Moon } from 'lucide-react';
import ThemeToggle from '../components/ThemeToggle';

export default function LandingLogin({ onLoginSuccess }) {
  const [email, setEmail] = useState('dr.tiwari@pathocell.ai');
  const [password, setPassword] = useState('clinical-pass-2026');
  const [role, setRole] = useState('Pathologist');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleSignIn = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, role })
      });

      if (!res.ok) throw new Error('Authentication failed');
      const data = await res.json();
      setIsLoading(false);
      onLoginSuccess(data.user, data.access_token);
    } catch (err) {
      setIsLoading(false);
      setError('Unable to authenticate. Please check credentials or use View Demo.');
    }
  };

  const handleViewDemo = () => {
    const demoUser = {
      id: 1,
      name: "Dr. Sanket Kumar Tiwari",
      initials: "SKT",
      role: "Pathologist",
      email: "dr.tiwari@pathocell.ai"
    };
    onLoginSuccess(demoUser, "demo-jwt-token-skt");
  };

  return (
    <div style={{ minHeight: '100dvh', backgroundColor: 'var(--bg)', color: 'var(--text)', display: 'flex', flexDirection: 'column' }}>
      {/* Top Bar: Disclaimer & Theme Toggle */}
      <div
        style={{
          backgroundColor: 'var(--danger-bg)',
          borderBottom: '1px solid var(--danger-border)',
          color: 'var(--danger-text)',
          padding: '6px 16px',
          fontSize: '12px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          fontWeight: '500'
        }}
      >
        <div style={{ flex: 1, textAlign: 'center' }}>
          <strong>Research prototype.</strong> Decision support only. Final diagnosis is made by a licensed pathologist. Not validated for clinical use.
        </div>
        <div style={{ flexShrink: 0 }}>
          <ThemeToggle id="landing-theme-toggle" />
        </div>
      </div>

      {/* Hero Section */}
      <div
        className="landing-hero-container"
        style={{
          position: 'relative',
          minHeight: '620px',
          display: 'flex',
          alignItems: 'center',
          overflow: 'hidden',
          borderBottom: '1px solid var(--border)'
        }}
      >
        {/* Desktop / Tablet Background Photo with Responsive WebP */}
        <div
          className="landing-desktop-hero-bg"
          style={{
            position: 'absolute',
            top: 0,
            right: 0,
            width: '60%',
            height: '100%',
            zIndex: 1,
            overflow: 'hidden'
          }}
        >
          <picture>
            <source
              type="image/webp"
              srcSet="/images/doctor_hero-sm.webp 480w, /images/doctor_hero-md.webp 800w, /images/doctor_hero.webp 1376w"
              sizes="(max-width: 1024px) 50vw, 60vw"
            />
            <img
              src="/images/doctor_hero.webp"
              alt="Clinical Pathologist reviewing whole slide images"
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                objectPosition: 'center right'
              }}
            />
          </picture>
          {/* Theme-Adaptive Gradient Overlay (Dark or White) */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: 'var(--hero-overlay)'
            }}
          />
        </div>

        {/* Mobile Banner Photo (Displayed on mobile above form) */}
        <div
          className="landing-mobile-banner"
          style={{
            display: 'none',
            position: 'relative',
            width: '100%',
            height: '190px',
            overflow: 'hidden'
          }}
        >
          <picture>
            <source
              type="image/webp"
              srcSet="/images/doctor_hero-sm.webp 480w, /images/doctor_hero-md.webp 800w"
              sizes="100vw"
            />
            <img
              src="/images/doctor_hero-sm.webp"
              alt="Doctor reviewing digital biopsy slide"
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                objectPosition: 'center 20%'
              }}
            />
          </picture>
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: 'var(--hero-overlay-mobile)'
            }}
          />
        </div>

        {/* Content Container (Left Side on Desktop, Full Width on Mobile) */}
        <div
          style={{
            position: 'relative',
            zIndex: 10,
            width: '100%',
            maxWidth: '1200px',
            margin: '0 auto',
            padding: 'clamp(20px, 4vw, 40px) 24px',
            display: 'grid',
            gridTemplateColumns: 'minmax(320px, 480px) 1fr',
            gap: '40px'
          }}
          className="landing-content-grid"
        >
          <div
            style={{
              backgroundColor: 'var(--glass-card)',
              borderRadius: 'var(--radius-lg)',
              border: '1px solid var(--border)',
              padding: 'clamp(20px, 4vw, 36px)',
              boxShadow: 'var(--shadow-md)'
            }}
          >
            {/* Logo */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '18px' }}>
              <div
                style={{
                  width: '38px',
                  height: '38px',
                  borderRadius: 'var(--radius-md)',
                  backgroundColor: 'var(--primary)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--text-inverse)'
                }}
              >
                <Activity size={24} />
              </div>
              <div>
                <h2 style={{ fontSize: '18px', fontWeight: '700', color: 'var(--text)' }}>PathoCell AI</h2>
                <div style={{ fontSize: '12px', color: 'var(--muted)' }}>v2.0 MVP • Clinical Decision Support</div>
              </div>
            </div>

            {/* Heading & Copy */}
            <h1 style={{ fontSize: 'clamp(20px, 2.5vw, 24px)', fontWeight: '800', color: 'var(--text)', marginBottom: '10px', lineHeight: 1.2 }}>
              Cancer detection from biopsy slides
            </h1>
            <p style={{ fontSize: '14px', color: 'var(--muted)', marginBottom: '22px', lineHeight: 1.5 }}>
              Deep Multiple Instance Learning (Attention-MIL) triage for gigapixel biopsy slides. Pair raw histology with explainable attention heatmaps.
            </p>

            {error && (
              <div
                style={{
                  backgroundColor: 'var(--danger-bg)',
                  border: '1px solid var(--danger-border)',
                  color: 'var(--danger-text)',
                  padding: '10px 12px',
                  borderRadius: 'var(--radius-md)',
                  fontSize: '12px',
                  marginBottom: '16px'
                }}
              >
                {error}
              </div>
            )}

            {/* Sign-In Form */}
            <form onSubmit={handleSignIn} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--text)', display: 'block', marginBottom: '4px' }}>
                  Email Address
                </label>
                <input
                  type="email"
                  className="input-field"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@hospital.org"
                  required
                  id="input-login-email"
                />
              </div>

              <div>
                <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--text)', display: 'block', marginBottom: '4px' }}>
                  Password
                </label>
                <input
                  type="password"
                  className="input-field"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  id="input-login-password"
                />
              </div>

              <div>
                <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--text)', display: 'block', marginBottom: '4px' }}>
                  Clinical Role
                </label>
                <select
                  className="input-field"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  id="select-login-role"
                >
                  <option value="Pathologist">Pathologist (Dr. Sanket Kumar Tiwari)</option>
                  <option value="Technician">Lab Technician</option>
                  <option value="Admin">Laboratory Administrator</option>
                </select>
              </div>

              <div style={{ display: 'flex', gap: '10px', marginTop: '8px' }}>
                <button
                  type="submit"
                  className="btn-primary touch-target"
                  style={{ flex: 1, padding: '10px' }}
                  disabled={isLoading}
                  id="btn-sign-in"
                >
                  <span>{isLoading ? 'Signing In...' : 'Sign In'}</span>
                  <ArrowRight size={15} />
                </button>

                <button
                  type="button"
                  onClick={handleViewDemo}
                  className="btn-secondary touch-target"
                  style={{ flex: 1, padding: '10px' }}
                  id="btn-view-demo"
                >
                  <span>View Demo</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>

      {/* Below the Fold: 3 Steps (Upload, Review AI highlights, Confirm decision) */}
      <div style={{ maxWidth: '1100px', margin: '0 auto', padding: ' clamp(30px, 5vw, 60px) 24px', width: '100%' }}>
        <div style={{ textAlign: 'center', marginBottom: '36px' }}>
          <h2 style={{ fontSize: '20px', fontWeight: '700', color: 'var(--text)', marginBottom: '8px' }}>
            A second pair of eyes for the diagnostic pathologist
          </h2>
          <p style={{ fontSize: '14px', color: 'var(--muted)', maxWidth: '600px', margin: '0 auto' }}>
            Accelerating biopsy review through transparent attention heatmaps and deep multiple instance learning.
          </p>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '20px' }}>
          {/* Step 1 */}
          <div className="card-panel">
            <div style={{ width: '38px', height: '38px', borderRadius: 'var(--radius-md)', backgroundColor: 'var(--tint)', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '14px' }}>
              <Upload size={18} />
            </div>
            <h3 style={{ fontSize: '14px', fontWeight: '700', color: 'var(--text)', marginBottom: '6px' }}>
              1. Upload Slide
            </h3>
            <p style={{ fontSize: '13px', color: 'var(--muted)', lineHeight: 1.5 }}>
              Ingest real Whole Slide Images (.svs, .tif/.tiff, .ndpi, .mrxs, DICOM). Automatic tissue masking and tiling at 20x.
            </p>
          </div>

          {/* Step 2 */}
          <div className="card-panel">
            <div style={{ width: '38px', height: '38px', borderRadius: 'var(--radius-md)', backgroundColor: 'var(--tint)', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '14px' }}>
              <Layers size={18} />
            </div>
            <h3 style={{ fontSize: '14px', fontWeight: '700', color: 'var(--text)', marginBottom: '6px' }}>
              2. Review AI Highlights
            </h3>
            <p style={{ fontSize: '13px', color: 'var(--muted)', lineHeight: 1.5 }}>
              Inspect side-by-side original tissue and attention heatmaps with synchronized zoom & pan. Jump directly to Areas 1-3.
            </p>
          </div>

          {/* Step 3 */}
          <div className="card-panel">
            <div style={{ width: '38px', height: '38px', borderRadius: 'var(--radius-md)', backgroundColor: 'var(--tint)', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '14px' }}>
              <CheckCircle size={18} />
            </div>
            <h3 style={{ fontSize: '14px', fontWeight: '700', color: 'var(--text)', marginBottom: '6px' }}>
              3. Confirm Decision
            </h3>
            <p style={{ fontSize: '13px', color: 'var(--muted)', lineHeight: 1.5 }}>
              Confirm AI findings or record clinical overrides with findings notes. Export instant PDF reports and FHIR JSON.
            </p>
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer
        style={{
          marginTop: 'auto',
          borderTop: '1px solid var(--border)',
          padding: '24px',
          backgroundColor: 'var(--panel)',
          fontSize: '12px',
          color: 'var(--muted)',
          textAlign: 'center'
        }}
      >
        <div>PathoCell AI v2.0 MVP • Primary Clinician Persona: Dr. Sanket Kumar Tiwari, Pathologist</div>
        <div style={{ marginTop: '4px' }}>
          Hero photography licensed under CC0 / Antigravity research demonstration. View <a href="/images/credits.md" target="_blank" style={{ color: 'var(--primary)' }}>credits</a>.
        </div>
      </footer>

      {/* Responsive layout styles */}
      <style>{`
        @media (max-width: 640px) {
          .landing-hero-container {
            flex-direction: column !important;
            min-height: auto !important;
          }
          .landing-desktop-hero-bg {
            display: none !important;
          }
          .landing-mobile-banner {
            display: block !important;
          }
          .landing-content-grid {
            grid-template-columns: 1fr !important;
            padding: 16px !important;
          }
        }
      `}</style>
    </div>
  );
}
