import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { HttpError, requireAuth, requireRole } from '../middleware/auth.js';
import { audit } from '../middleware/audit.js';
import { assertCanAccessCohort } from '../lib/accessControl.js';

export const cohortsRouter = Router();

// Educator: list cohorts I own. Student: list cohorts I'm in.
cohortsRouter.get('/', requireAuth, async (req, res, next) => {
  try {
    const auth = req.auth!;
    const cohorts = auth.role === 'STUDENT'
      ? await prisma.cohort.findMany({
          where: {
            institutionId: auth.institutionId,
            members: { some: { userId: auth.sub } },
            isArchived: false,
          },
          select: {
            id: true, name: true, term: true,
            educator: { select: { displayName: true } },
            _count: { select: { members: true, assignments: true } },
          },
        })
      : await prisma.cohort.findMany({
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
    res.json({ cohorts });
  } catch (err) { next(err); }
});

// Create a cohort (educators + admins)
const createCohortSchema = z.object({
  name: z.string().min(1),
  term: z.string().min(1),
  educatorId: z.string().optional(),
});

async function resolveAssignableEducator(educatorId: string, institutionId: string) {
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

cohortsRouter.post('/', requireAuth, requireRole('EDUCATOR', 'ADMIN'), async (req, res, next) => {
  try {
    const auth = req.auth!;
    const body = createCohortSchema.parse(req.body);
    let educatorId = auth.sub;

    if (body.educatorId && auth.role !== 'ADMIN' && body.educatorId !== auth.sub) {
      throw new HttpError(403, 'Only admins can assign another educator');
    }

    if (auth.role === 'ADMIN' && body.educatorId) {
      educatorId = await resolveAssignableEducator(body.educatorId, auth.institutionId);
    }

    const cohort = await prisma.cohort.create({
      data: {
        institutionId: auth.institutionId,
        name: body.name,
        term: body.term,
        educatorId,
      },
    });
    await audit(req, 'cohort.create', { type: 'cohort', id: cohort.id });
    res.status(201).json({ cohort });
  } catch (err) { next(err); }
});

const updateCohortSchema = z.object({
  educatorId: z.string().min(1),
});
cohortsRouter.patch('/:id', requireAuth, requireRole('ADMIN'), async (req, res, next) => {
  try {
    const auth = req.auth!;
    const body = updateCohortSchema.parse(req.body);
    const cohort = await prisma.cohort.findFirst({
      where: { id: req.params.id as string, institutionId: auth.institutionId },
      select: { id: true, educatorId: true },
    });
    if (!cohort) throw new HttpError(404, 'Cohort not found');

    const educatorId = await resolveAssignableEducator(body.educatorId, auth.institutionId);
    const updated = await prisma.cohort.update({
      where: { id: cohort.id },
      data: { educatorId },
      include: {
        educator: { select: { id: true, displayName: true } },
        _count: { select: { members: true, assignments: true } },
      },
    });
    await audit(req, 'cohort.educator.update', {
      type: 'cohort',
      id: cohort.id,
      metadata: { previousEducatorId: cohort.educatorId, educatorId },
    });
    res.json({ cohort: updated });
  } catch (err) { next(err); }
});

// Cohort detail + members + aggregate stats
cohortsRouter.get('/:id', requireAuth, async (req, res, next) => {
  try {
    const auth = req.auth!;
    const cohort = await prisma.cohort.findFirst({
      where: { id: req.params.id as string, institutionId: auth.institutionId },
      include: {
        educator: { select: { id: true, displayName: true } },
        members: {
          include: {
            user: {
              select: {
                id: true, displayName: true, studentNumber: true, email: true,
              },
            },
          },
          orderBy: { user: { displayName: 'asc' } },
        },
        assignments: {
          orderBy: { createdAt: 'desc' },
          select: {
            id: true, title: true, dueAt: true, isPublished: true, scenarioIds: true,
            _count: { select: { completions: true } },
          },
        },
      },
    });
    if (!cohort) throw new HttpError(404, 'Cohort not found');
    const cohortAny = cohort as any;
    assertCanAccessCohort(auth, cohort);

    // Students must be a member
    if (auth.role === 'STUDENT' && !cohortAny.members.some((m: any) => m.userId === auth.sub)) {
      throw new HttpError(403, 'Not a member of this cohort');
    }

    // Gather aggregate score stats per member (last 20 sessions per student)
    const memberIds = cohortAny.members.map((m: any) => m.userId);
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
      sessions: number; avg: number; empathy: number; technique: number; safety: number;
      lastActive: Date | null;
    }>();

    for (const uid of memberIds) {
      const mine = sessions.filter((s) => s.userId === uid);
      const n = mine.length;
      const avg = (key: 'scoreOverall' | 'scoreEmpathy' | 'scoreTechnique' | 'scoreSafety') => {
        const vals = mine.map((m) => m[key]).filter((v): v is number => v != null);
        return vals.length ? +(vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(2) : 0;
      };
      statsByUser.set(uid, {
        sessions: n,
        avg: avg('scoreOverall'),
        empathy: avg('scoreEmpathy'),
        technique: avg('scoreTechnique'),
        safety: avg('scoreSafety'),
        lastActive: mine[0]?.completedAt ?? null,
      });
    }

    const members = cohortAny.members.map((m: any) => ({
      ...m.user,
      joinedAt: m.joinedAt,
      stats: statsByUser.get(m.userId) || {
        sessions: 0, avg: 0, empathy: 0, technique: 0, safety: 0, lastActive: null,
      },
    }));

    res.json({
      cohort: {
        id: cohort.id,
        name: cohort.name,
        term: cohort.term,
        educator: cohortAny.educator,
        assignments: cohortAny.assignments,
      },
      members,
    });
  } catch (err) { next(err); }
});

// Bulk add members via email or studentNumber list
const addMembersSchema = z.object({
  identifiers: z.array(z.string()).min(1),  // emails or studentNumbers
});
cohortsRouter.post('/:id/members', requireAuth, requireRole('EDUCATOR', 'ADMIN'), async (req, res, next) => {
  try {
    const auth = req.auth!;
    const body = addMembersSchema.parse(req.body);
    const cohort = await prisma.cohort.findFirst({
      where: { id: req.params.id as string, institutionId: auth.institutionId },
    });
    if (!cohort) throw new HttpError(404, 'Cohort not found');
    if (auth.role === 'EDUCATOR' && cohort.educatorId !== auth.sub) {
      throw new HttpError(403, 'Only the cohort educator can add members');
    }

    const users = await prisma.user.findMany({
      where: {
        institutionId: auth.institutionId,
        OR: [
          { email: { in: body.identifiers.map((s) => s.toLowerCase()) } },
          { studentNumber: { in: body.identifiers } },
        ],
      },
      select: { id: true, email: true, studentNumber: true },
    });
    if (!users.length) throw new HttpError(400, 'No matching users');

    await prisma.cohortMember.createMany({
      data: users.map((u) => ({ cohortId: cohort.id, userId: u.id })),
      skipDuplicates: true,
    });
    await audit(req, 'cohort.members.add', { type: 'cohort', id: cohort.id, metadata: { count: users.length } });
    res.json({ added: users.length, users });
  } catch (err) { next(err); }
});

cohortsRouter.delete('/:id/members/:userId', requireAuth, requireRole('EDUCATOR', 'ADMIN'), async (req, res, next) => {
  try {
    const auth = req.auth!;
    const cohort = await prisma.cohort.findFirst({
      where: { id: req.params.id as string, institutionId: auth.institutionId },
    });
    if (!cohort) throw new HttpError(404, 'Cohort not found');
    if (auth.role === 'EDUCATOR' && cohort.educatorId !== auth.sub) {
      throw new HttpError(403);
    }
    await prisma.cohortMember.delete({
      where: { cohortId_userId: { cohortId: cohort.id, userId: req.params.userId as string } },
    });
    await audit(req, 'cohort.members.remove', { type: 'cohort', id: cohort.id });
    res.json({ ok: true });
  } catch (err) { next(err); }
});
