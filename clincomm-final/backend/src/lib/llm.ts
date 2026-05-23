// ─────────────────────────────────────────────────────────────
// LLM Provider Abstraction
// ─────────────────────────────────────────────────────────────
// Goal: one endpoint (/api/proxy/llm) that works with Anthropic,
// OpenAI, or Google Gemini. Frontend stays on the Anthropic Messages
// API shape it was written for; this module translates both directions.
//
// Switch provider via env:   LLM_PROVIDER=anthropic|openai|google
// Each provider has its own key:
//   ANTHROPIC_KEY=sk-ant-...
//   OPENAI_KEY=sk-...
//   GOOGLE_KEY=AIza...
//
// ── Input shape (what frontend sends) ──
//   {
//     model: 'claude-sonnet-4-20250514',    // opt, per-provider default if absent
//     max_tokens: 1000,
//     system: 'You are Sarah...',            // opt
//     messages: [
//       { role: 'user'|'assistant', content: 'text' }, ...
//     ]
//   }
//
// ── Output shape (what frontend receives, always) ──
//   {
//     content: [{ type: 'text', text: '...' }],
//     usage: { input_tokens, output_tokens },
//     model: '...',
//     stop_reason: 'end_turn'|'max_tokens'|'other'
//   }
// ─────────────────────────────────────────────────────────────

export type Provider = 'anthropic' | 'openai' | 'google';

export interface LLMMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface LLMRequest {
  model?: string;
  max_tokens?: number;
  system?: string;
  messages: LLMMessage[];
  temperature?: number;
}

export interface LLMResponse {
  content: Array<{ type: 'text'; text: string }>;
  usage: { input_tokens: number; output_tokens: number };
  model: string;
  stop_reason: 'end_turn' | 'max_tokens' | 'other';
}

export type LLMErrorCode =
  | 'llm_api_key_missing'
  | 'llm_auth_error'
  | 'llm_model_not_found'
  | 'llm_rate_limited'
  | 'llm_quota_exceeded'
  | 'llm_overloaded'
  | 'llm_provider_unavailable'
  | 'llm_timeout'
  | 'llm_network_error'
  | 'llm_output_limit_reached'
  | 'llm_provider_error'
  | 'llm_provider_unknown';

// ─── Default models per provider (kept current as of April 2026) ───
const DEFAULT_MODELS: Record<Provider, string> = {
  anthropic: 'claude-3-5-haiku-20241022',
  openai: 'gpt-4o',
  google: 'gemini-2.0-flash',
};

// ─── Resolve which provider to use, with per-request override ───
export function resolveProvider(modelHint?: string): Provider {
  // Model name can imply provider
  if (modelHint) {
    if (modelHint.startsWith('claude')) return 'anthropic';
    if (modelHint.startsWith('gpt') || modelHint.startsWith('o1') || modelHint.startsWith('o3') || modelHint.startsWith('o4')) return 'openai';
    if (modelHint.startsWith('gemini')) return 'google';
  }
  // Otherwise fall back to env default
  const envProvider = (process.env.LLM_PROVIDER || 'anthropic').toLowerCase() as Provider;
  if (!['anthropic', 'openai', 'google'].includes(envProvider)) {
    throw new Error(`Invalid LLM_PROVIDER: ${envProvider}. Must be anthropic|openai|google.`);
  }
  return envProvider;
}

function classifyLlmError(status: number, detail: string): LLMErrorCode {
  const text = detail.toLowerCase();
  if (status === 401 || status === 403 || text.includes('invalid x-api-key') || text.includes('authentication_error') || text.includes('invalid api key')) {
    return 'llm_auth_error';
  }
  if (status === 404 || text.includes('not_found_error') || text.includes('model_not_found') || text.includes('model:')) {
    return 'llm_model_not_found';
  }
  if (status === 429) {
    if (text.includes('quota') || text.includes('credit') || text.includes('billing') || text.includes('balance') || text.includes('insufficient')) {
      return 'llm_quota_exceeded';
    }
    return 'llm_rate_limited';
  }
  if (
    text.includes('max_tokens or model output limit') ||
    text.includes('max_output_tokens') ||
    text.includes('max_completion_tokens') ||
    text.includes('output limit was reached') ||
    text.includes('ran out of tokens')
  ) {
    return 'llm_output_limit_reached';
  }
  if (status === 529 || text.includes('overloaded') || text.includes('capacity')) {
    return 'llm_overloaded';
  }
  if (status === 502 || status === 503 || status === 504 || status >= 500) {
    return 'llm_provider_unavailable';
  }
  return 'llm_provider_error';
}

