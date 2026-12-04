import React, { useState, useEffect } from 'react';
import Header from '../components/Header';
import DisclaimerBanner from '../components/DisclaimerBanner';
import PatientSidebar from '../components/PatientSidebar';
import SideBySideViewer from '../viewer/SideBySideViewer';
import ResultPanel from '../components/ResultPanel';
import UploadModal from '../components/UploadModal';
import AuditModal from '../components/AuditModal';
import PdfPreviewModal from '../components/PdfPreviewModal';
import DeletePatientModal from '../components/DeletePatientModal';
import { ArrowLeft, Plus, Columns, FileText, CheckCircle2, Layers, Activity, SlidersHorizontal } from 'lucide-react';

export default function Workspace({ user, onLogout }) {
  const [slides, setSlides] = useState([]);
  const [selectedSlide, setSelectedSlide] = useState(null);
  const [activeHotspot, setActiveHotspot] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [health, setHealth] = useState(null);
  
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [isAuditOpen, setIsAuditOpen] = useState(false);
  const [pdfPreviewSlide, setPdfPreviewSlide] = useState(null);
  const [isSavingDecision, setIsSavingDecision] = useState(false);
  const [isRetrying, setIsRetrying] = useState(false);
  const [patientToDelete, setPatientToDelete] = useState(null);
  const [isDeletingPatient, setIsDeletingPatient] = useState(false);

  // Viewport / Responsive breakpoint state
  const [windowWidth, setWindowWidth] = useState(
    typeof window !== 'undefined' ? window.innerWidth : 1200
  );

  useEffect(() => {
    const handleResize = () => setWindowWidth(window.innerWidth);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const isMobile = windowWidth < 640;
  const isTablet = windowWidth >= 640 && windowWidth <= 1024;
  const isDesktop = windowWidth > 1024;

  // Mobile specific navigation state: 'list' | 'detail'
  const [mobileView, setMobileView] = useState('list');
  // Mobile detail bottom tabs: 'Slide' | 'Heatmap' | 'Result' | 'Review'
  const [mobileTab, setMobileTab] = useState('Slide');

  // Tablet drawers
  const [tabletSidebarOpen, setTabletSidebarOpen] = useState(false);
  const [tabletResultsOpen, setTabletResultsOpen] = useState(false);

  // Fetch health status
  const checkHealth = async () => {
    try {
      const res = await fetch('/health');
      if (res.ok) {
        const data = await res.json();
        setHealth(data);
      }
    } catch (e) {
      console.error("Health check error:", e);
    }
  };

  // Fetch patient slides list
  const fetchSlides = async () => {
    try {
      const query = searchTerm ? `?search=${encodeURIComponent(searchTerm)}` : '';
      const res = await fetch(`/api/slides${query}`);
      if (res.ok) {
        const data = await res.json();
        setSlides(data);
        // If no slide selected, pick the first ready slide
        if (!selectedSlide && data.length > 0) {
          const firstReady = data.find(s => s.status === 'Ready for Review' || s.status === 'Reviewed') || data[0];
          setSelectedSlide(firstReady);
        } else if (selectedSlide) {
          // Refresh current selected slide metadata
          const updated = data.find(s => s.id === selectedSlide.id);
          if (updated) setSelectedSlide(updated);
        }
      }
    } catch (e) {
      console.error("Fetch slides error:", e);
    }
  };

  useEffect(() => {
    checkHealth();
    fetchSlides();
    const interval = setInterval(checkHealth, 30000);
    return () => clearInterval(interval);
  }, []);

  // Search filter effect
  useEffect(() => {
    const timer = setTimeout(() => {
      fetchSlides();
    }, 250);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  // Polling for analysing slides
  useEffect(() => {
    const hasAnalysing = slides.some(s => s.status === 'Analysing' || s.status === 'Waiting');
    if (hasAnalysing) {
      const pollTimer = setInterval(() => {
        fetchSlides();
      }, 3000);
      return () => clearInterval(pollTimer);
    }
  }, [slides]);

  // Doctor Review submission
  const handleSaveDecision = async (decisionData) => {
    if (!selectedSlide) return;
    setIsSavingDecision(true);
    try {
      const res = await fetch(`/api/slides/${selectedSlide.id}/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(decisionData)
      });
      if (res.ok) {
        const updatedSlide = await res.json();
        setSelectedSlide(updatedSlide);
        fetchSlides();
      }
    } catch (e) {
      console.error("Save decision error:", e);
    } finally {
      setIsSavingDecision(false);
    }
  };

  const handleSlideSelect = (slide) => {
    setSelectedSlide(slide);
    setActiveHotspot(null);
    if (isMobile) {
      setMobileView('detail');
      setMobileTab('Slide');
    }
    if (isTablet) {
      setTabletSidebarOpen(false);
    }
  };

  const handleHotspotSelect = (hotspot) => {
    setActiveHotspot(hotspot);
    if (isMobile && (mobileTab === 'Result' || mobileTab === 'Review')) {
      setMobileTab('Heatmap');
    }
  };

  const handleUploadSuccess = (newSlide) => {
    fetchSlides();
    setSelectedSlide(newSlide);
    if (isMobile) {
      setMobileView('detail');
      setMobileTab('Slide');
    }
  };

  const handleRetrySlide = async (slideId) => {
    setIsRetrying(true);
    try {
      const res = await fetch(`/api/slides/${slideId}/retry`, {
        method: 'POST'
      });
      if (res.ok) {
        const updated = await res.json();
        setSelectedSlide(updated);
        fetchSlides();
      }
    } catch (e) {
      console.error("Retry error:", e);
    } finally {
      setIsRetrying(false);
    }
  };

  // Patient deletion handlers
  const handleDeletePatientClick = (patient) => {
    setPatientToDelete(patient);
  };

  const handleConfirmDeletePatient = async (patient) => {
    if (!patient) return;
    setIsDeletingPatient(true);
    try {
      const res = await fetch(`/api/slides/${patient.id}`, {
        method: 'DELETE'
      });
      if (res.ok) {
        const remaining = slides.filter(s => s.id !== patient.id);
        setSlides(remaining);
        setPatientToDelete(null);

        // If the deleted patient was the currently selected slide
        if (selectedSlide?.id === patient.id) {
          if (remaining.length > 0) {
            const nextSlide = remaining.find(s => s.status === 'Ready for Review' || s.status === 'Reviewed') || remaining[0];
            setSelectedSlide(nextSlide);
            setActiveHotspot(null);
          } else {
            setSelectedSlide(null);
            setActiveHotspot(null);
            if (isMobile) {
              setMobileView('list');
            }
          }
        }
        fetchSlides();
      } else {
        const err = await res.json();
        alert(err.detail || "Failed to delete patient record.");
      }
    } catch (e) {
      console.error("Error deleting patient:", e);
      alert("An unexpected error occurred while deleting the patient.");
    } finally {
      setIsDeletingPatient(false);
    }
  };

  return (
    <div
      style={{
        height: '100dvh',
        width: '100vw',
        display: 'flex',
        flexDirection: 'column',
        backgroundColor: 'var(--bg)',
        color: 'var(--text)',
        overflow: 'hidden'
      }}
    >
      {/* 1. Universal Top Header */}
      <Header
        health={health}
        user={user}
        onUploadClick={() => setIsUploadOpen(true)}
        onAuditClick={() => setIsAuditOpen(true)}
        onLogout={onLogout}
        onToggleSidebar={() => setTabletSidebarOpen(!tabletSidebarOpen)}
        sidebarOpen={tabletSidebarOpen}
        isTablet={isTablet}
      />

      {/* 2. Short, Expandable Clinical Disclaimer Banner */}
      <DisclaimerBanner />

      {/* 3. Main Body - Responsive by Breakpoint */}

      {/* A. MOBILE VIEW (< 640px) */}
      {isMobile ? (
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', position: 'relative' }}>
          {mobileView === 'list' ? (
            /* Mobile Full-Screen Patient List */
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
              <PatientSidebar
                slides={slides}
                selectedSlide={selectedSlide}
                onSelectSlide={handleSlideSelect}
                searchTerm={searchTerm}
                onSearchChange={setSearchTerm}
                isMobile={true}
                onUploadClick={() => setIsUploadOpen(true)}
                onDeletePatient={handleDeletePatientClick}
              />

              {/* Floating Action Button (FAB) on Mobile */}
              <button
                type="button"
                className="mobile-fab touch-target"
                onClick={() => setIsUploadOpen(true)}
                aria-label="Upload new biopsy slide"
                id="btn-mobile-fab-upload"
              >
                <Plus size={26} />
              </button>
            </div>
          ) : (
            /* Mobile Slide Detail View */
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
              {/* Mobile Sub-Header with Back Button and Patient Info */}
              <div
                style={{
                  height: '46px',
                  backgroundColor: 'var(--panel-card)',
                  borderBottom: '1px solid var(--border)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '0 12px',
                  flexShrink: 0,
                  gap: '8px'
                }}
              >
                <button
                  type="button"
                  onClick={() => setMobileView('list')}
                  className="touch-target"
                  aria-label="Back to patient slides list"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                    background: 'none',
                    border: 'none',
                    color: 'var(--primary)',
                    fontSize: '13px',
                    fontWeight: '600',
                    cursor: 'pointer',
                    padding: '4px'
                  }}
                  id="btn-mobile-back-to-slides"
                >
                  <ArrowLeft size={16} />
                  <span>Slides</span>
                </button>

                <div
                  style={{
                    fontWeight: '600',
                    fontSize: '13px',
                    color: 'var(--text)',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                    maxWidth: '170px'
                  }}
                >
                  {selectedSlide?.patient_name}
                </div>

                <div>
                  {selectedSlide?.risk_level && (
                    <span className={`chip ${selectedSlide.risk_level === 'High' ? 'chip-high' : 'chip-low'}`} style={{ fontSize: '11px', padding: '2px 7px' }}>
                      {selectedSlide.risk_level}
                    </span>
                  )}
                </div>
              </div>

              {/* Mobile Tab Content Viewport */}
              <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', paddingBottom: 'calc(56px + var(--sab))' }}>
                {mobileTab === 'Slide' && (
                  <SideBySideViewer
                    slide={selectedSlide}
                    activeHotspot={activeHotspot}
                    onSelectHotspot={handleHotspotSelect}
                    onRetrySlide={handleRetrySlide}
                    isRetrying={isRetrying}
                    health={health}
                    isMobile={true}
                    mobileViewType="original"
                  />
                )}

                {mobileTab === 'Heatmap' && (
                  <SideBySideViewer
                    slide={selectedSlide}
                    activeHotspot={activeHotspot}
                    onSelectHotspot={handleHotspotSelect}
                    onRetrySlide={handleRetrySlide}
                    isRetrying={isRetrying}
                    health={health}
                    isMobile={true}
                    mobileViewType="heatmap"
                  />
                )}

                {mobileTab === 'Result' && (
                  <ResultPanel
                    slide={selectedSlide}
                    activeHotspot={activeHotspot}
                    onSelectHotspot={handleHotspotSelect}
                    onSaveDecision={handleSaveDecision}
                    isSavingDecision={isSavingDecision}
                    onRetrySlide={handleRetrySlide}
                    isRetrying={isRetrying}
                    isMobile={true}
                    mobileSection="result"
                    onPreviewPDF={(s) => setPdfPreviewSlide(s)}
                    onDeletePatient={handleDeletePatientClick}
                  />
                )}

                {mobileTab === 'Review' && (
                  <ResultPanel
                    slide={selectedSlide}
                    activeHotspot={activeHotspot}
                    onSelectHotspot={handleHotspotSelect}
                    onSaveDecision={handleSaveDecision}
                    isSavingDecision={isSavingDecision}
                    onRetrySlide={handleRetrySlide}
                    isRetrying={isRetrying}
                    isMobile={true}
                    mobileSection="review"
                    onPreviewPDF={(s) => setPdfPreviewSlide(s)}
                    onDeletePatient={handleDeletePatientClick}
                  />
                )}
              </div>

              {/* Mobile Bottom Navigation Bar: Slide | Heatmap | Result | Review */}
              <nav className="mobile-bottom-tabs" aria-label="Slide detail navigation">
                <button
                  type="button"
                  className={`mobile-tab-btn ${mobileTab === 'Slide' ? 'active' : ''}`}
                  onClick={() => setMobileTab('Slide')}
                  id="tab-mobile-slide"
                >
                  <Layers size={18} />
                  <span>Slide</span>
                </button>

                <button
                  type="button"
                  className={`mobile-tab-btn ${mobileTab === 'Heatmap' ? 'active' : ''}`}
                  onClick={() => setMobileTab('Heatmap')}
                  id="tab-mobile-heatmap"
                >
                  <Activity size={18} />
                  <span>Heatmap</span>
                </button>

                <button
                  type="button"
                  className={`mobile-tab-btn ${mobileTab === 'Result' ? 'active' : ''}`}
                  onClick={() => setMobileTab('Result')}
                  id="tab-mobile-result"
                >
                  <CheckCircle2 size={18} />
                  <span>Result</span>
                </button>

                <button
                  type="button"
                  className={`mobile-tab-btn ${mobileTab === 'Review' ? 'active' : ''}`}
                  onClick={() => setMobileTab('Review')}
                  id="tab-mobile-review"
                >
                  <FileText size={18} />
                  <span>Review</span>
                </button>
              </nav>
            </div>
          )}
        </div>
      ) : (
        /* B. TABLET (640-1024px) & DESKTOP (> 1024px) */
        <div style={{ flex: 1, display: 'flex', overflow: 'hidden', position: 'relative' }}>
          {/* Patient Slides Sidebar (Desktop static column / Tablet collapsible modal drawer) */}
          <PatientSidebar
            slides={slides}
            selectedSlide={selectedSlide}
            onSelectSlide={handleSlideSelect}
            searchTerm={searchTerm}
            onSearchChange={setSearchTerm}
            isTablet={isTablet}
            isOpen={tabletSidebarOpen}
            onClose={() => setTabletSidebarOpen(false)}
            onUploadClick={() => setIsUploadOpen(true)}
            onDeletePatient={handleDeletePatientClick}
          />

          {/* Center: Synced Side-by-Side Biopsy & Heatmap Viewer */}
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', position: 'relative', overflow: 'hidden' }}>
            {/* Tablet Toolbar Extender: Buttons for Slides drawer & Results slide-over */}
            {isTablet && (
              <div
                style={{
                  height: '40px',
                  backgroundColor: 'var(--panel)',
                  borderBottom: '1px solid var(--border)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '0 12px'
                }}
              >
                <button
                  type="button"
                  onClick={() => setTabletSidebarOpen(true)}
                  className="btn-secondary btn-sm"
                  id="btn-tablet-open-slides"
                >
                  <span>Patient Slides ({slides.length})</span>
                </button>

                <div style={{ fontSize: '12px', fontWeight: '600', color: 'var(--text)' }}>
                  {selectedSlide ? `${selectedSlide.patient_name} (${selectedSlide.patient_id})` : 'Select a slide'}
                </div>

                <button
                  type="button"
                  onClick={() => setTabletResultsOpen(true)}
                  className="btn-primary btn-sm"
                  id="btn-tablet-open-results"
                >
                  <SlidersHorizontal size={13} />
                  <span>Results & Review</span>
                </button>
              </div>
            )}

            <SideBySideViewer
              slide={selectedSlide}
              activeHotspot={activeHotspot}
              onSelectHotspot={handleHotspotSelect}
              onRetrySlide={handleRetrySlide}
              isRetrying={isRetrying}
              health={health}
              isMobile={false}
            />
          </div>

          {/* Right Panel: AI Results & Doctor's Review (Desktop static column / Tablet slide-over) */}
          {(isDesktop || (isTablet && tabletResultsOpen)) && (
            <ResultPanel
              slide={selectedSlide}
              activeHotspot={activeHotspot}
              onSelectHotspot={handleHotspotSelect}
              onSaveDecision={handleSaveDecision}
              isSavingDecision={isSavingDecision}
              onRetrySlide={handleRetrySlide}
              isRetrying={isRetrying}
              isMobile={false}
              isTabletSlideOver={isTablet}
              onCloseSlideOver={() => setTabletResultsOpen(false)}
              onPreviewPDF={(s) => setPdfPreviewSlide(s)}
              onDeletePatient={handleDeletePatientClick}
            />
          )}
        </div>
      )}

      {/* Modals */}
      <UploadModal
        isOpen={isUploadOpen}
        onClose={() => setIsUploadOpen(false)}
        onUploadSuccess={handleUploadSuccess}
      />

      <AuditModal
        isOpen={isAuditOpen}
        onClose={() => setIsAuditOpen(false)}
      />

      <PdfPreviewModal
        isOpen={Boolean(pdfPreviewSlide)}
        slide={pdfPreviewSlide}
        onClose={() => setPdfPreviewSlide(null)}
      />

      {/* Delete Patient Confirmation Modal */}
      <DeletePatientModal
        isOpen={Boolean(patientToDelete)}
        patient={patientToDelete}
        onClose={() => !isDeletingPatient && setPatientToDelete(null)}
        onConfirmDelete={handleConfirmDeletePatient}
        isDeleting={isDeletingPatient}
      />
    </div>
  );
}
