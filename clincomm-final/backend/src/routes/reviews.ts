import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { HttpError, requireAuth, requireRole } from '../middleware/auth.js';
import { audit } from '../middleware/audit.js';
import { assertCanAccessStudent } from '../lib/accessControl.js';
import type { AuthClaims } from '../lib/jwt.js';

export const reviewsRouter = Router();

const createReviewSchema = z.object({
  sessionId: z.string(),
  turnIndex: z.number().int().nullable().optional(),
  body: z.string().min(1).max(5000),
});

const reviewStatusSchema = z.object({
  status: z.enum(['PENDING', 'REVIEWED', 'FLAGGED']),
  note: z.string().max(5000).optional().nullable(),
});

async function findAccessibleSession(auth: AuthClaims, sessionId: string) {
  const session = await prisma.session.findFirst({
    where: { id: sessionId, user: { institutionId: auth.institutionId } },
  });
  if (!session) throw new HttpError(404, 'Session not found');
  await assertCanAccessStudent(auth, session.userId);
  return session;
}

reviewsRouter.post('/', requireAuth, requireRole('EDUCATOR', 'ADMIN'), async (req, res, next) => {
  try {
    const auth = req.auth!;
    const body = createReviewSchema.parse(req.body);
    // Session must belong to a student in the same institution and be visible
    // to the educator's cohort scope.
    const session = await findAccessibleSession(auth, body.sessionId);

    const review = await prisma.review.create({
      data: {
        sessionId: session.id,
        authorId: auth.sub,
        turnIndex: body.turnIndex ?? null,
        body: body.body,
      },
      include: { author: { select: { id: true, displayName: true, role: true } } },
    });

    // A written faculty comment counts as human review unless the session was
    // explicitly flagged for follow-up. Preserve FLAGGED so it remains visible
    // in the queue until the educator chooses REVIEWED.
    if ((session as any).facultyReviewStatus !== 'FLAGGED') {
      await prisma.session.update({
        where: { id: session.id },
        data: {
          facultyReviewStatus: 'REVIEWED',
          facultyReviewedAt: new Date(),
          facultyReviewerId: auth.sub,
        },
      });
    }

    await audit(req, 'review.create', { type: 'review', id: review.id, metadata: { sessionId: session.id } });
    res.status(201).json({ review });
  } catch (err) { next(err); }
});

reviewsRouter.patch('/sessions/:sessionId/status', requireAuth, requireRole('EDUCATOR', 'ADMIN'), async (req, res, next) => {
  try {
    const auth = req.auth!;
    const body = reviewStatusSchema.parse(req.body);
    const session = await findAccessibleSession(auth, req.params.sessionId as string);

    const updated = await prisma.session.update({
      where: { id: session.id },
      data: {
        facultyReviewStatus: body.status,
        facultyReviewNote: body.note?.trim() || null,
        facultyReviewedAt: body.status === 'PENDING' ? null : new Date(),
        facultyReviewerId: body.status === 'PENDING' ? null : auth.sub,
      },
      include: {
        reviews: {
          include: { author: { select: { id: true, displayName: true, role: true } } },
          orderBy: { createdAt: 'asc' },
        },
        user: { select: { id: true, displayName: true, studentNumber: true } },
      },
    });

    await audit(req, 'review.status.update', {
      type: 'session',
      id: session.id,
      metadata: { status: body.status },
    });
    res.json({ session: updated });
  } catch (err) { next(err); }
});

reviewsRouter.delete('/:id', requireAuth, async (req, res, next) => {
  try {
    const auth = req.auth!;
    const review = await prisma.review.findFirst({
      where: {
        id: req.params.id as string,
        session: { user: { institutionId: auth.institutionId } },
      },
      include: { session: { select: { userId: true } } },
    });
    if (!review) throw new HttpError(404);
    // Only the author or an admin may delete. Educator authors are already in
    // the same institution; admins retain break-glass cleanup authority.
    if (review.authorId !== auth.sub && auth.role !== 'ADMIN') throw new HttpError(403);
    if (auth.role === 'EDUCATOR') await assertCanAccessStudent(auth, review.session.userId);
    await prisma.review.delete({ where: { id: review.id } });
    await audit(req, 'review.delete', { type: 'review', id: review.id });
    res.json({ ok: true });
  } catch (err) { next(err); }
});
