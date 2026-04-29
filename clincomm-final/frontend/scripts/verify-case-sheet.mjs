import { fallbackCaseSheetFor } from '../src/lib/caseSheet.js';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const caseSheetPanelSource = fs.readFileSync(path.join(projectRoot, 'src/components/CaseSheetPanel.jsx'), 'utf8');
assert(
  caseSheetPanelSource.includes('\\u6a21\\u64ec') && caseSheetPanelSource.includes('\\u64ec\\u771f'),
  'case sheet display should explicitly strip simulated/realistic prefixes',
);

const scenarios = [
  {
    id: 'er-sepsis-lin',
    title: '疑似敗血症與困惑家屬溝通',
    patient: 'Lin 先生',
    age: 67,
    gender: 'male',
    specialty: 'emergency',
    category: 'sepsis',
    duration: 15,
    background: '發燒、意識混亂且虛弱；團隊正在急迫評估與處置。',
    sceneHeader: ['急診，急症處置區。', '成年子女在床邊。'],
    techniques: ['NURSE', 'Structure'],
    baselineArousal: 82,
  },
  {
    id: 'peds-fever-lily',
    title: '幼兒發燒與焦慮家長',
    patient: 'Lily',
    age: 3,
    gender: 'female',
    specialty: 'pediatrics',
    category: 'peds_acute',
    duration: 12,
    background: '幼兒發燒哭鬧，家長擔心嚴重感染。',
    sceneHeader: ['兒科急診。', '家長在床邊。'],
    techniques: ['Reassurance without overpromising'],
    baselineArousal: 74,
  },
  {
    id: 'psych-crisis-ava',
    title: '自傷風險評估',
    patient: 'Ava',
    age: 19,
    gender: 'female',
    specialty: 'psychiatry',
    category: 'crisis',
    duration: 20,
    background: '學生因自傷念頭被轉介評估。',
    sceneHeader: ['精神科評估室。', '病人沉默且戒備。'],
    techniques: ['Risk Assessment', 'Validation'],
    baselineArousal: 78,
  },
  {
    id: 'icu-family-mtg-lee',
    title: 'ICU 家屬會談與照護目標',
    patient: 'Mr. Lee',
    age: 72,
    gender: 'male',
    specialty: 'critical',
    category: 'ventilator',
    duration: 20,
    background: '重症肺炎使用呼吸器，家屬不確定下一步代表什麼。',
    sceneHeader: ['加護病房家屬會談室。', '女兒在場。'],
    techniques: ['Best-Case/Worst-Case', 'Values Elicitation'],
    baselineArousal: 70,
  },
];

for (const scenario of scenarios) {
  const sheet = fallbackCaseSheetFor(scenario, 'zh');
  assert(sheet.title.includes('病例單'), `${scenario.id}: title should include 病例單`);
  assert(sheet.caseCode.startsWith('模擬/'), `${scenario.id}: case code should be simulated`);
  assert(sheet.facts.length >= 10, `${scenario.id}: should include required facts`);
  assert(sheet.vitals.length >= 6, `${scenario.id}: should include vitals`);
  assert(sheet.clinicalContext.length >= 3, `${scenario.id}: should include clinical context`);
  assert(sheet.safetyFlags.length >= 1, `${scenario.id}: should include safety flags`);
  assert(sheet.learnerTask.includes(`${scenario.duration}`), `${scenario.id}: learner task should reflect duration`);
}

const englishScenario = {
  id: 'mdd-sarah',
  title: 'Major Depressive Episode',
  patient: 'Sarah',
  age: 32,
  gender: 'female',
  specialty: 'psychiatry',
  category: 'depression',
  duration: 15,
  background: 'Sarah has low mood, insomnia, appetite loss, and family concern.',
  sceneHeader: ['Psychiatry clinic', 'Patient quiet and looking down', 'Family is worried'],
  techniques: ['Active Listening', 'Open-ended Questions', 'Reflection'],
  baselineArousal: 78,
};
const englishSheet = fallbackCaseSheetFor(englishScenario, 'en');
const hasCjk = (text) => /[\u4e00-\u9fff]/.test(String(text || ''));
assert(englishSheet.title.endsWith('Case Sheet'), 'en: title should use Case Sheet');
assert(englishSheet.facts.some(fact => fact.label === 'Visit / admission date'), 'en: facts should use English labels');
assert(englishSheet.vitals.some(vital => vital.label === 'Blood pressure'), 'en: vitals should use English labels');
assert(!englishSheet.facts.some(fact => hasCjk(fact.label)), 'en: fact labels should not contain Chinese');
assert(!englishSheet.vitals.some(vital => hasCjk(vital.label)), 'en: vital labels should not contain Chinese');
assert(!englishSheet.clinicalContext.some(item => hasCjk(item)), 'en: clinical context should not contain Chinese');

console.log(`Case sheet fallback verified for ${scenarios.length} representative zh scenarios plus en locale switching.`);
