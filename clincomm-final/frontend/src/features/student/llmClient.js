import { runtimeConfig } from '../../lib/runtimeConfig.js';
import { getApi } from './recordStore.js';

export function llmLanguageForLocale(locale) {
  return locale === 'zh' ? 'Traditional Chinese' : 'English';
}

export const AI_ERROR_COPY = {
  en: {
    default: 'The AI service is temporarily unavailable. Please retry shortly.',
    institution_llm_not_configured: 'The school has not configured an AI provider yet. Please contact the course administrator.',
    institution_budget_exceeded: 'The school AI budget has reached its monthly limit. Please contact the course administrator.',
    rate_limit_exceeded: 'Too many AI requests were sent at once. Please wait a moment and retry.',
    llm_backend_saturated: 'The school AI server is busy. Please retry shortly.',
    llm_backend_error: 'The school AI server hit an internal error. Please retry shortly.',
    llm_api_key_missing: 'The school AI API key is not configured. Please contact the course administrator.',
    llm_auth_error: 'The school AI API key was rejected by the provider. Please contact the course administrator.',
    llm_model_not_found: 'The configured AI model is not available. Please ask the administrator to check the AI Provider model setting.',
    llm_rate_limited: 'The AI provider is rate limiting requests. Please wait a moment and retry.',
    llm_quota_exceeded: 'The AI provider account has reached a quota or billing limit. Please contact the course administrator.',
    llm_overloaded: 'The AI provider is currently overloaded or degraded. Please retry shortly.',
    llm_provider_unavailable: 'The AI provider is temporarily unavailable. Please retry shortly.',
    llm_timeout: 'The AI provider took too long to respond. Please retry shortly.',
    llm_network_error: 'The school server could not reach the AI provider. Please retry shortly.',
    llm_provider_error: 'The AI provider returned an error. Please retry shortly.',
    bad_evaluation_output: 'The AI scoring response was not in the required format. Please retry scoring.',
    no_token: 'Your login session expired. Please sign in again.',
    bad_token: 'Your login session expired. Please sign in again.',
    bad_token_type: 'Your login session expired. Please sign in again.',
  },
  zh: {
    default: 'AI 服務暫時無法使用，請稍後再試。',
    institution_llm_not_configured: '學校尚未設定 AI 供應商，請聯絡課程管理員。',
    institution_budget_exceeded: '學校本月 AI 預算已達上限，請聯絡課程管理員。',
    rate_limit_exceeded: '目前 AI 請求太密集，請等一下再重試。',
    llm_backend_saturated: '學校 AI 伺服器目前忙碌，請稍後再試。',
    llm_backend_error: '學校 AI 伺服器發生暫時性錯誤，請稍後再試。',
    llm_api_key_missing: '學校 AI API key 尚未設定，請聯絡課程管理員。',
    llm_auth_error: '學校 AI API key 被供應商拒絕，請聯絡課程管理員更新設定。',
    llm_model_not_found: '管理員設定的 AI 模型目前不可用，請檢查 AI Provider 的模型名稱。',
    llm_rate_limited: 'AI 供應商正在限制請求量，請等一下再重試。',
    llm_quota_exceeded: 'AI 供應商帳戶額度或付款設定已達限制，請聯絡課程管理員。',
    llm_overloaded: 'AI 供應商目前過載或服務不穩，請稍後再試。',
    llm_provider_unavailable: 'AI 供應商暫時無法使用，請稍後再試。',
    llm_timeout: 'AI 供應商回應逾時，請稍後再試。',
    llm_network_error: '學校伺服器暫時連不到 AI 供應商，請稍後再試。',
    llm_provider_error: 'AI 供應商回傳錯誤，請稍後再試。',
    bad_evaluation_output: 'AI 評分回覆格式不正確，請重新評分一次。',
    no_token: '登入狀態已過期，請重新登入。',
    bad_token: '登入狀態已過期，請重新登入。',
    bad_token_type: '登入狀態已過期，請重新登入。',
  },
};

