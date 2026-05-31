// ─────────────────────────────────────────────────────────────
// Admin routes
// ─────────────────────────────────────────────────────────────

import { Router } from 'express';
import { z } from 'zod';
import argon2 from 'argon2';
import { generateKeyPairSync, randomUUID } from 'node:crypto';
import { prisma } from '../lib/prisma.js';
import { HttpError, requireAuth, requireRole } from '../middleware/auth.js';
import { audit } from '../middleware/audit.js';
import { encryptField, decryptField, maskKey } from '../lib/crypto.js';
import { callLLM, llmErrorHttpResponse, providerForModel, publicLlmErrorMessage, LLMError, type Provider } from '../lib/llm.js';
import { env } from '../lib/env.js';
import { getRateLimitStoreStatus } from '../middleware/rateLimit.js';
import { assertSafeOutboundUrl, UrlSafetyError } from '../lib/urlSafety.js';
import { DEFAULT_RUBRIC_VERSION, SCENARIO_CATALOG_VERSION, SCENARIO_REGISTRY } from '../lib/scenarios.js';

export const adminRouter = Router();

// All admin endpoints require ADMIN role (some allow EDUCATOR too where noted)
adminRouter.use(requireAuth);

// ─────────── Institution ───────────
adminRouter.get('/institution', requireRole('EDUCATOR', 'ADMIN'), async (req, res, next) => {
  try {
    const inst = await prisma.institution.findUnique({
      where: { id: req.auth!.institutionId },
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
    res.json({ institution: inst });
  } catch (err) { next(err); }
});


// ─────────── Operational health check ───────────
// Gives institution admins a concise, non-secret checklist for production
// tenant operations. This is intentionally scoped to the current
// institution and avoids returning API keys or token material.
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

adminRouter.get('/readiness', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const institutionId = req.auth!.institutionId;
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
          ? `${inst.llmProvider} configured${inst.llmDefaultModel ? ` · model ${inst.llmDefaultModel}` : ''}${budgetConfigured ? ` · $${inst.llmMonthlyUsageUsd.toFixed(2)} / $${inst.llmMonthlyBudgetUsd!.toFixed(2)}` : ' · no monthly cap'}`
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
        `${SCENARIO_REGISTRY.length} scenario(s) · catalog ${SCENARIO_CATALOG_VERSION} · rubric ${DEFAULT_RUBRIC_VERSION}.`,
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
        `Sessions: ${env.SESSION_RETENTION_DAYS} days · exports: ${env.EXPORT_RETENTION_DAYS} days · purge dry-run default: ${env.RETENTION_PURGE_DRY_RUN_DEFAULT ? 'on' : 'off'}.`,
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
          ? 'Using ' + rateLimitStore.kind + ' shared store · ' + (rateLimitStore.healthy ? 'healthy' : 'unhealthy: ' + (rateLimitStore.error || 'connection failed'))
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

    await audit(req, 'admin.readiness.view', { type: 'institution', id: institutionId });

    res.json({
      checkedAt: new Date().toISOString(),
      institution: { id: inst.id, name: inst.name, shortCode: inst.shortCode },
      summary: {
        ...summary,
        operationalReady: summary.fail === 0,
        pilotReady: summary.fail === 0,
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
    });
  } catch (err) { next(err); }
});

// ─────────── Users ───────────
const issueReportStatusSchema = z.enum(['OPEN', 'REVIEWED', 'RESOLVED']);

function issueReportInclude() {
  return {
    session: {
      select: {
        id: true,
        scenarioId: true,
        scenarioTitle: true,
        scenarioCategory: true,
        completedAt: true,
        scoreOverall: true,
      },
    },
    reporter: {
      select: { id: true, displayName: true, email: true, studentNumber: true },
    },
    reviewedBy: {
      select: { id: true, displayName: true, role: true },
    },
  } as const;
}

adminRouter.get('/issue-reports', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const status = typeof req.query.status === 'string' && req.query.status
      ? issueReportStatusSchema.parse(req.query.status)
      : undefined;
    const limit = z.coerce.number().int().min(1).max(200).catch(100).parse(req.query.limit);
    const reports = await prisma.sessionIssueReport.findMany({
      where: {
        institutionId: req.auth!.institutionId,
        ...(status ? { status } : {}),
      },
      include: issueReportInclude(),
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
    await audit(req, 'admin.issueReport.list', { type: 'institution', id: req.auth!.institutionId, metadata: { status: status || 'ALL' } });
    res.json({ reports });
  } catch (err) { next(err); }
});

adminRouter.patch('/issue-reports/:id', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const body = z.object({
      status: issueReportStatusSchema.optional(),
      adminNote: z.string().max(4000).nullable().optional(),
    }).parse(req.body || {});
    if (!body.status && body.adminNote === undefined) {
      throw new HttpError(400, 'No issue report changes provided');
    }

    const existing = await prisma.sessionIssueReport.findFirst({
      where: { id: req.params.id as string, institutionId: req.auth!.institutionId },
    });
    if (!existing) throw new HttpError(404, 'Issue report not found');

    const report = await prisma.sessionIssueReport.update({
      where: { id: existing.id },
      data: {
        ...(body.status ? { status: body.status } : {}),
        ...(body.adminNote !== undefined ? { adminNote: body.adminNote || null } : {}),
        ...(body.status && body.status !== 'OPEN'
          ? { reviewedById: req.auth!.sub, reviewedAt: new Date() }
          : {}),
      },
      include: issueReportInclude(),
    });
    await audit(req, 'admin.issueReport.update', {
      type: 'sessionIssueReport',
      id: report.id,
      metadata: { from: existing.status, to: report.status, changedFields: Object.keys(body) },
    });
    res.json({ report });
  } catch (err) { next(err); }
});

