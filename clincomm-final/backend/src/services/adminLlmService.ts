import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { HttpError } from '../lib/http.js';
import type { AuthClaims } from '../lib/jwt.js';
import { encryptField, decryptField, maskKey } from '../lib/crypto.js';
import { callLLM, llmErrorHttpResponse, providerForModel, publicLlmErrorMessage, LLMError, type Provider } from '../lib/llm.js';

export type AuditRecorder = (action: string, target?: { type?: string; id?: string; metadata?: Record<string, unknown> }) => Promise<void>;

const llmConfigSchema = z.object({
  provider: z.enum(['anthropic', 'openai', 'google']).optional(),
  apiKey: z.string().min(10).optional(),
  defaultModel: z.string().nullable().optional(),
  fallbackProvider: z.enum(['anthropic', 'openai', 'google']).nullable().optional(),
  fallbackApiKey: z.string().min(10).optional(),
  fallbackModel: z.string().nullable().optional(),
  monthlyBudgetUsd: z.number().min(0).nullable().optional(),
  clearKey: z.boolean().optional(),
  clearFallbackKey: z.boolean().optional(),
});

const llmDiagnosticsSchema = z.object({
  target: z.enum(['primary', 'fallback']).default('primary'),
});

const LLM_HEALTH_ACTIONS = [
  'llm.proxy.failure',
  'llm.proxy.fallback',
  'evaluation.failure',
  'evaluation.fallback',
  'admin.llm.diagnostics.failure',
] as const;

function validationMaxTokensFor(provider: Provider): number {
  return provider === 'openai' ? 256 : 32;
}

export async function getLlmConfig(auth: AuthClaims) {
  const inst = await prisma.institution.findUnique({ where: { id: auth.institutionId } });
  if (!inst) throw new HttpError(404);

  let keyMasked: string | null = null;
  if (inst.llmApiKeyCipher) {
    try {
      const plain = decryptField(inst.llmApiKeyCipher);
      keyMasked = maskKey(plain);
    } catch {
      keyMasked = '(unable to decrypt ??key rotation needed)';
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

  return {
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
  };
}

export async function updateLlmConfig(auth: AuthClaims, requestBody: unknown) {
  const body = llmConfigSchema.parse(requestBody);
  const inst = await prisma.institution.findUnique({ where: { id: auth.institutionId } });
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

  return {
    institutionId: inst.id,
    auditMetadata: {
      fields: Object.keys(body).filter(k => !['apiKey', 'fallbackApiKey'].includes(k)),
      keyChanged: !!body.apiKey,
      fallbackKeyChanged: !!body.fallbackApiKey,
      keyCleared: !!body.clearKey,
      fallbackKeyCleared: !!body.clearFallbackKey,
    },
    config: {
      provider: updated.llmProvider,
      keyConfigured: !!updated.llmApiKeyCipher,
      defaultModel: updated.llmDefaultModel,
      fallbackProvider: updated.llmFallbackProvider,
      fallbackKeyConfigured: !!updated.llmFallbackApiKeyCipher,
      fallbackModel: updated.llmFallbackModel,
      monthlyBudgetUsd: updated.llmMonthlyBudgetUsd,
      monthlyUsageUsd: updated.llmMonthlyUsageUsd,
    },
  };
}

export async function runLlmDiagnostics(auth: AuthClaims, requestBody: unknown, recordAudit: AuditRecorder) {
  let diagnosticTarget: 'primary' | 'fallback' = 'primary';
  try {
    const body = llmDiagnosticsSchema.parse(requestBody || {});
    diagnosticTarget = body.target;
    const inst = await prisma.institution.findUnique({ where: { id: auth.institutionId } });
    if (!inst) throw new HttpError(404);
    const providerConfig = body.target === 'fallback' ? inst.llmFallbackProvider : inst.llmProvider;
    const keyCipher = body.target === 'fallback' ? inst.llmFallbackApiKeyCipher : inst.llmApiKeyCipher;
    const configuredModel = body.target === 'fallback' ? inst.llmFallbackModel : inst.llmDefaultModel;

    if (!providerConfig || !keyCipher) {
      await recordAudit('admin.llm.diagnostics.failure', {
        type: 'institution',
        id: inst.id,
        metadata: { ok: false, target: body.target, code: body.target === 'fallback' ? 'institution_llm_fallback_not_configured' : 'institution_llm_not_configured' },
      });
      return {
        status: 200,
        body: {
          ok: false,
          code: body.target === 'fallback' ? 'institution_llm_fallback_not_configured' : 'institution_llm_not_configured',
          message: body.target === 'fallback'
            ? 'Backup AI provider/API key is not configured.'
            : 'Institution AI provider/API key is not configured.',
          target: body.target,
          checkedAt: new Date().toISOString(),
        },
      };
    }
    if (inst.llmMonthlyBudgetUsd != null && inst.llmMonthlyUsageUsd >= inst.llmMonthlyBudgetUsd) {
      await recordAudit('admin.llm.diagnostics.failure', {
        type: 'institution',
        id: inst.id,
        metadata: { ok: false, target: body.target, code: 'institution_budget_exceeded', usageUsd: inst.llmMonthlyUsageUsd, budgetUsd: inst.llmMonthlyBudgetUsd },
      });
      return {
        status: 200,
        body: {
          ok: false,
          code: 'institution_budget_exceeded',
          message: 'Institution monthly AI budget has been reached.',
          usageUsd: inst.llmMonthlyUsageUsd,
          budgetUsd: inst.llmMonthlyBudgetUsd,
          checkedAt: new Date().toISOString(),
        },
      };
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

    await recordAudit('admin.llm.diagnostics', {
      type: 'institution',
      id: inst.id,
      metadata: { ok: true, target: body.target, provider, model: response.model },
    });

    return {
      status: 200,
      body: {
        ok: true,
        code: 'llm_ok',
        message: 'AI provider responded successfully.',
        target: body.target,
        provider,
        model: response.model,
        checkedAt: new Date().toISOString(),
      },
    };
  } catch (err) {
    if (err instanceof LLMError) {
      const response = llmErrorHttpResponse(err);
      await recordAudit('admin.llm.diagnostics.failure', {
        type: 'institution',
        id: auth.institutionId,
        metadata: { ok: false, target: diagnosticTarget, code: err.code, provider: err.provider, upstreamStatus: err.status },
      });
      return {
        status: 200,
        body: {
          ok: false,
          code: err.code,
          message: publicLlmErrorMessage(err),
          target: diagnosticTarget,
          provider: err.provider,
          upstreamStatus: err.status,
          retryable: err.retryable,
          detail: response.body.error.detail,
          checkedAt: new Date().toISOString(),
        },
      };
    }
    throw err;
  }
}

export async function getLlmHealth(auth: AuthClaims, query: Record<string, unknown>) {
  const institutionId = auth.institutionId;
  const limit = z.coerce.number().int().min(1).max(100).catch(20).parse(query.limit);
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

  return {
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
  };
}

export async function resetLlmUsage(auth: AuthClaims) {
  await prisma.institution.update({
    where: { id: auth.institutionId },
    data: { llmMonthlyUsageUsd: 0, llmLastUsageReset: new Date() },
  });
}