export function normalizeAiFailure(err, locale = 'en') {
  const lang = locale === 'zh' ? 'zh' : 'en';
  const error = err?.data?.error || err?.error || err || {};
  const code = err?.code || error.code || (err?.status === 429 || error.upstreamStatus === 429 ? 'rate_limit_exceeded' : 'llm_provider_error');
  const provider = error.provider || err?.provider || null;
  const status = error.upstreamStatus || err?.status || null;
  const retryable = error.retryable ?? err?.retryable ?? !['llm_auth_error', 'llm_api_key_missing', 'llm_model_not_found', 'institution_llm_not_configured', 'institution_budget_exceeded'].includes(code);
  const copy = AI_ERROR_COPY[lang][code] || AI_ERROR_COPY[lang].default;
  const meta = [
    `${lang === 'zh' ? '診斷代碼' : 'Diagnostic code'}: ${code}`,
    provider ? `Provider: ${provider}` : null,
    status ? `HTTP: ${status}` : null,
    retryable === false ? (lang === 'zh' ? '需要管理員處理' : 'Admin action needed') : null,
  ].filter(Boolean).join(' · ');
  return {
    code,
    provider,
    status,
    retryable,
    message: copy,
    detail: meta,
    adminDetail: error.detail || err?.message || error.message || '',
  };
}

export function aiErrorForDisplay(err, locale, extra = {}) {
  return { ...normalizeAiFailure(err, locale), ...extra };
}

export async function readLlmJson(res, locale, fallbackMessage) {
  let data = null;
  try { data = await res.json(); } catch { data = null; }
  if (!res.ok || data?.error) {
    const diagnostic = normalizeAiFailure({ status: res.status, data: data || { error: { message: fallbackMessage } } }, locale);
    const e = new Error(diagnostic.message);
    Object.assign(e, diagnostic);
    throw e;
  }
  return data;
}

export async function getPatientReply(scenario, history, currentArousal, locale = 'en') {
  const outputLanguage = llmLanguageForLocale(locale);
  const system = `${scenario.persona}

IMPORTANT OUTPUT FORMAT:
After your in-character reply, on a NEW LINE, output exactly this format (no other text):
[AROUSAL: <integer 0-100>]

AROUSAL represents the patient's current physiological/emotional activation:
- 0-20: very low (deep depression, dissociation, numbness)
- 20-40: low (calm, tired, withdrawn)
- 40-60: moderate (baseline alert)
- 60-80: elevated (anxiety, anger, agitation)
- 80-100: very high (panic, mania, acute crisis)

Baseline for this patient at scene start: ${scenario.baselineArousal}.
Current arousal before this turn: ${currentArousal}.
Adjust arousal based on whether the clinician's last message helped or harmed — move gradually, usually ±5 to ±15 per turn unless something dramatic happens.

Stay fully in character in the reply. Do not mention arousal in the dialogue.

LANGUAGE RULE: The current interface language is ${outputLanguage}. Always reply in ${outputLanguage}, even if the clinician uses another language. Stay in character regardless of language.`;

  const messages = history.map(m => ({ role: m.role === 'patient' ? 'assistant' : 'user', content: m.text }));
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      max_tokens: 1000, system, messages,
      ragScenarioId: scenario.id,
      ragSpecialty: scenario.specialty,
      ragCategory: scenario.category,
      ragTechniques: scenario.techniques,
    }),
  });
  const data = await readLlmJson(res, locale, 'LLM call failed');
  const full = (data.content || []).map(c => c.text || '').join('').trim();
  const arousalMatch = full.match(/\[AROUSAL:\s*(\d+)\s*\]/i);
  const arousal = arousalMatch ? Math.max(0, Math.min(100, parseInt(arousalMatch[1]))) : currentArousal;
  const reply = full.replace(/\[AROUSAL:\s*\d+\s*\]/i, '').trim();
  return { reply, arousal };
}


// Pick a supervisor role that matches the scenario's specialty so the LLM's
// feedback uses the right clinical frame (e.g., an ED attending for
// emergency scenarios, not a psychiatry supervisor).
export function supervisorRoleFor(specialty) {
  switch (specialty) {
    case 'emergency':  return 'senior emergency medicine attending';
    case 'internal':   return 'senior internal medicine attending';
    case 'surgery':    return 'senior surgical attending';
    case 'obgyn':      return 'senior obstetrics / gynaecology attending';
    case 'pediatrics': return 'senior paediatric attending';
    case 'family':     return 'senior family medicine attending';
    case 'neurology':  return 'senior neurology attending';
    case 'palliative': return 'senior palliative care attending';
    case 'critical':   return 'senior critical care attending';
    case 'psychiatry':
    default:           return 'senior psychiatry supervisor';
  }
}
export function expertRoleFor(specialty) {
  switch (specialty) {
    case 'emergency':  return 'expert emergency physician';
    case 'internal':   return 'expert internist';
    case 'surgery':    return 'expert surgeon';
    case 'obgyn':      return 'expert obstetrician-gynaecologist';
    case 'pediatrics': return 'expert paediatrician';
    case 'family':     return 'expert family physician';
    case 'neurology':  return 'expert neurologist';
    case 'palliative': return 'expert palliative care physician';
    case 'critical':   return 'expert intensivist';
    case 'psychiatry':
    default:           return 'expert psychiatrist';
  }
}

