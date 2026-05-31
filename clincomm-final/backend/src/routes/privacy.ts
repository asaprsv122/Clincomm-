// ─────────────────────────────────────────────────────────────
// Privacy routes: student data export/delete request workflow
// ─────────────────────────────────────────────────────────────
// Institution deployments need an auditable way for students to request access to, or
// deletion of, their own practice records. Admins can view and fulfill requests
// within their institution. Educators are intentionally excluded from the
// workflow unless made admins, because data-rights handling is institutional.
// ─────────────────────────────────────────────────────────────

import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { HttpError, requireAuth, requireRole } from '../middleware/auth.js';
import { audit } from '../middleware/audit.js';

export const privacyRouter = Router();
privacyRouter.use(requireAuth);

const requestTypeSchema = z.enum(['EXPORT', 'DELETE']);
const requestStatusSchema = z.enum(['REQUESTED', 'IN_REVIEW', 'COMPLETED', 'REJECTED', 'CANCELLED']);

function canAdministerPrivacy(role: string): boolean {
  return role === 'ADMIN';
}

function routeParam(value: unknown): string {
  return z.string().parse(value);
}

async function findInstitutionUser(institutionId: string, userId: string) {
  return prisma.user.findFirst({
    where: { id: userId, institutionId },
    select: { id: true, email: true, displayName: true, phoneNumber: true, studentNumber: true, role: true, isActive: true, createdAt: true, updatedAt: true },
  });
}

function requestSelect() {
  return {
    id: true,
    type: true,
    status: true,
    message: true,
    adminNote: true,
    completedAt: true,
    createdAt: true,
    updatedAt: true,
    requester: { select: { id: true, displayName: true, email: true, role: true } },
    targetUser: { select: { id: true, displayName: true, email: true, phoneNumber: true, studentNumber: true, role: true, isActive: true } },
    fulfilledBy: { select: { id: true, displayName: true, email: true, role: true } },
  } as const;
}

async function loadVisibleRequest(req: any, id: string) {
  const auth = req.auth!;
  const where: any = { id, institutionId: auth.institutionId };
  if (!canAdministerPrivacy(auth.role)) {
    where.OR = [{ requesterId: auth.sub }, { targetUserId: auth.sub }];
  }
  const dataRequest = await prisma.dataRequest.findFirst({ where, select: requestSelect() });
  if (!dataRequest) throw new HttpError(404, 'Data request not found');
  return dataRequest;
}

// GET /api/privacy/requests?status=REQUESTED&type=EXPORT
privacyRouter.get('/requests', async (req, res, next) => {
  try {
    const auth = req.auth!;
    const { status, type } = req.query as Record<string, string>;
    const limit = z.coerce.number().int().min(1).max(100).catch(50).parse(req.query.limit);
    const where: any = { institutionId: auth.institutionId };
    if (status) where.status = requestStatusSchema.parse(status);
    if (type) where.type = requestTypeSchema.parse(type);
    if (!canAdministerPrivacy(auth.role)) {
      where.OR = [{ requesterId: auth.sub }, { targetUserId: auth.sub }];
    }
    const requests = await prisma.dataRequest.findMany({
      where,
      select: requestSelect(),
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
    await audit(req, 'privacy.request.list', { type: 'dataRequest', metadata: { count: requests.length, status, requestType: type } });
    res.json({ requests });
  } catch (err) { next(err); }
});

// POST /api/privacy/requests
// Students can request their own export/delete. Admins can open a request on a
// student's behalf when a school privacy office receives the request outside ClinComm.
privacyRouter.post('/requests', async (req, res, next) => {
  try {
    const auth = req.auth!;
    const body = z.object({
      type: requestTypeSchema,
      targetUserId: z.string().optional(),
      message: z.string().max(4000).optional(),
    }).parse(req.body || {});

    const targetUserId = body.targetUserId || auth.sub;
    if (!canAdministerPrivacy(auth.role) && targetUserId !== auth.sub) {
      throw new HttpError(403, 'Students may only request their own data', 'forbidden');
    }
    const target = await findInstitutionUser(auth.institutionId, targetUserId);
    if (!target) throw new HttpError(404, 'Target user not found');

    const dataRequest = await prisma.dataRequest.create({
      data: {
        institutionId: auth.institutionId,
        requesterId: auth.sub,
        targetUserId: target.id,
        type: body.type,
        message: body.message,
      },
      select: requestSelect(),
    });
    await audit(req, 'privacy.request.create', { type: 'dataRequest', id: dataRequest.id, metadata: { requestType: body.type, targetUserId: target.id } });
    res.status(201).json({ request: dataRequest });
  } catch (err) { next(err); }
});

// PATCH /api/privacy/requests/:id/status
privacyRouter.patch('/requests/:id/status', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const auth = req.auth!;
    const requestId = routeParam(req.params.id);
    const body = z.object({
      status: requestStatusSchema,
      adminNote: z.string().max(4000).optional(),
    }).parse(req.body || {});
    const existing = await prisma.dataRequest.findFirst({
      where: { id: requestId, institutionId: auth.institutionId },
      select: { id: true, status: true, type: true },
    });
    if (!existing) throw new HttpError(404, 'Data request not found');
    if (existing.type === 'DELETE' && body.status === 'COMPLETED') {
      throw new HttpError(400, 'Use fulfill-delete to complete a destructive delete request', 'use_fulfill_delete');
    }

    const dataRequest = await prisma.dataRequest.update({
      where: { id: existing.id },
      data: {
        status: body.status,
        adminNote: body.adminNote,
        fulfilledById: body.status === 'COMPLETED' ? auth.sub : undefined,
        completedAt: body.status === 'COMPLETED' ? new Date() : undefined,
      },
      select: requestSelect(),
    });
    await audit(req, 'privacy.request.status.update', {
      type: 'dataRequest',
      id: existing.id,
      metadata: { from: existing.status, to: body.status, requestType: existing.type },
    });
    res.json({ request: dataRequest });
  } catch (err) { next(err); }
});

