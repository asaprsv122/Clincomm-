import { Router, raw } from 'express';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { HttpError, requireAuth, requireRole } from '../middleware/auth.js';
import { audit } from '../middleware/audit.js';
import { retrieveChunks, citationForChunk } from '../lib/ragRetriever.js';
import { buildRagChunks, buildUploadedSourceHash, extractPdfText, titleFromFilename } from '../lib/ragImport.js';

export const ragAdminRouter = Router();

ragAdminRouter.use(requireAuth);

const reviewStatusSchema = z.enum(['DRAFT', 'IN_REVIEW', 'APPROVED', 'DEPRECATED']);

const cleanOptionalString = (max: number) =>
  z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
    z.string().trim().max(max).optional()
  );

const cleanOptionalUrl = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z.string().trim().url().max(1000).optional()
);

const tagsSchema = z.preprocess((value) => {
  if (typeof value === 'string') {
    return value.split(',').map((tag) => tag.trim()).filter(Boolean);
  }
  return value;
}, z.array(z.string().trim().min(1).max(80)).max(30).default([]));

const chunkInputSchema = z.object({
  title: z.string().trim().min(1).max(300).optional(),
  content: z.string().trim().min(80).max(12_000),
  specialty: cleanOptionalString(50),
  category: cleanOptionalString(80),
  tags: tagsSchema,
  technique: cleanOptionalString(120),
});

const createSourceSchema = z.object({
  title: z.string().trim().min(1).max(300),
  sourceType: z.string().trim().min(1).max(60).default('article'),
  authors: cleanOptionalString(500),
  year: z.preprocess(
    (value) => (value === '' || value == null ? undefined : value),
    z.coerce.number().int().min(1900).max(2100).optional()
  ),
  doi: cleanOptionalString(200),
  pmid: cleanOptionalString(80),
  url: cleanOptionalUrl,
  license: cleanOptionalString(120),
  abstract: cleanOptionalString(5000),
  specialty: cleanOptionalString(50),
  category: z.string().trim().min(1).max(80).default('general'),
  tags: tagsSchema,
  rawText: cleanOptionalString(150_000),
  chunks: z.array(chunkInputSchema).max(200).optional(),
});

const statusNoteSchema = z.object({
  notes: cleanOptionalString(5000),
});

const queryBoolean = z.preprocess((value) => {
  if (value == null || value === '') return undefined;
  if (typeof value === 'string') return ['1', 'true', 'yes', 'on'].includes(value.toLowerCase());
  return value;
}, z.boolean().default(false));

const uploadPdfQuerySchema = z.object({
  title: cleanOptionalString(300),
  filename: cleanOptionalString(300),
  sourceType: z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
    z.string().trim().min(1).max(60).default('pdf')
  ),
  authors: cleanOptionalString(500),
  year: z.preprocess(
    (value) => (value === '' || value == null ? undefined : value),
    z.coerce.number().int().min(1900).max(2100).optional()
  ),
  doi: cleanOptionalString(200),
  pmid: cleanOptionalString(80),
  url: cleanOptionalUrl,
  license: cleanOptionalString(120),
  abstract: cleanOptionalString(5000),
  specialty: cleanOptionalString(50),
  category: z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
    z.string().trim().min(1).max(80).default('general')
  ),
  tags: tagsSchema,
  approve: queryBoolean,
  maxChunks: z.coerce.number().int().min(1).max(5000).default(500),
});

function hashText(text: string): string {
  return createHash('sha256').update(text).digest('hex');
}

function splitRawText(rawText: string): string[] {
  const paragraphs = rawText
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}/)
    .map((p) => p.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  const chunks: string[] = [];
  let current = '';
  for (const paragraph of paragraphs) {
    if (!current) {
      current = paragraph;
      continue;
    }
    if ((current + '\n\n' + paragraph).length <= 1800) {
      current += '\n\n' + paragraph;
    } else {
      chunks.push(current);
      current = paragraph;
    }
  }
  if (current) chunks.push(current);

  if (chunks.length === 0 && rawText.trim()) {
    chunks.push(rawText.trim().slice(0, 1800));
  }
  return chunks;
}

