import { generateKeyPairSync, randomUUID } from 'node:crypto';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { HttpError } from '../lib/http.js';
import type { AuthClaims } from '../lib/jwt.js';
import { env } from '../lib/env.js';
import { getRateLimitStoreStatus } from '../middleware/rateLimit.js';
import { assertSafeOutboundUrl, UrlSafetyError } from '../lib/urlSafety.js';
import { DEFAULT_RUBRIC_VERSION, SCENARIO_CATALOG_VERSION, SCENARIO_REGISTRY } from '../lib/scenarios.js';

type ReadinessStatus = 'pass' | 'warn' | 'fail';

function readinessCheck(
  id: string,
  label: string,
  status: ReadinessStatus,
  detail: string,
  action?: string,
) {
  return { id, label, status, detail, action };
}

const registerPlatformSchema = z.object({
  issuer: z.string().url(),
  clientId: z.string(),
  authEndpoint: z.string().url(),
  tokenEndpoint: z.string().url(),
  jwksEndpoint: z.string().url(),
  deploymentIds: z.array(z.string()).min(1),
});

function parseOptionalDate(value: string | undefined, label: string): Date | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new HttpError(400, `Invalid ${label} date`);
  }
  return date;
}

function csvCell(value: unknown): string {
  const s = value == null ? '' : String(value);
  return '"' + s.replace(/"/g, '""') + '"';
}

export async function getInstitution(auth: AuthClaims) {
  const inst = await prisma.institution.findUnique({
    where: { id: auth.institutionId },
    select: {
      id: true,
      name: true,
      shortCode: true,
      department: true,
      country: true,
      createdAt: true,
      updatedAt: true,
      _count: { select: { users: true, cohorts: true, ltiPlatforms: true } },
    },
  });
  if (!inst) throw new HttpError(404);
  return inst;
}

export async function getReadiness(auth: AuthClaims) {
  const institutionId = auth.institutionId;
  const [inst, usersByRole, cohorts, ltiPlatforms, recentSessions, pendingReview, flaggedReview, recentAudits, openDataRequests] = await Promise.all([
    prisma.institution.findUnique({
      where: { id: institutionId },
      select: {
        id: true,
        name: true,
        shortCode: true,
        llmProvider: true,
        llmApiKeyCipher: true,
        llmDefaultModel: true,
        llmMonthlyBudgetUsd: true,
        llmMonthlyUsageUsd: true,
      },
    }),
    prisma.user.groupBy({ by: ['role'], where: { institutionId, isActive: true }, _count: { _all: true } }),
    prisma.cohort.count({ where: { institutionId, isArchived: false } }),
    prisma.ltiPlatform.count({ where: { institutionId } }),
    prisma.session.count({
      where: {
        user: { institutionId },
        completedAt: { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) },
      },
    }),
    prisma.session.count({ where: { user: { institutionId }, facultyReviewStatus: 'PENDING' } }),
    prisma.session.count({ where: { user: { institutionId }, facultyReviewStatus: 'FLAGGED' } }),
    prisma.auditLog.count({
      where: {
        institutionId,
        createdAt: { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) },
      },
    }),
    prisma.dataRequest.count({
      where: { institutionId, status: { in: ['REQUESTED', 'IN_REVIEW'] } },
    }),
  ]);
  if (!inst) throw new HttpError(404, 'Institution not found');

  let migrationCount: number | null = null;
  try {
    const rows = await prisma.$queryRaw<Array<{ count: bigint }>>`SELECT COUNT(*)::bigint AS count FROM _prisma_migrations`;
    migrationCount = Number(rows[0]?.count ?? 0);
  } catch {
    migrationCount = null;
  }

  const roleCount = Object.fromEntries(usersByRole.map((r) => [r.role, r._count._all]));
  const studentCount = Number(roleCount.STUDENT || 0);
  const educatorCount = Number(roleCount.EDUCATOR || 0);
  const adminCount = Number(roleCount.ADMIN || 0);
  const llmConfigured = Boolean(inst.llmProvider && inst.llmApiKeyCipher);
  const budgetConfigured = inst.llmMonthlyBudgetUsd != null;
  const budgetExceeded = budgetConfigured && inst.llmMonthlyUsageUsd >= (inst.llmMonthlyBudgetUsd || 0);

  const rateLimitStore = getRateLimitStoreStatus();

  const checks = [
    readinessCheck(
      'server-evaluation',
      'Backend-signed evaluation',
      env.EVALUATION_REQUIRE_SIGNED ? 'pass' : (env.NODE_ENV === 'production' ? 'fail' : 'warn'),
      env.EVALUATION_REQUIRE_SIGNED
        ? 'Session scores require a backend-issued evaluation token.'
        : 'Session scores can be accepted without a backend-issued evaluation token.',
      env.EVALUATION_REQUIRE_SIGNED ? undefined : 'Set EVALUATION_REQUIRE_SIGNED=true for production operation.',
    ),
    readinessCheck(
      'ai-provider',
      'Institution AI provider',
      llmConfigured ? (budgetExceeded ? 'warn' : 'pass') : 'fail',
      llmConfigured
        ? `${inst.llmProvider} configured${inst.llmDefaultModel ? ` 繚 model ${inst.llmDefaultModel}` : ''}${budgetConfigured ? ` 繚 $${inst.llmMonthlyUsageUsd.toFixed(2)} / $${inst.llmMonthlyBudgetUsd!.toFixed(2)}` : ' 繚 no monthly cap'}`
        : 'No institution AI provider/API key is configured.',
      llmConfigured ? (budgetExceeded ? 'Increase/reset the monthly budget before students begin.' : undefined) : 'Open AI Provider and set the institution key.',
    ),
    readinessCheck(
      'active-admin',
      'Active admin account',
      adminCount >= 1 ? 'pass' : 'fail',
      `${adminCount} active admin account(s).`,
      adminCount >= 1 ? undefined : 'Create at least one admin account for the institution.',
    ),
    readinessCheck(
      'educator-account',
      'Educator account',
      educatorCount >= 1 ? 'pass' : 'warn',
      `${educatorCount} active educator account(s).`,
      educatorCount >= 1 ? undefined : 'Create the course educator before importing students.',
    ),
    readinessCheck(
      'student-roster',
      'Student roster',
      studentCount >= 1 ? 'pass' : 'warn',
      `${studentCount} active student account(s).`,
      studentCount >= 1 ? undefined : 'Import a student roster before assigning practice.',
    ),
    readinessCheck(
      'cohort-setup',
      'Cohort setup',
      cohorts >= 1 ? 'pass' : 'warn',
      `${cohorts} active cohort(s).`,
      cohorts >= 1 ? undefined : 'Create at least one cohort and assign students.',
    ),
    readinessCheck(
      'lti',
      'LTI platform',
      ltiPlatforms >= 1 ? 'pass' : 'warn',
      `${ltiPlatforms} LTI platform registration(s).`,
      ltiPlatforms >= 1 ? undefined : 'Register Canvas/Moodle/Blackboard if the institution launches from an LMS.',
    ),
    readinessCheck(
      'scenario-catalog',
      'Scenario/rubric catalog',
      SCENARIO_REGISTRY.length > 0 ? 'pass' : 'fail',
      `${SCENARIO_REGISTRY.length} scenario(s) 繚 catalog ${SCENARIO_CATALOG_VERSION} 繚 rubric ${DEFAULT_RUBRIC_VERSION}.`,
      SCENARIO_REGISTRY.length > 0 ? undefined : 'Populate the canonical scenario catalog before assigning practice.',
    ),
    readinessCheck(
      'privacy-requests',
      'Student data request workflow',
      'pass',
      openDataRequests > 0 ? openDataRequests + ' open export/delete request(s).' : 'Export/delete request workflow is enabled.',
      openDataRequests > 0 ? 'Review open privacy requests.' : undefined,
    ),
    readinessCheck(
      'retention',
      'Retention policy',
      env.RETENTION_PURGE_DRY_RUN_DEFAULT ? 'pass' : 'warn',
      `Sessions: ${env.SESSION_RETENTION_DAYS} days 繚 exports: ${env.EXPORT_RETENTION_DAYS} days 繚 purge dry-run default: ${env.RETENTION_PURGE_DRY_RUN_DEFAULT ? 'on' : 'off'}.`,
      env.RETENTION_PURGE_DRY_RUN_DEFAULT ? undefined : 'Use dry-run as the default before destructive retention purges.',
    ),
    readinessCheck(
      'migrations',
      'Database migrations',
      migrationCount && migrationCount > 0 ? 'pass' : 'warn',
      migrationCount == null ? 'Could not read _prisma_migrations.' : `${migrationCount} migration record(s) found.`,
      migrationCount && migrationCount > 0 ? undefined : 'Run prisma migrate deploy before inviting a cohort.',
    ),
    readinessCheck(
      'shared-rate-limit-store',
      'Shared rate-limit store',
      rateLimitStore.shared && rateLimitStore.healthy ? 'pass' : (env.REDIS_URL ? 'fail' : 'warn'),
      rateLimitStore.shared
        ? 'Using ' + rateLimitStore.kind + ' shared store 繚 ' + (rateLimitStore.healthy ? 'healthy' : 'unhealthy: ' + (rateLimitStore.error || 'connection failed'))
        : 'Using in-process rate limiting only.',
      rateLimitStore.shared && rateLimitStore.healthy
        ? undefined
        : (env.REDIS_URL ? 'Fix Redis connectivity before multi-instance or high-traffic operation.' : 'Set REDIS_URL to enable shared rate limiting for multi-instance or high-traffic operation.'),
    ),
    readinessCheck(
      'node-env',
      'Runtime mode',
      env.NODE_ENV === 'production' ? 'pass' : 'warn',
      `NODE_ENV=${env.NODE_ENV}.`,
      env.NODE_ENV === 'production' ? undefined : 'Use NODE_ENV=production for a school-facing production environment.',
    ),
  ];

  const summary = checks.reduce((acc, c) => {
    acc[c.status] += 1;
    return acc;
  }, { pass: 0, warn: 0, fail: 0 } as Record<ReadinessStatus, number>);

  return {
    checkedAt: new Date().toISOString(),
    institution: { id: inst.id, name: inst.name, shortCode: inst.shortCode },
    summary: {
      ...summary,
      operationalReady: summary.fail === 0,
    },
    counts: {
      students: studentCount,
      educators: educatorCount,
      admins: adminCount,
      cohorts,
      ltiPlatforms,
      recentSessions,
      pendingReview,
      flaggedReview,
      recentAudits,
      openDataRequests,
      scenarios: SCENARIO_REGISTRY.length,
    },
    checks,
  };
}