adminRouter.delete('/issue-reports/:id', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const existing = await prisma.sessionIssueReport.findFirst({
      where: { id: req.params.id as string, institutionId: req.auth!.institutionId },
      include: {
        session: { select: { id: true, scenarioId: true, scenarioTitle: true } },
        reporter: { select: { id: true, displayName: true, email: true } },
      },
    });
    if (!existing) throw new HttpError(404, 'Issue report not found');

    await prisma.sessionIssueReport.delete({ where: { id: existing.id } });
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
    const { role, q, cursor } = req.query as Record<string, string>;
    const limit = z.coerce.number().int().min(1).max(200).catch(50).parse(req.query.limit);
    const roleFilter = z.enum(['STUDENT', 'EDUCATOR', 'ADMIN']).optional().parse(role || undefined);
    const where: any = { institutionId: req.auth!.institutionId };
    if (roleFilter) where.role = roleFilter;
    if (q) {
      where.OR = [
        { email: { contains: q, mode: 'insensitive' } },
        { displayName: { contains: q, mode: 'insensitive' } },
        { studentNumber: { contains: q, mode: 'insensitive' } },
      ];
    }
    const users = await prisma.user.findMany({
      where,
      take: limit,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      orderBy: [{ role: 'asc' }, { displayName: 'asc' }],
      select: {
        id: true, email: true, displayName: true, phoneNumber: true, studentNumber: true,
        role: true, isActive: true, createdAt: true,
        ltiPlatformId: true,
        _count: { select: { sessions: true, memberships: true } },
      },
    });
    const nextCursor = users.length === limit ? users[users.length - 1].id : null;
    res.json({ users, nextCursor });
  } catch (err) { next(err); }
});

const optionalProfileField = (max: number) => z.string().trim().max(max).transform((value) => value || undefined).optional();
const nullableProfileField = (max: number) => z.union([
  z.string().trim().max(max).transform((value) => value || null),
  z.null(),
]).optional();

