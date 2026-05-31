import { readFileSync } from 'node:fs';

function mustInclude(file, needle, label = needle) {
  const text = readFileSync(file, 'utf8');
  if (!text.includes(needle)) throw new Error(`${file} missing ${label}`);
}

mustInclude('src/App.jsx', "SCENARIO_CATALOG_VERSION = '2026.04-production'", 'frontend scenario catalog version');
mustInclude('src/App.jsx', 'RAW_SCENARIOS.map', 'frontend scenario version enrichment');
mustInclude('src/App.jsx', 'scenarioVersion: record.scenarioVersion', 'session save scenarioVersion payload');
mustInclude('src/App.jsx', 'rubricVersion: record.rubricVersion', 'session save rubricVersion payload');
mustInclude('src/Admin.jsx', 'actorFilter', 'audit actor filter');
mustInclude('src/Admin.jsx', 'targetTypeFilter', 'audit target type filter');
mustInclude('src/Admin.jsx', 'format: \'csv\'', 'audit CSV export request');
mustInclude('src/Admin.jsx', 'selectedMetadata', 'audit metadata modal');
mustInclude('src/Admin.jsx', 'readiness_scenarios', 'system health scenario count');
mustInclude('src/Educator.jsx', 'Evaluation traceability', 'educator session traceability panel');
mustInclude('src/Educator.jsx', 'TraceMeta', 'educator trace metadata component');

console.log('Production frontend scenario traceability gates verified.');
