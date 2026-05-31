import { Router, raw } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { audit } from '../middleware/audit.js';
import { asyncRoute } from '../lib/http.js';
import {
  approveSource,
  createSource,
  deleteSource,
  deprecateSource,
  getSource,
  listSources,
  listUsage,
  previewRetrieval,
  submitSource,
  uploadPdfSource,
} from '../services/ragAdminService.js';

export const ragAdminRouter = Router();

ragAdminRouter.use(requireAuth);

ragAdminRouter.get('/sources', requireRole('EDUCATOR', 'ADMIN'), asyncRoute(async (req, res) => {
  const sources = await listSources(req.auth!, req.query as Record<string, unknown>);
  res.json({ sources });
}));

ragAdminRouter.get('/sources/:id', requireRole('EDUCATOR', 'ADMIN'), asyncRoute(async (req, res) => {
  const source = await getSource(req.auth!, req.params.id as string);
  res.json({ source });
}));

ragAdminRouter.post('/sources', requireRole('EDUCATOR', 'ADMIN'), asyncRoute(async (req, res) => {
  const { source, chunksCount } = await createSource(req.auth!, req.body);
  await audit(req, 'admin.rag.source.create', {
    type: 'ragSource',
    id: source?.id,
    metadata: { chunks: chunksCount, status: 'DRAFT' },
  });
  res.status(201).json({ source });
}));

ragAdminRouter.post(
  '/sources/pdf',
  requireRole('EDUCATOR', 'ADMIN'),
  raw({ type: ['application/pdf', 'application/octet-stream'], limit: '25mb' }),
  asyncRoute(async (req, res) => {
    const result = await uploadPdfSource(
      req.auth!,
      req.body,
      req.query as Record<string, unknown>,
      req.headers['x-file-name'],
    );
    await audit(req, 'admin.rag.source.upload_pdf', {
      type: 'ragSource',
      id: result.source?.id,
      metadata: { chunks: result.chunksCount, pages: result.extracted.pages, status: result.status },
    });
    res.status(201).json({ source: result.source, extracted: result.extracted });
  })
);

ragAdminRouter.post('/sources/:id/submit', requireRole('EDUCATOR', 'ADMIN'), asyncRoute(async (req, res) => {
  const { source, updated } = await submitSource(req.auth!, req.params.id as string, req.body);
  await audit(req, 'admin.rag.source.submit', { type: 'ragSource', id: source.id });
  res.json({ source: updated });
}));

ragAdminRouter.post('/sources/:id/approve', requireRole('EDUCATOR', 'ADMIN'), asyncRoute(async (req, res) => {
  const { source, updated } = await approveSource(req.auth!, req.params.id as string, req.body);
  await audit(req, 'admin.rag.source.approve', {
    type: 'ragSource',
    id: source.id,
    metadata: { chunks: source.chunks.length },
  });
  res.json({ source: updated });
}));

ragAdminRouter.post('/sources/:id/deprecate', requireRole('EDUCATOR', 'ADMIN'), asyncRoute(async (req, res) => {
  const { source, updated } = await deprecateSource(req.auth!, req.params.id as string, req.body);
  await audit(req, 'admin.rag.source.deprecate', { type: 'ragSource', id: source.id });
  res.json({ source: updated });
}));

ragAdminRouter.delete('/sources/:id', requireRole('EDUCATOR', 'ADMIN'), asyncRoute(async (req, res) => {
  const source = await deleteSource(req.auth!, req.params.id as string);
  await audit(req, 'admin.rag.source.delete', {
    type: 'ragSource',
    id: source.id,
    metadata: { status: source.status, chunks: source.chunks.length },
  });
  res.json({ ok: true });
}));

ragAdminRouter.post('/preview', requireRole('EDUCATOR', 'ADMIN'), asyncRoute(async (req, res) => {
  res.json(await previewRetrieval(req.auth!, req.body));
}));

ragAdminRouter.get('/usage', requireRole('EDUCATOR', 'ADMIN'), asyncRoute(async (req, res) => {
  const usage = await listUsage(req.auth!, req.query as Record<string, unknown>);
  res.json({ usage });
}));