// GET /api/privacy/requests/:id/export.json
// Streams a JSON copy of the target user's ClinComm practice data. Students can
// download their own; admins can download for any request in their institution.
privacyRouter.get('/requests/:id/export.json', async (req, res, next) => {
  try {
    const auth = req.auth!;
    const dataRequest = await loadVisibleRequest(req, routeParam(req.params.id));
    if (dataRequest.type !== 'EXPORT') throw new HttpError(400, 'This request is not an export request', 'wrong_request_type');
    const targetUserId = dataRequest.targetUser.id;
    if (!canAdministerPrivacy(auth.role) && targetUserId !== auth.sub) {
      throw new HttpError(403, 'Students may only export their own data', 'forbidden');
    }

    const [user, sessions, assignmentCompletions, issueReports] = await Promise.all([
      findInstitutionUser(auth.institutionId, targetUserId),
      prisma.session.findMany({
        where: { userId: targetUserId },
        orderBy: { completedAt: 'desc' },
        include: {
          reviews: {
            orderBy: { createdAt: 'asc' },
            include: { author: { select: { id: true, displayName: true, role: true } } },
          },
        },
      }),
      prisma.assignmentCompletion.findMany({
        where: { userId: targetUserId },
        orderBy: { updatedAt: 'desc' },
        include: { assignment: { select: { id: true, title: true, dueAt: true, cohortId: true } } },
      }),
      prisma.sessionIssueReport.findMany({
        where: { reporterId: targetUserId, institutionId: auth.institutionId },
        orderBy: { createdAt: 'desc' },
        include: {
          session: { select: { id: true, scenarioId: true, scenarioTitle: true, completedAt: true } },
        },
      }),
    ]);
    if (!user) throw new HttpError(404, 'Target user not found');

    await audit(req, 'privacy.request.export.download', { type: 'dataRequest', id: dataRequest.id, metadata: { targetUserId } });

    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="clincomm-data-${targetUserId}.json"`);
    res.json({
      exportedAt: new Date().toISOString(),
      request: dataRequest,
      user,
      sessions,
      assignmentCompletions,
      issueReports,
      notes: [
        'This export includes ClinComm practice records, AI feedback, faculty review status, educator comments, and issue reports visible in this tenant.',
        'Audit logs are retained separately for institutional security/compliance and are not included in student self-service exports.',
      ],
    });
  } catch (err) { next(err); }
});

// POST /api/privacy/requests/:id/fulfill-delete
// Deletes practice records for the target user and marks the request completed.
// The user account and audit logs are intentionally preserved for access control
// and institutional security records.
privacyRouter.post('/requests/:id/fulfill-delete', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const auth = req.auth!;
    const requestId = routeParam(req.params.id);
    const body = z.object({ confirm: z.string() }).parse(req.body || {});
    if (body.confirm !== 'DELETE_PRACTICE_DATA') {
      throw new HttpError(400, 'Set confirm to DELETE_PRACTICE_DATA to fulfill a destructive delete request', 'confirmation_required');
    }

    const dataRequest = await prisma.dataRequest.findFirst({
      where: { id: requestId, institutionId: auth.institutionId },
      select: { id: true, type: true, status: true, targetUserId: true },
    });
    if (!dataRequest) throw new HttpError(404, 'Data request not found');
    if (dataRequest.type !== 'DELETE') throw new HttpError(400, 'This request is not a delete request', 'wrong_request_type');

    const sessionCount = await prisma.session.count({ where: { userId: dataRequest.targetUserId } });
    const assignmentCompletionCount = await prisma.assignmentCompletion.count({ where: { userId: dataRequest.targetUserId } });

    await prisma.$transaction([
      prisma.session.deleteMany({ where: { userId: dataRequest.targetUserId } }),
      prisma.assignmentCompletion.deleteMany({ where: { userId: dataRequest.targetUserId } }),
      prisma.dataRequest.update({
        where: { id: dataRequest.id },
        data: {
          status: 'COMPLETED',
          fulfilledById: auth.sub,
          completedAt: new Date(),
          adminNote: 'Practice records deleted via privacy request fulfillment.',
        },
      }),
    ]);

    await audit(req, 'privacy.request.delete.fulfill', {
      type: 'dataRequest',
      id: dataRequest.id,
      metadata: { targetUserId: dataRequest.targetUserId, sessionCount, assignmentCompletionCount },
    });

    const updated = await prisma.dataRequest.findUnique({ where: { id: dataRequest.id }, select: requestSelect() });
    res.json({ request: updated, deleted: { sessions: sessionCount, assignmentCompletions: assignmentCompletionCount } });
  } catch (err) { next(err); }
});