export async function listLtiPlatforms(auth: AuthClaims) {
  return prisma.ltiPlatform.findMany({
    where: { institutionId: auth.institutionId },
    select: {
      id: true, issuer: true, clientId: true, authEndpoint: true,
      tokenEndpoint: true, jwksEndpoint: true, deploymentIds: true,
      toolKid: true, toolPublicKey: true, createdAt: true,
    },
  });
}

export async function registerLtiPlatform(auth: AuthClaims, requestBody: unknown) {
  const body = registerPlatformSchema.parse(requestBody);
  try {
    await Promise.all([
      assertSafeOutboundUrl(body.authEndpoint),
      assertSafeOutboundUrl(body.tokenEndpoint),
      assertSafeOutboundUrl(body.jwksEndpoint),
    ]);
  } catch (urlErr) {
    if (urlErr instanceof UrlSafetyError) {
      throw new HttpError(400, `LTI endpoint not allowed: ${urlErr.message}`, urlErr.reason);
    }
    throw urlErr;
  }

  const { privateKey, publicKey } = generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });
  const toolKid = randomUUID();
  const platform = await prisma.ltiPlatform.create({
    data: {
      institution: { connect: { id: auth.institutionId } },
      issuer: body.issuer,
      clientId: body.clientId,
      authEndpoint: body.authEndpoint,
      tokenEndpoint: body.tokenEndpoint,
      jwksEndpoint: body.jwksEndpoint,
      deploymentIds: body.deploymentIds,
      toolPrivateKey: privateKey,
      toolPublicKey: publicKey,
      toolKid,
    },
  });

  return {
    platform,
    response: {
      platform: {
        id: platform.id,
        issuer: platform.issuer,
        clientId: platform.clientId,
        toolKid: platform.toolKid,
        toolPublicKey: platform.toolPublicKey,
      },
      toolConfig: {
        loginUrl: `${env.TOOL_BASE_URL}/lti/login`,
        launchUrl: `${env.TOOL_BASE_URL}/lti/launch`,
        jwksUrl: `${env.TOOL_BASE_URL}/lti/jwks`,
        initiateLoginUrl: `${env.TOOL_BASE_URL}/lti/login`,
        redirectUris: [`${env.TOOL_BASE_URL}/lti/launch`],
      },
    },
  };
}

