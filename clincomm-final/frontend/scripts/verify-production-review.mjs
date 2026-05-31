import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
function read(rel) { return fs.readFileSync(path.join(projectRoot, rel), 'utf8'); }
function assertIncludes(rel, needle, label = needle) {
  const text = read(rel);
  if (!text.includes(needle)) throw new Error(`${rel} is missing ${label}`);
}
function assertNotIncludes(rel, needle, label = needle) {
  const text = read(rel);
  if (text.includes(needle)) throw new Error(`${rel} should not contain ${label}`);
}

assertIncludes('frontend/src/lib/apiClient.js', 'VITE_ACCESS_TOKEN_STORAGE', 'configurable access token storage');
assertIncludes('frontend/src/lib/apiClient.js', 'memoryAccessToken', 'memory access token storage');
assertIncludes('frontend/src/lib/AuthContext.jsx', 'HttpOnly auth', 'cookie rehydration comment');
assertIncludes('frontend/src/lib/apiClient.js', 'authHeader', 'proxy auth header helper');
assertIncludes('frontend/src/main.jsx', '/api/proxy/anthropic', 'backend proxy routing');
assertIncludes('frontend/src/features/educator/Educator.jsx', 'Faculty review queue', 'review queue UI');
assertIncludes('frontend/src/features/educator/Educator.jsx', 'ReviewStatusBadge', 'review status badge UI');
assertIncludes('frontend/src/features/educator/Educator.jsx', "/api/reviews/sessions/${session.id}/status", 'review status API usage');
assertNotIncludes('frontend/src/main.jsx', "localStorage.getItem('clincomm.accessToken')", 'direct access-token read in main');
assertNotIncludes('frontend/src/features/educator/Educator.jsx', "localStorage.getItem('clincomm.accessToken')", 'direct access-token read in educator');

console.log('Production frontend review workflow gates verified.');
