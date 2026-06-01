import { useEffect, useState } from 'react';
import {
  BarChart3,
  BookMarked,
  BookOpen,
  Brain,
  History,
  Home,
  Languages,
  Sparkles,
  User2,
  Volume2,
  VolumeX,
  Wind,
  X as XIcon,
} from 'lucide-react';
import { T } from '../../lib/theme.js';
import ProfileModal from './ProfileModal.jsx';
import { isLoggedIn } from './recordStore.js';
import { ambientEngine, stopSpeaking } from './sessionMedia.jsx';

export default function Sidebar({ view, setView, t, locale, setLocale, voiceEnabled, setVoiceEnabled, ambientEnabled, setAmbientEnabled, onQuickStart, onClose, isDesktop }) {
  const items = [
    { id: 'dashboard', icon: Home, key: 'nav_home' },
    { id: 'library', icon: BookOpen, key: 'nav_scenarios' },
    // Assignments nav only for logged-in users (a student from a real cohort).
    ...(isLoggedIn() ? [{ id: 'assignments', icon: BookMarked, key: 'nav_assignments' }] : []),
    { id: 'records', icon: History, key: 'nav_history' },
    { id: 'progress', icon: BarChart3, key: 'nav_progress' },
  ];

  // On mobile/tablet, sidebar is an overlay drawer; on desktop, a column.
  const asDrawer = !isDesktop;
  const sidebarStyle = asDrawer
    ? { position: 'fixed', top: 0, left: 0, bottom: 0, width: 280, zIndex: 85,
        background: T.gray, display: 'flex', flexDirection: 'column',
        boxShadow: '0 8px 32px rgba(0,0,0,0.18)',
        animation: 'slideInLeft 220ms cubic-bezier(0.16, 1, 0.3, 1) both' }
    : { width: 248, background: T.gray, borderRight: '1px solid rgba(0,0,0,0.06)',
        display: 'flex', flexDirection: 'column', flexShrink: 0 };

  return (
    <>
      {asDrawer && (
        <style>{`@keyframes slideInLeft { from { transform: translateX(-100%); } to { transform: translateX(0); } }`}</style>
      )}
      <aside style={sidebarStyle}>
        <div style={{ padding: '18px 20px 14px', display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ width: 30, height: 30, borderRadius: 8, background: T.ink,
                        display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <Brain size={16} color={T.white} strokeWidth={2} />
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="subhead" style={{ fontSize: 15, color: T.ink }}>ClinComm</div>
            <div className="caption" style={{ fontSize: 11, color: T.inkMuted }}>{t('app_subtitle')}</div>
          </div>
          {onClose && (
            <button onClick={onClose} className="focus-ring"
              aria-label="Close menu"
              style={{ width: 30, height: 30, borderRadius: 8, border: 'none',
                       background: 'transparent', cursor: 'pointer',
                       display: 'flex', alignItems: 'center', justifyContent: 'center',
                       color: T.inkMuted }}>
              <XIcon size={16} strokeWidth={2} />
            </button>
          )}
        </div>

        <nav style={{ padding: '4px 12px', flex: 1 }}>
          {items.map(item => {
            const Icon = item.icon; const active = view === item.id;
            return (
              <button key={item.id} onClick={() => setView(item.id)} className="focus-ring"
                style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 10,
                         padding: '10px 12px', borderRadius: 8, border: 'none',
                         background: active ? T.blue : 'transparent', color: active ? T.white : T.inkSoft,
                         cursor: 'pointer', textAlign: 'left', fontSize: 14,
                         fontWeight: active ? 500 : 400, marginBottom: 2,
                         transition: 'background 150ms' }}
                onMouseEnter={e => !active && (e.currentTarget.style.background = 'rgba(0,0,0,0.04)')}
                onMouseLeave={e => !active && (e.currentTarget.style.background = 'transparent')}>
                <Icon size={16} strokeWidth={active ? 2.25 : 2} />
                <span>{t(item.key)}</span>
              </button>
            );
          })}
        </nav>

        <div style={{ padding: '10px 16px 4px', display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <button onClick={() => setLocale(locale === 'en' ? 'zh' : 'en')} className="focus-ring"
            style={{ flex: '1 1 100%', padding: '6px 10px', borderRadius: 8, border: 'none',
                     background: T.white, color: T.inkSoft, cursor: 'pointer', fontSize: 12,
                     display: 'inline-flex', alignItems: 'center', gap: 6, justifyContent: 'center',
                     boxShadow: T.cardShadow }}>
            <Languages size={12} />
            <span><strong style={{ color: T.ink }}>{locale === 'en' ? 'EN' : '中'}</strong>  ·  {locale === 'en' ? '中' : 'EN'}</span>
          </button>
          <button onClick={() => { setVoiceEnabled(!voiceEnabled); if (voiceEnabled) stopSpeaking(); }} className="focus-ring"
            style={{ flex: 1, padding: '6px', borderRadius: 8, border: 'none',
                     background: T.white, color: voiceEnabled ? T.blue : T.inkMuted,
                     cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4,
                     justifyContent: 'center', fontSize: 11, boxShadow: T.cardShadow }}>
            {voiceEnabled ? <Volume2 size={12} /> : <VolumeX size={12} />}
            <span>{t('voice_label')}</span>
          </button>
          <button onClick={() => { setAmbientEnabled(!ambientEnabled); if (ambientEnabled) ambientEngine.stop(); }} className="focus-ring"
            style={{ flex: 1, padding: '6px', borderRadius: 8, border: 'none',
                     background: T.white, color: ambientEnabled ? T.blue : T.inkMuted,
                     cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4,
                     justifyContent: 'center', fontSize: 11, boxShadow: T.cardShadow }}>
            <Wind size={12} />
            <span>{t('sound_on')}</span>
          </button>
        </div>

        <div style={{ padding: 16 }}>
          <div style={{ background: T.white, borderRadius: 12, padding: 14, boxShadow: T.cardShadow }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
              <Sparkles size={13} color={T.blue} />
              <span className="caption" style={{ fontSize: 12, fontWeight: 600, color: T.ink }}>{t('quick_title')}</span>
            </div>
            <div className="caption" style={{ fontSize: 11, color: T.inkMuted, marginBottom: 10, lineHeight: 1.35 }}>{t('quick_sub')}</div>
            <button onClick={onQuickStart} className="pill pill-primary focus-ring"
              style={{ width: '100%', padding: '8px 14px', fontSize: 13, fontWeight: 500, cursor: 'pointer' }}>
              {t('quick_start')}
            </button>
          </div>
        </div>

        {/* Sign-out row — only renders if a user is logged in via the backend auth system. */}
        <SidebarSignOut t={t} />
      </aside>
    </>
  );
}

function SidebarSignOut({ t }) {
  const [user, setUser] = useState(null);
  const [profileOpen, setProfileOpen] = useState(false);
  useEffect(() => {
    try {
      const raw = localStorage.getItem('clincomm.user');
      if (raw) setUser(JSON.parse(raw));
    } catch {}
  }, []);
  if (!user) return null;
  const initials = (user.displayName || '?').split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();
  return (
    <div style={{ padding: '0 16px 16px', borderTop: '1px solid rgba(0,0,0,0.06)', marginTop: 8, paddingTop: 12 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
        <div style={{ width: 26, height: 26, borderRadius: '50%', background: T.blue,
                      color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontSize: 10, fontWeight: 600 }}>{initials}</div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 12, fontWeight: 500, color: T.ink,
                        overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {user.displayName}
          </div>
          <div style={{ fontSize: 10, color: T.inkMuted }}>{user.studentNumber || user.role}</div>
        </div>
      </div>
      <button
        onClick={() => setProfileOpen(true)}
        style={{ width: '100%', padding: '6px', borderRadius: 8, border: 'none',
                 background: T.gray, color: T.inkSoft, cursor: 'pointer',
                 display: 'inline-flex', alignItems: 'center', gap: 6,
                 justifyContent: 'center', fontSize: 11, marginBottom: 6 }}>
        <User2 size={12} />
        {t('profile_button')}
      </button>
      <button
        onClick={async () => {
          try {
            const api = window.__clincommApi;
            if (api) await api.post('/api/auth/logout').catch(() => {});
          } catch {}
          localStorage.removeItem('clincomm.accessToken');
          localStorage.removeItem('clincomm.refreshToken');
          localStorage.removeItem('clincomm.user');
          window.location.reload();
        }}
        style={{ width: '100%', padding: '6px', borderRadius: 8, border: 'none',
                 background: T.white, color: T.inkSoft, cursor: 'pointer',
                 display: 'inline-flex', alignItems: 'center', gap: 6,
                 justifyContent: 'center', fontSize: 11, boxShadow: T.cardShadow }}>
        {t('sign_out')}
      </button>
      {profileOpen && (
        <ProfileModal
          user={user}
          t={t}
          onClose={() => setProfileOpen(false)}
          onSaved={(nextUser) => setUser(nextUser)}
        />
      )}
    </div>
  );
}
