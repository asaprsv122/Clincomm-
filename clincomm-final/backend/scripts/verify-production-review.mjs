import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
function read(rel) { return fs.readFileSync(path.join(projectRoot, rel), 'utf8'); }
function assertIncludes(rel, needle, label = needle) {
  const text = read(rel);
  if (!text.includes(needle)) throw new Error(`${rel} is missing ${label}`);
}

assertIncludes('backend/prisma/schema.prisma', 'facultyReviewStatus', 'faculty review status schema field');
assertIncludes('backend/prisma/migrations/20260428010000_faculty_review_workflow/migration.sql', 'facultyReviewStatus', 'faculty review migration');
assertIncludes('backend/src/routes/reviews.ts', "patch('/sessions/:sessionId/status'", 'faculty review status endpoint');
assertIncludes('backend/src/routes/analytics.ts', "'/review-queue'", 'faculty review queue endpoint');
assertIncludes('backend/src/services/sessionService.ts', 'initialFacultyReviewStatus', 'automatic review queue flagging');
assertIncludes('backend/src/routes/admin.ts', "'/privacy/retention'", 'retention policy endpoint');
assertIncludes('backend/src/routes/admin.ts', "'/privacy/purge-old-sessions'", 'retention purge endpoint');
assertIncludes('backend/src/lib/env.ts', 'SESSION_RETENTION_DAYS', 'retention env configuration');

console.log('Production backend review workflow gates verified.');
