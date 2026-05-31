// ─────────────────────────────────────────────────────────────
// Admin routes
// ─────────────────────────────────────────────────────────────

import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { HttpError, requireAuth, requireRole } from '../middleware/auth.js';
import { audit } from '../middleware/audit.js';
import { encryptField, decryptField, maskKey } from '../lib/crypto.js';
import { callLLM, llmErrorHttpResponse, providerForModel, publicLlmErrorMessage, LLMError, type Provider } from '../lib/llm.js';
import {
  createUser,
  deleteIssueReport,
  deleteUser,
  importUsers,
  listIssueReports,
  listUsers,
  updateIssueReport,
  updateUser,
} from '../services/adminUserService.js';
import {
  deleteLtiPlatform,
  getInstitution,
  getReadiness,
  getRetentionPolicy,
  listLtiPlatforms,
  purgeOldSessions,
  queryAuditLogs,
  registerLtiPlatform,
} from '../services/adminOperationsService.js';

export const adminRouter = Router();

// All admin endpoints require ADMIN role (some allow EDUCATOR too where noted)
adminRouter.use(requireAuth);

// ─────────── Institution ───────────
adminRouter.get('/institution', requireRole('EDUCATOR', 'ADMIN'), async (req, res, next) => {
  try {
    res.json({ institution: await getInstitution(req.auth!) });
  } catch (err) { next(err); }
});


// ─────────── Operational health check ───────────
// Gives institution admins a concise, non-secret checklist for production
// tenant operations. This is intentionally scoped to the current
// institution and avoids returning API keys or token material.
adminRouter.get('/readiness', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const readiness = await getReadiness(req.auth!);
    await audit(req, 'admin.readiness.view', { type: 'institution', id: req.auth!.institutionId });
    res.json(readiness);
  } catch (err) { next(err); }
});

// Users
adminRouter.get('/issue-reports', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const { reports, status } = await listIssueReports(req.auth!, req.query as Record<string, unknown>);
    await audit(req, 'admin.issueReport.list', { type: 'institution', id: req.auth!.institutionId, metadata: { status } });
    res.json({ reports });
  } catch (err) { next(err); }
});

adminRouter.patch('/issue-reports/:id', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const { report, existing, changedFields } = await updateIssueReport(req.auth!, req.params.id as string, req.body);
    await audit(req, 'admin.issueReport.update', {
      type: 'sessionIssueReport',
      id: report.id,
      metadata: { from: existing.status, to: report.status, changedFields },
    });
    res.json({ report });
  } catch (err) { next(err); }
});

adminRouter.delete('/issue-reports/:id', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const existing = await deleteIssueReport(req.auth!, req.params.id as string);
    await audit(req, 'admin.issueReport.delete', {
      type: 'sessionIssueReport',
      id: existing.id,
      metadata: {
        sessionId: existing.sessionId,
        scenarioId: existing.session.scenarioId,
        category: existing.category,
        status: existing.status,
        reporterId: existing.reporterId,
      },
    });
    res.json({ ok: true });
  } catch (err) { next(err); }
});

adminRouter.get('/users', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const { users, nextCursor } = await listUsers(req.auth!, req.query as Record<string, unknown>);
    res.json({ users, nextCursor });
  } catch (err) { next(err); }
});

adminRouter.post('/users', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const user = await createUser(req.auth!, req.body);
    await audit(req, 'admin.user.create', { type: 'user', id: user.id });
    res.status(201).json({ user });
  } catch (err) { next(err); }
});

adminRouter.patch('/users/:id', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const { user, fields } = await updateUser(req.auth!, req.params.id as string, req.body);
    await audit(req, 'admin.user.update', { type: 'user', id: user.id, metadata: { fields } });
    res.json({ user });
  } catch (err) { next(err); }
});

adminRouter.delete('/users/:id', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const user = await deleteUser(req.auth!, req.params.id as string);
    await audit(req, 'admin.user.delete', {
      type: 'user',
      id: user.id,
      metadata: {
        email: user.email,
        displayName: user.displayName,
        role: user.role,
      },
    });
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// ─────────── Bulk CSV import ───────────
// Body: { csv: "email,displayName,studentNumber,role,password\nfoo@...,..." }
// or an array of {email, displayName, ...}
// Bulk CSV import
adminRouter.post('/users/import', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const result = await importUsers(req.auth!, req.body);
    await audit(req, 'admin.user.bulkImport', {
      metadata: { requested: result.attempted, created: result.created, errors: result.errors.length },
    });
    res.json(result);
  } catch (err) { next(err); }
});

