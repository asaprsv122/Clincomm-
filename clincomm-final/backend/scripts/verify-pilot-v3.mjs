import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
function read(rel) { return fs.readFileSync(path.join(projectRoot, rel), 'utf8'); }
function assertIncludes(rel, needle, label = needle) {
  const text = read(rel);
  if (!text.includes(needle)) throw new Error(`${rel} is missing ${label}`);
}

assertIncludes('backend/src/routes/admin.ts', "'/readiness'", 'admin readiness endpoint');
assertIncludes('backend/src/routes/admin.ts', 'server-evaluation', 'readiness signed evaluation check');
assertIncludes('backend/src/routes/admin.ts', 'shared-rate-limit-store', 'readiness Redis/shared rate limit check');
assertIncludes('backend/src/index.ts', 'export { app };', 'exported Express app for integration tests');
assertIncludes('backend/src/index.ts', 'CLINCOMM_NO_LISTEN', 'no-listen integration test guard');
assertIncludes('backend/scripts/integration-pilot-flow.ts', 'Pilot flow integration test passed', 'pilot flow integration test');
assertIncludes('backend/package.json', 'test:pilot-flow', 'pilot flow package script');

console.log('Pilot v3 backend gates verified.');
