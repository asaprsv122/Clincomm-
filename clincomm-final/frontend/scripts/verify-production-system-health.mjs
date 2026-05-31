import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
function read(rel) { return fs.readFileSync(path.join(projectRoot, rel), 'utf8'); }
function assertIncludes(rel, needle, label = needle) {
  const text = read(rel);
  if (!text.includes(needle)) throw new Error(`${rel} is missing ${label}`);
}

assertIncludes('frontend/src/features/admin/Admin.jsx', 'System health check', 'admin system health UI copy');
assertIncludes('frontend/src/features/admin/Admin.jsx', '/api/admin/readiness', 'system health API usage');
assertIncludes('frontend/src/features/admin/Admin.jsx', 'ReadinessCard', 'system health card component');
assertIncludes('frontend/src/features/admin/Admin.jsx', 'ReadinessBadge', 'system health detailed checks');
assertIncludes('frontend/package.json', 'verify:production', 'production frontend verify script');

console.log('Production frontend system-health gates verified.');