async function assertUserEmailAvailable(institutionId: string, email: string, excludeUserId?: string) {
  const existing = await prisma.user.findUnique({
    where: { institutionId_email: { institutionId, email } },
    select: { id: true },
  });
  if (existing && existing.id !== excludeUserId) {
    throw new HttpError(409, 'Email is already used by another account in this institution', 'email_conflict');
  }
}

async function assertStudentNumberAvailable(institutionId: string, studentNumber: string | null | undefined, excludeUserId?: string) {
  if (!studentNumber) return;
  const existing = await prisma.user.findUnique({
    where: { institutionId_studentNumber: { institutionId, studentNumber } },
    select: { id: true },
  });
  if (existing && existing.id !== excludeUserId) {
    throw new HttpError(409, 'Student number is already used by another account in this institution', 'student_number_conflict');
  }
}

const createUserSchema = z.object({
  email: z.string().trim().email(),
  displayName: z.string().trim().min(1),
  phoneNumber: optionalProfileField(50),
  studentNumber: optionalProfileField(100),
  role: z.enum(['STUDENT', 'EDUCATOR', 'ADMIN']).default('STUDENT'),
  password: z.string().min(8).optional(),  // optional if SSO-only
});

adminRouter.post('/users', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const body = createUserSchema.parse(req.body);
    const email = body.email.toLowerCase();
    await assertUserEmailAvailable(req.auth!.institutionId, email);
    await assertStudentNumberAvailable(req.auth!.institutionId, body.studentNumber);
    const pwHash = body.password ? await argon2.hash(body.password) : null;
    const user = await prisma.user.create({
      data: {
        institutionId: req.auth!.institutionId,
        email,
        displayName: body.displayName,
        phoneNumber: body.phoneNumber || null,
        studentNumber: body.studentNumber || null,
        role: body.role,
        passwordHash: pwHash,
      },
    });
    await audit(req, 'admin.user.create', { type: 'user', id: user.id });
    res.status(201).json({ user });
  } catch (err) { next(err); }
});

adminRouter.patch('/users/:id', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const schema = z.object({
      email: z.string().trim().email().optional(),
      displayName: z.string().trim().min(1).optional(),
      phoneNumber: nullableProfileField(50),
      studentNumber: nullableProfileField(100),
      role: z.enum(['STUDENT', 'EDUCATOR', 'ADMIN']).optional(),
      isActive: z.boolean().optional(),
      password: z.string().min(8).optional(),
    });
    const body = schema.parse(req.body);
    const user = await prisma.user.findFirst({
      where: { id: req.params.id as string, institutionId: req.auth!.institutionId },
    });
    if (!user) throw new HttpError(404);
    if (user.id === req.auth!.sub && body.isActive === false) {
      throw new HttpError(400, 'You cannot deactivate your own admin account');
    }
    if (user.id === req.auth!.sub && body.role && body.role !== 'ADMIN') {
      throw new HttpError(400, 'You cannot remove your own admin role');
    }

    const email = body.email?.toLowerCase();
    if (email && email !== user.email) {
      await assertUserEmailAvailable(user.institutionId, email, user.id);
    }
    if (body.studentNumber !== undefined && body.studentNumber !== user.studentNumber) {
      await assertStudentNumberAvailable(user.institutionId, body.studentNumber, user.id);
    }

    const data: any = {};
    if (email) data.email = email;
    if (body.displayName !== undefined) data.displayName = body.displayName;
    if (body.phoneNumber !== undefined) data.phoneNumber = body.phoneNumber;
    if (body.studentNumber !== undefined) data.studentNumber = body.studentNumber;
    if (body.role !== undefined) data.role = body.role;
    if (body.isActive !== undefined) data.isActive = body.isActive;
    if (body.password) data.passwordHash = await argon2.hash(body.password);

    if (Object.keys(data).length === 0) {
      throw new HttpError(400, 'No user changes provided');
    }

    const updated = await prisma.user.update({
      where: { id: user.id },
      data,
    });
    await audit(req, 'admin.user.update', { type: 'user', id: user.id, metadata: { fields: Object.keys(body) } });
    res.json({ user: updated });
  } catch (err) { next(err); }
});

