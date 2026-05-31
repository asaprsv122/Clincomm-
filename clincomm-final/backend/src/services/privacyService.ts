import type { AuthClaims } from '../lib/jwt.js';
import { prisma } from '../lib/prisma.js';
import { HttpError } from '../middleware/auth.js';

export type PrivacyRequestType = 'EXPORT' | 'DELETE';
export type PrivacyRequestStatus = 'REQUESTED' | 'IN_REVIEW' | 'COMPLETED' | 'REJECTED' | 'CANCELLED';

export function canAdministerPrivacy(role: string): boolean {
  return role === 'ADMIN';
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

async function findInstitutionUser(institutionId: string, userId: string) {
  return prisma.user.findFirst({
    where: { id: userId, institutionId },
    select: {
      id: true,
      email: true,
      displayName: true,
      phoneNumber: true,
      studentNumber: true,
      role: true,
      isActive: true,
      createdAt: true,
      updatedAt: true,
    },
  });
}

async function loadVisibleRequest(auth: AuthClaims, id: string) {
  const where: any = { id, institutionId: auth.institutionId };
  if (!canAdministerPrivacy(auth.role)) {
    where.OR = [{ requesterId: auth.sub }, { targetUserId: auth.sub }];
  }
  const dataRequest = await prisma.dataRequest.findFirst({ where, select: requestSelect() });
  if (!dataRequest) throw new HttpError(404, 'Data request not found');
  return dataRequest;
}

export async function listPrivacyRequests(
  auth: AuthClaims,
  filters: { status?: PrivacyRequestStatus; type?: PrivacyRequestType; limit: number },
) {
  const where: any = { institutionId: auth.institutionId };
  if (filters.status) where.status = filters.status;
  if (filters.type) where.type = filters.type;
  if (!canAdministerPrivacy(auth.role)) {
    where.OR = [{ requesterId: auth.sub }, { targetUserId: auth.sub }];
  }

  const requests = await prisma.dataRequest.findMany({
    where,
    select: requestSelect(),
    orderBy: { createdAt: 'desc' },
    take: filters.limit,
  });
  return { requests };
}

export async function createPrivacyRequest(
  auth: AuthClaims,
  input: { type: PrivacyRequestType; targetUserId?: string; message?: string },
) {
  const targetUserId = input.targetUserId || auth.sub;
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
      type: input.type,
      message: input.message,
    },
    select: requestSelect(),
  });
  return { request: dataRequest, targetUserId: target.id };
}

export async function updatePrivacyRequestStatus(
  auth: AuthClaims,
  requestId: string,
  input: { status: PrivacyRequestStatus; adminNote?: string },
) {
  const existing = await prisma.dataRequest.findFirst({
    where: { id: requestId, institutionId: auth.institutionId },
    select: { id: true, status: true, type: true },
  });
  if (!existing) throw new HttpError(404, 'Data request not found');
  if (existing.type === 'DELETE' && input.status === 'COMPLETED') {
    throw new HttpError(400, 'Use fulfill-delete to complete a destructive delete request', 'use_fulfill_delete');
  }

  const dataRequest = await prisma.dataRequest.update({
    where: { id: existing.id },
    data: {
      status: input.status,
      adminNote: input.adminNote,
      fulfilledById: input.status === 'COMPLETED' ? auth.sub : undefined,
      completedAt: input.status === 'COMPLETED' ? new Date() : undefined,
    },
    select: requestSelect(),
  });

  return {
    request: dataRequest,
    auditMetadata: { from: existing.status, to: input.status, requestType: existing.type },
  };
}

export async function buildPrivacyExport(auth: AuthClaims, requestId: string) {
  const dataRequest = await loadVisibleRequest(auth, requestId);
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

  return {
    requestId: dataRequest.id,
    targetUserId,
    payload: {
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
    },
  };
}

export async function fulfillPrivacyDeleteRequest(auth: AuthClaims, requestId: string, confirm: string) {
  if (confirm !== 'DELETE_PRACTICE_DATA') {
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

  const updated = await prisma.dataRequest.findUnique({ where: { id: dataRequest.id }, select: requestSelect() });
  if (!updated) throw new HttpError(500, 'Data request fulfillment succeeded but the updated request could not be loaded');
  return {
    request: updated,
    deleted: { sessions: sessionCount, assignmentCompletions: assignmentCompletionCount },
    auditMetadata: {
      targetUserId: dataRequest.targetUserId,
      sessionCount,
      assignmentCompletionCount,
    },
  };
}
