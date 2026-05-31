import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { audit } from '../middleware/audit.js';
import { asyncRoute } from '../lib/http.js';
import {
  createAssignment,
  deleteAssignment,
  getAssignmentCompletionStatus,
  listManageableAssignments,
  listStudentAssignments,
  updateAssignmentPublish,
} from '../services/assignmentService.js';

export const assignmentsRouter = Router();

// Student: list my assignments across all my cohorts
assignmentsRouter.get('/mine', requireAuth, asyncRoute(async (req, res) => {
  const auth = req.auth!;
  const assignments = await listStudentAssignments(auth);
  res.json({ assignments });
}));

// Educator/admin: list assignments for cohorts they can manage.
assignmentsRouter.get('/', requireAuth, requireRole('EDUCATOR', 'ADMIN'), asyncRoute(async (req, res) => {
  const auth = req.auth!;
  const assignments = await listManageableAssignments(auth);
  res.json({ assignments });
}));

const createAssignmentSchema = z.object({
  cohortId: z.string(),
  title: z.string().min(1),
  instructions: z.string().optional(),
  scenarioIds: z.array(z.string()).min(1),
  dueAt: z.string().datetime().nullable().optional(),
  isPublished: z.boolean().default(false),
  ltiMaxScore: z.number().default(10),
});

assignmentsRouter.post('/', requireAuth, requireRole('EDUCATOR', 'ADMIN'), asyncRoute(async (req, res) => {
  const auth = req.auth!;
  const body = createAssignmentSchema.parse(req.body);
  const { assignment, auditMetadata } = await createAssignment(auth, body);
  await audit(req, 'assignment.create', { type: 'assignment', id: assignment.id, metadata: auditMetadata });
  res.status(201).json({ assignment });
}));

// Publish / unpublish
assignmentsRouter.patch('/:id/publish', requireAuth, requireRole('EDUCATOR', 'ADMIN'), asyncRoute(async (req, res) => {
  const auth = req.auth!;
  const { isPublished } = z.object({ isPublished: z.boolean() }).parse(req.body);
  const { assignment, assignmentId } = await updateAssignmentPublish(auth, req.params.id as string, isPublished);
  await audit(req, 'assignment.publish', { type: 'assignment', id: assignmentId, metadata: { isPublished } });
  res.json({ assignment });
}));

// Delete an assignment. Student practice sessions remain; linked assignment
// completion rows are removed by cascade and session links are set to null.
assignmentsRouter.delete('/:id', requireAuth, requireRole('EDUCATOR', 'ADMIN'), asyncRoute(async (req, res) => {
  const auth = req.auth!;
  const { assignmentId, auditMetadata } = await deleteAssignment(auth, req.params.id as string);
  await audit(req, 'assignment.delete', {
    type: 'assignment',
    id: assignmentId,
    metadata: auditMetadata,
  });
  res.status(204).send();
}));

// Completion summary (who's done what)
assignmentsRouter.get('/:id/completions', requireAuth, requireRole('EDUCATOR', 'ADMIN'), asyncRoute(async (req, res) => {
  const auth = req.auth!;
  const { assignment, status } = await getAssignmentCompletionStatus(auth, req.params.id as string);
  res.json({ assignment, status });
}));
