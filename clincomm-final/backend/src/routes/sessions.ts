import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { audit } from '../middleware/audit.js';
import { asyncRoute } from '../lib/http.js';
import {
  createIssueReport as createSessionIssueReport,
  createSession,
  createSessionSchema,
  deleteSession,
  getSession,
  issueReportSchema,
  listSessions,
} from '../services/sessionService.js';

export const sessionsRouter = Router();

sessionsRouter.get('/', requireAuth, asyncRoute(async (req, res) => {
  const { sessions, auditTargetUserId } = await listSessions(req.auth!, req.query);
  if (auditTargetUserId) {
    await audit(req, 'session.list.other', { type: 'user', id: auditTargetUserId });
  }
  res.json({ sessions });
}));

sessionsRouter.post('/', requireAuth, asyncRoute(async (req, res) => {
  const body = createSessionSchema.parse(req.body);
  const session = await createSession(req.auth!, body);
  await audit(req, 'session.create', {
    type: 'session',
    id: session.id,
    metadata: {
      scenarioVersion: session.scenarioVersion,
      rubricVersion: session.rubricVersion,
      evaluationVersion: session.evaluationVersion,
    },
  });
  res.status(201).json({ session });
}));

sessionsRouter.get('/:id', requireAuth, asyncRoute(async (req, res) => {
  const { session, auditOther } = await getSession(req.auth!, req.params.id as string);
  if (auditOther) {
    await audit(req, 'session.read.other', { type: 'session', id: session.id });
  }
  res.json({ session });
}));

sessionsRouter.post('/:id/issue-reports', requireAuth, asyncRoute(async (req, res) => {
  const body = issueReportSchema.parse(req.body || {});
  const { report, session } = await createSessionIssueReport(req.auth!, req.params.id as string, body);
  await audit(req, 'session.issueReport.create', {
    type: 'sessionIssueReport',
    id: report.id,
    metadata: { sessionId: session.id, scenarioId: session.scenarioId, category: report.category },
  });
  res.status(201).json({ report });
}));

sessionsRouter.delete('/:id', requireAuth, asyncRoute(async (req, res) => {
  const session = await deleteSession(req.auth!, req.params.id as string);
  await audit(req, 'session.delete', { type: 'session', id: session.id });
  res.json({ ok: true });
}));
