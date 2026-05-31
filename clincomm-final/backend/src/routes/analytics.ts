import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { asyncRoute } from '../lib/http.js';
import {
  getOverviewAnalytics,
  getReviewQueue,
  getStudentAnalytics,
  getTechniqueAnalytics,
} from '../services/analyticsService.js';

export const analyticsRouter = Router();

analyticsRouter.get('/overview', requireAuth, requireRole('EDUCATOR', 'ADMIN'), asyncRoute(async (req, res) => {
  const auth = req.auth!;
  const result = await getOverviewAnalytics(auth, req.query.cohortId as string | undefined);
  res.json(result);
}));

analyticsRouter.get('/techniques', requireAuth, requireRole('EDUCATOR', 'ADMIN'), asyncRoute(async (req, res) => {
  const auth = req.auth!;
  const result = await getTechniqueAnalytics(auth, req.query.cohortId as string | undefined);
  res.json(result);
}));

analyticsRouter.get('/students/:userId', requireAuth, requireRole('EDUCATOR', 'ADMIN'), asyncRoute(async (req, res) => {
  const auth = req.auth!;
  const result = await getStudentAnalytics(auth, req.params.userId as string);
  res.json(result);
}));

analyticsRouter.get('/review-queue', requireAuth, requireRole('EDUCATOR', 'ADMIN'), asyncRoute(async (req, res) => {
  const auth = req.auth!;
  const status = z.enum(['PENDING', 'FLAGGED', 'REVIEWED', 'ALL']).catch('ALL').parse(req.query.status);
  const limit = z.coerce.number().int().min(1).max(200).catch(50).parse(req.query.limit);
  const result = await getReviewQueue(auth, status, limit);
  res.json(result);
}));
