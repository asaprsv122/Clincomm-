import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { HttpError, requireAuth, requireRole } from '../middleware/auth.js';
import { audit } from '../middleware/audit.js';
import { DEFAULT_RUBRIC_VERSION, scenarioVersionSnapshot, validateScenarioIds } from '../lib/scenarios.js';

export const assignmentsRouter = Router();

// Student: list my assignments across all my cohorts
assignmentsRouter.get('/mine', requireAuth, async (req, res, next) => {
  try {
    const auth = req.auth!;
    if (auth.role !== 'STUDENT') {
      res.json({ assignments: [] });
      return;
    }
    const assignments = await prisma.assignment.findMany({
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
    res.json({ assignments });
  } catch (err) { next(err); }
});

// Educator/admin: list assignments for cohorts they can manage.
assignmentsRouter.get('/', requireAuth, requireRole('EDUCATOR', 'ADMIN'), async (req, res, next) => {
  try {
    const auth = req.auth!;
    const assignments = await prisma.assignment.findMany({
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
    res.json({ assignments });
  } catch (err) { next(err); }
});

const createAssignmentSchema = z.object({
  cohortId: z.string(),
  title: z.string().min(1),
  instructions: z.string().optional(),
  scenarioIds: z.array(z.string()).min(1),
  dueAt: z.string().datetime().nullable().optional(),
  isPublished: z.boolean().default(false),
  ltiMaxScore: z.number().default(10),
});

assignmentsRouter.post('/', requireAuth, requireRole('EDUCATOR', 'ADMIN'), async (req, res, next) => {
  try {
    const auth = req.auth!;
    const body = createAssignmentSchema.parse(req.body);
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
    await audit(req, 'assignment.create', { type: 'assignment', id: assignment.id, metadata: { scenarioCount: scenarioValidation.ids.length, rubricVersion: DEFAULT_RUBRIC_VERSION } });
    res.status(201).json({ assignment });
  } catch (err) { next(err); }
});

// Publish / unpublish
assignmentsRouter.patch('/:id/publish', requireAuth, requireRole('EDUCATOR', 'ADMIN'), async (req, res, next) => {
  try {
    const auth = req.auth!;
    const { isPublished } = z.object({ isPublished: z.boolean() }).parse(req.body);
    const a = await prisma.assignment.findFirst({
      where: { id: req.params.id as string, cohort: { institutionId: auth.institutionId } },
      include: { cohort: { select: { educatorId: true } } },
    });
    if (!a) throw new HttpError(404);
    if (auth.role === 'EDUCATOR' && a.cohort.educatorId !== auth.sub) throw new HttpError(403);
    const updated = await prisma.assignment.update({
      where: { id: a.id },
      data: { isPublished },
    });
    await audit(req, 'assignment.publish', { type: 'assignment', id: a.id, metadata: { isPublished } });
    res.json({ assignment: updated });
  } catch (err) { next(err); }
});

// Delete an assignment. Student practice sessions remain; linked assignment
// completion rows are removed by cascade and session links are set to null.
assignmentsRouter.delete('/:id', requireAuth, requireRole('EDUCATOR', 'ADMIN'), async (req, res, next) => {
  try {
    const auth = req.auth!;
    const a = await prisma.assignment.findFirst({
      where: { id: req.params.id as string, cohort: { institutionId: auth.institutionId } },
      include: {
        cohort: { select: { id: true, educatorId: true } },
        _count: { select: { completions: true } },
      },
    });
    if (!a) throw new HttpError(404);
    if (auth.role === 'EDUCATOR' && a.cohort.educatorId !== auth.sub) throw new HttpError(403);

    await prisma.assignment.delete({ where: { id: a.id } });
    await audit(req, 'assignment.delete', {
      type: 'assignment',
      id: a.id,
      metadata: {
        title: a.title,
        cohortId: a.cohort.id,
        scenarioCount: a.scenarioIds.length,
        completionCount: a._count.completions,
      },
    });
    res.status(204).send();
  } catch (err) { next(err); }
});

// Completion summary (who's done what)
assignmentsRouter.get('/:id/completions', requireAuth, requireRole('EDUCATOR', 'ADMIN'), async (req, res, next) => {
  try {
    const auth = req.auth!;
    const a = await prisma.assignment.findFirst({
      where: { id: req.params.id as string, cohort: { institutionId: auth.institutionId } },
      include: {
        cohort: { include: { members: { include: { user: true } } } },
        completions: true,
      },
    }) as any;
    if (!a) throw new HttpError(404);
    if (auth.role === 'EDUCATOR' && a.cohort.educatorId !== auth.sub) throw new HttpError(403);

    const status = a.cohort.members.map((m: any) => {
      const c = a.completions.find((x: any) => x.userId === m.userId);
      const done = [...new Set(c?.completedScenarioIds ?? [])]
        .filter((scenarioId) => a.scenarioIds.includes(scenarioId));
      return {
        userId: m.userId,
        displayName: m.user.displayName,
        studentNumber: m.user.studentNumber,
        completed: done,
        pct: Math.round((done.length / a.scenarioIds.length) * 100),
        completedAt: c?.completedAt ?? null,
      };
    });
    res.json({ assignment: a, status });
  } catch (err) { next(err); }
});