function buildChunks(body: z.infer<typeof createSourceSchema>) {
  const explicit = body.chunks?.map((chunk, index) => ({
    chunkIndex: index,
    title: chunk.title || `${body.title} #${index + 1}`,
    content: chunk.content,
    specialty: chunk.specialty || body.specialty,
    category: chunk.category || body.category,
    tags: Array.from(new Set([...(body.tags || []), ...(chunk.tags || [])])),
    technique: chunk.technique,
  })) ?? [];

  if (explicit.length > 0) return explicit;

  const rawChunks = body.rawText ? splitRawText(body.rawText) : [];
  return rawChunks.map((content, index) => ({
    chunkIndex: index,
    title: `${body.title} #${index + 1}`,
    content,
    specialty: body.specialty,
    category: body.category,
    tags: body.tags || [],
    technique: undefined,
  }));
}

async function findInstitutionSource(sourceId: string, institutionId: string) {
  const source = await prisma.ragSource.findFirst({
    where: { id: sourceId, institutionId },
    include: {
      chunks: { orderBy: { chunkIndex: 'asc' } },
      createdBy: { select: { id: true, displayName: true, role: true } },
      reviewedBy: { select: { id: true, displayName: true, role: true } },
    },
  });
  if (!source) throw new HttpError(404, 'RAG source not found');
  return source;
}

ragAdminRouter.get('/sources', requireRole('EDUCATOR', 'ADMIN'), async (req, res, next) => {
  try {
    const { status, specialty, q } = req.query as Record<string, string>;
    const limit = z.coerce.number().int().min(1).max(200).catch(80).parse(req.query.limit);
    const where: Record<string, any> = { institutionId: req.auth!.institutionId };
    if (status) where.status = reviewStatusSchema.parse(status);
    if (specialty) where.specialty = specialty;
    if (q) {
      where.OR = [
        { title: { contains: q, mode: 'insensitive' } },
        { authors: { contains: q, mode: 'insensitive' } },
        { doi: { contains: q, mode: 'insensitive' } },
        { pmid: { contains: q, mode: 'insensitive' } },
      ];
    }

    const sources = await prisma.ragSource.findMany({
      where,
      orderBy: [{ updatedAt: 'desc' }],
      take: limit,
      include: {
        _count: { select: { chunks: true } },
        createdBy: { select: { id: true, displayName: true, role: true } },
        reviewedBy: { select: { id: true, displayName: true, role: true } },
      },
    });
    res.json({ sources });
  } catch (err) { next(err); }
});

ragAdminRouter.get('/sources/:id', requireRole('EDUCATOR', 'ADMIN'), async (req, res, next) => {
  try {
    const source = await findInstitutionSource(req.params.id as string, req.auth!.institutionId);
    res.json({ source });
  } catch (err) { next(err); }
});

ragAdminRouter.post('/sources', requireRole('EDUCATOR', 'ADMIN'), async (req, res, next) => {
  try {
    const body = createSourceSchema.parse(req.body);
    const chunks = buildChunks(body);
    if (chunks.length === 0) {
      throw new HttpError(400, 'Provide rawText or at least one reviewed chunk');
    }

    const sourceHash = hashText([
      body.title,
      body.doi || '',
      body.pmid || '',
      body.url || '',
      body.rawText || '',
      JSON.stringify(body.chunks || []),
    ].join('\n'));

    const source = await prisma.$transaction(async (tx) => {
      const created = await tx.ragSource.create({
        data: {
          institutionId: req.auth!.institutionId,
          title: body.title,
          sourceType: body.sourceType,
          authors: body.authors,
          year: body.year,
          doi: body.doi,
          pmid: body.pmid,
          url: body.url,
          license: body.license,
          abstract: body.abstract,
          specialty: body.specialty,
          category: body.category,
          tags: body.tags,
          sourceHash,
          createdById: req.auth!.sub,
        },
      });

      await tx.ragChunk.createMany({
        data: chunks.map((chunk) => ({
          sourceId: created.id,
          institutionId: req.auth!.institutionId,
          chunkIndex: chunk.chunkIndex,
          title: chunk.title,
          content: chunk.content,
          contentHash: hashText(chunk.content),
          specialty: chunk.specialty,
          category: chunk.category,
          tags: chunk.tags,
          technique: chunk.technique,
        })),
      });

      return tx.ragSource.findUnique({
        where: { id: created.id },
        include: { chunks: { orderBy: { chunkIndex: 'asc' } } },
      });
    });

    await audit(req, 'admin.rag.source.create', {
      type: 'ragSource',
      id: source?.id,
      metadata: { chunks: chunks.length, status: 'DRAFT' },
    });
    res.status(201).json({ source });
  } catch (err) { next(err); }
});

