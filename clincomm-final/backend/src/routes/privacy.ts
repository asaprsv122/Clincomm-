import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { audit } from '../middleware/audit.js';
import { asyncRoute } from '../lib/http.js';
import {
  buildPrivacyExport,
  createPrivacyRequest,
  fulfillPrivacyDeleteRequest,
  listPrivacyRequests,
  updatePrivacyRequestStatus,
} from '../services/privacyService.js';

export const privacyRouter = Router();
privacyRouter.use(requireAuth);

const requestTypeSchema = z.enum(['EXPORT', 'DELETE']);
const requestStatusSchema = z.enum(['REQUESTED', 'IN_REVIEW', 'COMPLETED', 'REJECTED', 'CANCELLED']);

function routeParam(value: unknown): string {
  return z.string().parse(value);
}

privacyRouter.get('/requests', asyncRoute(async (req, res) => {
  const auth = req.auth!;
  const { status, type } = req.query as Record<string, string>;
  const limit = z.coerce.number().int().min(1).max(100).catch(50).parse(req.query.limit);
  const filters = {
    status: status ? requestStatusSchema.parse(status) : undefined,
    type: type ? requestTypeSchema.parse(type) : undefined,
    limit,
  };
  const { requests } = await listPrivacyRequests(auth, filters);
  await audit(req, 'privacy.request.list', {
    type: 'dataRequest',
    metadata: { count: requests.length, status, requestType: type },
  });
  res.json({ requests });
}));

privacyRouter.post('/requests', asyncRoute(async (req, res) => {
  const auth = req.auth!;
  const body = z.object({
    type: requestTypeSchema,
    targetUserId: z.string().optional(),
    message: z.string().max(4000).optional(),
  }).parse(req.body || {});

  const { request, targetUserId } = await createPrivacyRequest(auth, body);
  await audit(req, 'privacy.request.create', {
    type: 'dataRequest',
    id: request.id,
    metadata: { requestType: body.type, targetUserId },
  });
  res.status(201).json({ request });
}));

privacyRouter.patch('/requests/:id/status', requireRole('ADMIN'), asyncRoute(async (req, res) => {
  const auth = req.auth!;
  const body = z.object({
    status: requestStatusSchema,
    adminNote: z.string().max(4000).optional(),
  }).parse(req.body || {});

  const { request, auditMetadata } = await updatePrivacyRequestStatus(auth, routeParam(req.params.id), body);
  await audit(req, 'privacy.request.status.update', {
    type: 'dataRequest',
    id: request.id,
    metadata: auditMetadata,
  });
  res.json({ request });
}));

privacyRouter.get('/requests/:id/export.json', asyncRoute(async (req, res) => {
  const auth = req.auth!;
  const { requestId, targetUserId, payload } = await buildPrivacyExport(auth, routeParam(req.params.id));
  await audit(req, 'privacy.request.export.download', {
    type: 'dataRequest',
    id: requestId,
    metadata: { targetUserId },
  });

  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="clincomm-data-${targetUserId}.json"`);
  res.json(payload);
}));

privacyRouter.post('/requests/:id/fulfill-delete', requireRole('ADMIN'), asyncRoute(async (req, res) => {
  const auth = req.auth!;
  const body = z.object({ confirm: z.string() }).parse(req.body || {});
  const { request, deleted, auditMetadata } = await fulfillPrivacyDeleteRequest(
    auth,
    routeParam(req.params.id),
    body.confirm
  );
  await audit(req, 'privacy.request.delete.fulfill', {
    type: 'dataRequest',
    id: request.id,
    metadata: auditMetadata,
  });
  res.json({ request, deleted });
}));
