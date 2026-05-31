// ─────────────────────────────────────────────────────────────
// Admin routes
// ─────────────────────────────────────────────────────────────

import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { audit } from '../middleware/audit.js';
import { asyncRoute } from '../lib/http.js';
import {
  createUser,
  deleteIssueReport,
  deleteUser,
  importUsers,
  listIssueReports,
  listUsers,
  updateIssueReport,
  updateUser,
} from '../services/adminUserService.js';
import {
  deleteLtiPlatform,
  getInstitution,
  getReadiness,
  getRetentionPolicy,
  listLtiPlatforms,
  purgeOldSessions,
  queryAuditLogs,
  registerLtiPlatform,
} from '../services/adminOperationsService.js';
import {
  getLlmConfig,
  getLlmHealth,
  resetLlmUsage,
  runLlmDiagnostics,
  updateLlmConfig,
} from '../services/adminLlmService.js';

export const adminRouter = Router();

// All admin endpoints require ADMIN role (some allow EDUCATOR too where noted)
adminRouter.use(requireAuth);

// ─────────── Institution ───────────
adminRouter.get('/institution', requireRole('EDUCATOR', 'ADMIN'), asyncRoute(async (req, res) => {
    res.json({ institution: await getInstitution(req.auth!) });
}));


// ─────────── Operational health check ───────────
// Gives institution admins a concise, non-secret checklist for production
// tenant operations. This is intentionally scoped to the current
// institution and avoids returning API keys or token material.
adminRouter.get('/readiness', requireRole('ADMIN'), asyncRoute(async (req, res) => {
    const readiness = await getReadiness(req.auth!);
    await audit(req, 'admin.readiness.view', { type: 'institution', id: req.auth!.institutionId });
    res.json(readiness);
}));

// Users
adminRouter.get('/issue-reports', requireRole('ADMIN'), asyncRoute(async (req, res) => {
    const { reports, status } = await listIssueReports(req.auth!, req.query as Record<string, unknown>);
    await audit(req, 'admin.issueReport.list', { type: 'institution', id: req.auth!.institutionId, metadata: { status } });
    res.json({ reports });
}));

adminRouter.patch('/issue-reports/:id', requireRole('ADMIN'), asyncRoute(async (req, res) => {
    const { report, existing, changedFields } = await updateIssueReport(req.auth!, req.params.id as string, req.body);
    await audit(req, 'admin.issueReport.update', {
      type: 'sessionIssueReport',
      id: report.id,
      metadata: { from: existing.status, to: report.status, changedFields },
    });
    res.json({ report });
}));

adminRouter.delete('/issue-reports/:id', requireRole('ADMIN'), asyncRoute(async (req, res) => {
    const existing = await deleteIssueReport(req.auth!, req.params.id as string);
    await audit(req, 'admin.issueReport.delete', {
      type: 'sessionIssueReport',
      id: existing.id,
      metadata: {
        sessionId: existing.sessionId,
        scenarioId: existing.session.scenarioId,
        category: existing.category,
        status: existing.status,
        reporterId: existing.reporterId,
      },
    });
    res.json({ ok: true });
}));

adminRouter.get('/users', requireRole('ADMIN'), asyncRoute(async (req, res) => {
    const { users, nextCursor } = await listUsers(req.auth!, req.query as Record<string, unknown>);
    res.json({ users, nextCursor });
}));

adminRouter.post('/users', requireRole('ADMIN'), asyncRoute(async (req, res) => {
    const user = await createUser(req.auth!, req.body);
    await audit(req, 'admin.user.create', { type: 'user', id: user.id });
    res.status(201).json({ user });
}));

adminRouter.patch('/users/:id', requireRole('ADMIN'), asyncRoute(async (req, res) => {
    const { user, fields } = await updateUser(req.auth!, req.params.id as string, req.body);
    await audit(req, 'admin.user.update', { type: 'user', id: user.id, metadata: { fields } });
    res.json({ user });
}));

adminRouter.delete('/users/:id', requireRole('ADMIN'), asyncRoute(async (req, res) => {
    const user = await deleteUser(req.auth!, req.params.id as string);
    await audit(req, 'admin.user.delete', {
      type: 'user',
      id: user.id,
      metadata: {
        email: user.email,
        displayName: user.displayName,
        role: user.role,
      },
    });
    res.json({ ok: true });
}));

