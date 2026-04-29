import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
function read(rel) { return fs.readFileSync(path.join(projectRoot, rel), 'utf8'); }
function assertIncludes(rel, needle, label = needle) {
  const text = read(rel);
  if (!text.includes(needle)) throw new Error(`${rel} is missing ${label}`);
}

assertIncludes('backend/src/lib/redisRateLimitStore.ts', 'class MinimalRedisClient', 'minimal Redis client');
assertIncludes('backend/src/lib/redisRateLimitStore.ts', 'RedisRateLimitStore', 'Redis rate-limit store');
assertIncludes('backend/src/index.ts', 'REDIS_URL', 'REDIS_URL bootstrap');
assertIncludes('backend/src/index.ts', 'setRateLimitStore(redisRateLimitStore', 'Redis store registration');
assertIncludes('backend/src/middleware/rateLimit.ts', 'getRateLimitStoreStatus', 'rate-limit store status helper');
assertIncludes('backend/src/routes/admin.ts', 'rateLimitStore.shared && rateLimitStore.healthy', 'readiness uses active rate-limit status');
assertIncludes('backend/docker/compose.yml', 'clincomm-redis', 'docker compose Redis service');

assertIncludes('backend/prisma/schema.prisma', 'model DataRequest', 'DataRequest model');
assertIncludes('backend/prisma/schema.prisma', 'enum DataRequestType', 'DataRequestType enum');
assertIncludes('backend/prisma/migrations/20260428020000_data_requests/migration.sql', 'CREATE TABLE "DataRequest"', 'DataRequest migration');
assertIncludes('backend/src/routes/privacy.ts', "privacyRouter.post('/requests'", 'privacy request create route');
assertIncludes('backend/src/routes/privacy.ts', "export.json", 'privacy request JSON export route');
assertIncludes('backend/src/routes/privacy.ts', 'fulfill-delete', 'privacy delete fulfillment route');
assertIncludes('backend/src/index.ts', "app.use('/api/privacy', privacyRouter)", 'privacy router mounted');
assertIncludes('backend/scripts/integration-pilot-flow.ts', "/api/privacy/requests", 'pilot-flow privacy request coverage');
assertIncludes('backend/src/routes/admin.ts', 'openDataRequests', 'readiness open data request count');
assertIncludes('backend/package.json', 'verify:pilot-v4', 'pilot v4 package script');

console.log('Pilot v4 backend gates verified.');
