import React, { useState, useEffect, useMemo } from 'react';
import {
  Home, BookOpen, History, BarChart3, ChevronLeft, ChevronRight,
  Clock, MessageSquare, TrendingUp, Heart, Brain, Shield, Sparkles,
  Search, Loader2, Check, Cloud, Wind, Eye, Wine, Activity, Utensils,
  Users, ArrowUpRight, ThumbsUp, Target, Mic, MicOff, Volume2, VolumeX,
  AlertTriangle, Languages, GitCompare, User2, Baby, UserX, Gamepad2,
  AlertOctagon, BookMarked, Zap, Menu, X as XIcon,
  Stethoscope, Scissors, Truck, HandHeart, Flower2, Pill, Hourglass
} from 'lucide-react';
import { runtimeConfig } from '../../lib/runtimeConfig.js';
import { T } from '../../lib/theme.js';
import StudentAssignments from './Assignments.jsx';
import StudentRecords from './Records.jsx';
import StudentLibrary from './Library.jsx';
import StudentDashboard from './Dashboard.jsx';
import RecordDetail from './RecordDetail.jsx';
import Session from './Session.jsx';
import { makeT } from './i18n.js';
import {
  getApi,
  isLoggedIn,
  loadPrefs,
  loadRecordDetail,
  loadRecords,
  savePrefs,
  saveRecord,
  saveRecords,
} from './recordStore.js';
import {
  CATEGORIES,
  CATEGORY_FALLBACK,
  DIFFICULTY,
  SCENARIOS,
  SPECIALTIES,
  SPECIALTY_BY_ID,
  scenarioField,
} from './scenarioCatalog.js';
import {
  ambientEngine,
  stopSpeaking,
} from './sessionMedia.jsx';

const ProgressCharts = React.lazy(() => import('./ProgressCharts.jsx'));

// ─────────────────────────────────────────────────────────────
// Design tokens
// ─────────────────────────────────────────────────────────────
const FONT_STACK = `-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Helvetica Neue", Helvetica, Arial, sans-serif`;

