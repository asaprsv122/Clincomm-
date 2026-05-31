import { prisma } from '../lib/prisma.js';
import { DEFAULT_RUBRIC_VERSION, scenarioVersionSnapshot, validateScenarioIds } from '../lib/scenarios.js';
import type { AuthClaims } from '../lib/jwt.js';
import { HttpError } from '../middleware/auth.js';

export interface CreateAssignmentInput {
  cohortId: string;
  title: string;
  instructions?: string;
  scenarioIds: string[];
  dueAt?: string | null;
  isPublished: boolean;
  ltiMaxScore: number;
}

export function listStudentAssignments(auth: AuthClaims) {
  if (auth.role !== 'STUDENT') return Promise.resolve([]);
  return prisma.assignment.findMany({
    where: {
      isPublished: true,
      cohort: {
        institutionId: auth.institutionId,
        members: { some: { userId: auth.sub } },
        isArchived: false,
      },
    },
    include: {
      cohort: { select: { id: true, name: true, term: true } },
      completions: {
        where: { userId: auth.sub },
        select: { completedScenarioIds: true, completedAt: true },
      },
    },
    orderBy: [{ dueAt: 'asc' }, { createdAt: 'desc' }],
  });
}

export function listManageableAssignments(auth: AuthClaims) {
  return prisma.assignment.findMany({
    where: {
      cohort: {
        institutionId: auth.institutionId,
        ...(auth.role === 'EDUCATOR' ? { educatorId: auth.sub } : {}),
      },
    },
    include: {
      cohort: { select: { id: true, name: true, term: true } },
      _count: { select: { completions: true } },
    },
    orderBy: [{ createdAt: 'desc' }],
    take: 100,
  });
}

export async function createAssignment(auth: AuthClaims, body: CreateAssignmentInput) {
  const cohort = await prisma.cohort.findFirst({
    where: { id: body.cohortId, institutionId: auth.institutionId },
  });
  if (!cohort) throw new HttpError(404, 'Cohort not found');
  if (auth.role === 'EDUCATOR' && cohort.educatorId !== auth.sub) {
    throw new HttpError(403, 'Only the cohort educator can create assignments here');
  }

  const scenarioValidation = validateScenarioIds(body.scenarioIds);
  if (scenarioValidation.unknown.length > 0) {
    throw new HttpError(400, `Unknown scenario id(s): ${scenarioValidation.unknown.join(', ')}`);
  }

  const assignment = await prisma.assignment.create({
    data: {
      cohortId: body.cohortId,
      authorId: auth.sub,
      title: body.title,
      instructions: body.instructions,
      scenarioIds: scenarioValidation.ids,
      scenarioVersions: scenarioVersionSnapshot(scenarioValidation.ids) as any,
      rubricVersion: DEFAULT_RUBRIC_VERSION,
      dueAt: body.dueAt ? new Date(body.dueAt) : null,
      isPublished: body.isPublished,
      ltiMaxScore: body.ltiMaxScore,
    },
  });

  return {
    assignment,
    auditMetadata: {
      scenarioCount: scenarioValidation.ids.length,
      rubricVersion: DEFAULT_RUBRIC_VERSION,
    },
  };
}

export async function updateAssignmentPublish(auth: AuthClaims, assignmentId: string, isPublished: boolean) {
  const assignment = await prisma.assignment.findFirst({
    where: { id: assignmentId, cohort: { institutionId: auth.institutionId } },
    include: { cohort: { select: { educatorId: true } } },
  });
  if (!assignment) throw new HttpError(404);
  if (auth.role === 'EDUCATOR' && assignment.cohort.educatorId !== auth.sub) throw new HttpError(403);

  const updated = await prisma.assignment.update({
    where: { id: assignment.id },
    data: { isPublished },
  });
  return { assignment: updated, assignmentId: assignment.id };
}

export async function deleteAssignment(auth: AuthClaims, assignmentId: string) {
  const assignment = await prisma.assignment.findFirst({
    where: { id: assignmentId, cohort: { institutionId: auth.institutionId } },
    include: {
      cohort: { select: { id: true, educatorId: true } },
      _count: { select: { completions: true } },
    },
  });
  if (!assignment) throw new HttpError(404);
  if (auth.role === 'EDUCATOR' && assignment.cohort.educatorId !== auth.sub) throw new HttpError(403);

  await prisma.assignment.delete({ where: { id: assignment.id } });
  return {
    assignmentId: assignment.id,
    auditMetadata: {
      title: assignment.title,
      cohortId: assignment.cohort.id,
      scenarioCount: assignment.scenarioIds.length,
      completionCount: assignment._count.completions,
    },
  };
}

export async function getAssignmentCompletionStatus(auth: AuthClaims, assignmentId: string) {
  const assignment = await prisma.assignment.findFirst({
    where: { id: assignmentId, cohort: { institutionId: auth.institutionId } },
    include: {
      cohort: { include: { members: { include: { user: true } } } },
      completions: true,
    },
  }) as any;
  if (!assignment) throw new HttpError(404);
  if (auth.role === 'EDUCATOR' && assignment.cohort.educatorId !== auth.sub) throw new HttpError(403);

  const status = assignment.cohort.members.map((member: any) => {
    const completion = assignment.completions.find((item: any) => item.userId === member.userId);
    const completed = [...new Set(completion?.completedScenarioIds ?? [])]
      .filter((scenarioId) => assignment.scenarioIds.includes(scenarioId));
    return {
      userId: member.userId,
      displayName: member.user.displayName,
      studentNumber: member.user.studentNumber,
      completed,
      pct: Math.round((completed.length / assignment.scenarioIds.length) * 100),
      completedAt: completion?.completedAt ?? null,
    };
  });

  return { assignment, status };
}
