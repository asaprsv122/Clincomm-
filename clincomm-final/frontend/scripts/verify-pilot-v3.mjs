import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
function read(rel) { return fs.readFileSync(path.join(projectRoot, rel), 'utf8'); }
function assertIncludes(rel, needle, label = needle) {
  const text = read(rel);
  if (!text.includes(needle)) throw new Error(`${rel} is missing ${label}`);
}

assertIncludes('frontend/src/Admin.jsx', 'Pilot readiness checklist', 'admin pilot readiness UI copy');
assertIncludes('frontend/src/Admin.jsx', '/api/admin/readiness', 'readiness API usage');
assertIncludes('frontend/src/Admin.jsx', 'ReadinessCard', 'readiness card component');
assertIncludes('frontend/src/Admin.jsx', 'ReadinessBadge', 'readiness detailed checks');
assertIncludes('frontend/package.json', 'verify:pilot-v3', 'pilot v3 frontend verify script');

console.log('Pilot v3 frontend gates verified.');
