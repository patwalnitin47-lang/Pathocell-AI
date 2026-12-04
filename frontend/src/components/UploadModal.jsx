import React, { useState, useEffect } from 'react';
import { X, Upload, FileUp, AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';

export default function UploadModal({ isOpen, onClose, onUploadSuccess }) {
  const [file, setFile] = useState(null);
  const [patientName, setPatientName] = useState('');
  const [patientId, setPatientId] = useState('');
  const [age, setAge] = useState('');
  const [sex, setSex] = useState('Female');
  const [analysisMode, setAnalysisMode] = useState('Fast preview');
  
  const [isUploading, setIsUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);

  // Close on Escape key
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

  const allowedExtensions = ['.svs', '.tif', '.tiff', '.ndpi', '.mrxs', '.dcm', '.png', '.jpg', '.jpeg', '.webp'];

  const handleFileChange = (e) => {
    setErrorMsg(null);
    const selected = e.target.files[0];
    if (!selected) return;

    const ext = selected.name.substring(selected.name.lastIndexOf('.')).toLowerCase();
    if (!allowedExtensions.includes(ext)) {
      setErrorMsg(`Unsupported file format '${ext}'. Please upload a biopsy Whole Slide Image (.svs, .tif/.tiff, .ndpi, .mrxs, DICOM) or standard pathology image (.png, .jpg, .webp).`);
      setFile(null);
      return;
    }
    setFile(selected);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!file) {
      setErrorMsg('Please select a biopsy Whole Slide Image to upload.');
      return;
    }

    setIsUploading(true);
    setErrorMsg(null);

    const formData = new FormData();
    formData.append('file', file);
    formData.append('patient_name', patientName.trim() || 'Unnamed Patient');
    if (patientId.trim()) formData.append('patient_id', patientId.trim());
    if (age) formData.append('age', age);
    if (sex) formData.append('sex', sex);
    formData.append('analysis_mode', analysisMode);

    try {
      const response = await fetch('/api/slides', {
        method: 'POST',
        body: formData
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.detail || 'Upload failed');
      }

      const newSlide = await response.json();
      setIsUploading(false);
      onUploadSuccess(newSlide);
      onClose();
    } catch (err) {
      setIsUploading(false);
      setErrorMsg(err.message || 'An error occurred while uploading slide.');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Upload Biopsy Slide"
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
          width: '520px',
          maxWidth: '96vw',
          maxHeight: '90vh',
          border: '1px solid var(--border)',
          boxShadow: 'var(--shadow-lg)',
          overflowY: 'auto',
          display: 'flex',
          flexDirection: 'column'
        }}
      >
        {/* Modal Header */}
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
          <div>
            <h2 style={{ fontSize: '16px', fontWeight: '700', color: 'var(--text)' }}>
              Upload Biopsy Slide
            </h2>
            <p style={{ fontSize: '12px', color: 'var(--muted)' }}>
              Ingest real WSI slide for Multiple Instance Learning triage
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="touch-target"
            aria-label="Close upload modal"
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--muted)', padding: '6px' }}
            id="btn-close-upload-modal"
          >
            <X size={20} />
          </button>
        </div>

        {/* Modal Body */}
        <form onSubmit={handleSubmit} style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {errorMsg && (
            <div
              style={{
                backgroundColor: 'var(--danger-bg)',
                border: '1px solid var(--danger-border)',
                color: 'var(--danger-text)',
                borderRadius: 'var(--radius-md)',
                padding: '10px 12px',
                fontSize: '12px',
                display: 'flex',
                gap: '8px'
              }}
            >
              <AlertCircle size={16} style={{ flexShrink: 0 }} />
              <div>{errorMsg}</div>
            </div>
          )}

          {/* File Picker Zone */}
          <label
            htmlFor="wsi-file-input"
            style={{
              border: '2px dashed var(--border)',
              borderRadius: 'var(--radius-md)',
              padding: '24px 16px',
              textAlign: 'center',
              backgroundColor: 'var(--panel)',
              cursor: 'pointer',
              display: 'block'
            }}
          >
            <input
              id="wsi-file-input"
              type="file"
              onChange={handleFileChange}
              accept=".svs,.tif,.tiff,.ndpi,.mrxs,.dcm,.png,.jpg,.jpeg,.webp"
              style={{ display: 'none' }}
            />
            {file ? (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
                <CheckCircle2 size={32} style={{ color: 'var(--primary)' }} />
                <div style={{ fontWeight: '600', fontSize: '14px', color: 'var(--text)' }}>{file.name}</div>
                <div style={{ fontSize: '12px', color: 'var(--muted)' }}>
                  {(file.size / (1024 * 1024)).toFixed(2)} MB • Ready to analyze
                </div>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
                <FileUp size={32} style={{ color: 'var(--muted)' }} />
                <div style={{ fontWeight: '600', fontSize: '14px', color: 'var(--text)' }}>
                  Choose a biopsy slide or drag & drop here
                </div>
                <div style={{ fontSize: '12px', color: 'var(--muted)' }}>
                  Supports .svs, .tif/.tiff, .ndpi, .mrxs, DICOM WSI, PNG, JPG
                </div>
              </div>
            )}
          </label>

          {/* Patient Details Inputs */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
            <div>
              <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--text)', display: 'block', marginBottom: '4px' }}>
                Patient Name
              </label>
              <input
                type="text"
                className="input-field"
                placeholder="e.g. Ramesh Patel"
                value={patientName}
                onChange={(e) => setPatientName(e.target.value)}
                id="input-patient-name"
              />
            </div>

            <div>
              <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--text)', display: 'block', marginBottom: '4px' }}>
                Patient ID
              </label>
              <input
                type="text"
                className="input-field"
                placeholder="e.g. PAT-2026-99"
                value={patientId}
                onChange={(e) => setPatientId(e.target.value)}
                id="input-patient-id"
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '12px' }}>
            <div>
              <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--text)', display: 'block', marginBottom: '4px' }}>
                Age
              </label>
              <input
                type="number"
                className="input-field"
                placeholder="Years"
                value={age}
                onChange={(e) => setAge(e.target.value)}
                min="1"
                max="120"
                id="input-patient-age"
              />
            </div>

            <div>
              <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--text)', display: 'block', marginBottom: '4px' }}>
                Sex
              </label>
              <select
                className="input-field"
                value={sex}
                onChange={(e) => setSex(e.target.value)}
                id="select-patient-sex"
              >
                <option value="Female">Female</option>
                <option value="Male">Male</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div>
              <label style={{ fontSize: '12px', fontWeight: '600', color: 'var(--text)', display: 'block', marginBottom: '4px' }}>
                Analysis Mode
              </label>
              <select
                className="input-field"
                value={analysisMode}
                onChange={(e) => setAnalysisMode(e.target.value)}
                id="select-analysis-mode"
              >
                <option value="Fast preview">Fast preview (500 tiles)</option>
                <option value="Full analysis">Full analysis (All tiles)</option>
              </select>
            </div>
          </div>

          {/* Modal Actions */}
          <div style={{ display: 'flex', gap: '10px', marginTop: '12px' }}>
            <button
              type="button"
              onClick={onClose}
              className="btn-secondary touch-target"
              style={{ flex: 1 }}
              disabled={isUploading}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn-primary touch-target"
              style={{ flex: 2 }}
              disabled={isUploading || !file}
              id="btn-submit-upload"
            >
              {isUploading ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  <span>Processing Slide...</span>
                </>
              ) : (
                <>
                  <Upload size={16} />
                  <span>Start AI Analysis</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
