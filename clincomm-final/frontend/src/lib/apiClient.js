// ─────────────────────────────────────────────────────────────
// API Client — single source of truth for backend communication
// ─────────────────────────────────────────────────────────────
// Handles:
//   - Optional Bearer token injection from in-memory storage
//   - Automatic refresh on 401 using HttpOnly refresh cookie
//   - JSON parsing + error normalization
//   - Base URL from VITE_API_BASE_URL env var (default: http://localhost:4000)
//
// Production posture: access tokens are kept in memory by default. The
// backend also sets HttpOnly access/refresh cookies, so page reloads can
// rehydrate via /api/auth/me without keeping JWTs in localStorage.
// ─────────────────────────────────────────────────────────────

function shouldUsePagesProxy() {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname;
  return host === 'clincomm.pages.dev' || host.endsWith('.clincomm.pages.dev');
}

const DEFAULT_API_BASE = typeof window !== 'undefined'
  ? `${window.location.protocol}//${window.location.hostname}:4000`
  : 'http://localhost:4000';
const API_BASE = (
  shouldUsePagesProxy()
    ? window.location.origin
    : (import.meta?.env?.VITE_API_BASE_URL || DEFAULT_API_BASE)
).replace(/\/$/, '');

const ACCESS_TOKEN_STORAGE = String(
  import.meta?.env?.VITE_ACCESS_TOKEN_STORAGE || (import.meta?.env?.DEV ? 'local' : 'memory')
).toLowerCase();
const USE_LOCAL_ACCESS = ACCESS_TOKEN_STORAGE === 'local';

const STORAGE_KEYS = {
  ACCESS: 'clincomm.accessToken',
  REFRESH: 'clincomm.refreshToken',
  USER: 'clincomm.user',
};

let memoryAccessToken = null;

export function unwrapApiResponse(data) {
  if (
    data
    && typeof data === 'object'
    && typeof data.success === 'boolean'
    && Object.prototype.hasOwnProperty.call(data, 'data')
    && Object.prototype.hasOwnProperty.call(data, 'error')
  ) {
    return data.success ? data.data : data;
  }
  return data;
}

function apiErrorPayload(data) {
  if (
    data
    && typeof data === 'object'
    && data.success === false
    && Object.prototype.hasOwnProperty.call(data, 'error')
  ) {
    return data.error || {};
  }
  return data?.error || {};
}

function safeLocalGet(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}
function safeLocalSet(key, value) {
  try { localStorage.setItem(key, value); } catch {}
}
function safeLocalRemove(key) {
  try { localStorage.removeItem(key); } catch {}
}

// ─── Token storage helpers ───
export const tokens = {
  getAccess: () => memoryAccessToken || (USE_LOCAL_ACCESS ? safeLocalGet(STORAGE_KEYS.ACCESS) : null),
  getRefresh: () => safeLocalGet(STORAGE_KEYS.REFRESH), // legacy only; new refresh token is HttpOnly cookie
  getUser: () => {
    try { return JSON.parse(safeLocalGet(STORAGE_KEYS.USER) || 'null'); }
    catch { return null; }
  },
  set: ({ accessToken, refreshToken, user }) => {
    if (accessToken) {
      memoryAccessToken = accessToken;
      if (USE_LOCAL_ACCESS) safeLocalSet(STORAGE_KEYS.ACCESS, accessToken);
      else safeLocalRemove(STORAGE_KEYS.ACCESS);
    }
    // Refresh tokens are carried by an HttpOnly cookie when the backend is used.
    // Do not persist newly issued refresh tokens in JS-readable storage.
    if (refreshToken) safeLocalRemove(STORAGE_KEYS.REFRESH);
    if (user) safeLocalSet(STORAGE_KEYS.USER, JSON.stringify(user));
  },
  clear: () => {
    memoryAccessToken = null;
    safeLocalRemove(STORAGE_KEYS.ACCESS);
    safeLocalRemove(STORAGE_KEYS.REFRESH);
    safeLocalRemove(STORAGE_KEYS.USER);
  },
  hasCachedIdentity: () => Boolean(memoryAccessToken || (USE_LOCAL_ACCESS && safeLocalGet(STORAGE_KEYS.ACCESS)) || safeLocalGet(STORAGE_KEYS.USER)),
  accessStorageMode: () => USE_LOCAL_ACCESS ? 'local' : 'memory',
};

