import React, { useState, useRef, useEffect, useCallback } from 'react';
import { ZoomIn, ZoomOut, RotateCcw, Eye, Layers, Crosshair, HelpCircle, Columns, Maximize2, AlertTriangle, RefreshCw, Loader2, Sliders, X } from 'lucide-react';
import { getDatasetSourceLinks, formatTileProofMeta } from '../utils/datasetSources';

export default function SideBySideViewer({
  slide,
  activeHotspot,
  onSelectHotspot,
  onRetrySlide,
  isRetrying,
  health,
  isMobile = false,
  mobileViewType = 'side-by-side' // 'original' | 'heatmap' | 'side-by-side'
}) {
  // View mode: 'side-by-side' | 'original' | 'heatmap'
  const [viewMode, setViewMode] = useState(isMobile ? (mobileViewType || 'original') : 'side-by-side');
  const [heatmapOpacity, setHeatmapOpacity] = useState(0.65);
  const [isOpacitySheetOpen, setIsOpacitySheetOpen] = useState(false);
  
  // Synced pan & zoom state
  const [zoom, setZoom] = useState(1.0);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef({ x: 0, y: 0, panX: 0, panY: 0 });

  // Touch gesture state (pinch-to-zoom & drag-to-pan)
  const touchStartRef = useRef({
    distance: 0,
    startZoom: 1.0,
    panX: 0,
    panY: 0,
    touch1: { x: 0, y: 0 },
    touch2: { x: 0, y: 0 },
    isPinching: false
  });

  // Image loading / error states
  const [isThumbLoading, setIsThumbLoading] = useState(true);
  const [thumbError, setThumbError] = useState(false);
  const [isHeatmapLoading, setIsHeatmapLoading] = useState(false);
  const [heatmapError, setHeatmapError] = useState(false);

  const containerRef = useRef(null);

  // Sync viewMode if mobileViewType prop changes
  useEffect(() => {
    if (isMobile && mobileViewType) {
      setViewMode(mobileViewType);
    }
  }, [isMobile, mobileViewType]);

  // Reset viewport & image states when slide changes
  useEffect(() => {
    setZoom(1.0);
    setPan({ x: 0, y: 0 });
    setIsThumbLoading(true);
    setThumbError(false);
    setIsHeatmapLoading(true);
    setHeatmapError(false);
  }, [slide?.id]);

  // Center on active hotspot when clicked
  useEffect(() => {
    if (activeHotspot && containerRef.current) {
      const targetZoom = 2.4;
      const targetX = -(activeHotspot.cx_pct - 50) * 8;
      const targetY = -(activeHotspot.cy_pct - 50) * 8;
      setZoom(targetZoom);
      setPan({ x: targetX, y: targetY });
    }
  }, [activeHotspot]);

  // Mouse drag handlers for synchronized panning
  const handleMouseDown = (e) => {
    if (thumbError) return;
    setIsDragging(true);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      panX: pan.x,
      panY: pan.y
    };
  };

  const handleMouseMove = useCallback((e) => {
    if (!isDragging) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    setPan({
      x: dragStartRef.current.panX + dx,
      y: dragStartRef.current.panY + dy
    });
  }, [isDragging]);

  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
  }, []);

  const handleWheel = (e) => {
    if (thumbError) return;
    e.preventDefault();
    const zoomFactor = e.deltaY < 0 ? 1.15 : 0.87;
    setZoom((prevZoom) => {
      return Math.min(Math.max(prevZoom * zoomFactor, 0.8), 8.0);
    });
  };

  // Touch handlers for mobile pinch-to-zoom and drag-to-pan
  const handleTouchStart = (e) => {
    if (thumbError) return;
    if (e.touches.length === 1) {
      // Single finger drag to pan
      const touch = e.touches[0];
      touchStartRef.current.isPinching = false;
      touchStartRef.current.touch1 = { x: touch.clientX, y: touch.clientY };
      touchStartRef.current.panX = pan.x;
      touchStartRef.current.panY = pan.y;
    } else if (e.touches.length >= 2) {
      // Two finger pinch to zoom
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      const dist = Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY);
      touchStartRef.current.isPinching = true;
      touchStartRef.current.distance = dist;
      touchStartRef.current.startZoom = zoom;
      touchStartRef.current.panX = pan.x;
      touchStartRef.current.panY = pan.y;
    }
  };

  const handleTouchMove = (e) => {
    if (thumbError) return;
    if (e.touches.length === 1 && !touchStartRef.current.isPinching) {
      const touch = e.touches[0];
      const dx = touch.clientX - touchStartRef.current.touch1.x;
      const dy = touch.clientY - touchStartRef.current.touch1.y;
      setPan({
        x: touchStartRef.current.panX + dx,
        y: touchStartRef.current.panY + dy
      });
    } else if (e.touches.length >= 2) {
      e.preventDefault(); // Prevent page zoom
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      const dist = Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY);
      if (touchStartRef.current.distance > 0) {
        const factor = dist / touchStartRef.current.distance;
        const newZoom = Math.min(Math.max(touchStartRef.current.startZoom * factor, 0.8), 8.0);
        setZoom(newZoom);
      }
    }
  };

  const handleTouchEnd = (e) => {
    if (e.touches.length === 0) {
      touchStartRef.current.isPinching = false;
    } else if (e.touches.length === 1) {
      const touch = e.touches[0];
      touchStartRef.current.touch1 = { x: touch.clientX, y: touch.clientY };
      touchStartRef.current.panX = pan.x;
      touchStartRef.current.panY = pan.y;
      touchStartRef.current.isPinching = false;
    }
  };

  const resetView = () => {
    setZoom(1.0);
    setPan({ x: 0, y: 0 });
  };

  const zoomIn = () => setZoom((z) => Math.min(z * 1.25, 8.0));
  const zoomOut = () => setZoom((z) => Math.max(z * 0.8, 0.8));

  if (!slide) {
    return (
      <div
        style={{
          flex: 1,
          backgroundColor: 'var(--viewer-bg)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'var(--muted)',
          fontSize: '14px',
          padding: '24px',
          textAlign: 'center'
        }}
        id="viewer-empty-state"
      >
        Select a patient slide to inspect histology and attention heatmaps.
      </div>
    );
  }

  const thumbUrl = `/api/slides/${slide.id}/thumbnail?t=${slide.updated_at || ''}`;
  const heatmapUrl = `/api/slides/${slide.id}/heatmap?t=${slide.updated_at || ''}`;

  const isAnalysed = slide.status === 'Ready for Review' || slide.status === 'Reviewed';
  const isFailed = slide.status === 'Failed';
  const isAnalysing = slide.status === 'Analysing';
  const isWaiting = slide.status === 'Waiting';
  const isModelMissing = health && health.model_loaded === false;
  const isBenign = isAnalysed && (slide.risk_level === 'Low' || slide.predicted_class_code === 'NORMAL_BENIGN');

  const hotspots = isAnalysed ? (slide.hotspots || []) : [];

  return (
    <div 
      ref={containerRef}
      style={{
        flex: 1,
        height: '100%',
        minHeight: 0,
        display: 'flex',
        flexDirection: 'column',
        backgroundColor: 'var(--viewer-bg)',
        overflow: 'hidden',
        position: 'relative',
        touchAction: 'none'
      }}
    >
      {/* Viewer Toolbar */}
      <div
        style={{
          minHeight: '48px',
          backgroundColor: 'var(--panel-card)',
          borderBottom: '1px solid var(--border)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '4px 12px',
          zIndex: 20,
          gap: '8px',
          flexWrap: 'wrap'
        }}
      >
        {/* View Mode Toggle Buttons */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
          <div
            style={{
              display: 'inline-flex',
              backgroundColor: 'var(--panel)',
              border: '1px solid var(--border)',
              borderRadius: 'var(--radius-md)',
              padding: '2px'
            }}
          >
            {/* Desktop & Tablet: Side by side option */}
            {!isMobile && (
              <button
                type="button"
                onClick={() => setViewMode('side-by-side')}
                style={{
                  backgroundColor: viewMode === 'side-by-side' ? 'var(--panel-card)' : 'transparent',
                  border: 'none',
                  borderRadius: 'var(--radius-sm)',
                  padding: '5px 10px',
                  fontSize: '12px',
                  fontWeight: viewMode === 'side-by-side' ? '600' : '400',
                  color: viewMode === 'side-by-side' ? 'var(--primary)' : 'var(--muted)',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  boxShadow: viewMode === 'side-by-side' ? 'var(--shadow-sm)' : 'none'
                }}
                id="btn-view-side-by-side"
              >
                <Columns size={13} />
                <span>Side by Side</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setViewMode('original')}
              style={{
                backgroundColor: viewMode === 'original' ? 'var(--panel-card)' : 'transparent',
                border: 'none',
                borderRadius: 'var(--radius-sm)',
                padding: '5px 10px',
                fontSize: '12px',
                fontWeight: viewMode === 'original' ? '600' : '400',
                color: viewMode === 'original' ? 'var(--primary)' : 'var(--muted)',
                cursor: 'pointer',
                boxShadow: viewMode === 'original' ? 'var(--shadow-sm)' : 'none'
              }}
              id="btn-view-original"
            >
              Original
            </button>

            <button
              type="button"
              onClick={() => setViewMode('heatmap')}
              style={{
                backgroundColor: viewMode === 'heatmap' ? 'var(--panel-card)' : 'transparent',
                border: 'none',
                borderRadius: 'var(--radius-sm)',
                padding: '5px 10px',
                fontSize: '12px',
                fontWeight: viewMode === 'heatmap' ? '600' : '400',
                color: viewMode === 'heatmap' ? 'var(--primary)' : 'var(--muted)',
                cursor: 'pointer',
                boxShadow: viewMode === 'heatmap' ? 'var(--shadow-sm)' : 'none'
              }}
              id="btn-view-heatmap"
            >
              Heatmap
            </button>

            {/* Mobile Stacked Option */}
            {isMobile && (
              <button
                type="button"
                onClick={() => setViewMode('side-by-side')}
                style={{
                  backgroundColor: viewMode === 'side-by-side' ? 'var(--panel-card)' : 'transparent',
                  border: 'none',
                  borderRadius: 'var(--radius-sm)',
                  padding: '5px 10px',
                  fontSize: '12px',
                  fontWeight: viewMode === 'side-by-side' ? '600' : '400',
                  color: viewMode === 'side-by-side' ? 'var(--primary)' : 'var(--muted)',
                  cursor: 'pointer',
                  boxShadow: viewMode === 'side-by-side' ? 'var(--shadow-sm)' : 'none'
                }}
                id="btn-view-stacked-mobile"
              >
                Stack
              </button>
            )}
          </div>

          {/* Quick jump to hotspots if analysed */}
          {isAnalysed && hotspots.length > 0 && !isMobile && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px', marginLeft: '8px' }}>
              <span style={{ fontSize: '11px', color: 'var(--muted)', fontWeight: '600', textTransform: 'uppercase' }}>
                Areas:
              </span>
              {hotspots.map((hs) => (
                <button
                  key={hs.rank}
                  type="button"
                  onClick={() => onSelectHotspot(hs)}
                  style={{
                    backgroundColor: activeHotspot?.rank === hs.rank ? 'var(--primary)' : 'var(--panel-card)',
                    color: activeHotspot?.rank === hs.rank ? 'var(--text-inverse)' : 'var(--text)',
                    border: `1px solid ${activeHotspot?.rank === hs.rank ? 'var(--primary)' : 'var(--border)'}`,
                    borderRadius: 'var(--radius-sm)',
                    padding: '3px 7px',
                    fontSize: '11px',
                    fontWeight: '600',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px'
                  }}
                  title={hs.tooltip}
                  id={`btn-jump-area-${hs.rank}`}
                >
                  <span>#{hs.rank}</span>
                  <span style={{ fontSize: '10px', opacity: 0.85 }}>({Math.round(hs.relative_focus_pct)}%)</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Zoom controls & Opacity slider */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {isAnalysed && (viewMode === 'side-by-side' || viewMode === 'heatmap') && (
            <>
              {/* Desktop Slider */}
              <div className="desktop-opacity-control" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Layers size={14} style={{ color: 'var(--muted)' }} />
                <label htmlFor="heatmap-opacity" style={{ fontSize: '12px', color: 'var(--muted)', whiteSpace: 'nowrap' }}>
                  Opacity:
                </label>
                <input
                  id="heatmap-opacity"
                  type="range"
                  min="0.1"
                  max="1.0"
                  step="0.05"
                  value={heatmapOpacity}
                  onChange={(e) => setHeatmapOpacity(parseFloat(e.target.value))}
                  style={{ width: '70px', accentColor: 'var(--primary)', cursor: 'pointer' }}
                />
                <span style={{ fontSize: '11px', color: 'var(--text)', width: '28px' }}>
                  {Math.round(heatmapOpacity * 100)}%
                </span>
              </div>

              {/* Mobile Opacity Popover/Sheet Toggle Button (min 44x44px touch target) */}
              <button
                type="button"
                className="mobile-opacity-btn touch-target"
                onClick={() => setIsOpacitySheetOpen(true)}
                aria-label="Adjust Heatmap Opacity"
                style={{
                  display: 'none',
                  width: '40px',
                  height: '40px',
                  borderRadius: 'var(--radius-md)',
                  backgroundColor: 'var(--panel)',
                  border: '1px solid var(--border)',
                  color: 'var(--text)',
                  cursor: 'pointer'
                }}
                id="btn-mobile-opacity-toggle"
              >
                <Sliders size={16} />
              </button>
            </>
          )}

          {/* Zoom controls (min 40-44px on mobile) */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px', borderLeft: '1px solid var(--border)', paddingLeft: '8px' }}>
            <button
              type="button"
              onClick={zoomIn}
              className="btn-secondary touch-target"
              title="Zoom in"
              aria-label="Zoom in"
              style={{ padding: '6px 10px', minHeight: '36px', minWidth: '36px' }}
              id="btn-zoom-in"
            >
              <ZoomIn size={15} />
            </button>
            <span style={{ fontSize: '12px', minWidth: '38px', textAlign: 'center', fontWeight: '500', color: 'var(--text)' }}>
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={zoomOut}
              className="btn-secondary touch-target"
              title="Zoom out"
              aria-label="Zoom out"
              style={{ padding: '6px 10px', minHeight: '36px', minWidth: '36px' }}
              id="btn-zoom-out"
            >
              <ZoomOut size={15} />
            </button>
            <button
              type="button"
              onClick={resetView}
              className="btn-secondary touch-target"
              title="Reset view"
              aria-label="Reset viewport"
              style={{ padding: '6px 10px', minHeight: '36px', minWidth: '36px' }}
              id="btn-zoom-reset"
            >
              <RotateCcw size={15} />
            </button>
          </div>
        </div>
      </div>

      {/* Main Viewport Grid (Neutral background, side-by-side or stacked) */}
      <div 
        style={{
          flex: 1,
          display: 'grid',
          gridTemplateColumns: viewMode === 'side-by-side' && !isMobile ? '1fr 1fr' : '1fr',
          gridTemplateRows: viewMode === 'side-by-side' && isMobile ? '1fr 1fr' : '1fr',
          gap: '1px',
          backgroundColor: 'var(--border)',
          overflow: 'hidden',
          cursor: isDragging ? 'grabbing' : 'grab',
          position: 'relative'
        }}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onWheel={handleWheel}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        {/* Left / Top Panel: Original Slide */}
        {(viewMode === 'side-by-side' || viewMode === 'original') && (
          <div
            className="viewer-wrapper"
            style={{
              position: 'relative',
              overflow: 'hidden',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '100%',
              height: '100%'
            }}
          >
            {/* Header label */}
            <div
              style={{
                position: 'absolute',
                top: '12px',
                left: '12px',
                zIndex: 10,
                backgroundColor: 'var(--glass-card)',
                border: '1px solid var(--border)',
                borderRadius: 'var(--radius-sm)',
                padding: '4px 10px',
                fontSize: '12px',
                fontWeight: '600',
                color: 'var(--text)',
                boxShadow: 'var(--shadow-sm)'
              }}
            >
              Original Biopsy Slide
            </div>

            {/* Error state */}
            {thumbError ? (
              <div
                style={{
                  textAlign: 'center',
                  padding: '24px',
                  maxWidth: '380px',
                  backgroundColor: 'var(--panel-card)',
                  borderRadius: 'var(--radius-lg)',
                  border: '1px solid var(--danger-border)',
                  boxShadow: 'var(--shadow-sm)',
                  margin: '16px'
                }}
              >
                <AlertTriangle size={32} style={{ color: 'var(--danger)', margin: '0 auto 10px' }} />
                <div style={{ fontSize: '14px', fontWeight: '700', color: 'var(--danger-text)', marginBottom: '6px' }}>
                  Could not open this slide
                </div>
                <div style={{ fontSize: '12px', color: 'var(--muted)', marginBottom: '14px' }}>
                  {slide.error_message || "The slide format could not be decoded or file is inaccessible."}
                </div>
                {onRetrySlide && (
                  <button
                    type="button"
                    onClick={() => onRetrySlide(slide.id)}
                    className="btn-primary btn-sm"
                    disabled={isRetrying}
                  >
                    <RefreshCw size={13} className={isRetrying ? 'animate-spin' : ''} />
                    <span>{isRetrying ? 'Retrying...' : 'Retry Opening'}</span>
                  </button>
                )}
              </div>
            ) : (
              /* Transform Canvas */
              <div
                style={{
                  width: '85%',
                  height: '85%',
                  position: 'relative',
                  transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                  transformOrigin: 'center center',
                  transition: isDragging ? 'none' : 'transform 80ms ease-out',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                {/* Loading skeleton */}
                {isThumbLoading && (
                  <div
                    style={{
                      position: 'absolute',
                      inset: 0,
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '8px',
                      color: 'var(--muted)',
                      fontSize: '13px',
                      backgroundColor: 'var(--glass-card)',
                      borderRadius: 'var(--radius-sm)',
                      zIndex: 5
                    }}
                  >
                    <Loader2 size={24} className="animate-spin" style={{ color: 'var(--primary)' }} />
                    <span>Preparing slide...</span>
                  </div>
                )}

                {/* Slide Viewport Frame: Locks coordinate system & bounds directly to the histology image */}
                <div
                  className="slide-viewport-frame"
                  style={{
                    position: 'relative',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    maxWidth: '100%',
                    maxHeight: '100%',
                    aspectRatio: (slide?.slide_width && slide?.slide_height) ? `${slide.slide_width} / ${slide.slide_height}` : undefined,
                    boxShadow: 'var(--shadow-md)',
                    borderRadius: 'var(--radius-sm)',
                    lineHeight: 0
                  }}
                >
                  {/* Histology image (No tint, neutral) */}
                  <img
                    src={thumbUrl}
                    alt="Original biopsy slide histology"
                    onLoad={() => setIsThumbLoading(false)}
                    onError={() => {
                      setIsThumbLoading(false);
                      setThumbError(true);
                    }}
                    style={{
                      maxWidth: '100%',
                      maxHeight: '100%',
                      width: 'auto',
                      height: 'auto',
                      objectFit: 'contain',
                      borderRadius: 'var(--radius-sm)',
                      userSelect: 'none',
                      pointerEvents: 'none',
                      display: 'block',
                      opacity: isThumbLoading ? 0 : 1
                    }}
                  />

                  {/* Highlighted Area Regions & Hotspot pins on original slide */}
                  {!isThumbLoading && hotspots.map((hs) => {
                    const isSelected = activeHotspot?.rank === hs.rank;
                    const boxColor = isSelected ? 'var(--primary)' : (isBenign ? 'var(--success)' : 'rgba(8, 145, 178, 0.85)');
                    return (
                      <React.Fragment key={`orig-hs-${hs.rank}`}>
                        <div
                          onClick={(e) => { e.stopPropagation(); onSelectHotspot(hs); }}
                          style={{
                            position: 'absolute',
                            left: `${hs.x_pct}%`,
                            top: `${hs.y_pct}%`,
                            width: `${hs.width_pct}%`,
                            height: `${hs.height_pct}%`,
                            border: isSelected ? `2.5px solid ${boxColor}` : `1.5px dashed ${boxColor}`,
                            backgroundColor: isSelected ? 'rgba(8, 145, 178, 0.12)' : 'transparent',
                            borderRadius: '2px',
                            cursor: 'pointer',
                            zIndex: isSelected ? 14 : 12,
                            boxSizing: 'border-box'
                          }}
                          title={`Area ${hs.rank}: ${hs.source || hs.tooltip}`}
                          id={`box-orig-area-${hs.rank}`}
                        />
                        <div
                          onClick={(e) => { e.stopPropagation(); onSelectHotspot(hs); }}
                          style={{
                            position: 'absolute',
                            left: `${hs.cx_pct}%`,
                            top: `${hs.cy_pct}%`,
                            transform: 'translate(-50%, -50%)',
                            width: isSelected ? '28px' : '22px',
                            height: isSelected ? '28px' : '22px',
                            borderRadius: '50%',
                            backgroundColor: isSelected ? 'var(--primary)' : 'rgba(8, 145, 178, 0.88)',
                            color: 'var(--text-inverse)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: isSelected ? '13px' : '11px',
                            fontWeight: '700',
                            border: '2px solid var(--text-inverse)',
                            boxShadow: '0 2px 6px rgba(0,0,0,0.3)',
                            cursor: 'pointer',
                            zIndex: 15
                          }}
                          title={`Area ${hs.rank}: ${hs.tooltip}${hs.source ? ' | Source: ' + hs.source : ''}`}
                          id={`pin-orig-area-${hs.rank}`}
                        >
                          {hs.rank}
                        </div>
                      </React.Fragment>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Right / Bottom Panel: AI Heatmap */}
        {(viewMode === 'side-by-side' || viewMode === 'heatmap') && (
          <div
            className="viewer-wrapper"
            style={{
              position: 'relative',
              overflow: 'hidden',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '100%',
              height: '100%'
            }}
          >
            {/* Header label */}
            <div
              style={{
                position: 'absolute',
                top: '12px',
                left: '12px',
                zIndex: 10,
                backgroundColor: 'var(--glass-card)',
                border: '1px solid var(--border)',
                borderRadius: 'var(--radius-sm)',
                padding: '4px 10px',
                fontSize: '12px',
                fontWeight: '600',
                color: 'var(--primary)',
                boxShadow: 'var(--shadow-sm)'
              }}
            >
              AI Attention Heatmap & Hotspots
            </div>

            {/* Transform Canvas */}
            <div
              style={{
                width: '85%',
                height: '85%',
                position: 'relative',
                transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                transformOrigin: 'center center',
                transition: isDragging ? 'none' : 'transform 80ms ease-out',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              {/* Slide Viewport Frame: Locks coordinate system & bounds directly to the histology image */}
              {!thumbError && (
                <div
                  className="slide-viewport-frame"
                  style={{
                    position: 'relative',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    maxWidth: '100%',
                    maxHeight: '100%',
                    aspectRatio: (slide?.slide_width && slide?.slide_height) ? `${slide.slide_width} / ${slide.slide_height}` : undefined,
                    boxShadow: 'var(--shadow-md)',
                    borderRadius: 'var(--radius-sm)',
                    lineHeight: 0
                  }}
                >
                  {/* Underlying Slide Tissue */}
                  <img
                    src={thumbUrl}
                    alt="Underlying biopsy histology"
                    style={{
                      maxWidth: '100%',
                      maxHeight: '100%',
                      width: 'auto',
                      height: 'auto',
                      objectFit: 'contain',
                      borderRadius: 'var(--radius-sm)',
                      userSelect: 'none',
                      pointerEvents: 'none',
                      display: 'block',
                      opacity: isAnalysed ? 1.0 : 0.6
                    }}
                  />

                  {/* Real Heatmap Overlay (Fitted exactly over the histology image) */}
                  {isAnalysed && !heatmapError && (
                    <img
                      src={heatmapUrl}
                      alt="AI attention heatmap focus map"
                      onError={() => setHeatmapError(true)}
                      style={{
                        position: 'absolute',
                        inset: 0,
                        width: '100%',
                        height: '100%',
                        objectFit: 'fill',
                        borderRadius: 'var(--radius-sm)',
                        opacity: heatmapOpacity,
                        mixBlendMode: 'multiply',
                        pointerEvents: 'none',
                        userSelect: 'none'
                      }}
                    />
                  )}

                  {/* Highlighted Area Regions & Hotspot Pins (Area 1, 2, 3) */}
                  {isAnalysed && !heatmapError && hotspots.map((hs) => {
                    const isSelected = activeHotspot?.rank === hs.rank;
                    const pinBg = isBenign ? 'var(--success)' : 'var(--danger)';
                    return (
                      <React.Fragment key={`heat-hs-${hs.rank}`}>
                        <div
                          onClick={(e) => { e.stopPropagation(); onSelectHotspot(hs); }}
                          style={{
                            position: 'absolute',
                            left: `${hs.x_pct}%`,
                            top: `${hs.y_pct}%`,
                            width: `${hs.width_pct}%`,
                            height: `${hs.height_pct}%`,
                            border: isSelected ? `2.5px solid ${pinBg}` : `1.5px dashed ${pinBg}`,
                            backgroundColor: isSelected
                              ? (isBenign ? 'rgba(5, 150, 105, 0.14)' : 'rgba(220, 38, 38, 0.14)')
                              : 'transparent',
                            borderRadius: '2px',
                            cursor: 'pointer',
                            zIndex: isSelected ? 14 : 12,
                            boxSizing: 'border-box'
                          }}
                          title={`Area ${hs.rank}: ${hs.source || hs.tooltip}`}
                          id={`box-heat-area-${hs.rank}`}
                        />
                        <div
                          onClick={(e) => { e.stopPropagation(); onSelectHotspot(hs); }}
                          style={{
                            position: 'absolute',
                            left: `${hs.cx_pct}%`,
                            top: `${hs.cy_pct}%`,
                            transform: 'translate(-50%, -50%)',
                            width: isSelected ? '30px' : '24px',
                            height: isSelected ? '30px' : '24px',
                            borderRadius: '50%',
                            backgroundColor: pinBg,
                            color: 'var(--text-inverse)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: isSelected ? '14px' : '12px',
                            fontWeight: '700',
                            border: '2px solid var(--text-inverse)',
                            boxShadow: isSelected
                              ? (isBenign ? '0 0 0 3px rgba(5, 150, 105, 0.4), 0 2px 8px rgba(0,0,0,0.3)' : '0 0 0 3px rgba(220, 38, 38, 0.4), 0 2px 8px rgba(0,0,0,0.3)')
                              : '0 2px 6px rgba(0,0,0,0.3)',
                            cursor: 'pointer',
                            zIndex: 15
                          }}
                          title={`Area ${hs.rank}: ${hs.tooltip}${hs.source ? ' | Source: ' + hs.source : ''}`}
                          id={`pin-heat-area-${hs.rank}`}
                        >
                          {hs.rank}
                        </div>
                      </React.Fragment>
                    );
                  })}
                </div>
              )}

              {/* Status overlays for Heatmap Panel */}
              {isModelMissing ? (
                <div
                  style={{
                    position: 'absolute',
                    backgroundColor: 'var(--glass-card)',
                    border: '1px solid var(--warning-border)',
                    borderRadius: 'var(--radius-md)',
                    padding: '12px 18px',
                    textAlign: 'center',
                    color: 'var(--warning-text)',
                    boxShadow: 'var(--shadow-md)',
                    zIndex: 12
                  }}
                >
                  <div style={{ fontWeight: '700', fontSize: '13px' }}>No trained model loaded</div>
                  <div style={{ fontSize: '11px', marginTop: '4px' }}>Original slide preview available above.</div>
                </div>
              ) : isFailed ? (
                <div
                  style={{
                    position: 'absolute',
                    backgroundColor: 'var(--glass-card)',
                    border: '1px solid var(--danger-border)',
                    borderRadius: 'var(--radius-md)',
                    padding: '14px 20px',
                    textAlign: 'center',
                    color: 'var(--danger-text)',
                    boxShadow: 'var(--shadow-md)',
                    zIndex: 12
                  }}
                >
                  <div style={{ fontWeight: '700', fontSize: '13px' }}>Heatmap Unavailable</div>
                  <div style={{ fontSize: '11px', color: 'var(--muted)', marginTop: '4px' }}>
                    Analysis failed: {slide.error_message || 'Error processing tiles'}
                  </div>
                  {onRetrySlide && (
                    <button
                      type="button"
                      onClick={() => onRetrySlide(slide.id)}
                      className="btn-primary btn-sm"
                      style={{ marginTop: '10px' }}
                      disabled={isRetrying}
                    >
                      <RefreshCw size={12} className={isRetrying ? 'animate-spin' : ''} />
                      <span>{isRetrying ? 'Retrying...' : 'Retry Analysis'}</span>
                    </button>
                  )}
                </div>
              ) : isAnalysing ? (
                <div
                  style={{
                    position: 'absolute',
                    backgroundColor: 'var(--glass-card)',
                    border: '1px solid var(--border)',
                    borderRadius: 'var(--radius-md)',
                    padding: '14px 20px',
                    textAlign: 'center',
                    color: 'var(--text)',
                    boxShadow: 'var(--shadow-md)',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '8px',
                    zIndex: 12
                  }}
                >
                  <Loader2 size={24} className="animate-spin" style={{ color: 'var(--primary)' }} />
                  <div style={{ fontWeight: '600', fontSize: '13px' }}>
                    Analysing Biopsy Slide... ({slide.progress_percent || 10}%)
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--muted)' }}>
                    Attention heatmap will render automatically when ready.
                  </div>
                </div>
              ) : isWaiting ? (
                <div
                  style={{
                    position: 'absolute',
                    backgroundColor: 'var(--glass-card)',
                    border: '1px solid var(--border)',
                    borderRadius: 'var(--radius-md)',
                    padding: '12px 18px',
                    textAlign: 'center',
                    color: 'var(--muted)',
                    boxShadow: 'var(--shadow-md)',
                    zIndex: 12
                  }}
                >
                  <div style={{ fontWeight: '600', fontSize: '13px' }}>Awaiting Analysis</div>
                  <div style={{ fontSize: '11px', marginTop: '2px' }}>In queue for Multiple Instance Learning triage.</div>
                </div>
              ) : null}
            </div>

            {/* Heatmap Colormap Scale Legend */}
            {isAnalysed && !heatmapError && (
              <div
                style={{
                  position: 'absolute',
                  bottom: '16px',
                  right: '16px',
                  zIndex: 10,
                  backgroundColor: 'var(--glass-card)',
                  border: '1px solid var(--border)',
                  borderRadius: 'var(--radius-md)',
                  padding: '8px 14px',
                  boxShadow: 'var(--shadow-sm)',
                  fontSize: '11px'
                }}
              >
                <div style={{ fontWeight: '600', color: 'var(--text)', marginBottom: '4px' }}>
                  {isBenign ? 'Benign Tissue Focus (No Cancer)' : 'Attention Focus Intensity'}
                </div>
                <div
                  style={{
                    height: '8px',
                    width: '180px',
                    borderRadius: '4px',
                    background: isBenign
                      ? 'linear-gradient(to right, #86EFAC, #22C55E, #15803D)'
                      : 'var(--heatmap-legend-gradient)',
                    marginBottom: '4px'
                  }}
                />
                <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--muted)', fontSize: '10px', gap: '20px' }}>
                  <span>{isBenign ? 'Normal stroma' : 'Low focus'}</span>
                  <span>{isBenign ? 'Benign reference' : 'Peak hotspot'}</span>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Active Hotspot Zoom Explanation Callout */}
        {isAnalysed && activeHotspot && (
          <div
            id="active-hotspot-reason-banner"
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'absolute',
              bottom: '16px',
              left: '16px',
              maxWidth: isMobile ? 'calc(100% - 32px)' : '400px',
              zIndex: 25,
              backgroundColor: 'var(--glass-card)',
              border: '1px solid var(--primary)',
              borderLeft: '4px solid var(--primary)',
              borderRadius: 'var(--radius-md)',
              padding: '9px 12px',
              boxShadow: 'var(--shadow-md)',
              backdropFilter: 'blur(6px)',
              fontSize: '12px',
              lineHeight: 1.38
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', marginBottom: '3px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: '700', color: 'var(--primary)' }}>
                <Crosshair size={13} />
                <span>
                  Zoomed to {activeHotspot.area_label} ({Math.round(activeHotspot.relative_focus_pct || 0)}% Focus)
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  onSelectHotspot(null);
                  resetView();
                }}
                title="Reset zoom and close callout"
                aria-label="Reset zoom"
                style={{
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  color: 'var(--muted)',
                  padding: '2px',
                  display: 'flex',
                  alignItems: 'center'
                }}
                id="btn-close-hotspot-banner"
              >
                <X size={14} />
              </button>
            </div>
            <div style={{ color: 'var(--text)', fontSize: '11.5px', marginBottom: '5px' }}>
              {activeHotspot.tooltip && !activeHotspot.tooltip.startsWith('The AI focused most on this region.')
                ? activeHotspot.tooltip
                : activeHotspot.rank === 1
                  ? 'Primary AI trigger: highest attention region driving this classification.'
                  : 'Margin / contrast region sampled at ≥3-tile spacing for verification.'}
            </div>
            <div
              id="active-hotspot-source-proof"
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
            >
              <span style={{ fontWeight: '700', color: 'var(--text)' }}>Medical Source / Clinical Proof:</span>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                {getDatasetSourceLinks(slide.predicted_class_code).map((lnk) => (
                  <a
                    key={lnk.url}
                    href={lnk.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ color: 'var(--primary)', textDecoration: 'underline', fontWeight: '600' }}
                  >
                    {lnk.label} ↗
                  </a>
                ))}
              </div>
              <span style={{ fontSize: '10px' }}>
                {formatTileProofMeta(activeHotspot)}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Mobile Heatmap Opacity Bottom Sheet */}
      {isOpacitySheetOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Heatmap Opacity Sheet"
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'var(--modal-backdrop)',
            zIndex: 90,
            display: 'flex',
            alignItems: 'flex-end'
          }}
          onClick={() => setIsOpacitySheetOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              backgroundColor: 'var(--panel-card)',
              borderTop: '1px solid var(--border)',
              borderTopLeftRadius: 'var(--radius-lg)',
              borderTopRightRadius: 'var(--radius-lg)',
              padding: '20px 24px calc(24px + var(--sab))',
              boxShadow: 'var(--shadow-lg)'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
              <div style={{ fontWeight: '600', fontSize: '15px', color: 'var(--text)' }}>
                Heatmap Overlay Opacity
              </div>
              <button
                type="button"
                onClick={() => setIsOpacitySheetOpen(false)}
                className="touch-target"
                style={{ background: 'none', border: 'none', color: 'var(--muted)', cursor: 'pointer' }}
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '14px', marginBottom: '10px' }}>
              <input
                type="range"
                min="0.1"
                max="1.0"
                step="0.05"
                value={heatmapOpacity}
                onChange={(e) => setHeatmapOpacity(parseFloat(e.target.value))}
                style={{ flex: 1, height: '8px', accentColor: 'var(--primary)', cursor: 'pointer' }}
                id="mobile-sheet-opacity-slider"
              />
              <span style={{ fontSize: '14px', fontWeight: '700', color: 'var(--primary)', minWidth: '40px' }}>
                {Math.round(heatmapOpacity * 100)}%
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Responsive toolbar styles */}
      <style>{`
        @media (max-width: 640px) {
          .desktop-opacity-control { display: none !important; }
          .mobile-opacity-btn { display: inline-flex !important; }
        }
      `}</style>
    </div>
  );
}
