import 'dotenv/config';
import fs from 'node:fs/promises';
import path from 'node:path';
import { prisma } from '../src/lib/prisma.js';
import {
  buildRagChunks,
  buildUploadedSourceHash,
  extractPdfText,
  hashText,
  titleFromFilename,
} from '../src/lib/ragImport.js';

type ImportOptions = {
  dryRun: boolean;
  approve: boolean;
  replace: boolean;
  institution?: string;
  specialty: string;
  category: string;
  tags: string[];
  maxChunks: number;
  files: string[];
};

function usage(): string {
  return [
    'Usage:',
    '  npm run rag:import:pdfs -- --institution=<shortCode-or-id> --specialty=psychiatry --approve <file.pdf> [more.pdf]',
    '',
    'Options:',
    '  --dry-run              Extract and chunk PDFs without writing to the database.',
    '  --approve              Mark source and chunks APPROVED immediately so RAG can use them.',
    '  --replace              Replace an existing source with the same PDF hash.',
    '  --institution=<value>  Institution shortCode or id. Required unless the DB has exactly one institution.',
    '  --specialty=<value>    Default: psychiatry.',
    '  --category=<value>     Default: general.',
    '  --tags=a,b,c           Default: psychiatry,pdf.',
    '  --max-chunks=<n>       Default: 500, max: 5000.',
  ].join('\n');
}

function parseArgs(argv: string[]): ImportOptions {
  const options: ImportOptions = {
    dryRun: false,
    approve: false,
    replace: false,
    specialty: 'psychiatry',
    category: 'general',
    tags: ['psychiatry', 'pdf'],
    maxChunks: 500,
    files: [],
  };

  for (let index = 0; index < argv.length; index++) {
    const arg = argv[index];
    if (!arg.startsWith('--')) {
      options.files.push(arg);
      continue;
    }

    const [rawKey, inlineValue] = arg.slice(2).split(/=(.*)/s, 2);
    const readValue = () => {
      if (inlineValue !== undefined) return inlineValue;
      const next = argv[index + 1];
      if (!next || next.startsWith('--')) return '';
      index += 1;
      return next;
    };

    switch (rawKey) {
      case 'help':
      case 'h':
        console.log(usage());
        process.exit(0);
        break;
      case 'dry-run':
        options.dryRun = true;
        break;
      case 'approve':
        options.approve = true;
        break;
      case 'replace':
        options.replace = true;
        break;
      case 'institution':
        options.institution = readValue().trim();
        break;
      case 'specialty':
        options.specialty = readValue().trim() || options.specialty;
        break;
      case 'category':
        options.category = readValue().trim() || options.category;
        break;
      case 'tags':
        options.tags = readValue().split(',').map((tag) => tag.trim()).filter(Boolean);
        break;
      case 'max-chunks':
      case 'maxChunks':
        options.maxChunks = Math.min(Math.max(Number(readValue()) || options.maxChunks, 1), 5000);
        break;
      default:
        throw new Error(`Unknown option: --${rawKey}`);
    }
  }

  if (options.files.length === 0) throw new Error('Provide at least one PDF file path.');
  return options;
}

async function resolveInstitution(institutionArg?: string) {
  if (institutionArg) {
    const institution = await prisma.institution.findFirst({
      where: { OR: [{ id: institutionArg }, { shortCode: institutionArg }] },
      select: { id: true, name: true, shortCode: true },
    });
    if (!institution) throw new Error(`Institution not found: ${institutionArg}`);
    return institution;
  }

  const institutions = await prisma.institution.findMany({
    take: 2,
    select: { id: true, name: true, shortCode: true },
  });
  if (institutions.length === 1) return institutions[0];
  throw new Error('Use --institution=<shortCode-or-id> when the database has zero or multiple institutions.');
}

async function importOne(filePath: string, options: ImportOptions, institutionId?: string, reviewerId?: string) {
  const data = await fs.readFile(filePath);
  const title = titleFromFilename(filePath);
  const extracted = await extractPdfText(data);
  const chunks = buildRagChunks({
    title,
    rawText: extracted.text,
    specialty: options.specialty,
    category: options.category,
    tags: options.tags,
    maxChunks: options.maxChunks,
  });
  const fileHash = hashText(data.toString('base64'));
  const sourceHash = buildUploadedSourceHash({ title, fileHash, extractedText: extracted.text });

  const summary = {
    file: path.basename(filePath),
    title,
    pages: extracted.pages,
    characters: extracted.text.length,
    chunks: chunks.length,
    status: options.approve ? 'APPROVED' : 'DRAFT',
  };

  if (options.dryRun) {
    console.log(JSON.stringify({ ...summary, dryRun: true }, null, 2));
    return;
  }
  if (!institutionId) throw new Error('Missing institution id.');
  if (chunks.length === 0) throw new Error(`No readable text found in ${filePath}`);

  const existing = await prisma.ragSource.findFirst({
    where: { institutionId, sourceHash },
    select: { id: true, title: true, status: true },
  });
  if (existing && !options.replace) {
    console.log(JSON.stringify({ ...summary, skipped: true, reason: `Already imported as ${existing.title}` }, null, 2));
    return;
  }

  const now = new Date();
  const status = options.approve ? 'APPROVED' : 'DRAFT';
  const source = await prisma.$transaction(async (tx) => {
    if (existing && options.replace) {
      await tx.ragSource.delete({ where: { id: existing.id } });
    }

    const created = await tx.ragSource.create({
      data: {
        institutionId,
        title,
        sourceType: 'pdf',
        specialty: options.specialty,
        category: options.category,
        tags: options.tags,
        sourceHash,
        status,
        createdById: reviewerId,
        submittedAt: options.approve ? now : undefined,
        approvedAt: options.approve ? now : undefined,
        reviewedById: options.approve ? reviewerId : undefined,
      },
    });

    await tx.ragChunk.createMany({
      data: chunks.map((chunk) => ({
        sourceId: created.id,
        institutionId,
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

    return created;
  });

  console.log(JSON.stringify({ ...summary, id: source.id, replaced: Boolean(existing && options.replace) }, null, 2));
}

async function main() {
  const options = parseArgs(process.argv.slice(2));

  let institutionId: string | undefined;
  let reviewerId: string | undefined;
  if (!options.dryRun) {
    const institution = await resolveInstitution(options.institution);
    institutionId = institution.id;
    const reviewer = await prisma.user.findFirst({
      where: { institutionId: institution.id, role: 'ADMIN', isActive: true },
      select: { id: true },
    });
    reviewerId = reviewer?.id;
    console.log(`Importing into ${institution.name} (${institution.shortCode})`);
  }

  for (const filePath of options.files) {
    await importOne(filePath, options, institutionId, reviewerId);
  }
}

main()
  .catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    console.error('');
    console.error(usage());
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