// ─────────── LTI Platform registration ───────────
adminRouter.get('/lti-platforms', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const platforms = await listLtiPlatforms(req.auth!);
    res.json({ platforms });
  } catch (err) { next(err); }
});

adminRouter.post('/lti-platforms', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const { platform, response } = await registerLtiPlatform(req.auth!, req.body);
    await audit(req, 'admin.lti.register', { type: 'platform', id: platform.id });
    res.status(201).json(response);
  } catch (err) { next(err); }
});

adminRouter.delete('/lti-platforms/:id', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const platform = await deleteLtiPlatform(req.auth!, req.params.id as string);
    await audit(req, 'admin.lti.delete', { type: 'platform', id: platform.id });
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// Audit log query
adminRouter.get('/audit', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const result = await queryAuditLogs(req.auth!, req.query as Record<string, unknown>);
    if (result.kind === 'csv') {
      await audit(req, 'admin.audit.export', {
        type: 'audit_log',
        metadata: { count: result.count, filters: result.filters },
      });
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="clincomm-audit-${new Date().toISOString().slice(0, 10)}.csv"`);
      res.send(result.csv);
      return;
    }

    res.json({ logs: result.logs, filters: result.filters });
  } catch (err) { next(err); }
});

// Privacy / retention controls
adminRouter.get('/privacy/retention', requireRole('ADMIN'), async (req, res, next) => {
  try {
    res.json(await getRetentionPolicy(req.auth!));
  } catch (err) { next(err); }
});

adminRouter.post('/privacy/purge-old-sessions', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const result = await purgeOldSessions(req.auth!, req.body);
    await audit(req, result.dryRun ? 'privacy.retention.dryRun' : 'privacy.retention.purge', {
      type: 'institution',
      id: req.auth!.institutionId,
      metadata: { cutoff: result.cutoff, eligibleSessionCount: result.eligibleSessionCount, dryRun: result.dryRun },
    });
    res.json(result);
  } catch (err) { next(err); }
});

// LLM configuration (per-institution API key)

/**
 * GET /api/admin/llm-config
 * Returns current provider, masked key preview, default model, budget, usage.
 * NEVER returns the plaintext key.
 */
adminRouter.get('/llm-config', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const inst = await prisma.institution.findUnique({ where: { id: req.auth!.institutionId } });
    if (!inst) throw new HttpError(404);

    let keyMasked: string | null = null;
    if (inst.llmApiKeyCipher) {
      try {
        const plain = decryptField(inst.llmApiKeyCipher);
        keyMasked = maskKey(plain);
      } catch {
        keyMasked = '(unable to decrypt — key rotation needed)';
      }
    }

    let fallbackKeyMasked: string | null = null;
    if (inst.llmFallbackApiKeyCipher) {
      try {
        const plain = decryptField(inst.llmFallbackApiKeyCipher);
        fallbackKeyMasked = maskKey(plain);
      } catch {
        fallbackKeyMasked = '(unable to decrypt - key rotation needed)';
      }
    }

    res.json({
      provider: inst.llmProvider,
      keyConfigured: !!inst.llmApiKeyCipher,
      keyMasked,
      defaultModel: inst.llmDefaultModel,
      fallbackProvider: inst.llmFallbackProvider,
      fallbackKeyConfigured: !!inst.llmFallbackApiKeyCipher,
      fallbackKeyMasked,
      fallbackModel: inst.llmFallbackModel,
      monthlyBudgetUsd: inst.llmMonthlyBudgetUsd,
      monthlyUsageUsd: inst.llmMonthlyUsageUsd,
      usagePercent: inst.llmMonthlyBudgetUsd
        ? Math.round((inst.llmMonthlyUsageUsd / inst.llmMonthlyBudgetUsd) * 100)
        : null,
      lastUsageReset: inst.llmLastUsageReset,
    });
  } catch (err) { next(err); }
});

/**
 * PATCH /api/admin/llm-config
 * Admin can update any of: provider, key, default model, budget.
 * When setting a new key, we do a cheap "test call" to validate it before persisting.
 */
const llmConfigSchema = z.object({
  provider: z.enum(['anthropic', 'openai', 'google']).optional(),
  apiKey: z.string().min(10).optional(),                // plaintext, only in this request
  defaultModel: z.string().nullable().optional(),
  fallbackProvider: z.enum(['anthropic', 'openai', 'google']).nullable().optional(),
  fallbackApiKey: z.string().min(10).optional(),
  fallbackModel: z.string().nullable().optional(),
  monthlyBudgetUsd: z.number().min(0).nullable().optional(),
  clearKey: z.boolean().optional(),                     // set to true to remove current key
  clearFallbackKey: z.boolean().optional(),
});

function validationMaxTokensFor(provider: Provider): number {
  // OpenAI reasoning models count hidden reasoning tokens against this limit.
  // A 1-token probe can fail even with a valid key, so keep validation cheap
  // but high enough to let the provider finish "OK".
  return provider === 'openai' ? 256 : 32;
}

adminRouter.patch('/llm-config', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const body = llmConfigSchema.parse(req.body);
    const inst = await prisma.institution.findUnique({ where: { id: req.auth!.institutionId } });
    if (!inst) throw new HttpError(404);

    const data: Record<string, any> = {};
    if (body.provider !== undefined) data.llmProvider = body.provider;
    const providerForConfig = (body.provider || inst.llmProvider) as Provider | null;
    let modelForValidation = inst.llmDefaultModel || null;
    if (body.defaultModel !== undefined) {
      const model = body.defaultModel?.trim() || null;
      const impliedProvider = model ? providerForModel(model) : null;
      if (impliedProvider && providerForConfig && impliedProvider !== providerForConfig) {
        throw new HttpError(
          400,
          `Default model "${model}" belongs to ${impliedProvider}, but selected provider is ${providerForConfig}.`,
          'llm_model_provider_mismatch',
        );
      }
      data.llmDefaultModel = model;
      modelForValidation = model;
    }
    if (body.monthlyBudgetUsd !== undefined) data.llmMonthlyBudgetUsd = body.monthlyBudgetUsd;

    if (body.fallbackProvider !== undefined) data.llmFallbackProvider = body.fallbackProvider;
    const fallbackProviderForConfig = (body.fallbackProvider !== undefined ? body.fallbackProvider : inst.llmFallbackProvider) as Provider | null;
    let fallbackModelForValidation = inst.llmFallbackModel || null;
    if (body.fallbackModel !== undefined) {
      const model = body.fallbackModel?.trim() || null;
      const impliedProvider = model ? providerForModel(model) : null;
      if (impliedProvider && fallbackProviderForConfig && impliedProvider !== fallbackProviderForConfig) {
        throw new HttpError(
          400,
          `Backup model "${model}" belongs to ${impliedProvider}, but selected backup provider is ${fallbackProviderForConfig}.`,
          'llm_fallback_model_provider_mismatch',
        );
      }
      data.llmFallbackModel = model;
      fallbackModelForValidation = model;
    }

    if (body.clearKey) {
      data.llmApiKeyCipher = null;
    }
    if (body.clearFallbackKey || body.fallbackProvider === null) {
      data.llmFallbackApiKeyCipher = null;
      if (body.clearFallbackKey) {
        data.llmFallbackProvider = null;
        data.llmFallbackModel = null;
      }
    }

    if (body.apiKey) {
      const providerToTest = providerForConfig;
      if (!providerToTest) {
        throw new HttpError(400, 'Set provider first (or in the same request) before supplying a key');
      }
      // Validate the key with a tiny upstream call
      try {
        await callLLM(
          {
            ...(modelForValidation ? { model: modelForValidation } : {}),
            messages: [{ role: 'user', content: 'Reply OK.' }],
            max_tokens: validationMaxTokensFor(providerToTest),
          },
          { provider: providerToTest, apiKey: body.apiKey }
        );
      } catch (err) {
        const msg = err instanceof LLMError
          ? `${publicLlmErrorMessage(err)} (${err.code}; ${err.message.slice(0, 160)})`
          : String(err);
        throw new HttpError(400, `API key validation failed: ${msg.slice(0, 240)}`, err instanceof LLMError ? err.code : 'llm_validation_failed');
      }
      data.llmApiKeyCipher = encryptField(body.apiKey);
    }

    if (body.fallbackApiKey) {
      const providerToTest = fallbackProviderForConfig;
      if (!providerToTest) {
        throw new HttpError(400, 'Set backup provider first (or in the same request) before supplying a backup key');
      }
      try {
        await callLLM(
          {
            ...(fallbackModelForValidation ? { model: fallbackModelForValidation } : {}),
            messages: [{ role: 'user', content: 'Reply OK.' }],
            max_tokens: validationMaxTokensFor(providerToTest),
          },
          { provider: providerToTest, apiKey: body.fallbackApiKey }
        );
      } catch (err) {
        const msg = err instanceof LLMError
          ? `${publicLlmErrorMessage(err)} (${err.code}; ${err.message.slice(0, 160)})`
          : String(err);
        throw new HttpError(400, `Backup API key validation failed: ${msg.slice(0, 240)}`, err instanceof LLMError ? err.code : 'llm_fallback_validation_failed');
      }
      data.llmFallbackApiKeyCipher = encryptField(body.fallbackApiKey);
    }

    const updated = await prisma.institution.update({
      where: { id: inst.id },
      data,
    });

    await audit(req, 'admin.llm.configure', {
      type: 'institution', id: inst.id,
      metadata: {
        fields: Object.keys(body).filter(k => !['apiKey', 'fallbackApiKey'].includes(k)), // don't log keys
        keyChanged: !!body.apiKey,
        fallbackKeyChanged: !!body.fallbackApiKey,
        keyCleared: !!body.clearKey,
        fallbackKeyCleared: !!body.clearFallbackKey,
      },
    });

    res.json({
      provider: updated.llmProvider,
      keyConfigured: !!updated.llmApiKeyCipher,
      defaultModel: updated.llmDefaultModel,
      fallbackProvider: updated.llmFallbackProvider,
      fallbackKeyConfigured: !!updated.llmFallbackApiKeyCipher,
      fallbackModel: updated.llmFallbackModel,
      monthlyBudgetUsd: updated.llmMonthlyBudgetUsd,
      monthlyUsageUsd: updated.llmMonthlyUsageUsd,
    });
  } catch (err) { next(err); }
});

const llmDiagnosticsSchema = z.object({
  target: z.enum(['primary', 'fallback']).default('primary'),
});

adminRouter.post('/llm-config/diagnostics', requireRole('ADMIN'), async (req, res, next) => {
  let diagnosticTarget: 'primary' | 'fallback' = 'primary';
  try {
    const body = llmDiagnosticsSchema.parse(req.body || {});
    diagnosticTarget = body.target;
    const inst = await prisma.institution.findUnique({ where: { id: req.auth!.institutionId } });
    if (!inst) throw new HttpError(404);
    const providerConfig = body.target === 'fallback' ? inst.llmFallbackProvider : inst.llmProvider;
    const keyCipher = body.target === 'fallback' ? inst.llmFallbackApiKeyCipher : inst.llmApiKeyCipher;
    const configuredModel = body.target === 'fallback' ? inst.llmFallbackModel : inst.llmDefaultModel;

    if (!providerConfig || !keyCipher) {
      await audit(req, 'admin.llm.diagnostics.failure', {
        type: 'institution',
        id: inst.id,
        metadata: { ok: false, target: body.target, code: body.target === 'fallback' ? 'institution_llm_fallback_not_configured' : 'institution_llm_not_configured' },
      });
      res.json({
        ok: false,
        code: body.target === 'fallback' ? 'institution_llm_fallback_not_configured' : 'institution_llm_not_configured',
        message: body.target === 'fallback'
          ? 'Backup AI provider/API key is not configured.'
          : 'Institution AI provider/API key is not configured.',
        target: body.target,
        checkedAt: new Date().toISOString(),
      });
      return;
    }
    if (inst.llmMonthlyBudgetUsd != null && inst.llmMonthlyUsageUsd >= inst.llmMonthlyBudgetUsd) {
      await audit(req, 'admin.llm.diagnostics.failure', {
        type: 'institution',
        id: inst.id,
        metadata: { ok: false, target: body.target, code: 'institution_budget_exceeded', usageUsd: inst.llmMonthlyUsageUsd, budgetUsd: inst.llmMonthlyBudgetUsd },
      });
      res.json({
        ok: false,
        code: 'institution_budget_exceeded',
        message: 'Institution monthly AI budget has been reached.',
        usageUsd: inst.llmMonthlyUsageUsd,
        budgetUsd: inst.llmMonthlyBudgetUsd,
        checkedAt: new Date().toISOString(),
      });
      return;
    }

    const model = configuredModel || undefined;
    const provider: Provider = (model && providerForModel(model)) || (providerConfig as Provider);
    const apiKey = decryptField(keyCipher);
    const response = await callLLM(
      {
        ...(model ? { model } : {}),
        messages: [{ role: 'user', content: 'Reply with OK.' }],
        max_tokens: validationMaxTokensFor(provider),
      },
      { provider, apiKey },
    );

    await audit(req, 'admin.llm.diagnostics', {
      type: 'institution',
      id: inst.id,
      metadata: { ok: true, target: body.target, provider, model: response.model },
    });

    res.json({
      ok: true,
      code: 'llm_ok',
      message: 'AI provider responded successfully.',
      target: body.target,
      provider,
      model: response.model,
      checkedAt: new Date().toISOString(),
    });
  } catch (err) {
    if (err instanceof LLMError) {
      const response = llmErrorHttpResponse(err);
      await audit(req, 'admin.llm.diagnostics.failure', {
        type: 'institution',
        id: req.auth!.institutionId,
        metadata: { ok: false, target: diagnosticTarget, code: err.code, provider: err.provider, upstreamStatus: err.status },
      });
      res.status(200).json({
        ok: false,
        code: err.code,
        message: publicLlmErrorMessage(err),
        target: diagnosticTarget,
        provider: err.provider,
        upstreamStatus: err.status,
        retryable: err.retryable,
        detail: response.body.error.detail,
        checkedAt: new Date().toISOString(),
      });
      return;
    }
    next(err);
  }
});

const LLM_HEALTH_ACTIONS = [
  'llm.proxy.failure',
  'llm.proxy.fallback',
  'evaluation.failure',
  'evaluation.fallback',
  'admin.llm.diagnostics.failure',
] as const;

adminRouter.get('/llm-health', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const institutionId = req.auth!.institutionId;
    const limit = z.coerce.number().int().min(1).max(100).catch(20).parse(req.query.limit);
    const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const where = {
      institutionId,
      action: { in: [...LLM_HEALTH_ACTIONS] },
    };
    const [logs, grouped] = await Promise.all([
      prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: limit,
        include: { actor: { select: { id: true, displayName: true, email: true, role: true } } },
      }),
      prisma.auditLog.groupBy({
        by: ['action'],
        where: { ...where, createdAt: { gte: since24h } },
        _count: { _all: true },
      }),
    ]);
    const countsByAction = Object.fromEntries(grouped.map((row) => [row.action, row._count._all]));
    const failures24h =
      Number(countsByAction['llm.proxy.failure'] || 0) +
      Number(countsByAction['evaluation.failure'] || 0) +
      Number(countsByAction['admin.llm.diagnostics.failure'] || 0);
    const fallbacks24h =
      Number(countsByAction['llm.proxy.fallback'] || 0) +
      Number(countsByAction['evaluation.fallback'] || 0);

    res.json({
      events: logs.map((log) => ({
        id: log.id,
        createdAt: log.createdAt,
        action: log.action,
        targetType: log.targetType,
        targetId: log.targetId,
        actor: log.actor ? {
          id: log.actor.id,
          displayName: log.actor.displayName,
          email: log.actor.email,
          role: log.actor.role,
        } : null,
        metadata: log.metadata || {},
      })),
      summary: {
        windowHours: 24,
        failures24h,
        fallbacks24h,
        countsByAction,
      },
    });
  } catch (err) { next(err); }
});

/**
 * POST /api/admin/llm-config/reset-usage
 * Manually reset monthly usage counter (for testing or after billing cycle correction).
 */
adminRouter.post('/llm-config/reset-usage', requireRole('ADMIN'), async (req, res, next) => {
  try {
    await prisma.institution.update({
      where: { id: req.auth!.institutionId },
      data: { llmMonthlyUsageUsd: 0, llmLastUsageReset: new Date() },
    });
    await audit(req, 'admin.llm.resetUsage', { type: 'institution', id: req.auth!.institutionId });
    res.json({ ok: true });
  } catch (err) { next(err); }
});
