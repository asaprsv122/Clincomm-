import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
function read(rel) { return fs.readFileSync(path.join(projectRoot, rel), 'utf8'); }
function assertIncludes(rel, needle, label = needle) {
  const text = read(rel);
  if (!text.includes(needle)) throw new Error(`${rel} is missing ${label}`);
}

assertIncludes('frontend/src/features/admin/Admin.jsx', "nav_privacy", 'data request sidebar label');
assertIncludes('frontend/src/features/admin/Admin.jsx', 'PrivacyRequestsView', 'privacy requests admin view');
assertIncludes('frontend/src/features/admin/Admin.jsx', '/api/privacy/requests', 'privacy requests API usage');
assertIncludes('frontend/src/features/admin/Admin.jsx', 'fulfill-delete', 'delete fulfillment action');
assertIncludes('frontend/src/features/admin/Admin.jsx', 'export.json', 'student data export action');
assertIncludes('frontend/src/features/admin/Admin.jsx', 'openDataRequests', 'system health data request count');
assertIncludes('frontend/package.json', 'verify:production', 'production frontend verify script');

console.log('Production frontend data-governance gates verified.');