export async function evaluateSession(scenario, history, locale = 'en') {
  const transcript = history.map((m, i) => `[${i}] ${m.role === 'patient' ? 'PATIENT' : 'CLINICIAN'}: ${m.text}`).join('\n');
  const outputLanguage = llmLanguageForLocale(locale);

  const api = getApi();
  if (runtimeConfig.useServerEvaluation && api) {
    try {
      const payloadTranscript = history.map((m) => ({
        role: m.role === 'patient' ? 'patient' : 'user',
        text: String(m.text || '').slice(0, 4000),
        ...(m.arousal != null ? { arousal: m.arousal } : {}),
      }));
      const data = await api.post('/api/evaluations/session', {
        scenarioId: scenario.id,
        transcript: payloadTranscript,
        locale,
      });
      return { ...data.evaluation, evaluationToken: data.evaluationToken };
    } catch (err) {
      if (runtimeConfig.requireServerEvaluation) throw err;
      console.warn('[evaluation] server evaluation failed, using proxy fallback:', err?.message || err);
    }
  }

  if (runtimeConfig.requireServerEvaluation) {
    throw new Error('Server evaluation is required for this environment. Please sign in and retry.');
  }

  const system = `You are a ${supervisorRoleFor(scenario.specialty)} evaluating a clinical communication session.

Scenario: ${scenario.title} — ${scenario.background}
Core techniques: ${scenario.techniques.join(', ')}

Return ONLY JSON.
All human-readable JSON string values must be written in ${outputLanguage}. Keep JSON keys exactly as specified.

Schema:
{
  "scores": { "empathy": 0-10, "technique": 0-10, "safety": 0-10, "overall": 0-10 },
  "techniquesUsed": ["technique name", ...],
  "strengths": "2 sentences, specific",
  "growth": "2 sentences, specific and actionable",
  "keyMoments": [
    { "turnIndex": <clinician turn index>, "type": "strength"|"miss", "note": "...", "suggestion": "first-person model line or null" }
  ]
}

Max 5 key moments on CLINICIAN turns only.
Scoring: 0–3 needs improvement, 4–6 adequate, 7–8 good, 9–10 excellent.`;

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      max_tokens: 1000, system,
      messages: [{ role: 'user', content: `Transcript:\n${transcript}` }],
      ragScenarioId: scenario.id,
      ragSpecialty: scenario.specialty,
      ragCategory: scenario.category,
      ragTechniques: scenario.techniques,
    }),
  });
  const data = await readLlmJson(res, locale, 'Evaluation failed');
  const raw = (data.content || []).map(c => c.text || '').join('').trim();
  return JSON.parse(raw.replace(/```json|```/g, '').trim());
}

export async function generateExpertSession(scenario, userTranscript, locale = 'en') {
  const traineeSummary = userTranscript.map((m, i) => `[${i}] ${m.role === 'patient' ? 'Patient' : 'Trainee'}: ${m.text}`).join('\n');
  const turnCount = Math.min(10, userTranscript.length);
  const outputLanguage = llmLanguageForLocale(locale);
  const system = `You are an ${expertRoleFor(scenario.specialty)} demonstrating ideal clinical communication.

Scenario: ${scenario.title} — ${scenario.background}
Patient persona: ${scenario.persona.slice(0, 300)}...
Core techniques: ${scenario.techniques.join(', ')}

Return ONLY JSON.
All human-readable JSON string values must be written in ${outputLanguage}. Keep JSON keys exactly as specified.

Schema:
{
  "expertTranscript": [{ "role": "patient", "text": "..." }, { "role": "clinician", "text": "..." }, ...],
  "whatExpertDoesDifferently": "2-3 sentences contrasting expert with typical trainee pitfalls."
}

~${turnCount} turns alternating starting with patient; patient stays in persona.`;
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      max_tokens: 2000, system,
      messages: [{ role: 'user', content: `Trainee transcript:\n${traineeSummary}` }],
      ragScenarioId: scenario.id,
      ragSpecialty: scenario.specialty,
      ragCategory: scenario.category,
      ragTechniques: scenario.techniques,
    }),
  });
  const data = await readLlmJson(res, locale, 'Expert generation failed');
  const raw = (data.content || []).map(c => c.text || '').join('').trim();
  return JSON.parse(raw.replace(/```json|```/g, '').trim());
}

// ─────────────────────────────────────────────────────────────
// Voice
// ─────────────────────────────────────────────────────────────
