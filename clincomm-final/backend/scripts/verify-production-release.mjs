import { readFileSync } from 'node:fs';

function mustInclude(file, needle, label = needle) {
  const text = readFileSync(file, 'utf8');
  if (!text.includes(needle)) throw new Error(`${file} missing ${label}`);
}

mustInclude('src/lib/scenarios.ts', 'SCENARIO_CATALOG_VERSION', 'scenario catalog version');
mustInclude('src/lib/scenarios.ts', 'RUBRIC_REGISTRY', 'rubric registry');
mustInclude('src/lib/scenarios.ts', 'scenarioVersionSnapshot', 'assignment scenario version snapshot helper');
mustInclude('src/routes/scenarios.ts', "scenariosRouter.get('/',", 'scenario catalog endpoint');
mustInclude('src/index.ts', "app.use('/api/scenarios', scenariosRouter)", 'scenario catalog route mount');
mustInclude('src/lib/evaluationTokens.ts', 'scenarioVersion: z.string().optional()', 'evaluation token scenarioVersion claim');
mustInclude('src/services/evaluationService.ts', 'evaluationVersion: DEFAULT_EVALUATION_VERSION', 'evaluation version token signing');
mustInclude('src/services/sessionService.ts', 'scenario_version_mismatch', 'session scenario version mismatch guard');
mustInclude('src/services/sessionService.ts', 'evaluationModel: verifiedClaims?.model', 'session evaluation model trace');
mustInclude('prisma/schema.prisma', 'scenarioVersion String', 'session scenarioVersion column');
mustInclude('prisma/schema.prisma', 'scenarioVersions Json?', 'assignment scenarioVersions snapshot column');
mustInclude('prisma/migrations/20260428030000_scenario_rubric_versioning/migration.sql', 'evaluationVersion', 'scenario/rubric migration');
mustInclude('src/services/adminOperationsService.ts', "format === 'csv'", 'audit CSV export');
mustInclude('src/services/adminOperationsService.ts', 'targetType', 'audit target filters');
mustInclude('src/services/exportService.ts', 'scenario_version', 'research export scenario version column');
mustInclude('src/services/exportService.ts', 'Rubric Version', 'xlsx export rubric version column');
mustInclude('scripts/integration-production-flow.ts', '/api/scenarios', 'production flow scenario endpoint check');
mustInclude('scripts/integration-production-flow.ts', 'format=csv', 'production flow audit CSV check');

console.log('Production backend scenario traceability gates verified.');
