const baseUrl = (process.env.SMOKE_BASE_URL || process.env.API_BASE_URL || '').replace(/\/+$/, '');
const institutionShortCode = process.env.SMOKE_INSTITUTION_SHORT_CODE;
const email = process.env.SMOKE_ADMIN_EMAIL;
const password = process.env.SMOKE_ADMIN_PASSWORD;

if (!baseUrl) {
  throw new Error('Set SMOKE_BASE_URL, for example https://clincomm-expo-api.onrender.com');
}
if (!institutionShortCode || !email || !password) {
  throw new Error('Set SMOKE_INSTITUTION_SHORT_CODE, SMOKE_ADMIN_EMAIL, and SMOKE_ADMIN_PASSWORD');
}

async function request(method, path, token, body) {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body == null ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : {};
  if (!res.ok) {
    throw new Error(`${method} ${path} failed ${res.status}: ${JSON.stringify(data)}`);
  }
  return data && data.success === true && Object.prototype.hasOwnProperty.call(data, 'data')
    ? data.data
    : data;
}

async function check(label, fn) {
  const result = await fn();
  console.log(`PASS ${label}`);
  return result;
}

const health = await check('/health', () => request('GET', '/health'));
if (health.ok !== true || health.db !== 'connected') {
  throw new Error(`/health returned unhealthy status: ${JSON.stringify(health)}`);
}

const login = await check('/api/auth/login', () => request('POST', '/api/auth/login', undefined, {
  institutionShortCode,
  email,
  password,
}));
if (!login.accessToken) {
  throw new Error('Login response did not include accessToken');
}

const token = login.accessToken;
const me = await check('/api/auth/me', () => request('GET', '/api/auth/me', token));
if (!me.user || me.user.role !== 'ADMIN') {
  throw new Error(`/api/auth/me did not return an admin user: ${JSON.stringify(me)}`);
}

const cohorts = await check('/api/cohorts', () => request('GET', '/api/cohorts', token));
if (!Array.isArray(cohorts.cohorts)) {
  throw new Error('/api/cohorts did not return a cohorts array');
}

const assignments = await check('/api/assignments', () => request('GET', '/api/assignments', token));
if (!Array.isArray(assignments.assignments)) {
  throw new Error('/api/assignments did not return an assignments array');
}

const readiness = await check('/api/admin/readiness', () => request('GET', '/api/admin/readiness', token));
if (!readiness.summary || !Array.isArray(readiness.checks)) {
  throw new Error('/api/admin/readiness did not return summary/checks');
}

await check('/api/admin/llm-health', () => request('GET', '/api/admin/llm-health?limit=5', token));

console.log(`Smoke test passed for ${baseUrl}`);