adminRouter.delete('/users/:id', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const user = await prisma.user.findFirst({
      where: { id: req.params.id as string, institutionId: req.auth!.institutionId },
      select: {
        id: true,
        email: true,
        displayName: true,
        role: true,
        isActive: true,
      },
    });
    if (!user) throw new HttpError(404);
    if (user.id === req.auth!.sub) {
      throw new HttpError(400, 'You cannot delete your own admin account', 'self_delete_forbidden');
    }
    if (user.isActive) {
      throw new HttpError(409, 'Deactivate this user before deleting the account', 'user_delete_requires_inactive');
    }

    const [
      sessions,
      assignmentCompletions,
      reviewsWritten,
      cohortsOwned,
      assignmentsCreated,
      dataRequests,
      issueReports,
      ragSources,
      ragUsageLogs,
      auditLogs,
    ] = await Promise.all([
      prisma.session.count({ where: { userId: user.id } }),
      prisma.assignmentCompletion.count({ where: { userId: user.id } }),
      prisma.review.count({ where: { authorId: user.id } }),
      prisma.cohort.count({ where: { educatorId: user.id } }),
      prisma.assignment.count({ where: { authorId: user.id } }),
      prisma.dataRequest.count({
        where: {
          OR: [
            { requesterId: user.id },
            { targetUserId: user.id },
            { fulfilledById: user.id },
          ],
        },
      }),
      prisma.sessionIssueReport.count({
        where: {
          OR: [
            { reporterId: user.id },
            { reviewedById: user.id },
          ],
        },
      }),
      prisma.ragSource.count({
        where: {
          OR: [
            { createdById: user.id },
            { reviewedById: user.id },
          ],
        },
      }),
      prisma.ragUsageLog.count({ where: { userId: user.id } }),
      prisma.auditLog.count({ where: { actorId: user.id } }),
    ]);

    const blockers = {
      sessions,
      assignmentCompletions,
      reviewsWritten,
      cohortsOwned,
      assignmentsCreated,
      dataRequests,
      issueReports,
      ragSources,
      ragUsageLogs,
      auditLogs,
    };
    if (Object.values(blockers).some((count) => count > 0)) {
      throw new HttpError(
        409,
        'This user has practice, course, privacy, issue, knowledge, or audit records. Deactivate the account instead of deleting it.',
        'user_delete_has_records',
      );
    }

    await prisma.user.delete({ where: { id: user.id } });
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
const bulkImportSchema = z.object({
  users: z.array(createUserSchema).optional(),
  csv: z.string().optional(),
  defaultPassword: z.string().optional(),
});

function parseCsv(text: string): Record<string, string>[] {
  const lines = text.trim().split(/\r?\n/);
  if (!lines.length) return [];
  const cols = splitCsvLine(lines[0]).map((c) => c.trim());
  return lines.slice(1).map((line) => {
    const vals = splitCsvLine(line);
    const obj: Record<string, string> = {};
    cols.forEach((c, i) => { obj[c] = (vals[i] ?? '').trim(); });
    return obj;
  });
}

function splitCsvLine(line: string): string[] {
  // Handles simple quoted commas
  const out: string[] = [];
  let cur = '', inQ = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQ && line[i + 1] === '"') { cur += '"'; i++; }
      else inQ = !inQ;
    } else if (ch === ',' && !inQ) { out.push(cur); cur = ''; }
    else cur += ch;
  }
  out.push(cur);
  return out;
}

function parseOptionalDate(value: string | undefined, label: string): Date | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new HttpError(400, `Invalid ${label} date`);
  }
  return date;
}

