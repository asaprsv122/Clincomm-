import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { asyncRoute } from '../lib/http.js';
import {
  exchangeLtiLaunchCode,
  getLtiJwks,
  handleLtiLaunch,
  handleLtiLoginInit,
  postLtiAssignmentScore,
  selectDeepLink,
  syncLtiRoster,
} from '../services/ltiService.js';

export const ltiRouter = Router();

ltiRouter.get('/jwks', asyncRoute(async (_req, res) => {
  const keys = await getLtiJwks();
  res.json({ keys });
}));

ltiRouter.get('/login', asyncRoute(async (req, res) => {
  await handleLtiLoginInit(req.query as any, res);
}));

ltiRouter.post('/login', asyncRoute(async (req, res) => {
  await handleLtiLoginInit(req.body, res);
}));

ltiRouter.post('/exchange', asyncRoute(async (req, res) => {
  const payload = await exchangeLtiLaunchCode(req.body, res);
  res.json(payload);
}));

ltiRouter.post('/launch', asyncRoute(async (req, res) => {
  await handleLtiLaunch(req, res);
}));

ltiRouter.post('/deep-linking/select', requireAuth, requireRole('EDUCATOR', 'ADMIN'), asyncRoute(async (req, res) => {
  const result = await selectDeepLink(req);
  res.json(result);
}));

ltiRouter.post('/roster/sync', requireAuth, requireRole('EDUCATOR', 'ADMIN'), asyncRoute(async (req, res) => {
  const result = await syncLtiRoster(req);
  res.json(result);
}));

ltiRouter.post('/score/:assignmentId', requireAuth, asyncRoute(async (req, res) => {
  const result = await postLtiAssignmentScore(req, req.params.assignmentId as string);
  res.json(result);
}));