// ─────────────────────────────────────────────────────────────
// Responsive hooks
// ─────────────────────────────────────────────────────────────
// BP: mobile < 768 ≤ tablet < 1024 ≤ desktop
function useBreakpoint() {
  const get = () => {
    if (typeof window === 'undefined') return { isMobile: false, isTablet: false, isDesktop: true, w: 1400 };
    const w = window.innerWidth;
    return { isMobile: w < 768, isTablet: w >= 768 && w < 1024, isDesktop: w >= 1024, w };
  };
  const [bp, setBp] = useState(get);
  useEffect(() => {
    const onResize = () => setBp(get());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return bp;
}

// ─────────────────────────────────────────────────────────────
// i18n
// ─────────────────────────────────────────────────────────────
// Student scenario catalog lives in features/student/scenarioCatalog.js.

export default function App() {
  const [view, setView] = useState('dashboard');
  const [records, setRecords] = useState([]);
  const [activeSession, setActiveSession] = useState(null);
  const [activeRecord, setActiveRecord] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const [locale, setLocale] = useState('en');
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [ambientEnabled, setAmbientEnabled] = useState(true);
  const [demoMode, setDemoMode] = useState(false);
  const bp = useBreakpoint();
  // Sidebar open/closed. Default: open on desktop, closed on mobile/tablet.
  const [sidebarOpen, setSidebarOpen] = useState(true);
  useEffect(() => { setSidebarOpen(bp.isDesktop); }, [bp.isDesktop]);
  const t = useMemo(() => makeT(locale), [locale]);

  useEffect(() => {
    // Detect preview mode via URL param.
    try {
      const params = new URLSearchParams(window.location.search);
      if (runtimeConfig.allowAnonymousDemo && params.get('demo') === '1') setDemoMode(true);
    } catch {}
    Promise.all([loadRecords(), loadPrefs()]).then(([r, p]) => {
      setRecords(r);
      setLocale(p.locale || 'en');
      setVoiceEnabled(p.voiceEnabled !== false);
      setAmbientEnabled(p.ambientEnabled !== false);
      setLoaded(true);
    });
  }, []);

  useEffect(() => {
    if (loaded) savePrefs({ locale, voiceEnabled, ambientEnabled, onboardedAs: 'done' });
  }, [locale, voiceEnabled, ambientEnabled, loaded]);

  useEffect(() => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.getVoices();
      window.speechSynthesis.onvoiceschanged = () => window.speechSynthesis.getVoices();
    }
  }, []);

  const addRecord = async (rec) => {
    // Persist first (backend assigns id), then update UI state with the result
    const persisted = await saveRecord(rec);
    const next = [persisted, ...records];
    setRecords(next);
    // Mirror to localStorage only when explicit preview/offline fallback is enabled.
    if (runtimeConfig.allowLocalRecordFallback) {
      try { await saveRecords(next); } catch {}
    }
    return persisted;
  };
  const retrySaveRecord = async (record) => {
    const persisted = await saveRecord(record);
    setActiveRecord(persisted);
    setRecords((prev) => {
      const withoutOriginal = prev.filter((r) => r.id !== record.id);
      return [persisted, ...withoutOriginal];
    });
    return persisted;
  };
  const openRecord = async (record) => {
    setActiveRecord(record);
    setView('recordDetail');
    const detailed = await loadRecordDetail(record);
    setActiveRecord(detailed);
  };
  const startSession = (scenario) => { setActiveSession({ scenario, startedAt: Date.now() }); setView('session'); };
  const endSession = async (record) => {
    stopSpeaking(); ambientEngine.stop();
    if (record) {
      const persisted = await addRecord(record);
      setActiveRecord(persisted);
      setActiveSession(null);
      setView('recordDetail');
    }
    else { setActiveSession(null); setView('records'); }
  };

  return (
    <div style={{ background: T.white, color: T.ink, minHeight: '100vh', fontFamily: FONT_STACK, WebkitFontSmoothing: 'antialiased' }}>
      <style>{`
        * { box-sizing: border-box; }
        button, input, textarea { font-family: inherit; -webkit-font-smoothing: antialiased; }
        ::-webkit-scrollbar { width: 8px; height: 8px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: rgba(0,0,0,0.15); border-radius: 4px; }
        ::-webkit-scrollbar-thumb:hover { background: rgba(0,0,0,0.3); }
        .display { letter-spacing: -0.022em; font-weight: 600; line-height: 1.07; }
        .title { letter-spacing: -0.018em; font-weight: 600; line-height: 1.1; }
        .subhead { letter-spacing: -0.015em; font-weight: 500; line-height: 1.19; }
        .body { letter-spacing: -0.011em; font-weight: 400; line-height: 1.47; }
        .caption { letter-spacing: -0.008em; font-weight: 400; line-height: 1.29; }
        .num { font-feature-settings: "tnum"; letter-spacing: -0.022em; font-weight: 600; }
        .kicker { font-size: 11px; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; color: ${T.blue}; }
        @keyframes fadeUp { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }
        .fade-up { animation: fadeUp 0.35s cubic-bezier(0.16, 1, 0.3, 1) both; }
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
        .fade-in { animation: fadeIn 0.5s ease-out both; }
        @keyframes dot { 0%, 100% { opacity: 0.3; } 50% { opacity: 1; } }
        .dot { animation: dot 1.4s ease-in-out infinite; }
        @keyframes spin { to { transform: rotate(360deg); } }
        .spin { animation: spin 1s linear infinite; }
        @keyframes pulse-ring { 0% { box-shadow: 0 0 0 0 rgba(198, 40, 40, 0.45); } 70% { box-shadow: 0 0 0 14px rgba(198, 40, 40, 0); } 100% { box-shadow: 0 0 0 0 rgba(198, 40, 40, 0); } }
        .pulse-ring { animation: pulse-ring 1.4s infinite; }
        .card { background: ${T.white}; border-radius: 18px; transition: box-shadow 200ms cubic-bezier(0.16, 1, 0.3, 1); }
        .card:hover { box-shadow: ${T.cardShadowHover}; }
        .card-soft { background: ${T.gray}; border-radius: 18px; }
        .pill { border-radius: 980px; transition: all 200ms cubic-bezier(0.16, 1, 0.3, 1); }
        .pill-primary { background: ${T.blue}; color: #fff; border: none; }
        .pill-primary:hover { background: #0077ed; }
        .pill-primary:active { background: #006edb; transform: scale(0.98); }
        .pill-outline { background: transparent; color: ${T.blueLink}; border: 1px solid ${T.blueLink}; }
        .pill-outline:hover { background: rgba(0, 102, 204, 0.04); }
        .focus-ring:focus-visible { outline: 2px solid ${T.blue}; outline-offset: 2px; }

        /* ─────── Responsive utilities ─────── */
        .grid-3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; }
        .grid-2 { display: grid; grid-template-columns: repeat(2, 1fr); gap: 16px; }
        .grid-4 { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; }
        .pad-hero { padding: 80px 56px 56px; }
        .pad-section { padding: 56px; }
        .pad-page-top { padding: 64px 56px 32px; }
        .pad-page-body { padding: 24px 56px 80px; }
        .hero-title { font-size: 64px; }
        .hero-sub { font-size: 21px; }
        .section-title { font-size: 32px; }
        .page-title { font-size: 48px; }
        .page-sub { font-size: 19px; }

        /* Show hamburger when sidebar is closed */
        .sidebar-hamburger { display: inline-flex; }

        /* Tablet: 768–1023px */
        @media (max-width: 1023px) {
          .grid-3 { grid-template-columns: repeat(2, 1fr); }
          .grid-4 { grid-template-columns: repeat(2, 1fr); }
          .pad-hero { padding: 56px 32px 40px; }
          .pad-section { padding: 40px 32px; }
          .pad-page-top { padding: 40px 32px 24px; }
          .pad-page-body { padding: 20px 32px 56px; }
          .hero-title { font-size: 48px; }
          .hero-sub { font-size: 18px; }
          .section-title { font-size: 26px; }
          .page-title { font-size: 38px; }
          .page-sub { font-size: 16px; }
        }

        /* Mobile: <768px */
        @media (max-width: 767px) {
          .grid-3 { grid-template-columns: 1fr; gap: 12px; }
          .grid-2 { grid-template-columns: 1fr; gap: 12px; }
          .grid-4 { grid-template-columns: repeat(2, 1fr); gap: 10px; }
          .pad-hero { padding: 40px 20px 32px; }
          .pad-section { padding: 32px 20px; }
          .pad-page-top { padding: 28px 20px 20px; }
          .pad-page-body { padding: 16px 20px 48px; }
          .hero-title { font-size: 36px; }
          .hero-sub { font-size: 16px; }
          .section-title { font-size: 22px; }
          .page-title { font-size: 30px; }
          .page-sub { font-size: 15px; }
        }
      `}</style>

      <div style={{ display: 'flex', minHeight: '100vh', position: 'relative' }}>
        {/* Hamburger for mobile/tablet when sidebar is closed */}
        {!sidebarOpen && (
          <button onClick={() => setSidebarOpen(true)} className="sidebar-hamburger focus-ring"
            aria-label="Open menu"
            style={{
              position: 'fixed', top: 12, left: 12, zIndex: 90,
              width: 40, height: 40, borderRadius: 10,
              background: T.white, border: 'none',
              boxShadow: T.cardShadow, cursor: 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
            <Menu size={18} color={T.ink} strokeWidth={2} />
          </button>
        )}

        {/* Mobile/tablet overlay backdrop */}
        {sidebarOpen && !bp.isDesktop && (
          <div onClick={() => setSidebarOpen(false)}
            style={{
              position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)',
              zIndex: 80, animation: 'fadeIn 200ms ease-out',
            }} />
        )}

        {sidebarOpen && (
          <Sidebar view={view}
                   setView={(v) => { setView(v); if (!bp.isDesktop) setSidebarOpen(false); }}
                   t={t} locale={locale} setLocale={setLocale}
                   voiceEnabled={voiceEnabled} setVoiceEnabled={setVoiceEnabled}
                   ambientEnabled={ambientEnabled} setAmbientEnabled={setAmbientEnabled}
                   onQuickStart={() => { startSession(SCENARIOS[Math.floor(Math.random() * SCENARIOS.length)]); if (!bp.isDesktop) setSidebarOpen(false); }}
                   onClose={() => setSidebarOpen(false)}
                   isDesktop={bp.isDesktop} />
        )}
        <main style={{ flex: 1, minWidth: 0, height: '100vh', overflowY: 'auto', background: T.white }}>
          {demoMode && view !== 'session' && (
            <div style={{
              position: 'fixed', top: 10, right: 16, zIndex: 50,
              background: T.ink, color: T.white, padding: '4px 10px', borderRadius: 980,
              fontSize: 10, fontWeight: 600, letterSpacing: '0.08em',
            }}>{t('demo_badge')}</div>
          )}

          {!loaded ? (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%' }}>
              <Loader2 size={22} color={T.inkMuted} className="spin" />
            </div>
          ) : view === 'dashboard' ? (
            <StudentDashboard
              records={records}
              t={t}
              locale={locale}
              onStart={startSession}
              onViewRecord={openRecord}
              setView={setView}
              scenarios={SCENARIOS}
              categories={CATEGORIES}
              categoryFallback={CATEGORY_FALLBACK}
              difficulty={DIFFICULTY}
              scenarioField={scenarioField}
            />
          ) : view === 'library' ? (
            <StudentLibrary
              t={t}
              locale={locale}
              onStart={startSession}
              specialties={SPECIALTIES}
              specialtyById={SPECIALTY_BY_ID}
              scenarios={SCENARIOS}
              categories={CATEGORIES}
              categoryFallback={CATEGORY_FALLBACK}
              difficulty={DIFFICULTY}
              scenarioField={scenarioField}
            />
          ) : view === 'assignments' ? (
            <StudentAssignments t={t} onStart={startSession} scenarios={SCENARIOS} categories={CATEGORIES} />
          ) : view === 'records' ? (
            <StudentRecords t={t} records={records} onOpen={openRecord} categories={CATEGORIES} categoryFallback={CATEGORY_FALLBACK} />
          ) : view === 'progress' ? (
            <React.Suspense fallback={<ProgressFallback t={t} />}>
              <ProgressCharts t={t} records={records} categories={CATEGORIES} />
            </React.Suspense>
          ) : view === 'session' && activeSession ? (
            <Session t={t} locale={locale} session={activeSession} onEnd={endSession}
                     voiceEnabled={voiceEnabled} ambientEnabled={ambientEnabled} />
          ) : view === 'recordDetail' && activeRecord ? (
            <RecordDetail t={t} record={activeRecord} onBack={() => setView('records')}
              onRetrySave={activeRecord.persistStatus ? retrySaveRecord : null}
              onRetry={() => { const sc = SCENARIOS.find(s => s.id === activeRecord.scenarioId); if (sc) startSession(sc); }} />
          ) : null}
        </main>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Onboarding
// ─────────────────────────────────────────────────────────────
function ProgressFallback({ t }) {
  return (
    <div className="fade-up">
      <section className="pad-page-top" style={{ background: T.white }}>
        <div style={{ maxWidth: 1080, margin: '0 auto' }}>
          <h1 className="display page-title" style={{ margin: 0, color: T.ink, lineHeight: 1.08 }}>{t('progress_title')}</h1>
        </div>
      </section>
      <section className="pad-page-body" style={{ background: T.gray }}>
        <div style={{ maxWidth: 1080, margin: '0 auto' }}>
          <div className="card" style={{ padding: 40, minHeight: 220, boxShadow: T.cardShadow }} />
        </div>
      </section>
    </div>
  );
}

function Onboarding({ t, locale, onComplete, demoMode }) {
  const [step, setStep] = useState(demoMode ? 3 : 1);
  const [role, setRole] = useState(demoMode ? 'reviewer' : null);

  const firstPick = role === 'reviewer' ? 'anxiety-james' : (role === 'educator' ? 'crisis-jordan' : 'mdd-sarah');

  return (
    <div style={{
      position: 'fixed', inset: 0, background: T.white, zIndex: 200,
      display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 40,
    }}>
      <div style={{ maxWidth: 620, width: '100%' }}>
        <div className="kicker fade-in" style={{ marginBottom: 20, textAlign: 'center' }}>
          {t('ob_welcome_kicker')} · STEP {step} / 3
        </div>

        {step === 1 && (
          <div className="fade-in">
            <h1 className="display" style={{ fontSize: 44, textAlign: 'center', margin: 0, marginBottom: 10 }}>{t('ob_step1_title')}</h1>
            <p className="body" style={{ fontSize: 18, textAlign: 'center', color: T.inkMuted, marginBottom: 32 }}>{t('ob_step1_sub')}</p>

            {[
              { id: 'student', label: t('ob_role_student'), sub: t('ob_role_student_sub'), icon: User2 },
              { id: 'educator', label: t('ob_role_educator'), sub: t('ob_role_educator_sub'), icon: BookMarked },
              { id: 'reviewer', label: t('ob_role_reviewer'), sub: t('ob_role_reviewer_sub'), icon: Zap },
            ].map(r => {
              const Icon = r.icon;
              return (
                <button key={r.id} onClick={() => { setRole(r.id); setStep(2); }}
                  className="card focus-ring"
                  style={{
                    width: '100%', padding: 20, marginBottom: 12, border: 'none', cursor: 'pointer',
                    display: 'flex', alignItems: 'center', gap: 16, textAlign: 'left',
                    boxShadow: T.cardShadow,
                  }}>
                  <div style={{ width: 44, height: 44, borderRadius: 12, background: T.gray,
                                display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <Icon size={20} color={T.ink} strokeWidth={2} />
                  </div>
                  <div style={{ flex: 1 }}>
                    <div className="subhead" style={{ fontSize: 16, color: T.ink }}>{r.label}</div>
                    <div className="caption" style={{ fontSize: 13, color: T.inkMuted }}>{r.sub}</div>
                  </div>
                  <ChevronRight size={18} color={T.inkFaint} />
                </button>
              );
            })}

          </div>
        )}

        {step === 2 && (
          <div className="fade-in">
            <h1 className="display" style={{ fontSize: 44, textAlign: 'center', margin: 0, marginBottom: 28 }}>{t('ob_step2_title')}</h1>
            <div className="card-soft" style={{ padding: 28, marginBottom: 16 }}>
              <div style={{ display: 'flex', gap: 16, marginBottom: 16, alignItems: 'flex-start' }}>
                <div style={{ width: 32, height: 32, borderRadius: 10, background: T.blue,
                              display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, color: T.white,
                              fontWeight: 600, fontSize: 14 }}>1</div>
                <p className="body" style={{ margin: 0, fontSize: 15, flex: 1, color: T.ink }}>{t('ob_step2_p1')}</p>
              </div>
              <div style={{ display: 'flex', gap: 16, marginBottom: 16, alignItems: 'flex-start' }}>
                <div style={{ width: 32, height: 32, borderRadius: 10, background: T.blue,
                              display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, color: T.white,
                              fontWeight: 600, fontSize: 14 }}>2</div>
                <p className="body" style={{ margin: 0, fontSize: 15, flex: 1, color: T.ink }}>{t('ob_step2_p2')}</p>
              </div>
              <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start' }}>
                <div style={{ width: 32, height: 32, borderRadius: 10, background: T.blue,
                              display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, color: T.white,
                              fontWeight: 600, fontSize: 14 }}>3</div>
                <p className="body" style={{ margin: 0, fontSize: 15, flex: 1, color: T.ink }}>{t('ob_step2_p3')}</p>
              </div>
            </div>
            <div style={{ textAlign: 'center', marginTop: 24 }}>
              <button onClick={() => setStep(3)} className="pill pill-primary focus-ring"
                style={{ padding: '12px 32px', fontSize: 15, fontWeight: 500, cursor: 'pointer' }}>
                {t('ob_next')} →
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="fade-in">
            <h1 className="display" style={{ fontSize: 40, textAlign: 'center', margin: 0, marginBottom: 8 }}>{t('ob_step3_title')}</h1>
            <p className="body" style={{ fontSize: 16, textAlign: 'center', color: T.inkMuted, marginBottom: 28 }}>{t('ob_step3_sub')}</p>

            {[SCENARIOS.find(s => s.id === firstPick), ...SCENARIOS.filter(s => s.id !== firstPick).slice(0, 2)].map(s => {
              const cat = CATEGORIES[s.category] || CATEGORY_FALLBACK; const Icon = cat.icon;
              return (
                <button key={s.id} onClick={() => onComplete(role, s.id)}
                  className="card focus-ring"
                  style={{
                    width: '100%', padding: 20, marginBottom: 12, border: 'none', cursor: 'pointer',
                    display: 'flex', alignItems: 'center', gap: 16, textAlign: 'left',
                    boxShadow: T.cardShadow,
                  }}>
                  <div style={{ width: 44, height: 44, borderRadius: 12, background: T.gray,
                                display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <Icon size={20} color={T.ink} strokeWidth={1.75} />
                  </div>
                  <div style={{ flex: 1 }}>
                    <div className="subhead" style={{ fontSize: 15, color: T.ink, marginBottom: 2 }}>{scenarioField(s, 'title', locale)}</div>
                    <div className="caption" style={{ fontSize: 12, color: T.inkMuted }}>
                      {t(cat.labelKey)} · {s.patient}, {s.age} · ~{s.duration} min
                    </div>
                  </div>
                  <div className="pill pill-primary" style={{ padding: '6px 14px', fontSize: 12, fontWeight: 500 }}>
                    {t('ob_start')}
                  </div>
                </button>
              );
            })}

            <button onClick={() => onComplete(role, null)} className="focus-ring"
              style={{ background: 'none', border: 'none', padding: 10, color: T.inkMuted, cursor: 'pointer', fontSize: 13, display: 'block', margin: '20px auto 0' }}>
              Explore first instead
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Sidebar (unchanged core)
// ─────────────────────────────────────────────────────────────
function Sidebar({ view, setView, t, locale, setLocale, voiceEnabled, setVoiceEnabled, ambientEnabled, setAmbientEnabled, onQuickStart, onClose, isDesktop }) {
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

function ProfileModal({ user, t, onClose, onSaved }) {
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

// ─────────────────────────────────────────────────────────────
// Dashboard — now starts with a Hero section, then principles, then content
// ─────────────────────────────────────────────────────────────
