import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
function read(rel) { return fs.readFileSync(path.join(projectRoot, rel), 'utf8'); }
function assertIncludes(rel, needle, label = needle) {
  const text = read(rel);
  if (!text.includes(needle)) throw new Error(`${rel} is missing ${label}`);
}

assertIncludes('backend/src/index.ts', "'/api/evaluations'", 'evaluations router mount');
assertIncludes('backend/src/services/evaluationService.ts', 'signEvaluationToken', 'signed backend evaluation token');
assertIncludes('backend/src/services/sessionService.ts', 'EVALUATION_REQUIRE_SIGNED', 'signed evaluation requirement');
assertIncludes('backend/src/services/sessionService.ts', 'transcriptHash', 'transcript hash verification');
assertIncludes('backend/src/lib/env.ts', 'EVALUATION_REQUIRE_SIGNED', 'evaluation integrity env flag');
assertIncludes('backend/prisma/migrations/20260428000000_initial/migration.sql', 'CREATE TABLE "Session"', 'initial Prisma migration');
assertIncludes('backend/src/middleware/responseEnvelope.ts', 'success: true', 'API response v2 success envelope');
assertIncludes('backend/src/index.ts', 'app.use(responseEnvelope)', 'API response v2 middleware mount');

console.log('Production backend baseline gates verified.');
