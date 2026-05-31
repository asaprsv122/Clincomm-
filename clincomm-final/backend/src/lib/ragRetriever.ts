/**
 * ClinComm RAG retrieval.
 *
 * Production retrieval uses institution-owned, clinically approved DB chunks.
 * If an institution has no approved chunks yet, we fall back to the built-in
 * starter corpus so new tenants still work before reviewers upload sources.
 */

import { prisma } from './prisma.js';
import { KNOWLEDGE_BASE, type KnowledgeChunk } from './ragKnowledge.js';

const STOPWORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'but', 'not', 'is', 'are', 'was', 'were',
  'be', 'been', 'being', 'have', 'has', 'had', 'do', 'does', 'did', 'will',
  'would', 'could', 'should', 'may', 'might', 'shall', 'can', 'need', 'must',
  'to', 'of', 'in', 'for', 'on', 'with', 'at', 'by', 'from', 'as', 'into',
  'through', 'during', 'before', 'after', 'above', 'below', 'between',
  'out', 'off', 'over', 'under', 'again', 'further', 'then', 'once',
  'it', 'its', 'this', 'that', 'these', 'those', 'he', 'she', 'they',
  'we', 'you', 'i', 'me', 'my', 'your', 'his', 'her', 'their', 'our',
  'what', 'which', 'who', 'whom', 'how', 'when', 'where', 'why',
  'all', 'each', 'every', 'both', 'few', 'more', 'most', 'other', 'some',
  'such', 'no', 'nor', 'only', 'own', 'same', 'so', 'than', 'too', 'very',
  'just', 'about', 'up', 'if', 'also',
]);

export interface RetrieveOptions {
  institutionId?: string;
  query: string;
  specialty?: string;
  category?: string;
  techniques?: string[];
  topK?: number;
}

export interface RagCitation {
  chunkId: string;
  title: string;
  sourceKind: 'institution' | 'built_in';
  sourceId?: string;
  sourceTitle?: string;
  sourceType?: string;
  authors?: string;
  year?: number;
  doi?: string;
  pmid?: string;
  url?: string;
  version?: number;
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[\s\p{P}]+/u)
    .filter((token) => token.length > 1 && !STOPWORDS.has(token));
}

function scoreChunks(
  candidates: KnowledgeChunk[],
  options: Omit<RetrieveOptions, 'institutionId'>
): KnowledgeChunk[] {
  const topK = Math.min(Math.max(options.topK ?? 3, 1), 5);
  const queryTokens = tokenize(options.query);
  if (queryTokens.length === 0 || candidates.length === 0) return [];

  const specialtyLower = options.specialty?.toLowerCase();
  const categoryLower = options.category?.toLowerCase();
  const techniquesLower = options.techniques?.map((technique) => technique.toLowerCase()) ?? [];

  const hasSpecialtyCorpus = specialtyLower
    ? candidates.some((chunk) => chunk.specialty?.toLowerCase() === specialtyLower)
    : false;
  const filtered = hasSpecialtyCorpus
    ? candidates.filter((chunk) => chunk.specialty?.toLowerCase() === specialtyLower)
    : candidates;

  const docTokens = filtered.map((chunk) => tokenize(`${chunk.title} ${chunk.content}`));
  const documentFrequency = new Map<string, number>();
  for (const tokens of docTokens) {
    for (const token of new Set(tokens)) {
      documentFrequency.set(token, (documentFrequency.get(token) ?? 0) + 1);
    }
  }

  const scored: Array<{ chunk: KnowledgeChunk; score: number }> = [];
  for (let index = 0; index < filtered.length; index++) {
    const chunk = filtered[index];
    const tokens = docTokens[index];
    if (tokens.length === 0) continue;

    let score = 0;
    for (const queryToken of queryTokens) {
      const df = documentFrequency.get(queryToken) ?? 0;
      if (df === 0) continue;
      const count = tokens.reduce((sum, token) => sum + (token === queryToken ? 1 : 0), 0);
      const tf = count / tokens.length;
      const idf = Math.log((1 + filtered.length) / (1 + df)) + 1;
      score += tf * idf;
    }

    if (score === 0) continue;

    if (categoryLower && chunk.category.toLowerCase() === categoryLower) {
      score *= 2;
    }
    if (techniquesLower.length > 0 && chunk.technique) {
      const chunkTechnique = chunk.technique.toLowerCase();
      if (techniquesLower.includes(chunkTechnique)) {
        score *= 1.5;
      }
    }
    scored.push({ chunk, score });
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, topK).map((item) => item.chunk);
}