adminRouter.post('/users/import', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const body = bulkImportSchema.parse(req.body);
    let rows: Array<z.infer<typeof createUserSchema>> = [];
    if (body.users) rows = body.users;
    else if (body.csv) {
      const parsed = parseCsv(body.csv);
      rows = parsed.map((r) => ({
        email: r.email,
        displayName: r.displayName || r.name || '',
        phoneNumber: r.phoneNumber || r.phone || undefined,
        studentNumber: r.studentNumber || undefined,
        role: ((r.role || 'STUDENT').toUpperCase() as any),
        password: r.password || body.defaultPassword,
      })).map((r) => createUserSchema.parse(r));
    }

    const defaultPwHash = body.defaultPassword ? await argon2.hash(body.defaultPassword) : null;
    const errors: Array<{ email: string; reason: string }> = [];
    const created: string[] = [];
    for (const r of rows) {
      try {
        const pwHash = r.password ? await argon2.hash(r.password) : defaultPwHash;
        const u = await prisma.user.create({
          data: {
            institutionId: req.auth!.institutionId,
            email: r.email.toLowerCase(),
            displayName: r.displayName,
            phoneNumber: r.phoneNumber || null,
            studentNumber: r.studentNumber || null,
            role: r.role,
            passwordHash: pwHash,
          },
        });
        created.push(u.id);
      } catch (e: any) {
        errors.push({ email: r.email, reason: e.code === 'P2002' ? 'Already exists' : e.message });
      }
    }
    await audit(req, 'admin.user.bulkImport', { metadata: { requested: rows.length, created: created.length, errors: errors.length } });
    res.json({ attempted: rows.length, created: created.length, errors });
  } catch (err) { next(err); }
});

// ─────────── LTI Platform registration ───────────
adminRouter.get('/lti-platforms', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const platforms = await prisma.ltiPlatform.findMany({
      where: { institutionId: req.auth!.institutionId },
      select: {
        id: true, issuer: true, clientId: true, authEndpoint: true,
        tokenEndpoint: true, jwksEndpoint: true, deploymentIds: true,
        toolKid: true, toolPublicKey: true, createdAt: true,
      },
    });
    res.json({ platforms });
  } catch (err) { next(err); }
});

const registerPlatformSchema = z.object({
  issuer: z.string().url(),
  clientId: z.string(),
  authEndpoint: z.string().url(),
  tokenEndpoint: z.string().url(),
  jwksEndpoint: z.string().url(),
  deploymentIds: z.array(z.string()).min(1),
});

