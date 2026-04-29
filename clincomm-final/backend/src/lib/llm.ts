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

// ═════════════════════════════════════════════════════════════
// ANTHROPIC
// ═════════════════════════════════════════════════════════════
async function callAnthropic(req: LLMRequest, apiKey: string): Promise<LLMResponse> {
  if (!apiKey) throw new LLMError(500, 'No Anthropic API key provided', 'anthropic');
  const model = req.model || DEFAULT_MODELS.anthropic;

  const res = await fetch('https://api.anthropic.com/v1/messages', {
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
    throw new LLMError(res.status, `Anthropic API error: ${errText}`, 'anthropic');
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
  if (!apiKey) throw new LLMError(500, 'No OpenAI API key provided', 'openai');
  const model = req.model || DEFAULT_MODELS.openai;

  const messages: Array<{ role: string; content: string }> = [];
  if (req.system) messages.push({ role: 'system', content: req.system });
  for (const m of req.messages) messages.push(m);

  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages,
      max_tokens: req.max_tokens ?? 1000,
      ...(req.temperature != null ? { temperature: req.temperature } : {}),
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new LLMError(res.status, `OpenAI API error: ${errText}`, 'openai');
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
  if (!apiKey) throw new LLMError(500, 'No Google API key provided', 'google');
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

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new LLMError(res.status, `Google API error: ${errText}`, 'google');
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
  constructor(public status: number, message: string, public provider: Provider) {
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
      throw new LLMError(500, `Unknown provider: ${opts.provider}`, opts.provider);
  }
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
