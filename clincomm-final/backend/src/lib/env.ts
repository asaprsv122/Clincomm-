import { config } from 'dotenv';
import { z } from 'zod';

config();

const envBoolean = z.preprocess((value) => {
  if (typeof value === 'boolean') return value;
  if (typeof value !== 'string') return value;

  const normalized = value.trim().toLowerCase();
  if (['true', '1', 'yes', 'y', 'on'].includes(normalized)) return true;
  if (['false', '0', 'no', 'n', 'off', ''].includes(normalized)) return false;
  return value;
}, z.boolean());

const envOptionalUrl = z.preprocess((value) => {
  if (typeof value === 'string' && value.trim() === '') return undefined;
  return value;
}, z.string().url().optional());

const schema = z.object({
  PORT: z.coerce.number().default(4000),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  LOG_LEVEL: z.string().default('info'),

  DATABASE_URL: z.string().url(),
  CORS_ORIGINS: z.string().default('http://localhost:5173'),

  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 chars'),
  JWT_ISSUER: z.string().default('clincomm'),
  JWT_ACCESS_TTL: z.string().default('15m'),
  JWT_REFRESH_TTL: z.string().default('30d'),

  TOOL_BASE_URL: z.string().url(),
  TOOL_NAME: z.string().default('ClinComm'),
  TOOL_DESCRIPTION: z.string().default('Evidence-based simulated patient training'),

  FRONTEND_BASE_URL: z.string().url().default('http://localhost:5173'),

  // LLM provider keys — only used by the seed script to bootstrap the
  // local sample institution. In production, each institution sets its own key
  // via the admin console; runtime reads from the (encrypted) DB field.
  ANTHROPIC_KEY: z.string().optional(),
  OPENAI_KEY: z.string().optional(),
  GOOGLE_KEY: z.string().optional(),

  // REQUIRED for runtime — used to encrypt per-institution API keys at rest.
  FIELD_ENCRYPTION_KEY: z.string().min(32,
    'FIELD_ENCRYPTION_KEY must be at least 32 chars. Generate with: openssl rand -base64 48'),

  // Cost-control knobs (defaults in middleware when unset)
  LLM_RATE_LIMIT_PER_MIN: z.coerce.number().int().positive().default(20),
  LLM_MAX_CONCURRENT: z.coerce.number().int().positive().default(10),
  LLM_MAX_TOKENS: z.coerce.number().int().positive().default(2000),
  LLM_ALLOW_CLIENT_MODEL_OVERRIDE: envBoolean.default(false),
  LLM_ALLOW_RAG_OPTOUT: envBoolean.default(false),

  // Evaluation integrity: production requires evaluations to be issued by
  // the backend and attached as a signed token when sessions are saved.
  EVALUATION_REQUIRE_SIGNED: envBoolean.optional(),
  EVALUATION_TOKEN_TTL: z.string().default('24h'),

  // Data-governance knobs for production operations. These do not run automatically;
  // admins can inspect and run dry-run purges via /api/admin/privacy/retention.
  SESSION_RETENTION_DAYS: z.coerce.number().int().positive().default(365),
  EXPORT_RETENTION_DAYS: z.coerce.number().int().positive().default(30),
  RETENTION_PURGE_DRY_RUN_DEFAULT: envBoolean.default(true),

  SENTRY_DSN: envOptionalUrl,
  SENTRY_ENVIRONMENT: z.string().optional(),
  SENTRY_RELEASE: z.string().optional(),
  SENTRY_TRACES_SAMPLE_RATE: z.coerce.number().min(0).max(1).default(0),

  REDIS_URL: z.string().optional(),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error('❌ Invalid environment configuration:');
  console.error(parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = {
  ...parsed.data,
  EVALUATION_REQUIRE_SIGNED: parsed.data.EVALUATION_REQUIRE_SIGNED ?? (parsed.data.NODE_ENV === 'production'),
};

const deploymentCorsOrigins = [
  // Cloudflare Pages production and current preview domains.
  // Keep these as a deployment safety net so Render env drift does not break login.
  'https://clincomm.pages.dev',
  'https://d9ca1913.clincomm.pages.dev',
];

export const corsOrigins = Array.from(new Set([
  ...env.CORS_ORIGINS.split(',').map((s) => s.trim()).filter(Boolean),
  env.FRONTEND_BASE_URL,
  ...deploymentCorsOrigins,
]));

export function isAllowedCorsOrigin(origin: string): boolean {
  if (corsOrigins.includes(origin)) return true;

  try {
    const url = new URL(origin);
    return url.protocol === 'https:' && (
      url.hostname === 'clincomm.pages.dev' ||
      url.hostname.endsWith('.clincomm.pages.dev')
    );
  } catch {
    return false;
  }
}