adminRouter.post('/lti-platforms', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const body = registerPlatformSchema.parse(req.body);
    // SSRF protection: our server later fetches authEndpoint / tokenEndpoint /
    // jwksEndpoint outbound during LTI launch, so a malicious admin could
    // register URLs pointing at 127.0.0.1 or cloud metadata (169.254.169.254).
    // Resolve and block private ranges before persisting.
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
    // Generate an RSA keypair for this tool ↔ platform integration
    const { privateKey, publicKey } = generateKeyPairSync('rsa', {
      modulusLength: 2048,
      publicKeyEncoding: { type: 'spki', format: 'pem' },
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    });
    const toolKid = randomUUID();
    const platform = await prisma.ltiPlatform.create({
      data: {
        institution: { connect: { id: req.auth!.institutionId } },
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
    await audit(req, 'admin.lti.register', { type: 'platform', id: platform.id });
    res.status(201).json({
      platform: {
        id: platform.id,
        issuer: platform.issuer,
        clientId: platform.clientId,
        toolKid: platform.toolKid,
        toolPublicKey: platform.toolPublicKey,
      },
      // Helpful URLs the admin must register in their LMS:
      toolConfig: {
        loginUrl: `${env.TOOL_BASE_URL}/lti/login`,
        launchUrl: `${env.TOOL_BASE_URL}/lti/launch`,
        jwksUrl: `${env.TOOL_BASE_URL}/lti/jwks`,
        initiateLoginUrl: `${env.TOOL_BASE_URL}/lti/login`,
        redirectUris: [`${env.TOOL_BASE_URL}/lti/launch`],
      },
    });
  } catch (err) { next(err); }
});

adminRouter.delete('/lti-platforms/:id', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const p = await prisma.ltiPlatform.findFirst({
      where: { id: req.params.id as string, institutionId: req.auth!.institutionId },
    });
    if (!p) throw new HttpError(404);
    await prisma.ltiPlatform.delete({ where: { id: p.id } });
    await audit(req, 'admin.lti.delete', { type: 'platform', id: p.id });
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// ─────────── Audit log query ───────────
function csvCell(value: unknown): string {
  const s = value == null ? '' : String(value);
  return '"' + s.replace(/"/g, '""') + '"';
}

adminRouter.get('/audit', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const { actor, action, since, until, targetType, targetId, format } = req.query as Record<string, string>;
    const limit = z.coerce.number().int().min(1).max(1000).catch(100).parse(req.query.limit);
    const sinceDate = parseOptionalDate(since, 'since');
    const untilDate = parseOptionalDate(until, 'until');
    const where: any = { institutionId: req.auth!.institutionId };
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

    if (format === 'csv') {
      await audit(req, 'admin.audit.export', {
        type: 'audit_log',
        metadata: { count: logs.length, filters: { actor, action, since, until, targetType, targetId, limit } },
      });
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
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="clincomm-audit-${new Date().toISOString().slice(0, 10)}.csv"`);
      res.send(csv);
      return;
    }

    res.json({ logs, filters: { actor, action, since, until, targetType, targetId, limit } });
  } catch (err) { next(err); }
});

// ─────────── Privacy / retention controls ───────────
// These endpoints help institutions answer basic data-governance questions
// without adding a separate admin UI yet. Purge is dry-run by default and
// requires an explicit confirmation string before destructive execution.
adminRouter.get('/privacy/retention', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const sessionRetentionDays = env.SESSION_RETENTION_DAYS;
    const exportRetentionDays = env.EXPORT_RETENTION_DAYS;
    const cutoff = new Date(Date.now() - sessionRetentionDays * 24 * 60 * 60 * 1000);
    const eligibleSessionCount = await prisma.session.count({
      where: {
        user: { institutionId: req.auth!.institutionId },
        completedAt: { lt: cutoff },
      },
    });
    res.json({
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
    });
  } catch (err) { next(err); }
});

adminRouter.post('/privacy/purge-old-sessions', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const body = z.object({
      dryRun: z.boolean().optional(),
      confirm: z.string().optional(),
    }).parse(req.body || {});
    const dryRun = body.dryRun ?? env.RETENTION_PURGE_DRY_RUN_DEFAULT;
    if (!dryRun && body.confirm !== 'PURGE_OLD_SESSIONS') {
      throw new HttpError(400, 'Set confirm to PURGE_OLD_SESSIONS to run a destructive purge', 'confirmation_required');
    }

    const cutoff = new Date(Date.now() - env.SESSION_RETENTION_DAYS * 24 * 60 * 60 * 1000);
    const where = {
      user: { institutionId: req.auth!.institutionId },
      completedAt: { lt: cutoff },
    } as const;

    const eligibleSessionCount = await prisma.session.count({ where });
    if (!dryRun && eligibleSessionCount > 0) {
      await prisma.session.deleteMany({ where });
    }

    await audit(req, dryRun ? 'privacy.retention.dryRun' : 'privacy.retention.purge', {
      type: 'institution',
      id: req.auth!.institutionId,
      metadata: { cutoff: cutoff.toISOString(), eligibleSessionCount, dryRun },
    });

    res.json({
      dryRun,
      cutoff: cutoff.toISOString(),
      eligibleSessionCount,
      deletedSessionCount: dryRun ? 0 : eligibleSessionCount,
    });
  } catch (err) { next(err); }
});

// ─────────── LLM configuration (per-institution API key) ───────────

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
