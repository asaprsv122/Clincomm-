import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { audit } from '../middleware/audit.js';
import { asyncRoute } from '../lib/http.js';
import {
  addCohortMembers,
  createCohort,
  getCohortDetail,
  listCohorts,
  removeCohortMember,
  updateCohortEducator,
} from '../services/cohortService.js';

export const cohortsRouter = Router();

// Educator: list cohorts I own. Student: list cohorts I'm in.
cohortsRouter.get('/', requireAuth, asyncRoute(async (req, res) => {
  const auth = req.auth!;
  const cohorts = await listCohorts(auth);
  res.json({ cohorts });
}));

// Create a cohort (educators + admins)
const createCohortSchema = z.object({
  name: z.string().min(1),
  term: z.string().min(1),
  educatorId: z.string().optional(),
});

cohortsRouter.post('/', requireAuth, requireRole('EDUCATOR', 'ADMIN'), asyncRoute(async (req, res) => {
  const auth = req.auth!;
  const body = createCohortSchema.parse(req.body);
  const cohort = await createCohort(auth, body);
  await audit(req, 'cohort.create', { type: 'cohort', id: cohort.id });
  res.status(201).json({ cohort });
}));

const updateCohortSchema = z.object({
  educatorId: z.string().min(1),
});
cohortsRouter.patch('/:id', requireAuth, requireRole('ADMIN'), asyncRoute(async (req, res) => {
  const auth = req.auth!;
  const body = updateCohortSchema.parse(req.body);
  const { cohort, previousEducatorId, educatorId } = await updateCohortEducator(
    auth,
    req.params.id as string,
    body.educatorId
  );
  await audit(req, 'cohort.educator.update', {
    type: 'cohort',
    id: cohort.id,
    metadata: { previousEducatorId, educatorId },
  });
  res.json({ cohort });
}));

// Cohort detail + members + aggregate stats
cohortsRouter.get('/:id', requireAuth, asyncRoute(async (req, res) => {
  const auth = req.auth!;
  const { cohort, members } = await getCohortDetail(auth, req.params.id as string);
  res.json({ cohort, members });
}));

// Bulk add members via email or studentNumber list
const addMembersSchema = z.object({
  identifiers: z.array(z.string()).min(1),  // emails or studentNumbers
});
cohortsRouter.post('/:id/members', requireAuth, requireRole('EDUCATOR', 'ADMIN'), asyncRoute(async (req, res) => {
  const auth = req.auth!;
  const body = addMembersSchema.parse(req.body);
  const { cohortId, users, added } = await addCohortMembers(auth, req.params.id as string, body.identifiers);
  await audit(req, 'cohort.members.add', { type: 'cohort', id: cohortId, metadata: { count: users.length } });
  res.json({ added, users });
}));

cohortsRouter.delete('/:id/members/:userId', requireAuth, requireRole('EDUCATOR', 'ADMIN'), asyncRoute(async (req, res) => {
  const auth = req.auth!;
  const { cohortId } = await removeCohortMember(auth, req.params.id as string, req.params.userId as string);
  await audit(req, 'cohort.members.remove', { type: 'cohort', id: cohortId });
  res.json({ ok: true });
}));