// ─── Refresh lock — prevent parallel refresh attempts ───
let refreshPromise = null;

async function refreshAccessToken() {
  if (refreshPromise) return refreshPromise;
  const refreshToken = tokens.getRefresh();

  refreshPromise = fetch(`${API_BASE}/api/auth/refresh`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(refreshToken ? { refreshToken } : {}),
  }).then(async (res) => {
    if (!res.ok) { tokens.clear(); return null; }
    const data = unwrapApiResponse(await res.json());
    tokens.set({ accessToken: data.accessToken, refreshToken: data.refreshToken });
    return data.accessToken;
  }).catch(() => null).finally(() => { refreshPromise = null; });
  return refreshPromise;
}

// ─── Core request ───
// `schema` (optional): a Zod schema. If provided, the parsed JSON response is
// validated with schema.parse(). Mismatch throws — use this for endpoints whose
// shape the UI relies on for authorization or identity decisions.
async function request(method, path, { body, headers = {}, retry = true, raw = false, schema } = {}) {
  const url = path.startsWith('http') ? path : `${API_BASE}${path}`;
  const token = tokens.getAccess();
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;

  const res = await fetch(url, {
    method,
    credentials: 'include',
    headers: {
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body == null ? undefined : (isFormData ? body : JSON.stringify(body)),
  });

  // Auto-retry with refreshed token. This works even when access tokens are
  // memory-only because the refresh cookie is HttpOnly and sent via credentials.
  if (res.status === 401 && retry) {
    const fresh = await refreshAccessToken();
    if (fresh) return request(method, path, { body, headers, retry: false, raw, schema });
    tokens.clear();
    if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('clincomm:logout'));
  }

  if (raw) return res;

  const text = await res.text();
  let data = null;
  if (text) {
    try { data = JSON.parse(text); } catch { data = { text }; }
  }
  if (!res.ok) {
    const errorPayload = apiErrorPayload(data);
    const issueText = Array.isArray(errorPayload?.issues)
      ? errorPayload.issues
          .slice(0, 4)
          .map((issue) => {
            const field = Array.isArray(issue.path) && issue.path.length ? issue.path.join('.') : 'body';
            return `${field}: ${issue.message}`;
          })
          .join('; ')
      : '';
    const message = errorPayload?.message || `${method} ${path} failed: ${res.status}`;
    const err = new Error(issueText ? `${message}: ${issueText}` : message);
    err.status = res.status;
    err.code = errorPayload?.code;
    err.data = data;
    throw err;
  }
  data = unwrapApiResponse(data);
  if (schema) {
    const parsed = schema.safeParse(data);
    if (!parsed.success) {
      const err = new Error(`${method} ${path} returned unexpected shape`);
      err.status = 502;
      err.code = 'bad_response_shape';
      err.issues = parsed.error.issues;
      throw err;
    }
    return parsed.data;
  }
  return data;
}

export const api = {
  get: (path, opts) => request('GET', path, opts),
  post: (path, body, opts) => request('POST', path, { body, ...opts }),
  patch: (path, body, opts) => request('PATCH', path, { body, ...opts }),
  put: (path, body, opts) => request('PUT', path, { body, ...opts }),
  delete: (path, opts) => request('DELETE', path, opts),
  raw: (method, path, opts) => request(method, path, { ...opts, raw: true }),
  refreshAuth: () => refreshAccessToken(),

  authHeader: () => {
    const token = tokens.getAccess();
    return token ? { Authorization: `Bearer ${token}` } : {};
  },
  hasCachedIdentity: () => tokens.hasCachedIdentity(),
  accessStorageMode: () => tokens.accessStorageMode(),
  unwrap: unwrapApiResponse,

  // Download a file stream (for xlsx/pdf) — returns a Blob, triggers download
  download: async (path, filename) => {
    const res = await request('GET', path, { raw: true });
    if (!res.ok) throw new Error(`Download failed: ${res.status}`);
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },

  baseUrl: () => API_BASE,
};
