import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { pinoHttp } from 'pino-http';
import { z } from 'zod';
import { createHash } from 'node:crypto';
import { env, corsOrigins, isAllowedCorsOrigin } from './lib/env.js';
import { logger } from './lib/logger.js';
import { errorHandler } from './middleware/auth.js';
import { authRouter } from './routes/auth.js';
import { sessionsRouter } from './routes/sessions.js';
import { cohortsRouter } from './routes/cohorts.js';
import { assignmentsRouter } from './routes/assignments.js';
import { reviewsRouter } from './routes/reviews.js';
import { analyticsRouter } from './routes/analytics.js';
import { ltiRouter } from './routes/lti.js';
import { adminRouter } from './routes/admin.js';
import { ragAdminRouter } from './routes/ragAdmin.js';
import { exportsRouter } from './routes/exports.js';
import { evaluationsRouter } from './routes/evaluations.js';
import { privacyRouter } from './routes/privacy.js';
import { scenariosRouter } from './routes/scenarios.js';
import { callLLMResilient, LLMError, llmErrorHttpResponse, providerForModel, estimateCost, type LLMMessage, type Provider } from './lib/llm.js';
import { rateLimit, createConcurrencyLimiter, setRateLimitStore } from './middleware/rateLimit.js';
import { responseEnvelope } from './middleware/responseEnvelope.js';
import { RedisRateLimitStore } from './lib/redisRateLimitStore.js';
import { createOpenApiDocument } from './lib/openapi.js';
import { captureException, initSentry } from './lib/sentry.js';
import { requireAuth, requireRole } from './middleware/auth.js';
import { audit } from './middleware/audit.js';
import { decryptField } from './lib/crypto.js';
import { prisma } from './lib/prisma.js';
import { retrieveChunks, formatChunksForPrompt, citationForChunk } from './lib/ragRetriever.js';
import { retryBackground } from './lib/retry.js';

// Crash loudly on unexpected promise failures rather than entering a half-broken state.
// Why: request handlers use .catch(log) for fire-and-forget writes (audit, usage), but a
// library-level unhandled rejection should fail fast so the process manager can restart.
process.on('unhandledRejection', (reason) => {
  captureException(reason, { fatal: true, type: 'unhandledRejection' });
  logger.fatal({ reason: reason instanceof Error ? reason.stack : reason }, 'Unhandled promise rejection');
  process.exit(1);
});
process.on('uncaughtException', (err) => {
  captureException(err, { fatal: true, type: 'uncaughtException' });
  logger.fatal({ err: err.stack }, 'Uncaught exception');
  process.exit(1);
});

initSentry();

if (env.REDIS_URL) {
  const redisRateLimitStore = new RedisRateLimitStore(env.REDIS_URL);
  try {
    await redisRateLimitStore.connect();
    setRateLimitStore(redisRateLimitStore, { kind: 'redis', shared: true, healthy: true });
    logger.info('Redis-backed rate limit store enabled');
  } catch (err: any) {
    logger.warn({ err: err?.message || String(err) }, 'REDIS_URL is configured but Redis rate-limit store could not connect; using in-memory fallback');
  }
}

const app = express();
app.disable('x-powered-by');

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-site');
  if (env.NODE_ENV === 'production') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
});
app.use(responseEnvelope);

// ── Middleware ──
app.use(pinoHttp({ logger, autoLogging: { ignore: (req) => req.url === '/health' } }));
app.use(cors({
  origin: (origin, cb) => {
    // Allow requests with no origin (server-to-server, curl, Electron file://)
    if (!origin) return cb(null, true);
    if (isAllowedCorsOrigin(origin)) return cb(null, true);
    return cb(new Error(`CORS: origin not allowed: ${origin}`));
  },
  credentials: true,
}));
app.use((req, res, next) => {
  if (!req.path.startsWith('/api/')) return next();
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const origin = req.headers.origin;
  if (origin && !isAllowedCorsOrigin(origin)) {
    return res.status(403).json({ error: { code: 'bad_origin', message: 'Request origin is not allowed' } });
  }
  next();
});
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));  // LTI form_post content-type
app.use(cookieParser());

// ── Routes ──
app.get('/health', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ ok: true, name: env.TOOL_NAME, time: new Date().toISOString(), db: 'connected' });
  } catch {
    res.status(503).json({ ok: false, name: env.TOOL_NAME, time: new Date().toISOString(), db: 'disconnected' });
  }
});

app.get('/api/docs/openapi.json', (_req, res) => {
  res.json(createOpenApiDocument(env.TOOL_BASE_URL));
});

