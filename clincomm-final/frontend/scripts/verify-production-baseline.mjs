import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
function read(rel) { return fs.readFileSync(path.join(projectRoot, rel), 'utf8'); }
function assertIncludes(rel, needle, label = needle) {
  const text = read(rel);
  if (!text.includes(needle)) throw new Error(`${rel} is missing ${label}`);
}

assertIncludes('frontend/src/lib/runtimeConfig.js', 'allowAnonymousDemo', 'anonymous preview feature flag');
assertIncludes('frontend/src/main.jsx', 'runtimeConfig.allowAnonymousDemo', 'anonymous preview gate');
assertIncludes('frontend/src/pages/Login.jsx', 'runtimeConfig.enableDemoAccounts', 'sample account gate');
assertIncludes('frontend/src/features/student/recordStore.js', 'runtimeConfig.allowLocalRecordFallback', 'local record fallback gate');
assertIncludes('frontend/src/features/student/llmClient.js', '/api/evaluations/session', 'server evaluation endpoint usage');
assertIncludes('frontend/src/features/educator/Educator.jsx', 'runtimeConfig.allowEducatorSampleData', 'educator sample-data gate');
assertIncludes('frontend/src/lib/apiClient.js', 'unwrapApiResponse', 'API response v2 unwrap helper');
assertIncludes('frontend/src/lib/apiClient.js', 'success === false', 'API response v2 error handling');

console.log('Production frontend baseline gates verified.');
