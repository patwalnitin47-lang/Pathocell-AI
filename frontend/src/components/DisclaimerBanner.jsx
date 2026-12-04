import React, { useState } from 'react';
import { AlertCircle, ChevronDown, ChevronUp } from 'lucide-react';

export default function DisclaimerBanner() {
  const [isExpanded, setIsExpanded] = useState(false);

  return (
    <div
      role="region"
      aria-label="Clinical Disclaimer"
      style={{
        backgroundColor: 'var(--danger-bg)',
        borderBottom: '1px solid var(--danger-border)',
        color: 'var(--danger-text)',
        padding: '6px 16px',
        fontSize: '12px',
        fontWeight: '500',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '8px',
        zIndex: 30,
        position: 'relative'
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0, flex: 1 }}>
        <AlertCircle size={14} style={{ color: 'var(--danger)', flexShrink: 0 }} />
        <div style={{
          minWidth: 0,
          overflow: isExpanded ? 'visible' : 'hidden',
          textOverflow: isExpanded ? 'clip' : 'ellipsis',
          whiteSpace: isExpanded ? 'normal' : 'nowrap',
          lineHeight: 1.4
        }}>
          <strong>Research prototype.</strong> Decision support only. Final diagnosis is made by a licensed pathologist. Not validated for clinical use.
        </div>
      </div>

      <button
        type="button"
        onClick={() => setIsExpanded(!isExpanded)}
        aria-expanded={isExpanded}
        aria-label={isExpanded ? "Collapse disclaimer" : "Expand disclaimer"}
        style={{
          background: 'none',
          border: 'none',
          color: 'var(--danger-text)',
          fontSize: '11px',
          fontWeight: '600',
          cursor: 'pointer',
          display: 'inline-flex',
          alignItems: 'center',
          gap: '3px',
          flexShrink: 0,
          padding: '2px 6px',
          borderRadius: 'var(--radius-sm)'
        }}
      >
        <span>{isExpanded ? 'Less' : 'More'}</span>
        {isExpanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
      </button>
    </div>
  );
}
