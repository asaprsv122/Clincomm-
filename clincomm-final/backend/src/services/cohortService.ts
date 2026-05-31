import { assertCanAccessCohort } from '../lib/accessControl.js';
import type { AuthClaims } from '../lib/jwt.js';
import { prisma } from '../lib/prisma.js';
import { HttpError } from '../middleware/auth.js';

export interface CreateCohortInput {
  name: string;
  term: string;
  educatorId?: string;
}

export function listCohorts(auth: AuthClaims) {
  return auth.role === 'STUDENT'
    ? prisma.cohort.findMany({
        where: {
          institutionId: auth.institutionId,
          members: { some: { userId: auth.sub } },
          isArchived: false,
        },
        select: {
          id: true,
          name: true,
          term: true,
          educator: { select: { displayName: true } },
          _count: { select: { members: true, assignments: true } },
        },
      })
    : prisma.cohort.findMany({
        where: {
          institutionId: auth.institutionId,
          ...(auth.role === 'EDUCATOR' ? { educatorId: auth.sub } : {}),
        },
        orderBy: [{ isArchived: 'asc' }, { updatedAt: 'desc' }],
        include: {
          educator: { select: { id: true, displayName: true } },
          _count: { select: { members: true, assignments: true } },
        },
      });
}

export async function resolveAssignableEducator(educatorId: string, institutionId: string) {
  const educator = await prisma.user.findFirst({
    where: {
      id: educatorId,
      institutionId,
      role: { in: ['EDUCATOR', 'ADMIN'] },
      isActive: true,
    },
    select: { id: true },
  });
  if (!educator) throw new HttpError(400, 'Educator not found');
  return educator.id;
}

export async function createCohort(auth: AuthClaims, body: CreateCohortInput) {
  let educatorId = auth.sub;

  if (body.educatorId && auth.role !== 'ADMIN' && body.educatorId !== auth.sub) {
    throw new HttpError(403, 'Only admins can assign another educator');
  }

  if (auth.role === 'ADMIN' && body.educatorId) {
    educatorId = await resolveAssignableEducator(body.educatorId, auth.institutionId);
  }

  return prisma.cohort.create({
    data: {
      institutionId: auth.institutionId,
      name: body.name,
      term: body.term,
      educatorId,
    },
  });
}

export async function updateCohortEducator(auth: AuthClaims, cohortId: string, educatorId: string) {
  const cohort = await prisma.cohort.findFirst({
    where: { id: cohortId, institutionId: auth.institutionId },
    select: { id: true, educatorId: true },
  });
  if (!cohort) throw new HttpError(404, 'Cohort not found');

  const nextEducatorId = await resolveAssignableEducator(educatorId, auth.institutionId);
  const updated = await prisma.cohort.update({
    where: { id: cohort.id },
    data: { educatorId: nextEducatorId },
    include: {
      educator: { select: { id: true, displayName: true } },
      _count: { select: { members: true, assignments: true } },
    },
  });

  return {
    cohort: updated,
    previousEducatorId: cohort.educatorId,
    educatorId: nextEducatorId,
  };
}

export async function getCohortDetail(auth: AuthClaims, cohortId: string) {
  const cohort = await prisma.cohort.findFirst({
    where: { id: cohortId, institutionId: auth.institutionId },
    include: {
      educator: { select: { id: true, displayName: true } },
      members: {
        include: {
          user: {
            select: {
              id: true,
              displayName: true,
              studentNumber: true,
              email: true,
            },
          },
        },
        orderBy: { user: { displayName: 'asc' } },
      },
      assignments: {
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          title: true,
          dueAt: true,
          isPublished: true,
          scenarioIds: true,
          _count: { select: { completions: true } },
        },
      },
    },
  });
  if (!cohort) throw new HttpError(404, 'Cohort not found');
  const cohortAny = cohort as any;
  assertCanAccessCohort(auth, cohort);

  if (auth.role === 'STUDENT' && !cohortAny.members.some((member: any) => member.userId === auth.sub)) {
    throw new HttpError(403, 'Not a member of this cohort');
  }

  const memberIds = cohortAny.members.map((member: any) => member.userId);
  const sessions = await prisma.session.findMany({
    where: {
      userId: { in: memberIds },
      completedAt: { not: null },
    },
    select: {
      userId: true,
      scoreEmpathy: true,
      scoreTechnique: true,
      scoreSafety: true,
      scoreOverall: true,
      completedAt: true,
    },
    orderBy: { completedAt: 'desc' },
  });

  const statsByUser = new Map<string, {
    sessions: number;
    avg: number;
    empathy: number;
    technique: number;
    safety: number;
    lastActive: Date | null;
  }>();

  for (const userId of memberIds) {
    const mine = sessions.filter((session) => session.userId === userId);
    const avg = (key: 'scoreOverall' | 'scoreEmpathy' | 'scoreTechnique' | 'scoreSafety') => {
      const vals = mine.map((session) => session[key]).filter((value): value is number => value != null);
      return vals.length ? +(vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(2) : 0;
    };
    statsByUser.set(userId, {
      sessions: mine.length,
      avg: avg('scoreOverall'),
      empathy: avg('scoreEmpathy'),
      technique: avg('scoreTechnique'),
      safety: avg('scoreSafety'),
      lastActive: mine[0]?.completedAt ?? null,
    });
  }

  const members = cohortAny.members.map((member: any) => ({
    ...member.user,
    joinedAt: member.joinedAt,
    stats: statsByUser.get(member.userId) || {
      sessions: 0,
      avg: 0,
      empathy: 0,
      technique: 0,
      safety: 0,
      lastActive: null,
    },
  }));

  return {
    cohort: {
      id: cohort.id,
      name: cohort.name,
      term: cohort.term,
      educator: cohortAny.educator,
      assignments: cohortAny.assignments,
    },
    members,
  };
}

export async function addCohortMembers(auth: AuthClaims, cohortId: string, identifiers: string[]) {
  const cohort = await prisma.cohort.findFirst({
    where: { id: cohortId, institutionId: auth.institutionId },
  });
  if (!cohort) throw new HttpError(404, 'Cohort not found');
  if (auth.role === 'EDUCATOR' && cohort.educatorId !== auth.sub) {
    throw new HttpError(403, 'Only the cohort educator can add members');
  }

  const users = await prisma.user.findMany({
    where: {
      institutionId: auth.institutionId,
      OR: [
        { email: { in: identifiers.map((identifier) => identifier.toLowerCase()) } },
        { studentNumber: { in: identifiers } },
      ],
    },
    select: { id: true, email: true, studentNumber: true },
  });
  if (!users.length) throw new HttpError(400, 'No matching users');

  await prisma.cohortMember.createMany({
    data: users.map((user) => ({ cohortId: cohort.id, userId: user.id })),
    skipDuplicates: true,
  });
  return { cohortId: cohort.id, users, added: users.length };
}

export async function removeCohortMember(auth: AuthClaims, cohortId: string, userId: string) {
  const cohort = await prisma.cohort.findFirst({
    where: { id: cohortId, institutionId: auth.institutionId },
  });
  if (!cohort) throw new HttpError(404, 'Cohort not found');
  if (auth.role === 'EDUCATOR' && cohort.educatorId !== auth.sub) {
    throw new HttpError(403);
  }

  await prisma.cohortMember.delete({
    where: { cohortId_userId: { cohortId: cohort.id, userId } },
  });
  return { cohortId: cohort.id };
}
