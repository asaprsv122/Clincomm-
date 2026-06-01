// ─────────────────────────────────────────────────────────────
// Runtime feature flags
// ─────────────────────────────────────────────────────────────
// Production deployments should run as real authenticated tenants. Sample
// shortcuts and local/offline persistence are opt-in so an institution-facing
// deployment does not expose sample data or let students bypass account sign-in.
// ─────────────────────────────────────────────────────────────

function envFlag(name, defaultValue = false) {
  const raw = import.meta.env?.[name];
  if (raw == null || raw === '') return defaultValue;
  if (typeof raw === 'boolean') return raw;
  const normalized = String(raw).trim().toLowerCase();
  if (['1', 'true', 'yes', 'y', 'on'].includes(normalized)) return true;
  if (['0', 'false', 'no', 'n', 'off'].includes(normalized)) return false;
  return defaultValue;
}

function envNumber(name, defaultValue = 0) {
  const raw = import.meta.env?.[name];
  if (raw == null || raw === '') return defaultValue;
  const value = Number(raw);
  return Number.isFinite(value) ? value : defaultValue;
}

const isDev = Boolean(import.meta.env?.DEV);
const allowLocalRecordFallback = envFlag('VITE_ALLOW_LOCAL_RECORD_FALLBACK', isDev);

export const runtimeConfig = Object.freeze({
  enableDemoAccounts: envFlag('VITE_ENABLE_DEMO_ACCOUNTS', isDev),
  allowAnonymousDemo: envFlag('VITE_ALLOW_ANON_DEMO', false),
  allowLocalRecordFallback,
  allowEducatorSampleData: envFlag('VITE_ALLOW_EDUCATOR_SAMPLE_DATA', isDev),
  showErrorStacks: envFlag('VITE_SHOW_ERROR_STACKS', isDev),
  useServerEvaluation: envFlag('VITE_USE_SERVER_EVALUATION', true),
  requireServerEvaluation: envFlag('VITE_REQUIRE_SERVER_EVALUATION', !isDev),
  defaultInstitutionCode: import.meta.env?.VITE_DEFAULT_INSTITUTION_CODE || (isDev ? 'demo' : ''),
  sentryDsn: import.meta.env?.VITE_SENTRY_DSN || '',
  sentryEnvironment: import.meta.env?.VITE_SENTRY_ENVIRONMENT || (isDev ? 'development' : 'production'),
  sentryRelease: import.meta.env?.VITE_SENTRY_RELEASE || '',
  sentryTracesSampleRate: Math.max(0, Math.min(1, envNumber('VITE_SENTRY_TRACES_SAMPLE_RATE', 0))),
});
