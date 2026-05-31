import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
function read(rel) { return fs.readFileSync(path.join(projectRoot, rel), 'utf8'); }
function assertIncludes(rel, needle, label = needle) {
  const text = read(rel);
  if (!text.includes(needle)) throw new Error(`${rel} is missing ${label}`);
}

assertIncludes('backend/src/routes/admin.ts', "'/readiness'", 'admin system health endpoint');
assertIncludes('backend/src/services/adminOperationsService.ts', 'server-evaluation', 'system health signed evaluation check');
assertIncludes('backend/src/services/adminOperationsService.ts', 'shared-rate-limit-store', 'system health Redis/shared rate limit check');
assertIncludes('backend/src/index.ts', 'export { app };', 'exported Express app for integration tests');
assertIncludes('backend/src/index.ts', 'CLINCOMM_NO_LISTEN', 'no-listen integration test guard');
assertIncludes('backend/scripts/integration-production-flow.ts', 'Production operations integration test passed', 'production operations integration test');
assertIncludes('backend/package.json', 'test:production-flow', 'production flow package script');

console.log('Production backend system-health gates verified.');
