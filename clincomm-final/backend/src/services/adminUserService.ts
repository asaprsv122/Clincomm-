import { z } from 'zod';
import argon2 from 'argon2';
import { prisma } from '../lib/prisma.js';
import { HttpError } from '../lib/http.js';
import type { AuthClaims } from '../lib/jwt.js';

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

const updateIssueReportSchema = z.object({
  status: issueReportStatusSchema.optional(),
  adminNote: z.string().max(4000).nullable().optional(),
});

const optionalProfileField = (max: number) => z.string().trim().max(max).transform((value) => value || undefined).optional();
const nullableProfileField = (max: number) => z.union([
  z.string().trim().max(max).transform((value) => value || null),
  z.null(),
]).optional();

const createUserSchema = z.object({
  email: z.string().trim().email(),
  displayName: z.string().trim().min(1),
  phoneNumber: optionalProfileField(50),
  studentNumber: optionalProfileField(100),
  role: z.enum(['STUDENT', 'EDUCATOR', 'ADMIN']).default('STUDENT'),
  password: z.string().min(8).optional(),
});

const updateUserSchema = z.object({
  email: z.string().trim().email().optional(),
  displayName: z.string().trim().min(1).optional(),
  phoneNumber: nullableProfileField(50),
  studentNumber: nullableProfileField(100),
  role: z.enum(['STUDENT', 'EDUCATOR', 'ADMIN']).optional(),
  isActive: z.boolean().optional(),
  password: z.string().min(8).optional(),
});

const bulkImportSchema = z.object({
  users: z.array(createUserSchema).optional(),
  csv: z.string().optional(),
  defaultPassword: z.string().optional(),
});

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

export async function listIssueReports(auth: AuthClaims, query: Record<string, unknown>) {
  const status = typeof query.status === 'string' && query.status
    ? issueReportStatusSchema.parse(query.status)
    : undefined;
  const limit = z.coerce.number().int().min(1).max(200).catch(100).parse(query.limit);
  const reports = await prisma.sessionIssueReport.findMany({
    where: {
      institutionId: auth.institutionId,
      ...(status ? { status } : {}),
    },
    include: issueReportInclude(),
    orderBy: { createdAt: 'desc' },
    take: limit,
  });
  return { reports, status: status || 'ALL' };
}

export async function updateIssueReport(auth: AuthClaims, reportId: string, requestBody: unknown) {
  const body = updateIssueReportSchema.parse(requestBody || {});
  if (!body.status && body.adminNote === undefined) {
    throw new HttpError(400, 'No issue report changes provided');
  }

  const existing = await prisma.sessionIssueReport.findFirst({
    where: { id: reportId, institutionId: auth.institutionId },
  });
  if (!existing) throw new HttpError(404, 'Issue report not found');

  const report = await prisma.sessionIssueReport.update({
    where: { id: existing.id },
    data: {
      ...(body.status ? { status: body.status } : {}),
      ...(body.adminNote !== undefined ? { adminNote: body.adminNote || null } : {}),
      ...(body.status && body.status !== 'OPEN'
        ? { reviewedById: auth.sub, reviewedAt: new Date() }
        : {}),
    },
    include: issueReportInclude(),
  });

  return { report, existing, changedFields: Object.keys(body) };
}

export async function deleteIssueReport(auth: AuthClaims, reportId: string) {
  const existing = await prisma.sessionIssueReport.findFirst({
    where: { id: reportId, institutionId: auth.institutionId },
    include: {
      session: { select: { id: true, scenarioId: true, scenarioTitle: true } },
      reporter: { select: { id: true, displayName: true, email: true } },
    },
  });
  if (!existing) throw new HttpError(404, 'Issue report not found');

  await prisma.sessionIssueReport.delete({ where: { id: existing.id } });
  return existing;
}

export async function listUsers(auth: AuthClaims, query: Record<string, unknown>) {
  const { role, q, cursor } = query as Record<string, string>;
  const limit = z.coerce.number().int().min(1).max(200).catch(50).parse(query.limit);
  const roleFilter = z.enum(['STUDENT', 'EDUCATOR', 'ADMIN']).optional().parse(role || undefined);
  const where: any = { institutionId: auth.institutionId };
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
  return { users, nextCursor };
}

export async function createUser(auth: AuthClaims, requestBody: unknown) {
  const body = createUserSchema.parse(requestBody);
  const email = body.email.toLowerCase();
  await assertUserEmailAvailable(auth.institutionId, email);
  await assertStudentNumberAvailable(auth.institutionId, body.studentNumber);
  const pwHash = body.password ? await argon2.hash(body.password) : null;
  return prisma.user.create({
    data: {
      institutionId: auth.institutionId,
      email,
      displayName: body.displayName,
      phoneNumber: body.phoneNumber || null,
      studentNumber: body.studentNumber || null,
      role: body.role,
      passwordHash: pwHash,
    },
  });
}

export async function updateUser(auth: AuthClaims, userId: string, requestBody: unknown) {
  const body = updateUserSchema.parse(requestBody);
  const user = await prisma.user.findFirst({
    where: { id: userId, institutionId: auth.institutionId },
  });
  if (!user) throw new HttpError(404);
  if (user.id === auth.sub && body.isActive === false) {
    throw new HttpError(400, 'You cannot deactivate your own admin account');
  }
  if (user.id === auth.sub && body.role && body.role !== 'ADMIN') {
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
  return { user: updated, fields: Object.keys(body) };
}

export async function deleteUser(auth: AuthClaims, userId: string) {
  const user = await prisma.user.findFirst({
    where: { id: userId, institutionId: auth.institutionId },
    select: {
      id: true,
      email: true,
      displayName: true,
      role: true,
      isActive: true,
    },
  });
  if (!user) throw new HttpError(404);
  if (user.id === auth.sub) {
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
  return user;
}

export async function importUsers(auth: AuthClaims, requestBody: unknown) {
  const body = bulkImportSchema.parse(requestBody);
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
          institutionId: auth.institutionId,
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

  return { attempted: rows.length, created: created.length, errors };
}