export async function deleteLtiPlatform(auth: AuthClaims, platformId: string) {
  const platform = await prisma.ltiPlatform.findFirst({
    where: { id: platformId, institutionId: auth.institutionId },
  });
  if (!platform) throw new HttpError(404);
  await prisma.ltiPlatform.delete({ where: { id: platform.id } });
  return platform;
}

export async function queryAuditLogs(auth: AuthClaims, query: Record<string, unknown>) {
  const { actor, action, since, until, targetType, targetId, format } = query as Record<string, string>;
  const limit = z.coerce.number().int().min(1).max(1000).catch(100).parse(query.limit);
  const sinceDate = parseOptionalDate(since, 'since');
  const untilDate = parseOptionalDate(until, 'until');
  const where: any = { institutionId: auth.institutionId };
  if (actor) where.actorId = actor;
  if (action) where.action = { startsWith: action };
  if (targetType) where.targetType = targetType;
  if (targetId) where.targetId = targetId;
  if (sinceDate || untilDate) {
    where.createdAt = {};
    if (sinceDate) where.createdAt.gte = sinceDate;
    if (untilDate) where.createdAt.lte = untilDate;
  }
  const logs = await prisma.auditLog.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    take: limit,
    include: { actor: { select: { id: true, displayName: true, email: true, role: true } } },
  });

  const filters = { actor, action, since, until, targetType, targetId, limit };
  if (format === 'csv') {
    const header = ['createdAt', 'actorId', 'actorName', 'actorEmail', 'actorRole', 'action', 'targetType', 'targetId', 'metadataJson'];
    const rows = logs.map((l) => [
      l.createdAt.toISOString(),
      l.actorId || '',
      l.actor?.displayName || '',
      l.actor?.email || '',
      l.actor?.role || '',
      l.action,
      l.targetType || '',
      l.targetId || '',
      JSON.stringify(l.metadata || {}),
    ]);
    const csv = [header, ...rows].map((row) => row.map(csvCell).join(',')).join('\n') + '\n';
    return { kind: 'csv' as const, csv, count: logs.length, filters };
  }

  return { kind: 'json' as const, logs, filters };
}

