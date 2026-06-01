import { readFileSync } from 'node:fs';

function mustInclude(file, needle, label = needle) {
  const text = readFileSync(file, 'utf8');
  if (!text.includes(needle)) throw new Error(`${file} missing ${label}`);
}

mustInclude('src/features/student/scenarioCatalog.js', "SCENARIO_CATALOG_VERSION = '2026.04-production'", 'frontend scenario catalog version');
mustInclude('src/features/student/scenarioCatalog.js', 'RAW_SCENARIOS.map', 'frontend scenario version enrichment');
mustInclude('src/features/student/recordStore.js', 'scenarioVersion: record.scenarioVersion', 'session save scenarioVersion payload');
mustInclude('src/features/student/recordStore.js', 'rubricVersion: record.rubricVersion', 'session save rubricVersion payload');
mustInclude('src/features/admin/Admin.jsx', 'actorFilter', 'audit actor filter');
mustInclude('src/features/admin/Admin.jsx', 'targetTypeFilter', 'audit target type filter');
mustInclude('src/features/admin/Admin.jsx', 'format: \'csv\'', 'audit CSV export request');
mustInclude('src/features/admin/Admin.jsx', 'selectedMetadata', 'audit metadata modal');
mustInclude('src/features/admin/Admin.jsx', 'readiness_scenarios', 'system health scenario count');
mustInclude('src/features/educator/Educator.jsx', 'Evaluation traceability', 'educator session traceability panel');
mustInclude('src/features/educator/Educator.jsx', 'TraceMeta', 'educator trace metadata component');

console.log('Production frontend scenario traceability gates verified.');
