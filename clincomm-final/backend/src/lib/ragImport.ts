import { createHash } from 'node:crypto';
import path from 'node:path';
import { PDFParse } from 'pdf-parse';

export type RagImportChunk = {
  chunkIndex: number;
  title: string;
  content: string;
  specialty?: string;
  category: string;
  tags: string[];
  technique?: string;
};

export type ExtractedPdfText = {
  text: string;
  pages: number;
};

export function hashText(text: string): string {
  return createHash('sha256').update(text).digest('hex');
}

export function titleFromFilename(filename: string): string {
  const base = path.basename(filename || '')
    .replace(/\.pdf$/i, '')
    .replace(/\.pdf-/gi, '-')
    .trim();
  return base || 'Uploaded PDF';
}

export function normalizeRagText(text: string): string {
  return text
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function splitRagText(rawText: string, targetLength = 1800): string[] {
  const normalized = normalizeRagText(rawText);
  const paragraphs = normalized
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.replace(/[ \t]+/g, ' ').trim())
    .filter((paragraph) => paragraph.length >= 40);

  const chunks: string[] = [];
  let current = '';
  for (const paragraph of paragraphs) {
    if (!current) {
      current = paragraph;
      continue;
    }
    if ((current + '\n\n' + paragraph).length <= targetLength) {
      current += '\n\n' + paragraph;
    } else {
      chunks.push(current);
      current = paragraph;
    }
  }
  if (current) chunks.push(current);

  if (chunks.length > 0) return chunks;

  const compact = normalized.replace(/\s+/g, ' ').trim();
  if (!compact) return [];

  const fallbackChunks: string[] = [];
  for (let start = 0; start < compact.length; start += targetLength) {
    fallbackChunks.push(compact.slice(start, start + targetLength).trim());
  }
  return fallbackChunks.filter((chunk) => chunk.length >= 40);
}

export function buildRagChunks(options: {
  title: string;
  rawText: string;
  specialty?: string;
  category?: string;
  tags?: string[];
  maxChunks?: number;
}): RagImportChunk[] {
  const maxChunks = Math.min(Math.max(options.maxChunks ?? 500, 1), 5000);
  return splitRagText(options.rawText)
    .slice(0, maxChunks)
    .map((content, index) => ({
      chunkIndex: index,
      title: `${options.title} #${index + 1}`,
      content,
      specialty: options.specialty || undefined,
      category: options.category || 'general',
      tags: Array.from(new Set(options.tags || [])),
      technique: undefined,
    }));
}

export async function extractPdfText(data: Buffer | Uint8Array): Promise<ExtractedPdfText> {
  const parser = new PDFParse({ data });
  try {
    const result = await parser.getText();
    return {
      text: normalizeRagText(result.text || ''),
      pages: result.total || result.pages?.length || 0,
    };
  } finally {
    await parser.destroy();
  }
}

export function buildUploadedSourceHash(options: {
  title: string;
  fileHash: string;
  extractedText: string;
}): string {
  return hashText([options.title, options.fileHash, options.extractedText].join('\n'));
}
