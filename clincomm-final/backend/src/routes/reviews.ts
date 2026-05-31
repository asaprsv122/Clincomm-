import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { audit } from '../middleware/audit.js';
import { asyncRoute } from '../lib/http.js';
import { createReview, deleteReview, updateReviewStatus } from '../services/reviewService.js';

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

reviewsRouter.post('/', requireAuth, requireRole('EDUCATOR', 'ADMIN'), asyncRoute(async (req, res) => {
  const auth = req.auth!;
  const body = createReviewSchema.parse(req.body);
  const { review, sessionId } = await createReview(auth, body);
  await audit(req, 'review.create', { type: 'review', id: review.id, metadata: { sessionId } });
  res.status(201).json({ review });
}));

reviewsRouter.patch('/sessions/:sessionId/status', requireAuth, requireRole('EDUCATOR', 'ADMIN'), asyncRoute(async (req, res) => {
  const auth = req.auth!;
  const body = reviewStatusSchema.parse(req.body);
  const { session, sessionId, status } = await updateReviewStatus(auth, req.params.sessionId as string, body);
  await audit(req, 'review.status.update', {
    type: 'session',
    id: sessionId,
    metadata: { status },
  });
  res.json({ session });
}));

reviewsRouter.delete('/:id', requireAuth, asyncRoute(async (req, res) => {
  const auth = req.auth!;
  const { reviewId } = await deleteReview(auth, req.params.id as string);
  await audit(req, 'review.delete', { type: 'review', id: reviewId });
  res.json({ ok: true });
}));