export async function getRetentionPolicy(auth: AuthClaims) {
  const sessionRetentionDays = env.SESSION_RETENTION_DAYS;
  const exportRetentionDays = env.EXPORT_RETENTION_DAYS;
  const cutoff = new Date(Date.now() - sessionRetentionDays * 24 * 60 * 60 * 1000);
  const eligibleSessionCount = await prisma.session.count({
    where: {
      user: { institutionId: auth.institutionId },
      completedAt: { lt: cutoff },
    },
  });
  return {
    policy: {
      sessionRetentionDays,
      exportRetentionDays,
      purgeDryRunDefault: env.RETENTION_PURGE_DRY_RUN_DEFAULT,
      cutoff: cutoff.toISOString(),
      notes: [
        'Exports are streamed responses and are not persisted by the backend in this build.',
        'Session purge deletes transcript, scores, feedback, and dependent educator reviews for sessions older than the cutoff.',
      ],
    },
    eligibleSessionCount,
  };
}

const purgeOldSessionsSchema = z.object({
  dryRun: z.boolean().optional(),
  confirm: z.string().optional(),
});

export async function purgeOldSessions(auth: AuthClaims, requestBody: unknown) {
  const body = purgeOldSessionsSchema.parse(requestBody || {});
  const dryRun = body.dryRun ?? env.RETENTION_PURGE_DRY_RUN_DEFAULT;
  if (!dryRun && body.confirm !== 'PURGE_OLD_SESSIONS') {
    throw new HttpError(400, 'Set confirm to PURGE_OLD_SESSIONS to run a destructive purge', 'confirmation_required');
  }

  const cutoff = new Date(Date.now() - env.SESSION_RETENTION_DAYS * 24 * 60 * 60 * 1000);
  const where = {
    user: { institutionId: auth.institutionId },
    completedAt: { lt: cutoff },
  } as const;

  const eligibleSessionCount = await prisma.session.count({ where });
  if (!dryRun && eligibleSessionCount > 0) {
    await prisma.session.deleteMany({ where });
  }

  return {
    dryRun,
    cutoff: cutoff.toISOString(),
    eligibleSessionCount,
    deletedSessionCount: dryRun ? 0 : eligibleSessionCount,
  };
}