export function isRetryableLlmError(code: LLMErrorCode): boolean {
  return [
    'llm_rate_limited',
    'llm_overloaded',
    'llm_provider_unavailable',
    'llm_timeout',
    'llm_network_error',
  ].includes(code);
}

function httpStatusForLlmError(error: LLMError): number {
  if (error.code === 'llm_rate_limited' || error.code === 'llm_quota_exceeded') return 429;
  if (error.code === 'llm_output_limit_reached') return 400;
  if (error.code === 'llm_timeout') return 504;
  return 503;
}

async function fetchWithLlmTimeout(provider: Provider, url: string, init: RequestInit): Promise<Response> {
  const timeoutMs = Number(process.env.LLM_FETCH_TIMEOUT_MS || 60_000);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (err: any) {
    if (err?.name === 'AbortError') {
      throw new LLMError(504, `${provider} API timed out after ${timeoutMs}ms`, provider, 'llm_timeout', true);
    }
    throw new LLMError(502, `${provider} API network error: ${err?.message || String(err)}`, provider, 'llm_network_error', true);
  } finally {
    clearTimeout(timer);
  }
}

function throwLlmUpstreamError(provider: Provider, status: number, detail: string): never {
  const code = classifyLlmError(status, detail);
  const label = provider === 'anthropic' ? 'Anthropic' : provider === 'openai' ? 'OpenAI' : 'Google';
  throw new LLMError(status, `${label} API error: ${detail}`, provider, code, isRetryableLlmError(code));
}

export function publicLlmErrorMessage(error: LLMError): string {
  switch (error.code) {
    case 'llm_api_key_missing':
      return 'The institution AI API key is not configured.';
    case 'llm_auth_error':
      return 'The institution AI API key was rejected by the provider.';
    case 'llm_model_not_found':
      return 'The configured AI model is not available from the selected provider.';
    case 'llm_rate_limited':
      return 'The AI provider is rate limiting requests. Please retry shortly.';
    case 'llm_quota_exceeded':
      return 'The AI provider account has reached its quota or billing limit.';
    case 'llm_overloaded':
      return 'The AI provider is currently overloaded. Please retry shortly.';
    case 'llm_provider_unavailable':
      return 'The AI provider is temporarily unavailable.';
    case 'llm_timeout':
      return 'The AI provider request timed out.';
    case 'llm_network_error':
      return 'The server could not reach the AI provider.';
    case 'llm_output_limit_reached':
      return 'The configured AI output limit is too low for this model.';
    default:
      return 'The AI provider returned an error.';
  }
}

export function llmErrorHttpResponse(error: LLMError) {
  return {
    status: httpStatusForLlmError(error),
    body: {
      error: {
        code: error.code,
        message: publicLlmErrorMessage(error),
        provider: error.provider,
        upstreamStatus: error.status,
        retryable: error.retryable,
        detail: error.message.slice(0, 1000),
      },
    },
  };
}

