import { createHash } from 'node:crypto';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { HttpError } from '../lib/http.js';
import type { AuthClaims } from '../lib/jwt.js';
import { retrieveChunks, citationForChunk } from '../lib/ragRetriever.js';
import { buildRagChunks, buildUploadedSourceHash, extractPdfText, titleFromFilename } from '../lib/ragImport.js';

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

const previewSchema = z.object({
  query: z.string().trim().min(1).max(8000),
  specialty: cleanOptionalString(50),
  category: cleanOptionalString(80),
  techniques: z.array(z.string().trim().min(1).max(120)).max(12).default([]),
  topK: z.coerce.number().int().min(1).max(5).default(3),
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

export async function listSources(auth: AuthClaims, query: Record<string, unknown>) {
  const { status, specialty, q } = query as Record<string, string>;
  const limit = z.coerce.number().int().min(1).max(200).catch(80).parse(query.limit);
  const where: Record<string, any> = { institutionId: auth.institutionId };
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

  return prisma.ragSource.findMany({
    where,
    orderBy: [{ updatedAt: 'desc' }],
    take: limit,
    include: {
      _count: { select: { chunks: true } },
      createdBy: { select: { id: true, displayName: true, role: true } },
      reviewedBy: { select: { id: true, displayName: true, role: true } },
    },
  });
}

export async function getSource(auth: AuthClaims, sourceId: string) {
  return findInstitutionSource(sourceId, auth.institutionId);
}

export async function createSource(auth: AuthClaims, requestBody: unknown) {
  const body = createSourceSchema.parse(requestBody);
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
        institutionId: auth.institutionId,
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
        createdById: auth.sub,
      },
    });

    await tx.ragChunk.createMany({
      data: chunks.map((chunk) => ({
        sourceId: created.id,
        institutionId: auth.institutionId,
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

  return { source, chunksCount: chunks.length };
}

export async function uploadPdfSource(auth: AuthClaims, fileBody: unknown, query: Record<string, unknown>, headerFilename: unknown) {
  if (!Buffer.isBuffer(fileBody) || fileBody.length === 0) {
    throw new HttpError(400, 'Upload a PDF file body', 'missing_pdf_body');
  }

  const body = uploadPdfQuerySchema.parse(query);
  const filename = body.filename || (headerFilename ? String(headerFilename) : '');
  const title = body.title || titleFromFilename(filename);
  const extracted = await extractPdfText(fileBody);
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

  const fileHash = hashText(fileBody.toString('base64'));
  const sourceHash = buildUploadedSourceHash({ title, fileHash, extractedText: extracted.text });
  const existing = await prisma.ragSource.findFirst({
    where: { institutionId: auth.institutionId, sourceHash },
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
        institutionId: auth.institutionId,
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
        createdById: auth.sub,
        submittedAt: body.approve ? now : undefined,
        approvedAt: body.approve ? now : undefined,
        reviewedById: body.approve ? auth.sub : undefined,
      },
    });

    await tx.ragChunk.createMany({
      data: chunks.map((chunk) => ({
        sourceId: created.id,
        institutionId: auth.institutionId,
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

  return {
    source,
    extracted: { pages: extracted.pages, characters: extracted.text.length },
    chunksCount: chunks.length,
    status,
  };
}

export async function submitSource(auth: AuthClaims, sourceId: string, requestBody: unknown) {
  const source = await findInstitutionSource(sourceId, auth.institutionId);
  if (source.status === 'APPROVED') throw new HttpError(409, 'Approved sources cannot be resubmitted');
  const body = statusNoteSchema.parse(requestBody || {});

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

  return { source, updated };
}

export async function approveSource(auth: AuthClaims, sourceId: string, requestBody: unknown) {
  const source = await findInstitutionSource(sourceId, auth.institutionId);
  if (source.chunks.length === 0) throw new HttpError(400, 'Source has no chunks to approve');
  const body = statusNoteSchema.parse(requestBody || {});

  const updated = await prisma.$transaction(async (tx) => {
    await tx.ragChunk.updateMany({
      where: { sourceId: source.id },
      data: { status: 'APPROVED' },
    });
    return tx.ragSource.update({
      where: { id: source.id },
      data: {
        status: 'APPROVED',
        reviewedById: auth.sub,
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

  return { source, updated };
}

export async function deprecateSource(auth: AuthClaims, sourceId: string, requestBody: unknown) {
  const source = await findInstitutionSource(sourceId, auth.institutionId);
  const body = statusNoteSchema.parse(requestBody || {});

  const updated = await prisma.$transaction(async (tx) => {
    await tx.ragChunk.updateMany({
      where: { sourceId: source.id },
      data: { status: 'DEPRECATED' },
    });
    return tx.ragSource.update({
      where: { id: source.id },
      data: {
        status: 'DEPRECATED',
        reviewedById: auth.sub,
        deprecatedAt: new Date(),
        reviewNotes: body.notes ?? source.reviewNotes,
      },
      include: { chunks: { orderBy: { chunkIndex: 'asc' } } },
    });
  });

  return { source, updated };
}

export async function deleteSource(auth: AuthClaims, sourceId: string) {
  const source = await findInstitutionSource(sourceId, auth.institutionId);
  if (!['DRAFT', 'DEPRECATED'].includes(source.status)) {
    throw new HttpError(409, 'Only draft or deprecated RAG sources can be deleted');
  }
  await prisma.ragSource.delete({ where: { id: source.id } });
  return source;
}

export async function previewRetrieval(auth: AuthClaims, requestBody: unknown) {
  const body = previewSchema.parse(requestBody || {});
  const chunks = await retrieveChunks({
    institutionId: auth.institutionId,
    query: body.query,
    specialty: body.specialty,
    category: body.category,
    techniques: body.techniques,
    topK: body.topK,
  });

  return {
    chunks,
    citations: chunks.map(citationForChunk),
  };
}

export async function listUsage(auth: AuthClaims, query: Record<string, unknown>) {
  const limit = z.coerce.number().int().min(1).max(500).catch(100).parse(query.limit);
  return prisma.ragUsageLog.findMany({
    where: { institutionId: auth.institutionId },
    orderBy: { createdAt: 'desc' },
    take: limit,
    include: {
      user: { select: { id: true, displayName: true, role: true } },
    },
  });
}
