import { runtimeConfig } from '../../lib/runtimeConfig.js';

const STORAGE_KEY = 'clincomm-records-v1';
const PREFS_KEY = 'clincomm-prefs-v2';

// Lazy import so non-auth builds still work
let _api = null;
export function getApi() {
  if (_api !== null) return _api;
  try {
    // eslint-disable-next-line no-undef
    _api = window.__clincommApi || null;
  } catch { _api = null; }
  return _api;
}

export function isLoggedIn() {
  const api = getApi();
  return Boolean(api && (api.hasCachedIdentity?.() ?? true));
}

export function sessionToRecord(s, fallback = {}) {
  return {
    ...fallback,
    id: s.id ?? fallback.id,
    scenarioId: s.scenarioId ?? fallback.scenarioId,
    title: s.scenarioTitle ?? fallback.title,
    category: s.scenarioCategory ?? fallback.category,
    scenarioVersion: s.scenarioVersion ?? fallback.scenarioVersion,
    rubricVersion: s.rubricVersion ?? fallback.rubricVersion,
    completedAt: s.completedAt ?? fallback.completedAt,
    duration: Math.round((s.durationSec ?? fallback.duration ?? 0) / (s.durationSec != null ? 60 : 1)),
    messageCount: s.messageCount ?? fallback.messageCount ?? 0,
    transcript: s.transcript ?? fallback.transcript,
    feedback: s.feedback ?? fallback.feedback,
    techniquesUsed: s.techniquesUsed ?? fallback.techniquesUsed,
    keyMoments: s.keyMoments ?? fallback.keyMoments,
    expert: parseExpertDemo(s.expertDemoText ?? fallback.expert ?? fallback.expertDemoText),
    expertDemoText: s.expertDemoText ?? fallback.expertDemoText,
    scores: {
      empathy: s.scoreEmpathy ?? fallback.scores?.empathy,
      technique: s.scoreTechnique ?? fallback.scores?.technique,
      safety: s.scoreSafety ?? fallback.scores?.safety,
      overall: s.scoreOverall ?? fallback.scores?.overall,
    },
  };
}

export function parseExpertDemo(value) {
  if (!value) return value;
  if (typeof value !== 'string') return value;
  try { return JSON.parse(value); } catch { return value; }
}

export function serializeExpertDemo(value) {
  if (!value) return undefined;
  if (typeof value === 'string') return value;
  try { return JSON.stringify(value); } catch { return String(value); }
}

export async function loadRecordDetail(record) {
  if (!record?.id || !isLoggedIn() || !getApi()) return record;
  // List responses intentionally omit transcript/feedback. Fetch details only
  // when a student opens the record, keeping the history page light.
  if (record.transcript && record.feedback && record.keyMoments) return record;
  try {
    const data = await getApi().get(`/api/sessions/${record.id}`);
    return sessionToRecord(data.session, record);
  } catch (err) {
    console.warn('[records] detail fetch failed:', err.message);
    return record;
  }
}

export async function loadRecords() {
  // Backend mode
  if (isLoggedIn() && getApi()) {
    try {
      const data = await getApi().get('/api/sessions?limit=200');
      // Adapt backend Session → client record shape
      return (data.sessions || []).map(s => sessionToRecord(s));
    } catch (err) {
      if (!runtimeConfig.allowLocalRecordFallback) {
        console.warn('[records] backend fetch failed; local fallback is disabled:', err.message);
        return [];
      }
      console.warn('[records] backend fetch failed, falling back to local:', err.message);
    }
  }
  // Local fallback is only for explicit preview/offline mode.
  if (!runtimeConfig.allowLocalRecordFallback) return [];
  try { const r = await window.storage.get(STORAGE_KEY); return r?.value ? JSON.parse(r.value) : []; } catch { return []; }
}

export async function saveRecord(record) {
  // Backend mode — POST the full session
  if (isLoggedIn() && getApi()) {
    if (runtimeConfig.requireServerEvaluation && !record.evaluationToken) {
      return {
        ...record,
        persistStatus: 'missing_evaluation_token',
        persistError: 'A signed backend evaluation is required before saving this session.',
      };
    }
    try {
      const payload = {
        scenarioId: record.scenarioId,
        scenarioTitle: record.title,
        scenarioCategory: record.category,
        scenarioVersion: record.scenarioVersion,
        rubricVersion: record.rubricVersion,
        transcript: record.transcript || [],
        durationSec: (record.duration || 0) * 60,
        messageCount: record.messageCount || 0,
        scoreEmpathy: record.scores?.empathy,
        scoreTechnique: record.scores?.technique,
        scoreSafety: record.scores?.safety,
        scoreOverall: record.scores?.overall,
        keyMoments: record.keyMoments,
        feedback: record.feedback,
        techniquesUsed: record.techniquesUsed,
        expertDemoText: serializeExpertDemo(record.expertDemoText || record.expert),
        evaluationToken: record.evaluationToken,
        completedAt: record.completedAt ? new Date(record.completedAt).toISOString() : undefined,
        assignmentId: record.assignmentId,
      };
      const res = await getApi().post('/api/sessions', payload);
      const { persistStatus, persistError, ...savedRecord } = record;
      return { ...savedRecord, id: res.session.id };  // use backend id
    } catch (err) {
      if (!runtimeConfig.allowLocalRecordFallback) {
        console.warn('[records] backend save failed; local fallback is disabled:', err.message);
        return { ...record, persistStatus: 'backend_failed', persistError: err.message };
      }
      console.warn('[records] backend save failed, using local:', err.message);
    }
  }
  if (!runtimeConfig.allowLocalRecordFallback) {
    return { ...record, persistStatus: isLoggedIn() ? 'not_saved' : 'not_authenticated' };
  }
  return record;
}

// Also keep the old saveRecords(array) for compat with local-mode full rewrites
export async function saveRecords(r) {
  try { await window.storage.set(STORAGE_KEY, JSON.stringify(r)); } catch {}
}

export async function loadPrefs() { try { const r = await window.storage.get(PREFS_KEY); return r?.value ? JSON.parse(r.value) : { locale: 'en', voiceEnabled: true, ambientEnabled: true, onboardedAs: null }; } catch { return { locale: 'en', voiceEnabled: true, ambientEnabled: true, onboardedAs: null }; } }
export async function savePrefs(p) { try { await window.storage.set(PREFS_KEY, JSON.stringify(p)); } catch {} }

// ─── LLM calls — routed through backend proxy with RAG augmentation ───
// The backend proxy at /api/proxy/anthropic automatically:
//   1. Injects the institution's API key (from encrypted DB storage)
//   2. Retrieves relevant clinical knowledge via RAG and appends to system prompt
//   3. Tracks cost against the institution's monthly budget
//   4. Rate-limits and controls concurrency
// The fetch interceptor in main.jsx rewrites api.anthropic.com → /api/proxy/anthropic.