// ═════════════════════════════════════════════════════════════
// ANTHROPIC
// ═════════════════════════════════════════════════════════════
async function callAnthropic(req: LLMRequest, apiKey: string): Promise<LLMResponse> {
  if (!apiKey) throw new LLMError(500, 'No Anthropic API key provided', 'anthropic', 'llm_api_key_missing', false);
  const model = req.model || DEFAULT_MODELS.anthropic;

  const res = await fetchWithLlmTimeout('anthropic', 'https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model,
      max_tokens: req.max_tokens ?? 1000,
      system: req.system,
      messages: req.messages,
      ...(req.temperature != null ? { temperature: req.temperature } : {}),
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throwLlmUpstreamError('anthropic', res.status, errText);
  }

  const data = await res.json() as any;
  return {
    content: Array.isArray(data.content)
      ? data.content.filter((c: any) => c.type === 'text').map((c: any) => ({ type: 'text', text: c.text }))
      : [{ type: 'text', text: '' }],
    usage: {
      input_tokens: data.usage?.input_tokens || 0,
      output_tokens: data.usage?.output_tokens || 0,
    },
    model: data.model || model,
    stop_reason: normalizeStopReason(data.stop_reason),
  };
}

// ═════════════════════════════════════════════════════════════
// OPENAI — translate to chat completions, then back to Anthropic shape
// ═════════════════════════════════════════════════════════════
async function callOpenAI(req: LLMRequest, apiKey: string): Promise<LLMResponse> {
  if (!apiKey) throw new LLMError(500, 'No OpenAI API key provided', 'openai', 'llm_api_key_missing', false);
  const model = req.model || DEFAULT_MODELS.openai;

  const messages: Array<{ role: string; content: string }> = [];
  if (req.system) messages.push({ role: 'system', content: req.system });
  for (const m of req.messages) messages.push(m);
  const tokenLimitField = model.startsWith('gpt-5') || model.startsWith('o')
    ? 'max_completion_tokens'
    : 'max_tokens';

  const res = await fetchWithLlmTimeout('openai', 'https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages,
      [tokenLimitField]: req.max_tokens ?? 1000,
      ...(req.temperature != null ? { temperature: req.temperature } : {}),
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throwLlmUpstreamError('openai', res.status, errText);
  }

  const data = await res.json() as any;
  const text = data.choices?.[0]?.message?.content || '';
  return {
    content: [{ type: 'text', text }],
    usage: {
      input_tokens: data.usage?.prompt_tokens || 0,
      output_tokens: data.usage?.completion_tokens || 0,
    },
    model: data.model || model,
    stop_reason: data.choices?.[0]?.finish_reason === 'length'
      ? 'max_tokens'
      : data.choices?.[0]?.finish_reason === 'stop'
        ? 'end_turn' : 'other',
  };
}

// ═════════════════════════════════════════════════════════════
// GOOGLE GEMINI
// ═════════════════════════════════════════════════════════════
async function callGoogle(req: LLMRequest, apiKey: string): Promise<LLMResponse> {
  if (!apiKey) throw new LLMError(500, 'No Google API key provided', 'google', 'llm_api_key_missing', false);
  const model = req.model || DEFAULT_MODELS.google;

  const contents = req.messages.map(m => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: m.content }],
  }));

  const body: any = {
    contents,
    generationConfig: {
      maxOutputTokens: req.max_tokens ?? 1000,
      ...(req.temperature != null ? { temperature: req.temperature } : {}),
    },
  };
  if (req.system) {
    body.systemInstruction = { parts: [{ text: req.system }] };
  }

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

  const res = await fetchWithLlmTimeout('google', url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errText = await res.text();
    throwLlmUpstreamError('google', res.status, errText);
  }

  const data = await res.json() as any;
  const text = data.candidates?.[0]?.content?.parts?.map((p: any) => p.text || '').join('') || '';
  const finishReason = data.candidates?.[0]?.finishReason;

  return {
    content: [{ type: 'text', text }],
    usage: {
      input_tokens: data.usageMetadata?.promptTokenCount || 0,
      output_tokens: data.usageMetadata?.candidatesTokenCount || 0,
    },
    model,
    stop_reason: finishReason === 'MAX_TOKENS' ? 'max_tokens'
      : finishReason === 'STOP' ? 'end_turn' : 'other',
  };
}