ragAdminRouter.post(
  '/sources/pdf',
  requireRole('EDUCATOR', 'ADMIN'),
  raw({ type: ['application/pdf', 'application/octet-stream'], limit: '25mb' }),
  async (req, res, next) => {
    try {
      if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
        throw new HttpError(400, 'Upload a PDF file body', 'missing_pdf_body');
      }

      const body = uploadPdfQuerySchema.parse(req.query);
      const filename = body.filename || (req.headers['x-file-name'] ? String(req.headers['x-file-name']) : '');
      const title = body.title || titleFromFilename(filename);
      const extracted = await extractPdfText(req.body);
      const chunks = buildRagChunks({
        title,
        rawText: extracted.text,
        specialty: body.specialty,
        category: body.category,
        tags: body.tags,
        maxChunks: body.maxChunks,
      });
      if (chunks.length === 0) {
        throw new HttpError(400, 'No readable text was found in this PDF', 'pdf_text_empty');
      }

      const fileHash = hashText(req.body.toString('base64'));
      const sourceHash = buildUploadedSourceHash({ title, fileHash, extractedText: extracted.text });
      const existing = await prisma.ragSource.findFirst({
        where: { institutionId: req.auth!.institutionId, sourceHash },
        select: { id: true, title: true, status: true },
      });
      if (existing) {
        throw new HttpError(409, `This PDF is already in the RAG library: ${existing.title}`, 'duplicate_rag_source');
      }

      const now = new Date();
      const status = body.approve ? 'APPROVED' : 'DRAFT';
      const source = await prisma.$transaction(async (tx) => {
        const created = await tx.ragSource.create({
          data: {
            institutionId: req.auth!.institutionId,
            title,
            sourceType: body.sourceType,
            authors: body.authors,
            year: body.year,
            doi: body.doi,
            pmid: body.pmid,
            url: body.url,
            license: body.license,
            abstract: body.abstract,
            specialty: body.specialty,
            category: body.category,
            tags: body.tags,
            sourceHash,
            status,
            createdById: req.auth!.sub,
            submittedAt: body.approve ? now : undefined,
            approvedAt: body.approve ? now : undefined,
            reviewedById: body.approve ? req.auth!.sub : undefined,
          },
        });

        await tx.ragChunk.createMany({
          data: chunks.map((chunk) => ({
            sourceId: created.id,
            institutionId: req.auth!.institutionId,
            chunkIndex: chunk.chunkIndex,
            title: chunk.title,
            content: chunk.content,
            contentHash: hashText(chunk.content),
            specialty: chunk.specialty,
            category: chunk.category,
            tags: chunk.tags,
            technique: chunk.technique,
            status,
          })),
        });

        return tx.ragSource.findUnique({
          where: { id: created.id },
          include: {
            _count: { select: { chunks: true } },
            createdBy: { select: { id: true, displayName: true, role: true } },
            reviewedBy: { select: { id: true, displayName: true, role: true } },
          },
        });
      });

      await audit(req, 'admin.rag.source.upload_pdf', {
        type: 'ragSource',
        id: source?.id,
        metadata: { chunks: chunks.length, pages: extracted.pages, status },
      });
      res.status(201).json({ source, extracted: { pages: extracted.pages, characters: extracted.text.length } });
    } catch (err) { next(err); }
  }
);

ragAdminRouter.post('/sources/:id/submit', requireRole('EDUCATOR', 'ADMIN'), async (req, res, next) => {
  try {
    const source = await findInstitutionSource(req.params.id as string, req.auth!.institutionId);
    if (source.status === 'APPROVED') throw new HttpError(409, 'Approved sources cannot be resubmitted');
    const body = statusNoteSchema.parse(req.body || {});

    const updated = await prisma.$transaction(async (tx) => {
      await tx.ragChunk.updateMany({
        where: { sourceId: source.id },
        data: { status: 'IN_REVIEW' },
      });
      return tx.ragSource.update({
        where: { id: source.id },
        data: {
          status: 'IN_REVIEW',
          submittedAt: new Date(),
          reviewNotes: body.notes ?? source.reviewNotes,
        },
        include: { chunks: { orderBy: { chunkIndex: 'asc' } } },
      });
    });

    await audit(req, 'admin.rag.source.submit', { type: 'ragSource', id: source.id });
    res.json({ source: updated });
  } catch (err) { next(err); }
});