app.get('/api/docs', (_req, res) => {
  res.type('html').send(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>ClinComm API Docs</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; margin: 40px; color: #1d1d1f; }
    code { background: #f5f5f7; padding: 2px 6px; border-radius: 6px; }
    a { color: #0066cc; }
  </style>
</head>
<body>
  <h1>ClinComm API Docs</h1>
  <p>OpenAPI JSON is available at <a href="/api/docs/openapi.json"><code>/api/docs/openapi.json</code></a>.</p>
  <p>Authenticated endpoints use Bearer JWT or the backend HttpOnly auth cookie.</p>
</body>
</html>`);
});

app.use('/api/auth', authRouter);
app.use('/api/sessions', sessionsRouter);
app.use('/api/cohorts', cohortsRouter);
app.use('/api/assignments', assignmentsRouter);
app.use('/api/reviews', reviewsRouter);
app.use('/api/analytics', analyticsRouter);
app.use('/api/admin', adminRouter);
app.use('/api/admin/rag', ragAdminRouter);
app.use('/api/exports', exportsRouter);
app.use('/api/evaluations', evaluationsRouter);
app.use('/api/privacy', privacyRouter);
app.use('/api/scenarios', scenariosRouter);
app.use('/lti', ltiRouter);

// ── LLM API proxy (multi-provider: Anthropic / OpenAI / Google) ──
// Students call this instead of a vendor URL; server-side key injection
// from the caller's Institution record (NOT from env). Key is decrypted
// on the fly and passed to the provider. Request/response use the
// Anthropic Messages API shape; src/lib/llm.ts translates both directions.
//
// Protection layers (cost-control roadmap):
//   1. requireAuth       — must be logged in (ties usage to an institution).
//   2. rateLimit         — per-user token bucket (default 20 req/min).
//   3. llmSemaphore      — cap simultaneous outbound calls.
//   4. Budget check      — institution's monthly usage must be under its cap.
//   5. Usage tracking    — every response updates llmMonthlyUsageUsd.

const LLM_RATE_LIMIT  = env.LLM_RATE_LIMIT_PER_MIN;
const LLM_CONCURRENCY = env.LLM_MAX_CONCURRENT;
const LLM_MAX_TOKENS  = env.LLM_MAX_TOKENS;

const llmSemaphore = createConcurrencyLimiter({ max: LLM_CONCURRENCY, queueTimeoutMs: 20_000 });

// Reset monthly usage counter if we've crossed into a new month.
// Idempotent — safe to call before every request.
async function maybeResetMonthlyUsage(institution: any): Promise<any> {
  const now = new Date();
  const last = institution.llmLastUsageReset ? new Date(institution.llmLastUsageReset) : null;
  if (!last || last.getUTCFullYear() !== now.getUTCFullYear() || last.getUTCMonth() !== now.getUTCMonth()) {
    return prisma.institution.update({
      where: { id: institution.id },
      data: { llmMonthlyUsageUsd: 0, llmLastUsageReset: now },
    });
  }
  return institution;
}

async function handleLlmProxy(req: express.Request, res: express.Response): Promise<void> {
  let healthMeta: Record<string, unknown> = { flow: 'conversation' };
  try {
    const auth = (req as any).auth;
    const llmBody = z.object({
      model: z.string().max(100).optional(),
      max_tokens: z.coerce.number().int().min(1).max(LLM_MAX_TOKENS).optional(),
      system: z.string().max(30_000).optional(),
      messages: z.array(z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().max(20_000),
      })).min(1).max(80),
      temperature: z.coerce.number().min(0).max(1).optional(),
      rag: z.boolean().optional(),
      ragSpecialty: z.string().max(50).optional(),
      ragScenarioId: z.string().max(120).optional(),
      specialty: z.string().max(50).optional(),
      ragCategory: z.string().max(80).optional(),
      ragTechniques: z.array(z.string().max(120)).max(12).optional(),
    }).parse(req.body || {});
    const { model: reqModel, max_tokens, system, temperature } = llmBody;
    const messages = llmBody.messages as LLMMessage[];
    healthMeta = {
      flow: 'conversation',
      requestedModel: reqModel || null,
      scenarioId: llmBody.ragScenarioId || null,
      specialty: llmBody.ragSpecialty || llmBody.specialty || null,
      category: llmBody.ragCategory || null,
      messageCount: messages.length,
    };

    // Look up the caller's institution + its LLM config
    let inst: any = await prisma.institution.findUnique({ where: { id: auth.institutionId } });
    if (!inst) {
      await audit(req, 'llm.proxy.failure', { type: 'institution', metadata: { ...healthMeta, code: 'institution_not_found', retryable: false } });
      res.status(500).json({ error: { message: 'Institution not found' } });
      return;
    }
    if (!inst.llmProvider || !inst.llmApiKeyCipher) {
      await audit(req, 'llm.proxy.failure', { type: 'institution', id: inst.id, metadata: { ...healthMeta, code: 'institution_llm_not_configured', retryable: false } });
      res.status(503).json({
        error: {
          code: 'institution_llm_not_configured',
          message: 'Your institution has not configured an AI provider yet. Contact your admin.',
        },
      });
      return;
    }
    inst = await maybeResetMonthlyUsage(inst);

    // Soft budget check
    if (inst.llmMonthlyBudgetUsd != null && inst.llmMonthlyUsageUsd >= inst.llmMonthlyBudgetUsd) {
      await audit(req, 'llm.proxy.failure', {
        type: 'institution',
        id: inst.id,
        metadata: { ...healthMeta, code: 'institution_budget_exceeded', retryable: false, usageUsd: inst.llmMonthlyUsageUsd, budgetUsd: inst.llmMonthlyBudgetUsd },
      });
      res.status(429).json({
        error: {
          code: 'institution_budget_exceeded',
          message: `Your institution has reached its monthly AI budget of $${inst.llmMonthlyBudgetUsd.toFixed(2)}. Contact your admin.`,
          usageUsd: inst.llmMonthlyUsageUsd,
          budgetUsd: inst.llmMonthlyBudgetUsd,
        },
      });
      return;
    }

    // Resolve provider: explicit model name wins, then institution default
    const modelToUse = env.LLM_ALLOW_CLIENT_MODEL_OVERRIDE
      ? (reqModel || inst.llmDefaultModel || undefined)
      : (inst.llmDefaultModel || undefined);
    const provider: Provider = (modelToUse && providerForModel(modelToUse)) || (inst.llmProvider as Provider);
    healthMeta = { ...healthMeta, provider, model: modelToUse || null };

    // Decrypt key at call time; never logged
    const apiKey = decryptField(inst.llmApiKeyCipher);
    const fallbackApiKey = inst.llmFallbackProvider && inst.llmFallbackApiKeyCipher
      ? decryptField(inst.llmFallbackApiKeyCipher)
      : undefined;
    const fallbackProvider = fallbackApiKey ? (inst.llmFallbackProvider as Provider) : undefined;
    const fallbackModel = inst.llmFallbackModel || undefined;

    // ── RAG: augment system prompt with relevant clinical knowledge ──
    let augmentedSystem = system || '';
    let ragQueryHash = '';
    let ragSpecialty = '';
    let ragCategory = '';
    let ragChunkIds: string[] = [];
    let ragCitations: ReturnType<typeof citationForChunk>[] = [];
    const ragEnabled = env.LLM_ALLOW_RAG_OPTOUT ? llmBody.rag !== false : true;
    if (ragEnabled && augmentedSystem) {
      try {
        // Extract category hint from system prompt or request body
        ragSpecialty = llmBody.ragSpecialty || llmBody.specialty || '';
        ragCategory = llmBody.ragCategory || '';
        const techniques: string[] = llmBody.ragTechniques || [];
        // Use system prompt + last user message as query
        const lastUserMsg = [...messages].reverse().find((m: any) => m.role === 'user')?.content || '';
        const query = `${augmentedSystem.slice(0, 300)} ${lastUserMsg}`.trim();
        ragQueryHash = createHash('sha256').update(query).digest('hex');
        if (query) {
          const chunks = await retrieveChunks({
            institutionId: auth.institutionId,
            query,
            specialty: ragSpecialty,
            category: ragCategory,
            techniques,
            topK: 3,
          });
          if (chunks.length > 0) {
            ragChunkIds = chunks.map((chunk) => chunk.id);
            ragCitations = chunks.map(citationForChunk);
            augmentedSystem = augmentedSystem + '\n\n' + formatChunksForPrompt(chunks);
          }
        }
      } catch (ragErr: any) {
        // RAG failure should never block the LLM call
        logger.warn({ err: ragErr?.message }, '[rag] retrieval failed, proceeding without');
      }
    }

    // Run upstream with concurrency limit. Transient provider 5xx/timeouts get a
    // short retry; if a configured model is degraded/unavailable, fall back to
    // the provider default instead of blocking student conversations.
    const resilient = await llmSemaphore.run(() => callLLMResilient(
      { model: modelToUse, max_tokens, system: augmentedSystem, messages, temperature },
      {
        provider,
        apiKey,
        fallbackProvider,
        fallbackApiKey,
        fallbackModel,
        fallbackToDefaultModel: Boolean(modelToUse),
        attempts: 2,
      },
    ));
    const usedProvider = resilient.provider;
    const response = resilient.response;
    if (resilient.fallbackUsed) {
      logger.warn({ model: modelToUse, provider, usedProvider, modelUsed: response.model, reason: resilient.fallbackReason }, 'LLM fallback used');
      await audit(req, 'llm.proxy.fallback', {
        type: 'institution',
        id: inst.id,
        metadata: { ...healthMeta, primaryProvider: provider, usedProvider, modelUsed: response.model, reason: resilient.fallbackReason },
      });
    }

    // Track cost before responding so budget headers and admin UI are consistent.
    // Retry on transient failures — a dropped cost update means a free LLM call
    // against the institution's budget, so we try three times with backoff before
    // logging at error for ops.
    const cost = estimateCost(response.usage, response.model);
    await retryBackground(
      () => prisma.institution.update({
        where: { id: inst.id },
        data: { llmMonthlyUsageUsd: { increment: cost } },
      }),
      { context: 'usage-tracking', attempts: 3 },
    );

    if (ragEnabled && ragChunkIds.length > 0 && ragQueryHash) {
      await retryBackground(
        () => prisma.ragUsageLog.create({
          data: {
            institutionId: auth.institutionId,
            userId: auth.sub,
            scenarioId: llmBody.ragScenarioId,
            specialty: ragSpecialty || undefined,
            category: ragCategory || undefined,
            queryHash: ragQueryHash,
            chunkIds: ragChunkIds,
            citations: ragCitations as any,
          },
        }),
        { context: 'rag-usage', attempts: 3 },
      );
    }

    // Expose soft-limit headroom so the frontend can warn users if close
    if (inst.llmMonthlyBudgetUsd != null) {
      res.setHeader('X-LLM-Budget-USD', inst.llmMonthlyBudgetUsd.toFixed(2));
      res.setHeader('X-LLM-Usage-USD',  (inst.llmMonthlyUsageUsd + cost).toFixed(4));
    }
    if (usedProvider !== provider || (modelToUse && response.model !== modelToUse)) {
      res.setHeader('X-LLM-Model-Used', response.model);
    }
    res.json({
      ...response,
      rag: {
        chunkIds: ragChunkIds,
        citations: ragCitations,
      },
    });
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      await audit(req, 'llm.proxy.failure', { type: 'institution', metadata: { ...healthMeta, code: 'invalid_llm_request', retryable: false } });
      res.status(400).json({ error: { message: 'Invalid LLM request', issues: err.issues } });
      return;
    }
    if (err instanceof LLMError) {
      const response = llmErrorHttpResponse(err);
      await audit(req, 'llm.proxy.failure', {
        type: 'institution',
        metadata: {
          ...healthMeta,
          code: err.code,
          provider: err.provider,
          upstreamStatus: err.status,
          retryable: err.retryable,
        },
      });
      res.status(response.status).json(response.body);
      return;
    }
    if (String(err?.message || err).includes('Concurrency queue timeout')) {
      await audit(req, 'llm.proxy.failure', { type: 'institution', metadata: { ...healthMeta, code: 'llm_backend_saturated', retryable: true } });
      res.status(503).json({
        error: {
          code: 'llm_backend_saturated',
          message: 'The school AI server is busy. Please retry shortly.',
          retryable: true,
        },
      });
      return;
    }
    logger.error({ err: err?.stack || String(err) }, 'LLM proxy failed');
    await audit(req, 'llm.proxy.failure', { type: 'institution', metadata: { ...healthMeta, code: 'llm_backend_error', retryable: true } });
    res.status(500).json({
      error: {
        code: 'llm_backend_error',
        message: 'The school AI server hit an internal error. Please retry shortly.',
        retryable: true,
      },
    });
  }
}

// Protection stack applied to BOTH the new /llm endpoint and the /anthropic alias.
const llmGuards = [requireAuth, rateLimit({ max: LLM_RATE_LIMIT })];

// New unified endpoint — prefer this going forward
app.post('/api/proxy/llm',       ...llmGuards, handleLlmProxy);

// Backward-compat alias: existing frontends still POST /api/proxy/anthropic.
// The request/response shape is identical (Messages API), so no frontend change required.
app.post('/api/proxy/anthropic', ...llmGuards, handleLlmProxy);

// Operational status — gated on auth so queue/concurrency telemetry isn't usable
// by unauthenticated clients to optimize rate-limit evasion timing.
app.get('/api/proxy/status', requireAuth, (_req, res) => {
  res.json({
    limits: {
      perUserPerMin: LLM_RATE_LIMIT,
      maxConcurrent: LLM_CONCURRENCY,
      currentInFlight: llmSemaphore.inFlight,
      currentQueueLength: llmSemaphore.queueLength,
    },
  });
});

// ── Error handler (must be last) ──
app.use(errorHandler);

export { app };

if (process.env.CLINCOMM_NO_LISTEN !== 'true') {
  app.listen(env.PORT, () => {
  logger.info(
    { port: env.PORT, cors: corsOrigins, nodeEnv: env.NODE_ENV },
    `🧠 ClinComm backend listening on http://localhost:${env.PORT}`
  );
  });
}