// ═════════════════════════════════════════════════════════════
// Public API
// ═════════════════════════════════════════════════════════════
export class LLMError extends Error {
  constructor(
    public status: number,
    message: string,
    public provider: Provider,
    public code: LLMErrorCode = 'llm_provider_error',
    public retryable: boolean = isRetryableLlmError(code),
  ) {
    super(message);
  }
}

function normalizeStopReason(s: any): 'end_turn' | 'max_tokens' | 'other' {
  if (s === 'end_turn' || s === 'stop_sequence') return 'end_turn';
  if (s === 'max_tokens') return 'max_tokens';
  return 'other';
}

export interface CallLLMOptions {
  provider: Provider;
  apiKey: string;
}

export interface ResilientCallLLMOptions extends CallLLMOptions {
  attempts?: number;
  retryDelayMs?: number;
  fallbackProvider?: Provider;
  fallbackApiKey?: string;
  fallbackModel?: string;
  fallbackToDefaultModel?: boolean;
}

export interface ResilientLLMResponse {
  response: LLMResponse;
  provider: Provider;
  fallbackUsed: boolean;
  fallbackReason?: 'provider_default' | 'backup_provider';
  attempts: number;
}

export function isModelNotFoundLlmError(err: unknown): boolean {
  if (!(err instanceof LLMError)) return false;
  const msg = err.message.toLowerCase();
  return err.code === 'llm_model_not_found'
    || msg.includes('not_found_error')
    || msg.includes('model:')
    || msg.includes('model_not_found');
}

export function isTransientLlmError(err: unknown): boolean {
  return err instanceof LLMError
    && err.retryable
    && ['llm_overloaded', 'llm_provider_unavailable', 'llm_timeout', 'llm_network_error'].includes(err.code);
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function requestWithoutModel(req: LLMRequest): LLMRequest {
  const { model: _model, ...rest } = req;
  return rest;
}

function requestWithModel(req: LLMRequest, model?: string): LLMRequest {
  if (!model) return requestWithoutModel(req);
  return { ...req, model };
}

/**
 * The single entry point. Caller must supply both provider and apiKey.
 * In production, these come from the caller's Institution record (decrypted).
 * In development/CLI, these can come from env.
 */
export async function callLLM(req: LLMRequest, opts: CallLLMOptions): Promise<LLMResponse> {
  switch (opts.provider) {
    case 'anthropic': return callAnthropic(req, opts.apiKey);
    case 'openai':    return callOpenAI(req, opts.apiKey);
    case 'google':    return callGoogle(req, opts.apiKey);
    default:
      throw new LLMError(500, `Unknown provider: ${opts.provider}`, opts.provider, 'llm_provider_unknown', false);
  }
}

/**
 * Production wrapper for student-facing calls. It smooths transient provider
 * 5xx/timeout/network failures with a short retry, then can fall back from a
 * configured model to the provider default when a single model is degraded.
 */
export async function callLLMResilient(req: LLMRequest, opts: ResilientCallLLMOptions): Promise<ResilientLLMResponse> {
  const attempts = Math.max(1, opts.attempts ?? 2);
  const retryDelayMs = Math.max(0, opts.retryDelayMs ?? 650);
  let lastErr: unknown = null;
  let primaryFailedWithTransient = false;
  let primaryFailedWithModelNotFound = false;

  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      const response = await callLLM(req, opts);
      return { response, provider: opts.provider, fallbackUsed: false, attempts: attempt };
    } catch (err) {
      lastErr = err;
      if (req.model && isModelNotFoundLlmError(err)) {
        primaryFailedWithModelNotFound = true;
        break;
      }
      const transient = isTransientLlmError(err);
      if (transient) primaryFailedWithTransient = true;
      if (!transient || attempt === attempts) break;
      await delay(retryDelayMs * attempt);
    }
  }

  if (primaryFailedWithModelNotFound && opts.fallbackToDefaultModel && req.model) {
    const response = await callLLM(requestWithoutModel(req), {
      provider: opts.provider,
      apiKey: opts.apiKey,
    });
    return { response, provider: opts.provider, fallbackUsed: true, fallbackReason: 'provider_default', attempts: attempts + 1 };
  }

  if (primaryFailedWithTransient && opts.fallbackProvider && opts.fallbackApiKey) {
    const response = await callLLM(requestWithModel(req, opts.fallbackModel), {
      provider: opts.fallbackProvider,
      apiKey: opts.fallbackApiKey,
    });
    return { response, provider: opts.fallbackProvider, fallbackUsed: true, fallbackReason: 'backup_provider', attempts: attempts + 1 };
  }

  if (opts.fallbackToDefaultModel && req.model) {
    const response = await callLLM(requestWithoutModel(req), {
      provider: opts.provider,
      apiKey: opts.apiKey,
    });
    return { response, provider: opts.provider, fallbackUsed: true, fallbackReason: 'provider_default', attempts: attempts + 1 };
  }

  throw lastErr;
}

