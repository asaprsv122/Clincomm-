import React from 'react';
import { createPortal } from 'react-dom';
import { X as XIcon } from 'lucide-react';
import { FONT_STACK, T } from '../adminTheme.js';

export function Modal({ title, onClose, children, wide }) {
  return createPortal(
    <div onClick={onClose}
      style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)',
               zIndex: 100, display: 'flex', alignItems: 'flex-start', justifyContent: 'center',
               padding: '6vh 20px 20px', animation: 'fadeIn 150ms ease-out' }}>
      <div onClick={(e) => e.stopPropagation()}
        style={{ background: T.white, borderRadius: 14,
                 maxWidth: wide ? 640 : 440, width: '100%', maxHeight: '90vh',
                 display: 'flex', flexDirection: 'column',
                 boxShadow: '0 24px 64px rgba(0,0,0,0.2)', overflow: 'hidden' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                      padding: '18px 24px', borderBottom: `1px solid ${T.grayDark}`,
                      flexShrink: 0, background: T.white }}>
          <div className="title" style={{ fontSize: 18 }}>{title}</div>
          <button onClick={onClose} aria-label="Close"
            style={{ background: 'transparent', border: 'none', cursor: 'pointer',
                     color: T.inkMuted, padding: 4, lineHeight: 0 }}>
            <XIcon size={18} />
          </button>
        </div>
        <div style={{ padding: 24, overflowY: 'auto', flex: 1 }}>
          {children}
        </div>
      </div>
    </div>,
    document.body
  );
}

export function TextField({ label, value, onChange, type = 'text', placeholder }) {
  const isUrlish = /endpoint|url|issuer/i.test(label);
  return (
    <div style={{ marginBottom: 14 }}>
      <div style={{ fontSize: 11, color: T.inkMuted, fontWeight: 500, marginBottom: 6 }}>{label}</div>
      <input type={type} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder}
        style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: `1px solid ${T.grayDark}`,
                 background: T.white, fontSize: 13, outline: 'none',
                 fontFamily: isUrlish ? 'Consolas, monospace' : FONT_STACK,
                 transition: 'border-color 150ms, box-shadow 150ms' }}
        onFocus={(e) => { e.target.style.borderColor = T.blue; e.target.style.boxShadow = `0 0 0 3px ${T.blueTint}`; }}
        onBlur={(e) => { e.target.style.borderColor = T.grayDark; e.target.style.boxShadow = 'none'; }} />
    </div>
  );
}

export function SelectField({ label, value, onChange, options }) {
  return (
    <div style={{ marginBottom: 10 }}>
      <div style={{ fontSize: 11, color: T.inkMuted, fontWeight: 500, marginBottom: 4 }}>{label}</div>
      <select value={value} onChange={(e) => onChange(e.target.value)}
        style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: `1px solid ${T.grayDark}`,
                 background: T.gray, fontSize: 13, outline: 'none' }}>
        {options.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select>
    </div>
  );
}

export function FormSection({ title, subtitle, children, first }) {
  return (
    <div style={{ marginTop: first ? 0 : 22, flexShrink: 0 }}>
      <div style={{ paddingBottom: 8, marginBottom: 12, borderBottom: `1px solid ${T.grayDark}` }}>
        <div style={{ fontSize: 12, color: T.ink, fontWeight: 600 }}>
          {title}
        </div>
        {subtitle && (
          <div style={{ fontSize: 12, color: T.inkMuted, marginTop: 4, lineHeight: 1.45 }}>
            {subtitle}
          </div>
        )}
      </div>
      {children}
    </div>
  );
}

export function InfoCallout({ children }) {
  return (
    <div style={{ padding: '12px 14px', background: T.blueTint, borderRadius: 10,
                  borderLeft: `3px solid ${T.blue}`, marginBottom: 18,
                  fontSize: 12.5, color: T.inkSoft, lineHeight: 1.55, flexShrink: 0 }}>
      {children}
    </div>
  );
}

export function ErrorBar({ message }) {
  return (
    <div style={{ background: T.redTint, color: T.red, padding: '10px 14px', borderRadius: 8, fontSize: 13, marginTop: 8 }}>
      {message}
    </div>
  );
}

export function ModalActions({ onCancel, onSubmit, submitting, submitLabel, disabled, t }) {
  return (
    <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 20 }}>
      {onCancel && (
        <button onClick={onCancel} style={{ padding: '8px 16px', borderRadius: 980, border: 'none',
                                            background: T.gray, color: T.inkSoft, fontSize: 13, cursor: 'pointer' }}>
          {t ? t('cancel') : 'Cancel'}
        </button>
      )}
      <button onClick={onSubmit} disabled={submitting || disabled}
        style={{ padding: '8px 18px', borderRadius: 980, border: 'none',
                 background: submitting || disabled ? T.grayDark : T.blue,
                 color: submitting || disabled ? T.inkMuted : T.white,
                 fontSize: 13, fontWeight: 500, cursor: submitting ? 'wait' : 'pointer' }}>
        {submitting ? (t ? t('working') : 'Working...') : submitLabel}
      </button>
    </div>
  );
}