// ─────────── Bulk CSV import ───────────
// Body: { csv: "email,displayName,studentNumber,role,password\nfoo@...,..." }
// or an array of {email, displayName, ...}
// Bulk CSV import
adminRouter.post('/users/import', requireRole('ADMIN'), asyncRoute(async (req, res) => {
    const result = await importUsers(req.auth!, req.body);
    await audit(req, 'admin.user.bulkImport', {
      metadata: { requested: result.attempted, created: result.created, errors: result.errors.length },
    });
    res.json(result);
}));

// ─────────── LTI Platform registration ───────────
adminRouter.get('/lti-platforms', requireRole('ADMIN'), asyncRoute(async (req, res) => {
    const platforms = await listLtiPlatforms(req.auth!);
    res.json({ platforms });
}));

adminRouter.post('/lti-platforms', requireRole('ADMIN'), asyncRoute(async (req, res) => {
    const { platform, response } = await registerLtiPlatform(req.auth!, req.body);
    await audit(req, 'admin.lti.register', { type: 'platform', id: platform.id });
    res.status(201).json(response);
}));

adminRouter.delete('/lti-platforms/:id', requireRole('ADMIN'), asyncRoute(async (req, res) => {
    const platform = await deleteLtiPlatform(req.auth!, req.params.id as string);
    await audit(req, 'admin.lti.delete', { type: 'platform', id: platform.id });
    res.json({ ok: true });
}));

// Audit log query
adminRouter.get('/audit', requireRole('ADMIN'), asyncRoute(async (req, res) => {
    const result = await queryAuditLogs(req.auth!, req.query as Record<string, unknown>);
    if (result.kind === 'csv') {
      await audit(req, 'admin.audit.export', {
        type: 'audit_log',
        metadata: { count: result.count, filters: result.filters },
      });
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="clincomm-audit-${new Date().toISOString().slice(0, 10)}.csv"`);
      res.send(result.csv);
      return;
    }

    res.json({ logs: result.logs, filters: result.filters });
}));

// Privacy / retention controls
adminRouter.get('/privacy/retention', requireRole('ADMIN'), asyncRoute(async (req, res) => {
    res.json(await getRetentionPolicy(req.auth!));
}));

adminRouter.post('/privacy/purge-old-sessions', requireRole('ADMIN'), asyncRoute(async (req, res) => {
    const result = await purgeOldSessions(req.auth!, req.body);
    await audit(req, result.dryRun ? 'privacy.retention.dryRun' : 'privacy.retention.purge', {
      type: 'institution',
      id: req.auth!.institutionId,
      metadata: { cutoff: result.cutoff, eligibleSessionCount: result.eligibleSessionCount, dryRun: result.dryRun },
    });
    res.json(result);
}));

// LLM configuration (per-institution API key)
adminRouter.get('/llm-config', requireRole('ADMIN'), asyncRoute(async (req, res) => {
    res.json(await getLlmConfig(req.auth!));
}));

adminRouter.patch('/llm-config', requireRole('ADMIN'), asyncRoute(async (req, res) => {
    const result = await updateLlmConfig(req.auth!, req.body);
    await audit(req, 'admin.llm.configure', {
      type: 'institution',
      id: result.institutionId,
      metadata: result.auditMetadata,
    });
    res.json(result.config);
}));

adminRouter.post('/llm-config/diagnostics', requireRole('ADMIN'), asyncRoute(async (req, res) => {
    const result = await runLlmDiagnostics(req.auth!, req.body, (action, target) => audit(req, action, target));
    res.status(result.status).json(result.body);
}));

adminRouter.get('/llm-health', requireRole('ADMIN'), asyncRoute(async (req, res) => {
    res.json(await getLlmHealth(req.auth!, req.query as Record<string, unknown>));
}));

adminRouter.post('/llm-config/reset-usage', requireRole('ADMIN'), asyncRoute(async (req, res) => {
    await resetLlmUsage(req.auth!);
    await audit(req, 'admin.llm.resetUsage', { type: 'institution', id: req.auth!.institutionId });
    res.json({ ok: true });
}));
