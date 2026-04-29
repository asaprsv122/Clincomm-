// ─────────────────────────────────────────────────────────────
// ClinComm — Cloudflare Worker proxy for Anthropic API
// ─────────────────────────────────────────────────────────────
// Required secrets / vars:
//   wrangler secret put ANTHROPIC_KEY        # Anthropic API key
//   wrangler secret put PROXY_ACCESS_TOKEN   # shared secret the frontend must send
//   [vars] ALLOWED_ORIGINS = "https://your-app.example,https://..."  in wrangler.toml
// ─────────────────────────────────────────────────────────────

const ANTHROPIC_ENDPOINT = 'https://api.anthropic.com/v1/messages';

const RATE_LIMIT = {
  WINDOW_MS: 60 * 1000,
  MAX_REQUESTS: 30,
};

const ipBuckets = new Map();

function checkRateLimit(ip) {
  const now = Date.now();
  const bucket = ipBuckets.get(ip) || { count: 0, windowStart: now };
  if (now - bucket.windowStart > RATE_LIMIT.WINDOW_MS) {
    bucket.count = 0;
    bucket.windowStart = now;
  }
  bucket.count += 1;
  ipBuckets.set(ip, bucket);
  return bucket.count <= RATE_LIMIT.MAX_REQUESTS;
}

function parseAllowedOrigins(env) {
  return (env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

function corsHeaders(origin, env) {
  const allowed = parseAllowedOrigins(env);
  const allow = allowed.includes(origin) ? origin : null;
  const headers = {
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Proxy-Token, anthropic-version',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin',
  };
  if (allow) headers['Access-Control-Allow-Origin'] = allow;
  return headers;
}

function timingSafeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function jsonError(status, message, origin, env) {
  return new Response(JSON.stringify({ error: { message } }), {
    status,
    headers: { ...corsHeaders(origin, env), 'Content-Type': 'application/json' },
  });
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('origin') || '';
    const allowed = parseAllowedOrigins(env);

    // Reject browser calls from unknown origins up front.
    if (origin && !allowed.includes(origin)) {
      return new Response('Forbidden origin', { status: 403 });
    }

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(origin, env) });
    }

    if (request.method !== 'POST') {
      return jsonError(405, 'Method Not Allowed', origin, env);
    }

    if (!env.ANTHROPIC_KEY || !env.PROXY_ACCESS_TOKEN) {
      return jsonError(500, 'Worker not configured.', origin, env);
    }

    // Require a proxy token header matching the configured shared secret.
    // A separate header keeps this independent of the user's backend access
    // token (which may be carried in the Authorization header for other paths).
    const proxyToken = request.headers.get('x-proxy-token') || '';
    if (!proxyToken || !timingSafeEqual(proxyToken, env.PROXY_ACCESS_TOKEN)) {
      return jsonError(401, 'Unauthorized', origin, env);
    }

    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
    if (!checkRateLimit(ip)) {
      return jsonError(429, 'Rate limit exceeded. Try again in a minute.', origin, env);
    }

    const body = await request.text();
    if (body.length > 100_000) {
      return jsonError(413, 'Request body too large.', origin, env);
    }

    try {
      const upstream = await fetch(ANTHROPIC_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': env.ANTHROPIC_KEY,
          'anthropic-version': '2023-06-01',
        },
        body,
      });

      const respBody = await upstream.text();
      return new Response(respBody, {
        status: upstream.status,
        headers: {
          ...corsHeaders(origin, env),
          'Content-Type': 'application/json',
        },
      });
    } catch {
      return jsonError(502, 'Upstream fetch failed.', origin, env);
    }
  },
};