ragAdminRouter.post('/sources/:id/approve', requireRole('EDUCATOR', 'ADMIN'), async (req, res, next) => {
  try {
    const source = await findInstitutionSource(req.params.id as string, req.auth!.institutionId);
    if (source.chunks.length === 0) throw new HttpError(400, 'Source has no chunks to approve');
    const body = statusNoteSchema.parse(req.body || {});

    const updated = await prisma.$transaction(async (tx) => {
      await tx.ragChunk.updateMany({
        where: { sourceId: source.id },
        data: { status: 'APPROVED' },
      });
      return tx.ragSource.update({
        where: { id: source.id },
        data: {
          status: 'APPROVED',
          reviewedById: req.auth!.sub,
          approvedAt: new Date(),
          deprecatedAt: null,
          reviewNotes: body.notes ?? source.reviewNotes,
        },
        include: {
          chunks: { orderBy: { chunkIndex: 'asc' } },
          reviewedBy: { select: { id: true, displayName: true, role: true } },
        },
      });
    });

    await audit(req, 'admin.rag.source.approve', {
      type: 'ragSource',
      id: source.id,
      metadata: { chunks: source.chunks.length },
    });
    res.json({ source: updated });
  } catch (err) { next(err); }
});

ragAdminRouter.post('/sources/:id/deprecate', requireRole('EDUCATOR', 'ADMIN'), async (req, res, next) => {
  try {
    const source = await findInstitutionSource(req.params.id as string, req.auth!.institutionId);
    const body = statusNoteSchema.parse(req.body || {});

    const updated = await prisma.$transaction(async (tx) => {
      await tx.ragChunk.updateMany({
        where: { sourceId: source.id },
        data: { status: 'DEPRECATED' },
      });
      return tx.ragSource.update({
        where: { id: source.id },
        data: {
          status: 'DEPRECATED',
          reviewedById: req.auth!.sub,
          deprecatedAt: new Date(),
          reviewNotes: body.notes ?? source.reviewNotes,
        },
        include: { chunks: { orderBy: { chunkIndex: 'asc' } } },
      });
    });

    await audit(req, 'admin.rag.source.deprecate', { type: 'ragSource', id: source.id });
    res.json({ source: updated });
  } catch (err) { next(err); }
});

ragAdminRouter.delete('/sources/:id', requireRole('EDUCATOR', 'ADMIN'), async (req, res, next) => {
  try {
    const source = await findInstitutionSource(req.params.id as string, req.auth!.institutionId);
    if (!['DRAFT', 'DEPRECATED'].includes(source.status)) {
      throw new HttpError(409, 'Only draft or deprecated RAG sources can be deleted');
    }
    await prisma.ragSource.delete({ where: { id: source.id } });
    await audit(req, 'admin.rag.source.delete', {
      type: 'ragSource',
      id: source.id,
      metadata: { status: source.status, chunks: source.chunks.length },
    });
    res.json({ ok: true });
  } catch (err) { next(err); }
});

ragAdminRouter.post('/preview', requireRole('EDUCATOR', 'ADMIN'), async (req, res, next) => {
  try {
    const body = z.object({
      query: z.string().trim().min(1).max(8000),
      specialty: cleanOptionalString(50),
      category: cleanOptionalString(80),
      techniques: z.array(z.string().trim().min(1).max(120)).max(12).default([]),
      topK: z.coerce.number().int().min(1).max(5).default(3),
    }).parse(req.body || {});

    const chunks = await retrieveChunks({
      institutionId: req.auth!.institutionId,
      query: body.query,
      specialty: body.specialty,
      category: body.category,
      techniques: body.techniques,
      topK: body.topK,
    });

    res.json({
      chunks,
      citations: chunks.map(citationForChunk),
    });
  } catch (err) { next(err); }
});

ragAdminRouter.get('/usage', requireRole('EDUCATOR', 'ADMIN'), async (req, res, next) => {
  try {
    const limit = z.coerce.number().int().min(1).max(500).catch(100).parse(req.query.limit);
    const usage = await prisma.ragUsageLog.findMany({
      where: { institutionId: req.auth!.institutionId },
      orderBy: { createdAt: 'desc' },
      take: limit,
      include: {
        user: { select: { id: true, displayName: true, role: true } },
      },
    });
    res.json({ usage });
  } catch (err) { next(err); }
});
