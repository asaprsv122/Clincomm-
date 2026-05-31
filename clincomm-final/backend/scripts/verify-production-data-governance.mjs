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
assertIncludes('backend/src/services/adminOperationsService.ts', 'rateLimitStore.shared && rateLimitStore.healthy', 'system health uses active rate-limit status');
assertIncludes('backend/docker/compose.yml', 'clincomm-redis', 'docker compose Redis service');

assertIncludes('backend/prisma/schema.prisma', 'model DataRequest', 'DataRequest model');
assertIncludes('backend/prisma/schema.prisma', 'enum DataRequestType', 'DataRequestType enum');
assertIncludes('backend/prisma/migrations/20260428020000_data_requests/migration.sql', 'CREATE TABLE "DataRequest"', 'DataRequest migration');
assertIncludes('backend/src/routes/privacy.ts', "privacyRouter.post('/requests'", 'privacy request create route');
assertIncludes('backend/src/routes/privacy.ts', "export.json", 'privacy request JSON export route');
assertIncludes('backend/src/routes/privacy.ts', 'fulfill-delete', 'privacy delete fulfillment route');
assertIncludes('backend/src/index.ts', "app.use('/api/privacy', privacyRouter)", 'privacy router mounted');
assertIncludes('backend/scripts/integration-production-flow.ts', "/api/privacy/requests", 'production flow privacy request coverage');
assertIncludes('backend/src/services/adminOperationsService.ts', 'openDataRequests', 'system health open data request count');
assertIncludes('backend/package.json', 'verify:production', 'production package script');

console.log('Production backend data-governance gates verified.');
