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
import Sidebar from './Sidebar.jsx';
import Onboarding, { ProgressFallback } from './Onboarding.jsx';
import { makeT } from './i18n.js';
import {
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