// ─────────────────────────────────────────────────────────────
// Cost estimation (for per-institution budget tracking)
// ─────────────────────────────────────────────────────────────
// Prices in USD per 1M tokens. Current as of April 2026.
// Update when providers change pricing. For unknown models, falls back
// to a conservative estimate (Sonnet-like rates) so budget can't be
// bypassed by switching to an unpriced model.
interface ModelPricing { inputPerM: number; outputPerM: number; }

const PRICING: Record<string, ModelPricing> = {
  // Anthropic
  'claude-sonnet-4-20250514':     { inputPerM: 3.00,  outputPerM: 15.00 },
  'claude-3-7-sonnet-20250219':   { inputPerM: 3.00,  outputPerM: 15.00 },
  'claude-3-5-haiku-20241022':    { inputPerM: 0.80,  outputPerM: 4.00 },
  'claude-3-5-haiku-latest':      { inputPerM: 0.80,  outputPerM: 4.00 },
  'claude-opus-4-7':              { inputPerM: 15.00, outputPerM: 75.00 },
  'claude-opus-4-6':              { inputPerM: 15.00, outputPerM: 75.00 },
  'claude-sonnet-4-6':            { inputPerM: 3.00,  outputPerM: 15.00 },
  'claude-haiku-4-5-20251001':    { inputPerM: 0.80,  outputPerM: 4.00 },
  // OpenAI
  'gpt-5.5':                      { inputPerM: 5.00,  outputPerM: 30.00 },
  'gpt-5.4':                      { inputPerM: 2.50,  outputPerM: 15.00 },
  'gpt-5.4-mini':                 { inputPerM: 0.75,  outputPerM: 4.50 },
  'gpt-4o':                       { inputPerM: 2.50,  outputPerM: 10.00 },
  'gpt-4o-mini':                  { inputPerM: 0.15,  outputPerM: 0.60 },
  'o3-mini':                      { inputPerM: 1.10,  outputPerM: 4.40 },
  // Google
  'gemini-2.0-flash':             { inputPerM: 0.10,  outputPerM: 0.40 },
  'gemini-2.0-pro':               { inputPerM: 1.25,  outputPerM: 5.00 },
};

const FALLBACK_PRICING: ModelPricing = { inputPerM: 3.00, outputPerM: 15.00 };

/**
 * Estimate USD cost for a single LLM response. Conservative —
 * unknown models get Sonnet-like rates, not free.
 */
export function estimateCost(usage: { input_tokens: number; output_tokens: number }, model: string): number {
  const p = PRICING[model] ?? FALLBACK_PRICING;
  const inputCost  = (usage.input_tokens  / 1_000_000) * p.inputPerM;
  const outputCost = (usage.output_tokens / 1_000_000) * p.outputPerM;
  return inputCost + outputCost;
}

/**
 * Determine which provider a model name implies. Used when an institution
 * supplies a model override but no explicit provider.
 */
export function providerForModel(model: string): Provider | null {
  if (model.startsWith('claude')) return 'anthropic';
  if (model.startsWith('gpt') || model.startsWith('o1') || model.startsWith('o3') || model.startsWith('o4')) return 'openai';
  if (model.startsWith('gemini')) return 'google';
  return null;
}
