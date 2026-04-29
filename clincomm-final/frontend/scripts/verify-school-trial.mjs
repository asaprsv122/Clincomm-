import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
function read(rel) { return fs.readFileSync(path.join(projectRoot, rel), 'utf8'); }
function assertIncludes(rel, needle, label = needle) {
  const text = read(rel);
  if (!text.includes(needle)) throw new Error(`${rel} is missing ${label}`);
}

assertIncludes('frontend/src/lib/runtimeConfig.js', 'allowAnonymousDemo', 'anonymous demo feature flag');
assertIncludes('frontend/src/main.jsx', 'runtimeConfig.allowAnonymousDemo', 'anonymous demo gate');
assertIncludes('frontend/src/pages/Login.jsx', 'runtimeConfig.enableDemoAccounts', 'demo account gate');
assertIncludes('frontend/src/App.jsx', 'runtimeConfig.allowLocalRecordFallback', 'local record fallback gate');
assertIncludes('frontend/src/App.jsx', '/api/evaluations/session', 'server evaluation endpoint usage');
assertIncludes('frontend/src/Educator.jsx', 'runtimeConfig.allowEducatorSampleData', 'educator sample-data gate');

console.log('School-trial frontend gates verified.');
