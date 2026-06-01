import { useState } from 'react';
import { X as XIcon } from 'lucide-react';
import { T } from '../../lib/theme.js';
import { getApi } from './recordStore.js';

export default function ProfileModal({ user, t, onClose, onSaved }) {
  const [form, setForm] = useState({
    displayName: user.displayName || '',
    email: user.email || '',
    phoneNumber: user.phoneNumber || '',
  });
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  async function submit(e) {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    setError('');
    try {
      const data = await getApi().patch('/api/auth/me', {
        displayName: form.displayName.trim(),
        email: form.email.trim().toLowerCase(),
        phoneNumber: form.phoneNumber.trim() || null,
      });
      const nextUser = { ...user, ...(data.user || {}) };
      try { localStorage.setItem('clincomm.user', JSON.stringify(nextUser)); } catch {}
      onSaved(nextUser);
      setSaved(true);
    } catch (err) {
      setError(err?.code === 'email_conflict' ? t('profile_email_conflict') : (err?.message || t('profile_load_error')));
    } finally {
      setSaving(false);
    }
  }

  const inputStyle = {
    width: '100%',
    padding: '10px 12px',
    borderRadius: 10,
    border: '1px solid rgba(0,0,0,0.12)',
    background: T.white,
    color: T.ink,
    fontSize: 14,
  };
  const labelStyle = { display: 'block', fontSize: 12, fontWeight: 600, color: T.ink, marginBottom: 6 };

  return (
    <div onMouseDown={onClose} style={{ position: 'fixed', inset: 0, zIndex: 140, background: 'rgba(0,0,0,0.36)',
                                       display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 18 }}>
      <form onSubmit={submit} onMouseDown={(e) => e.stopPropagation()}
        style={{ width: 'min(420px, 100%)', background: T.white, borderRadius: 16, boxShadow: '0 18px 60px rgba(0,0,0,0.22)', padding: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 16 }}>
          <div className="subhead" style={{ fontSize: 18, color: T.ink }}>{t('profile_title')}</div>
          <button type="button" onClick={onClose} className="focus-ring"
            style={{ width: 30, height: 30, borderRadius: 8, border: 'none', background: T.gray, cursor: 'pointer',
                     display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <XIcon size={15} />
          </button>
        </div>

        <div style={{ display: 'grid', gap: 12 }}>
          <label>
            <span style={labelStyle}>{t('profile_name')}</span>
            <input style={inputStyle} value={form.displayName} required maxLength={120}
              onChange={(e) => setForm({ ...form, displayName: e.target.value })} />
          </label>
          <label>
            <span style={labelStyle}>{t('profile_email')}</span>
            <input style={inputStyle} type="email" value={form.email} required maxLength={320}
              onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </label>
          <label>
            <span style={labelStyle}>{t('profile_phone')} <span style={{ color: T.inkFaint, fontWeight: 400 }}>({t('profile_phone_optional')})</span></span>
            <input style={inputStyle} type="tel" value={form.phoneNumber} maxLength={40}
              onChange={(e) => setForm({ ...form, phoneNumber: e.target.value })} />
          </label>
        </div>

        {error && <div style={{ marginTop: 12, padding: 10, borderRadius: 10, background: 'rgba(198,40,40,0.10)', color: T.red, fontSize: 12 }}>{error}</div>}
        {saved && <div style={{ marginTop: 12, padding: 10, borderRadius: 10, background: T.greenTint, color: T.green, fontSize: 12 }}>{t('profile_saved')}</div>}

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 18 }}>
          <button type="button" onClick={onClose} className="pill focus-ring"
            style={{ padding: '8px 14px', border: 'none', background: T.gray, color: T.inkSoft, cursor: 'pointer', fontSize: 13 }}>
            {t('cancel')}
          </button>
          <button type="submit" disabled={saving || !form.displayName.trim() || !form.email.trim()} className="pill pill-primary focus-ring"
            style={{ padding: '8px 16px', fontSize: 13, fontWeight: 600, cursor: saving ? 'wait' : 'pointer' }}>
            {saving ? t('saving') : t('profile_save')}
          </button>
        </div>
      </form>
    </div>
  );
}