async function loadApprovedInstitutionChunks(institutionId: string): Promise<KnowledgeChunk[]> {
  const rows = await prisma.ragChunk.findMany({
    where: {
      institutionId,
      status: 'APPROVED',
      source: { status: 'APPROVED' },
    },
    take: 5000,
    orderBy: [{ updatedAt: 'desc' }],
    include: {
      source: {
        select: {
          id: true,
          title: true,
          sourceType: true,
          authors: true,
          year: true,
          doi: true,
          pmid: true,
          url: true,
          version: true,
          specialty: true,
          category: true,
          tags: true,
        },
      },
    },
  });

  return rows.map((row) => ({
    id: row.id,
    specialty: row.specialty || row.source.specialty || undefined,
    category: row.category || row.source.category || 'general',
    tags: Array.from(new Set([...(row.source.tags || []), ...(row.tags || [])])),
    technique: row.technique || undefined,
    title: row.title,
    content: row.content,
    sourceKind: 'institution',
    sourceId: row.sourceId,
    sourceTitle: row.source.title,
    sourceType: row.source.sourceType,
    authors: row.source.authors || undefined,
    year: row.source.year || undefined,
    doi: row.source.doi || undefined,
    pmid: row.source.pmid || undefined,
    url: row.source.url || undefined,
    version: row.source.version,
  }));
}

export async function retrieveChunks(options: RetrieveOptions): Promise<KnowledgeChunk[]> {
  if (options.institutionId) {
    const approvedChunks = await loadApprovedInstitutionChunks(options.institutionId);
    if (approvedChunks.length > 0) {
      const retrieved = scoreChunks(approvedChunks, options);
      if (retrieved.length > 0) return retrieved;
    }
  }

  return scoreChunks(
    KNOWLEDGE_BASE.map((chunk) => ({ ...chunk, sourceKind: 'built_in' })),
    options
  );
}

export function citationForChunk(chunk: KnowledgeChunk): RagCitation {
  return {
    chunkId: chunk.id,
    title: chunk.title,
    sourceKind: chunk.sourceKind === 'institution' ? 'institution' : 'built_in',
    sourceId: chunk.sourceId,
    sourceTitle: chunk.sourceTitle,
    sourceType: chunk.sourceType,
    authors: chunk.authors,
    year: chunk.year,
    doi: chunk.doi,
    pmid: chunk.pmid,
    url: chunk.url,
    version: chunk.version,
  };
}

function citationLabel(chunk: KnowledgeChunk): string {
  if (chunk.sourceKind !== 'institution') return 'ClinComm built-in starter corpus';
  const parts = [
    chunk.sourceTitle || chunk.title,
    chunk.authors,
    chunk.year ? String(chunk.year) : undefined,
    chunk.doi ? `DOI: ${chunk.doi}` : undefined,
    chunk.pmid ? `PMID: ${chunk.pmid}` : undefined,
  ].filter(Boolean);
  return parts.join(' | ');
}

export function formatChunksForPrompt(chunks: KnowledgeChunk[]): string {
  if (chunks.length === 0) return '';

  const header = [
    'CLINICAL COMMUNICATION REFERENCE:',
    '- Use these reviewer-approved notes only to improve simulation, feedback, and teaching.',
    '- Do not present them as diagnosis, treatment, dosing, or patient-specific medical advice.',
    '- Prefer communication coaching and safety framing; do not quote verbatim unless explicitly asked.',
  ].join('\n');

  const entries = chunks
    .map((chunk, index) => {
      return `[${index + 1}] ${chunk.title}\nSource: ${citationLabel(chunk)}\n${chunk.content}`;
    })
    .join('\n\n');

  return `${header}\n\n${entries}`;
}
