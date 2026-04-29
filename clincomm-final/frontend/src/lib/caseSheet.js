// Case sheet generation utilities for ClinComm learner-facing encounter sheets.
// Keep this module UI-free so it can be tested, cached, or moved backend-side later.

export const CASE_SHEET_CACHE = new Map();

const CASE_SHEET_FACTS = [
  { key: 'visitDate', zh: '就診/入院日期', en: 'Visit / admission date' },
  { key: 'name', zh: '姓名', en: 'Name' },
  { key: 'age', zh: '年齡', en: 'Age' },
  { key: 'gender', zh: '性別', en: 'Gender' },
  { key: 'religion', zh: '宗教信仰', en: 'Religion' },
  { key: 'height', zh: '身高', en: 'Height' },
  { key: 'weight', zh: '體重', en: 'Weight' },
  { key: 'allergy', zh: '過敏史', en: 'Allergies' },
  { key: 'pastHistory', zh: '過去病史', en: 'Past history' },
  { key: 'chiefComplaint', zh: '此次主述及情況', en: 'Chief complaint / presenting concern' },
];

function isZh(locale) {
  return locale === 'zh';
}

function factLabel(key, locale) {
  const fact = CASE_SHEET_FACTS.find(item => item.key === key);
  return fact?.[isZh(locale) ? 'zh' : 'en'] || key;
}

function factKeyForLabel(label) {
  const normalized = String(label || '').trim().toLowerCase();
  const fact = CASE_SHEET_FACTS.find(item =>
    item.zh === label || item.en.toLowerCase() === normalized
  );
  return fact?.key || null;
}

export function caseSheetCacheKey(scenario, locale) {
  return `${scenario?.id || 'unknown'}:${locale || 'zh'}`;
}

function scenarioCaseField(scenario, field, locale, getScenarioField) {
  if (typeof getScenarioField === 'function') {
    return getScenarioField(scenario, field, locale);
  }
  return scenario?.[field];
}

function cleanJsonText(raw) {
  return String(raw || '').replace(/```json|```/g, '').trim();
}

function normalizeList(value, fallback = []) {
  if (!Array.isArray(value)) return fallback;
  return value.map(item => String(item || '').trim()).filter(Boolean).slice(0, 8);
}

function normalizeTextList(value, fallback = [], limit = 8) {
  const generated = Array.isArray(value)
    ? value.map(item => String(item || '').trim()).filter(Boolean)
    : [];
  return (generated.length ? generated : fallback).slice(0, limit);
}

function normalizeKeyValueList(value, fallback = [], limit = 8) {
  const generated = Array.isArray(value)
    ? value.map(item => ({
        label: String(item?.label || '').trim(),
        value: String(item?.value || '').trim(),
      })).filter(item => item.label && item.value)
    : [];
  return (generated.length ? generated : fallback).slice(0, limit);
}

function genderLabel(gender, locale) {
  const zh = isZh(locale);
  switch (String(gender || '').toLowerCase()) {
    case 'female': return zh ? '女' : 'Female';
    case 'male': return zh ? '男' : 'Male';
    case 'nonbinary': return zh ? '非二元' : 'Nonbinary';
    default: return gender || (zh ? '模擬：未指定' : 'Simulated: Not specified');
  }
}

function hashString(text) {
  let hash = 0;
  for (let i = 0; i < text.length; i++) {
    hash = ((hash << 5) - hash) + text.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

function pickSimulated(scenario, key, options) {
  if (!options.length) return '';
  return options[hashString(`${scenario.id}:${key}`) % options.length];
}

function simulatedNumber(scenario, key, min, max) {
  return min + (hashString(`${scenario.id}:${key}`) % (max - min + 1));
}

function simulatedEncounterDate(locale) {
  try {
    return new Date().toLocaleDateString(isZh(locale) ? 'zh-TW' : 'en-US', { year: 'numeric', month: '2-digit', day: '2-digit' });
  } catch {
    return isZh(locale) ? '今日' : 'Today';
  }
}

function caseCodeFor(scenario) {
  const spec = String(scenario.specialty || 'case').toUpperCase().slice(0, 4);
  const cat = String(scenario.category || 'general').replace(/[^a-z0-9]+/gi, '-').toUpperCase().slice(0, 12);
  return `模擬/${spec}-${cat || 'GENERAL'}`;
}

function simulatedBodyMetrics(scenario) {
  const age = Number(scenario.age) || 35;
  const hash = hashString(`${scenario.id}:body`);
  const gender = String(scenario.gender || '').toLowerCase();
  let height;
  let weight;

  if (age < 1) {
    height = 52 + (hash % 12);
    weight = (3.2 + ((hash % 45) / 10)).toFixed(1);
  } else if (age < 13) {
    height = Math.round(82 + age * 6 + (hash % 8));
    weight = Math.round(10 + age * 3 + (hash % 9));
  } else if (age < 18) {
    height = Math.round((gender === 'female' ? 154 : 162) + (hash % 13));
    weight = Math.round((gender === 'female' ? 46 : 52) + (hash % 24));
  } else {
    height = Math.round((gender === 'female' ? 152 : 166) + (hash % 17));
    weight = Math.round((gender === 'female' ? 50 : 62) + (hash % 30));
  }

  if (scenario.category === 'eating') weight = Math.max(36, Math.round(weight * 0.72));
  if (['chronic_mgmt', 'diabetes', 'cardiac'].includes(scenario.category)) weight = Math.round(weight * 1.08);
  if (String(scenario.id).includes('weight')) weight = Math.round(weight * 1.18);

  return { height: `${height} cm`, weight: `${weight} kg` };
}

function simulatedAllergy(scenario, locale) {
  const zh = isZh(locale);
  const byCategory = zh ? {
    med_safety: ['模擬：Penicillin 類藥物過敏', '模擬：NSAIDs 使用後曾起疹'],
    peds_safety: ['模擬：食物過敏史待確認', '模擬：無已知藥物過敏'],
    peds_counsel: ['模擬：無已知藥物過敏', '模擬：季節性過敏'],
    respiratory: ['模擬：無已知藥物過敏', '模擬：季節性過敏'],
    gynecology: ['模擬：無已知藥物過敏', '模擬：NSAIDs 使用後胃部不適'],
  } : {
    med_safety: ['Simulated: Penicillin-class allergy', 'Simulated: Rash after NSAID use'],
    peds_safety: ['Simulated: Food allergy history to be confirmed', 'Simulated: No known medication allergies'],
    peds_counsel: ['Simulated: No known medication allergies', 'Simulated: Seasonal allergies'],
    respiratory: ['Simulated: No known medication allergies', 'Simulated: Seasonal allergies'],
    gynecology: ['Simulated: No known medication allergies', 'Simulated: Stomach upset after NSAID use'],
  };
  const options = byCategory[scenario.category] || (zh ? [
    '模擬：無已知藥物過敏',
    '模擬：Penicillin 類藥物過敏',
    '模擬：Sulfa 類藥物過敏',
    '模擬：過敏史待進一步確認',
  ] : [
    'Simulated: No known medication allergies',
    'Simulated: Penicillin-class allergy',
    'Simulated: Sulfa-class allergy',
    'Simulated: Allergy history to be confirmed',
  ]);
  return pickSimulated(scenario, 'allergy', options);
}

function simulatedPastHistory(scenario, locale) {
  if (!isZh(locale)) {
    const category = scenario.category;
    if (category === 'cardiac') return 'Simulated: Hypertension or cardiovascular risk history; details to be clarified';
    if (category === 'respiratory') return 'Simulated: Asthma/COPD or respiratory history; details depend on the scenario';
    if (category === 'stroke') return 'Simulated: Hypertension, cardiovascular risk factors, or neurologic history to clarify';
    if (category === 'renal') return 'Simulated: Chronic kidney disease history';
    if (category === 'liver') return 'Simulated: Liver disease or alcohol-related history';
    if (category === 'infectious') return 'Simulated: Infectious exposure and risk factors to clarify';
    if (category === 'chronic_mgmt') return 'Simulated: Chronic disease follow-up history, including medications and lifestyle issues';
    if (category === 'med_safety') return 'Simulated: Long-term medication history requiring medication reconciliation';
    if (category === 'postpartum' || category === 'perinatal') return 'Simulated: Recent pregnancy or childbirth-related history';
    if (['preg_loss', 'obstetric_er', 'prenatal', 'labor', 'fertility', 'contraception', 'gynecology', 'menopause'].includes(category)) return 'Simulated: OB/GYN history and medication use to clarify';
    if (['peds_chronic', 'peds_counsel', 'peds_acute', 'neonatal', 'development', 'adolescent', 'peds_safety', 'peds_pall'].includes(category)) return 'Simulated: Pediatric growth, vaccine, allergy, and family history to confirm';
    if (['substance', 'intox_er', 'overdose'].includes(category)) return 'Simulated: Substance or alcohol use-related history';
    if (['depression', 'anxiety', 'psychosis', 'bipolar', 'ptsd', 'eating', 'personality', 'crisis', 'geriatric', 'behavioral'].includes(category)) {
      return 'Simulated: Psychiatric history, medication history, stressors, and safety risks require further assessment';
    }
    if (['seizure', 'headache', 'movement', 'neuromuscular', 'cognitive', 'neuro_rehab', 'genetic', 'neurocritical'].includes(category)) return 'Simulated: Neurologic symptom course, medications, and family history to clarify';
    if (['family_mtg', 'bad_news', 'hospice', 'prognosis', 'advance_care', 'symptom_pall', 'spiritual'].includes(category)) return 'Simulated: Serious illness or end-of-life illness history; goals of care to clarify';
    return `Simulated: Past history relevant to this ${scenario.specialty || 'clinical'} scenario to clarify`;
  }
  const category = scenario.category;
  if (category === 'cardiac') return '模擬：高血壓或心血管疾病風險史，細節待詢問';
  if (category === 'respiratory') return '模擬：氣喘/COPD 或呼吸道疾病史，細節依情境確認';
  if (category === 'stroke') return '模擬：高血壓、心血管風險因子或神經學病史待詢問';
  if (category === 'renal') return '模擬：慢性腎臟病相關病史';
  if (category === 'liver') return '模擬：肝臟疾病或酒精使用相關病史';
  if (category === 'infectious') return '模擬：感染症風險因子與暴露史待確認';
  if (category === 'chronic_mgmt') return '模擬：慢性病追蹤史，含用藥與生活型態議題';
  if (category === 'med_safety') return '模擬：長期用藥史，需進一步核對藥物清單';
  if (category === 'postpartum' || category === 'perinatal') return '模擬：近期懷孕/生產相關病史';
  if (['preg_loss', 'obstetric_er', 'prenatal', 'labor', 'fertility', 'contraception', 'gynecology', 'menopause'].includes(category)) return '模擬：婦產科病史與用藥史待詢問';
  if (['peds_chronic', 'peds_counsel', 'peds_acute', 'neonatal', 'development', 'adolescent', 'peds_safety', 'peds_pall'].includes(category)) return '模擬：兒科成長、疫苗、過敏與家族史待確認';
  if (['substance', 'intox_er', 'overdose'].includes(category)) return '模擬：物質使用或酒精使用相關病史';
  if (['depression', 'anxiety', 'psychosis', 'bipolar', 'ptsd', 'eating', 'personality', 'crisis', 'geriatric', 'behavioral'].includes(category)) {
    return '模擬：精神科相關病史、用藥史、壓力事件與安全風險待進一步評估';
  }
  if (['seizure', 'headache', 'movement', 'neuromuscular', 'cognitive', 'neuro_rehab', 'genetic', 'neurocritical'].includes(category)) return '模擬：神經學症狀病程、用藥與家族史待確認';
  if (['family_mtg', 'bad_news', 'hospice', 'prognosis', 'advance_care', 'symptom_pall', 'spiritual'].includes(category)) return '模擬：重大疾病或末期病程相關病史，照護目標待釐清';
  return `模擬：與${scenario.specialty}情境相關之既往病史待詢問`;
}

function simulatedCareSetting(scenario, locale) {
  const zh = locale === 'zh';
  const specialty = scenario.specialty;
  if (!zh) {
    const labels = {
      emergency: 'Emergency department / acute care bay',
      internal: 'Internal medicine ward / clinic',
      surgery: 'Surgical ward / pre-op clinic',
      obgyn: 'OB/GYN unit or clinic',
      pediatrics: 'Pediatric clinic / ward',
      psychiatry: 'Psychiatry assessment setting',
      family: 'Primary care clinic',
      neurology: 'Neurology service',
      palliative: 'Palliative care consultation',
      critical: 'ICU / critical care unit',
    };
    return labels[specialty] || 'Clinical communication training setting';
  }
  const labels = {
    emergency: '模擬：急診診間/處置區',
    internal: '模擬：內科病房或門診',
    surgery: '模擬：外科病房/術前評估區',
    obgyn: '模擬：婦產科門診/產房/急診會診',
    pediatrics: '模擬：兒科門診/病房',
    psychiatry: '模擬：精神科評估場域',
    family: '模擬：家庭醫學/基層照護門診',
    neurology: '模擬：神經科門診/急診會診',
    palliative: '模擬：緩和醫療會談場域',
    critical: '模擬：加護病房/重症照護單位',
  };
  return labels[specialty] || '模擬：臨床溝通訓練場域';
}

function simulatedMedicationOrTreatmentStatus(scenario, locale) {
  const c = scenario.category;
  if (!isZh(locale)) {
    if (['cardiac', 'stroke', 'sepsis', 'respiratory', 'trauma', 'acute_abdomen', 'assault', 'pain', 'intox_er', 'overdose', 'obstetric_er', 'geriatric_er'].includes(c)) {
      return 'Acute assessment and initial management are underway; test results are limited to what the case provides';
    }
    if (['ventilator', 'organ_support', 'neurocritical', 'icu_delirium', 'icu_recovery'].includes(c)) {
      return 'Critical care support is ongoing; life-support details are revealed through the case';
    }
    if (['postop', 'preop', 'surg_onc', 'vascular', 'transplant', 'discharge', 'consent'].includes(c)) {
      return 'Procedure or surgical planning requires explanation or shared decision-making';
    }
    if (['depression', 'anxiety', 'psychosis', 'bipolar', 'ptsd', 'eating', 'personality', 'crisis', 'geriatric', 'behavioral'].includes(c)) {
      return 'Psychiatric risk assessment and treatment options are being discussed';
    }
    if (['hospice', 'prognosis', 'symptom_pall', 'advance_care', 'peds_pall', 'spiritual', 'family_mtg', 'bad_news'].includes(c)) {
      return 'Symptom relief, goals of care, and family support are being assessed';
    }
    if (['chronic_mgmt', 'med_safety', 'preventive', 'substance', 'caregiver', 'care_access'].includes(c)) {
      return 'Outpatient follow-up, medications, lifestyle, or preventive care are being discussed';
    }
    if (['peds_counsel', 'peds_chronic', 'development', 'adolescent', 'peds_safety', 'neonatal', 'peds_acute'].includes(c)) {
      return 'Pediatric assessment, caregiver education, and follow-up planning are underway';
    }
    if (['prenatal', 'labor', 'fertility', 'contraception', 'postpartum', 'gynecology', 'menopause', 'preg_loss'].includes(c)) {
      return 'OB/GYN assessment and shared decision-making or counseling are underway';
    }
    if (['seizure', 'headache', 'movement', 'neuromuscular', 'cognitive', 'diagnostic', 'neuro_rehab', 'genetic'].includes(c)) {
      return 'Neurologic assessment and follow-up or testing plan are being discussed';
    }
    return 'Current management and testing progress should be confirmed through the case';
  }
  if (['cardiac', 'stroke', 'sepsis', 'respiratory', 'trauma', 'acute_abdomen', 'assault', 'pain', 'intox_er', 'overdose', 'obstetric_er', 'geriatric_er'].includes(c)) {
    return '模擬：急性評估與初步處置中，檢查結果以情境提供內容為準';
  }
  if (['ventilator', 'organ_support', 'neurocritical', 'icu_delirium', 'icu_recovery'].includes(c)) {
    return '模擬：重症支持治療中，生命支持細節依情境逐步揭露';
  }
  if (['postop', 'preop', 'surg_onc', 'vascular', 'transplant', 'discharge', 'consent'].includes(c)) {
    return '模擬：手術/處置相關計畫待共同決策或說明';
  }
  if (['depression', 'anxiety', 'psychosis', 'bipolar', 'ptsd', 'eating', 'personality', 'crisis', 'geriatric', 'behavioral'].includes(c)) {
    return '模擬：精神科風險評估與治療選項討論中';
  }
  if (['hospice', 'prognosis', 'symptom_pall', 'advance_care', 'peds_pall', 'spiritual', 'family_mtg', 'bad_news'].includes(c)) {
    return '模擬：症狀緩解、照護目標與家屬支持評估中';
  }
  if (['chronic_mgmt', 'med_safety', 'preventive', 'substance', 'caregiver', 'care_access'].includes(c)) {
    return '模擬：門診追蹤與用藥/生活型態/預防照護討論中';
  }
  if (['peds_counsel', 'peds_chronic', 'development', 'adolescent', 'peds_safety', 'neonatal', 'peds_acute'].includes(c)) {
    return '模擬：兒科評估、照護者衛教與追蹤計畫討論中';
  }
  if (['prenatal', 'labor', 'fertility', 'contraception', 'postpartum', 'gynecology', 'menopause', 'preg_loss'].includes(c)) {
    return '模擬：婦產科評估與共同決策/衛教進行中';
  }
  if (['seizure', 'headache', 'movement', 'neuromuscular', 'cognitive', 'diagnostic', 'neuro_rehab', 'genetic'].includes(c)) {
    return '模擬：神經學評估與追蹤/檢查計畫討論中';
  }
  return '模擬：目前處置與檢查進度依情境逐步確認';
}

function simulatedVitals(scenario, locale) {
  const c = scenario.category;
  const s = scenario.specialty;
  const age = Number(scenario.age) || 45;
  const jitter = (key, min, max) => simulatedNumber(scenario, `vital:${key}`, min, max);
  if (!isZh(locale)) {
    const packEn = (bp, hr, rr, temp, spo2, extra) => ([
      { label: 'Blood pressure', value: `Simulated: ${bp} mmHg` },
      { label: 'Heart rate', value: `Simulated: ${hr} bpm` },
      { label: 'Respiratory rate', value: `Simulated: ${rr} /min` },
      { label: 'Temperature', value: `Simulated: ${temp} °C` },
      { label: 'SpO₂', value: `Simulated: ${spo2}` },
      { label: 'Pain / mental status', value: `Simulated: ${extra}` },
    ]);
    if (c === 'sepsis') return packEn(`${86 + jitter('sbp', 0, 10)}/${50 + jitter('dbp', 0, 8)}`, 112 + jitter('hr', 0, 16), 22 + jitter('rr', 0, 6), (38.3 + jitter('temp', 0, 7) / 10).toFixed(1), '93-95% on low-flow oxygen', 'tired, slower responses; close monitoring needed');
    if (c === 'cardiac') return packEn(`${132 + jitter('sbp', 0, 18)}/${78 + jitter('dbp', 0, 10)}`, 92 + jitter('hr', 0, 18), 16 + jitter('rr', 0, 4), '36.6-37.1', '97-99% on room air', 'chest tightness/pain 4-6/10, anxious');
    if (c === 'stroke' || c === 'neurocritical') return packEn(`${150 + jitter('sbp', 0, 22)}/${84 + jitter('dbp', 0, 12)}`, 78 + jitter('hr', 0, 14), 16 + jitter('rr', 0, 4), '36.5-37.2', '95-98% on room air', c === 'neurocritical' ? 'mental status and neurologic status need serial assessment' : 'neurologic symptoms need serial observation');
    if (c === 'respiratory' || c === 'ventilator') return packEn(`${122 + jitter('sbp', 0, 16)}/${70 + jitter('dbp', 0, 10)}`, 104 + jitter('hr', 0, 18), 22 + jitter('rr', 0, 8), '36.7-37.4', c === 'ventilator' ? 'monitored per ventilator settings' : '91-95%, oxygen need depends on case', 'increased work of breathing or limited speech');
    if (['trauma', 'surg_trauma', 'acute_abdomen', 'assault'].includes(c)) return packEn(`${118 + jitter('sbp', 0, 18)}/${68 + jitter('dbp', 0, 10)}`, 96 + jitter('hr', 0, 20), 18 + jitter('rr', 0, 4), '36.6-37.3', '96-99% on room air', 'pain 5-7/10; needs reassurance and safety assessment');
    if (['intox_er', 'overdose', 'substance'].includes(c)) return packEn(`${116 + jitter('sbp', 0, 18)}/${68 + jitter('dbp', 0, 10)}`, 96 + jitter('hr', 0, 22), 14 + jitter('rr', 0, 6), '36.4-37.1', '94-98%, monitored per case', 'mental status, judgment, and safety risk need assessment');
    if (['obstetric_er', 'preg_loss'].includes(c)) return packEn(`${108 + jitter('sbp', 0, 18)}/${62 + jitter('dbp', 0, 10)}`, 86 + jitter('hr', 0, 16), 16 + jitter('rr', 0, 4), '36.5-37.2', '97-99% on room air', 'abdominal pain/bleeding anxiety per case');
    if (s === 'psychiatry' || ['depression', 'anxiety', 'psychosis', 'bipolar', 'ptsd', 'eating', 'personality', 'crisis', 'behavioral', 'geriatric'].includes(c)) return packEn(`${108 + jitter('sbp', 0, 18)}/${64 + jitter('dbp', 0, 10)}`, 78 + jitter('hr', 0, 22), 14 + jitter('rr', 0, 4), '36.4-37.2', '97-99% on room air', 'alert; mood, thought content, and safety risk need assessment');
    if (s === 'pediatrics' || age < 18) return packEn(`${94 + jitter('sbp', 0, 18)}/${56 + jitter('dbp', 0, 10)}`, 92 + jitter('hr', 0, 28), 18 + jitter('rr', 0, 10), '36.6-37.5', '96-99% on room air', 'age-appropriate anxiety/pain presentation; caregiver present');
    if (s === 'critical' || ['organ_support', 'icu_delirium', 'icu_recovery'].includes(c)) return packEn(`${92 + jitter('sbp', 0, 22)}/${54 + jitter('dbp', 0, 12)}`, 94 + jitter('hr', 0, 24), 18 + jitter('rr', 0, 8), '36.7-38.0', 'monitored with oxygen or ventilatory support', 'unstable or uncertain recovery; family understanding needs confirmation');
    if (s === 'palliative') return packEn(`${98 + jitter('sbp', 0, 18)}/${58 + jitter('dbp', 0, 10)}`, 84 + jitter('hr', 0, 18), 18 + jitter('rr', 0, 6), '36.4-37.4', '92-97%, depending on disease state', 'symptom distress 4-7/10; comfort is a priority');
    if (s === 'neurology') return packEn(`${124 + jitter('sbp', 0, 18)}/${72 + jitter('dbp', 0, 10)}`, 72 + jitter('hr', 0, 16), 14 + jitter('rr', 0, 4), '36.4-37.2', '97-99% on room air', 'alert; neurologic symptoms require follow-up');
    return packEn(`${112 + jitter('sbp', 0, 22)}/${66 + jitter('dbp', 0, 12)}`, 72 + jitter('hr', 0, 20), 14 + jitter('rr', 0, 5), '36.4-37.2', '97-99% on room air', 'alert; emotional response depends on the case');
  }
  const pack = (bp, hr, rr, temp, spo2, extra) => ([
    { label: '血壓', value: `模擬：${bp} mmHg` },
    { label: '心率', value: `模擬：${hr} 次/分` },
    { label: '呼吸', value: `模擬：${rr} 次/分` },
    { label: '體溫', value: `模擬：${temp} °C` },
    { label: 'SpO₂', value: `模擬：${spo2}` },
    { label: '疼痛/意識', value: `模擬：${extra}` },
  ]);

  if (c === 'sepsis') return pack(`${86 + jitter('sbp', 0, 10)}/${50 + jitter('dbp', 0, 8)}`, 112 + jitter('hr', 0, 16), 22 + jitter('rr', 0, 6), (38.3 + jitter('temp', 0, 7) / 10).toFixed(1), '93–95%（低流量氧氣）', '疲倦、反應較慢，需密切觀察');
  if (c === 'cardiac') return pack(`${132 + jitter('sbp', 0, 18)}/${78 + jitter('dbp', 0, 10)}`, 92 + jitter('hr', 0, 18), 16 + jitter('rr', 0, 4), '36.6–37.1', '97–99%（室內空氣）', '胸悶/疼痛 4–6/10，焦慮');
  if (c === 'stroke' || c === 'neurocritical') return pack(`${150 + jitter('sbp', 0, 22)}/${84 + jitter('dbp', 0, 12)}`, 78 + jitter('hr', 0, 14), 16 + jitter('rr', 0, 4), '36.5–37.2', '95–98%（室內空氣）', c === 'neurocritical' ? '意識/神經學狀態需連續評估' : '神經學症狀需連續觀察');
  if (c === 'respiratory' || c === 'ventilator') return pack(`${122 + jitter('sbp', 0, 16)}/${70 + jitter('dbp', 0, 10)}`, 104 + jitter('hr', 0, 18), 22 + jitter('rr', 0, 8), '36.7–37.4', c === 'ventilator' ? '依呼吸器設定監測' : '91–95%（依情境可能需氧氣）', '呼吸費力或說話受限');
  if (['trauma', 'surg_trauma', 'acute_abdomen', 'assault'].includes(c)) return pack(`${118 + jitter('sbp', 0, 18)}/${68 + jitter('dbp', 0, 10)}`, 96 + jitter('hr', 0, 20), 18 + jitter('rr', 0, 4), '36.6–37.3', '96–99%（室內空氣）', '疼痛 5–7/10，需安撫與安全評估');
  if (['intox_er', 'overdose', 'substance'].includes(c)) return pack(`${116 + jitter('sbp', 0, 18)}/${68 + jitter('dbp', 0, 10)}`, 96 + jitter('hr', 0, 22), 14 + jitter('rr', 0, 6), '36.4–37.1', '94–98%（依情境監測）', '意識、判斷力與安全風險需評估');
  if (['obstetric_er', 'preg_loss'].includes(c)) return pack(`${108 + jitter('sbp', 0, 18)}/${62 + jitter('dbp', 0, 10)}`, 86 + jitter('hr', 0, 16), 16 + jitter('rr', 0, 4), '36.5–37.2', '97–99%（室內空氣）', '腹痛/出血焦慮依情境評估');
  if (['labor', 'postpartum', 'perinatal'].includes(c)) return pack(`${112 + jitter('sbp', 0, 16)}/${66 + jitter('dbp', 0, 10)}`, 88 + jitter('hr', 0, 18), 16 + jitter('rr', 0, 4), '36.5–37.4', '97–99%（室內空氣）', '疼痛、疲倦或情緒壓力依情境');
  if (['prenatal', 'fertility', 'contraception', 'gynecology', 'menopause'].includes(c)) return pack(`${108 + jitter('sbp', 0, 16)}/${64 + jitter('dbp', 0, 10)}`, 76 + jitter('hr', 0, 16), 14 + jitter('rr', 0, 4), '36.4–37.2', '98–99%（室內空氣）', '意識清楚，主要為疑慮與決策壓力');
  if (c === 'peds_acute') return pack(`${92 + jitter('sbp', 0, 14)}/${54 + jitter('dbp', 0, 8)}`, 130 + jitter('hr', 0, 24), 30 + jitter('rr', 0, 12), (38.1 + jitter('temp', 0, 8) / 10).toFixed(1), '96–99%（室內空氣）', '哭鬧或不安，家長焦慮明顯');
  if (c === 'neonatal') return pack(`${70 + jitter('sbp', 0, 12)}/${40 + jitter('dbp', 0, 8)}`, 128 + jitter('hr', 0, 24), 38 + jitter('rr', 0, 10), '36.6–37.3', '97–100%（室內空氣）', '新生兒狀態需搭配餵食/黃疸觀察');
  if (s === 'pediatrics' || age < 18) return pack(`${94 + jitter('sbp', 0, 18)}/${56 + jitter('dbp', 0, 10)}`, 92 + jitter('hr', 0, 28), 18 + jitter('rr', 0, 10), '36.6–37.5', '96–99%（室內空氣）', '依年齡呈現焦慮/疼痛/家長在旁');
  if (s === 'psychiatry' || ['depression', 'anxiety', 'psychosis', 'bipolar', 'ptsd', 'eating', 'personality', 'crisis', 'behavioral', 'geriatric'].includes(c)) return pack(`${108 + jitter('sbp', 0, 18)}/${64 + jitter('dbp', 0, 10)}`, 78 + jitter('hr', 0, 22), 14 + jitter('rr', 0, 4), '36.4–37.2', '97–99%（室內空氣）', '意識清楚；情緒/思考內容與安全風險需評估');
  if (s === 'critical' || ['organ_support', 'icu_delirium', 'icu_recovery'].includes(c)) return pack(`${92 + jitter('sbp', 0, 22)}/${54 + jitter('dbp', 0, 12)}`, 94 + jitter('hr', 0, 24), 18 + jitter('rr', 0, 8), '36.7–38.0', '依氧氣或呼吸器支持監測', '病情不穩定或恢復期不確定，家屬理解需確認');
  if (s === 'palliative') return pack(`${98 + jitter('sbp', 0, 18)}/${58 + jitter('dbp', 0, 10)}`, 84 + jitter('hr', 0, 18), 18 + jitter('rr', 0, 6), '36.4–37.4', '92–97%（依疾病狀態）', '症狀困擾 4–7/10，重視舒適度');
  if (s === 'neurology') return pack(`${124 + jitter('sbp', 0, 18)}/${72 + jitter('dbp', 0, 10)}`, 72 + jitter('hr', 0, 16), 14 + jitter('rr', 0, 4), '36.4–37.2', '97–99%（室內空氣）', '意識清楚，神經學症狀需追蹤');
  return pack(`${112 + jitter('sbp', 0, 22)}/${66 + jitter('dbp', 0, 12)}`, 72 + jitter('hr', 0, 20), 14 + jitter('rr', 0, 5), '36.4–37.2', '97–99%（室內空氣）', '意識清楚，情緒反應依情境');
}

function simulatedClinicalContext(scenario, locale, getScenarioField) {
  const zh = isZh(locale);
  const title = scenarioCaseField(scenario, 'title', locale, getScenarioField);
  const background = scenarioCaseField(scenario, 'background', locale, getScenarioField);
  const techniques = Array.isArray(scenario.techniques) ? scenario.techniques.join(zh ? '、' : ', ') : '';
  const items = zh ? [
    `場域：${simulatedCareSetting(scenario, locale)}`,
    `已知問題：${background || title}`,
    `檢查/處置進度：${simulatedMedicationOrTreatmentStatus(scenario, locale)}`,
  ] : [
    `Setting: ${simulatedCareSetting(scenario, locale)}`,
    `Known problem: ${background || title}`,
    `Workup / treatment status: ${simulatedMedicationOrTreatmentStatus(scenario, locale)}`,
  ];
  if (techniques) items.push(zh ? `建議溝通焦點：${techniques}` : `Communication focus: ${techniques}`);
  if (scenario.baselineArousal >= 75) items.push(zh ? '情緒狀態：模擬為高張力/高焦慮開場，需先降溫再進入資訊說明。' : 'Emotional state: high-tension or high-anxiety opening; de-escalate before giving information.');
  if (['family_mtg', 'bad_news', 'hospice', 'advance_care', 'prognosis', 'peds_pall'].includes(scenario.category)) {
    items.push(zh
      ? '家屬/決策脈絡：模擬有價值觀、預後理解或照護目標差異，需要確認病人偏好與代理決策者。'
      : 'Family / decision context: values, prognosis understanding, or goals of care may differ; confirm patient preferences and surrogate decision-maker.');
  }
  if (['consent', 'preop', 'transplant', 'contraception', 'genetic', 'vascular'].includes(scenario.category)) {
    items.push(zh
      ? '決策脈絡：模擬有風險/替代方案/價值偏好需要共同決策。'
      : 'Decision context: risks, alternatives, and patient values require shared decision-making.');
  }
  return items.slice(0, 6);
}

function simulatedSafetyFlags(scenario) {
  const c = scenario.category;
  const flags = ['模擬病例資料：不得視為真實病歷或臨床醫囑。'];
  if (['cardiac', 'stroke', 'sepsis', 'respiratory', 'overdose', 'intox_er', 'trauma', 'acute_abdomen', 'obstetric_er', 'geriatric_er', 'peds_acute'].includes(c)) {
    flags.push('急性情境需避免過度保證，應說明「正在排除危險狀況」與下一步。');
  }
  if (['crisis', 'depression', 'psychosis', 'bipolar', 'ptsd', 'substance', 'overdose', 'intox_er', 'eating', 'personality'].includes(c)) {
    flags.push('需主動評估自傷/他傷、決策能力、支持系統與立即安全。');
  }
  if (['bad_news', 'family_mtg', 'hospice', 'prognosis', 'advance_care', 'symptom_pall', 'peds_pall', 'spiritual'].includes(c)) {
    flags.push('重大訊息需先確認理解與資訊偏好，分段說明並留時間回應情緒。');
  }
  if (scenario.specialty === 'pediatrics' || Number(scenario.age) < 18) {
    flags.push('兒科情境需同時兼顧孩子發展階段、照顧者焦慮與同意/自主議題。');
  }
  if (['consent', 'preop', 'surg_onc', 'transplant', 'contraception', 'genetic', 'vascular'].includes(c)) {
    flags.push('共同決策情境需說明選項、風險、替代方案與病人價值觀。');
  }
  if (['assault', 'peds_safety', 'sensitive', 'adolescent'].includes(c)) {
    flags.push('敏感/安全情境需尊重隱私、避免責備，並依情境確認通報或保護需求。');
  }
  return flags.slice(0, 5);
}

function simulatedLearnerTask(scenario, locale) {
  const techniques = Array.isArray(scenario.techniques) ? scenario.techniques.join(isZh(locale) ? '、' : ', ') : '';
  if (locale !== 'zh') {
    return `Within ${scenario.duration || 15} minutes, open the encounter, identify the patient/family's main concern, respond to emotion, explain the next step, and avoid promising results or diagnoses not present in the scenario.${techniques ? ` Target skills: ${techniques}.` : ''}`;
  }
  return `請在 ${scenario.duration || 15} 分鐘內完成開場、釐清病人/家屬最擔心的問題、回應情緒、說明下一步；不可承諾情境未提供的檢查結果或診斷。${techniques ? `本情境目標技巧：${techniques}。` : ''}`;
}

function isMissingCaseValue(value) {
  const text = String(value || '').trim().toLowerCase();
  return !text || ['未提供', 'unknown', 'not provided', 'n/a', 'na'].includes(text);
}

function baseCaseFactsFor(scenario, locale, getScenarioField) {
  const zh = isZh(locale);
  const background = scenarioCaseField(scenario, 'background', locale, getScenarioField);
  const metrics = simulatedBodyMetrics(scenario);
  return [
    { label: factLabel('visitDate', locale), value: `${zh ? '模擬：' : 'Simulated: '}${simulatedEncounterDate(locale)}` },
    { label: factLabel('name', locale), value: scenario.patient || (zh ? '模擬：匿名病人' : 'Simulated: Unnamed patient') },
    { label: factLabel('age', locale), value: scenario.age != null ? (zh ? `${scenario.age}歲` : `${scenario.age} years`) : (zh ? '模擬：成人' : 'Simulated: Adult') },
    { label: factLabel('gender', locale), value: genderLabel(scenario.gender, locale) },
    { label: factLabel('religion', locale), value: `${zh ? '模擬：' : 'Simulated: '}${pickSimulated(scenario, 'religion', zh ? ['佛教', '道教', '基督教', '天主教', '無特定宗教信仰', '伊斯蘭教'] : ['Buddhist', 'Taoist', 'Christian', 'Catholic', 'No specific religious affiliation', 'Muslim'])}` },
    { label: factLabel('height', locale), value: `${zh ? '模擬：' : 'Simulated: '}${metrics.height}` },
    { label: factLabel('weight', locale), value: `${zh ? '模擬：' : 'Simulated: '}${metrics.weight}` },
    { label: factLabel('allergy', locale), value: simulatedAllergy(scenario, locale) },
    { label: factLabel('pastHistory', locale), value: simulatedPastHistory(scenario, locale) },
    { label: factLabel('chiefComplaint', locale), value: background || (zh ? '模擬：依本情境主訴建立' : 'Simulated: Built from the case presenting concern') },
  ];
}

function normalizeFacts(value, fallbackFacts) {
  const fallbackByKey = new Map(fallbackFacts.map(fact => [factKeyForLabel(fact.label) || fact.label, fact.value]));
  const generated = Array.isArray(value)
    ? value.map(fact => ({
        label: String(fact?.label || '').trim(),
        value: String(fact?.value || '').trim(),
      })).filter(fact => fact.label && fact.value)
    : [];

  const generatedByKey = new Map();
  const extras = [];
  for (const fact of generated) {
    const key = factKeyForLabel(fact.label);
    if (key) {
      generatedByKey.set(key, fact.value);
    } else {
      extras.push(fact);
    }
  }

  const requiredFacts = fallbackFacts.map(fact => {
    const key = factKeyForLabel(fact.label) || fact.label;
    const generatedValue = generatedByKey.get(key);
    return {
      label: fact.label,
      value: isMissingCaseValue(generatedValue)
        ? (fallbackByKey.get(key) || fact.value || '模擬：待確認')
        : generatedValue,
    };
  });
  return [...requiredFacts, ...extras].slice(0, 14);
}

export function fallbackCaseSheetFor(scenario, locale, getScenarioField) {
  const zh = isZh(locale);
  const title = scenarioCaseField(scenario, 'title', locale, getScenarioField);
  const background = scenarioCaseField(scenario, 'background', locale, getScenarioField);
  const sceneHeader = normalizeList(scenarioCaseField(scenario, 'sceneHeader', locale, getScenarioField));
  const situation = sceneHeader.length ? sceneHeader.join(zh ? '；' : '; ') : background;

  return {
    title: `${title} ${zh ? '病例單' : 'Case Sheet'}`,
    caseCode: caseCodeFor(scenario),
    source: 'Scenario brief + simulated clinical context',
    summary: background,
    facts: baseCaseFactsFor(scenario, locale, getScenarioField),
    vitals: simulatedVitals(scenario, locale),
    clinicalContext: simulatedClinicalContext(scenario, locale, getScenarioField),
    safetyFlags: simulatedSafetyFlags(scenario),
    learnerTask: simulatedLearnerTask(scenario, locale),
    chiefComplaint: background || (zh ? '模擬：依本情境主訴建立' : 'Simulated: Built from the case presenting concern'),
    currentSituation: situation || (zh ? '模擬：依本情境場景建立' : 'Simulated: Built from the current case scene'),
  };
}

function normalizeCaseSheet(value, fallback) {
  const sheet = value && typeof value === 'object' ? value : {};
  const facts = normalizeFacts(sheet.facts, fallback.facts);

  return {
    title: String(sheet.title || fallback.title).trim(),
    caseCode: String(sheet.caseCode || fallback.caseCode || '').trim(),
    source: String(sheet.source || fallback.source).trim(),
    summary: String(sheet.summary || fallback.summary).trim(),
    facts,
    vitals: normalizeKeyValueList(sheet.vitals, fallback.vitals, 8),
    clinicalContext: normalizeTextList(sheet.clinicalContext, fallback.clinicalContext, 8),
    safetyFlags: normalizeTextList(sheet.safetyFlags, fallback.safetyFlags, 6),
    learnerTask: String(sheet.learnerTask || fallback.learnerTask || '').trim(),
    chiefComplaint: String(sheet.chiefComplaint || sheet.chiefComplaintAndSituation || fallback.chiefComplaint || fallback.summary).trim(),
    currentSituation: String(sheet.currentSituation || sheet.observationCourse || fallback.currentSituation || '').trim(),
  };
}

export async function generateCaseSheet(scenario, locale, getScenarioField) {
  const fallback = fallbackCaseSheetFor(scenario, locale, getScenarioField);
  const zh = isZh(locale);
  const factLabels = CASE_SHEET_FACTS.map(item => item[zh ? 'zh' : 'en']);
  const vitalLabels = zh
    ? ['血壓', '心率', '呼吸', '體溫', 'SpO₂', '疼痛/意識']
    : ['Blood pressure', 'Heart rate', 'Respiratory rate', 'Temperature', 'SpO₂', 'Pain / mental status'];
  const simulatedPrefix = zh ? '模擬：' : 'Simulated:';
  const pendingText = zh ? '依情境逐步確認' : 'to be confirmed through the case';
  const system = `You create a fixed case sheet for a clinical communication training scenario.

The backend may inject approved RAG reference notes when available. Use those notes only to improve scenario framing and communication coaching.

Rules:
- Return ONLY JSON.
- Use scenario details and injected RAG notes first.
- If a required demographic, history, vital sign, or context field is missing, create a plausible simulated value for education and prefix that value with "${simulatedPrefix}".
- Keep simulated values realistic for the specific specialty/category. Emergency/ICU cases may be unstable; outpatient/preventive cases should usually be stable.
- Do not invent specific lab values, medication doses, imaging findings, procedures, or acute clinical events unless they are present in the scenario or RAG notes. Use statuses like "pending", "under review", or "${pendingText}" instead.
- Do not present simulated fields as real patient data.
- The facts array MUST include these labels in this exact order: ${factLabels.join(', ')}.
- The vitals array should include concise label/value pairs such as ${vitalLabels.join(', ')}.
- clinicalContext should be 3-6 learner-facing bullets: care setting, known problem, workup/treatment status, family/decision context, communication focus.
- safetyFlags should be 2-5 safety/communication cautions.
- The case sheet is generated once at scenario start and should remain stable during the encounter.
- Write in Traditional Chinese when locale is zh; otherwise write concise English.

Schema:
{
  "title": "short case sheet title",
  "caseCode": "teaching case code, e.g. 模擬/ER-CARDIAC",
  "source": "short source note",
  "summary": "2-3 sentence learner-facing case summary",
  "facts": [
    { "label": "${factLabels[0]}", "value": "..." },
    { "label": "${factLabels[1]}", "value": "..." },
    { "label": "${factLabels[2]}", "value": "..." },
    { "label": "${factLabels[3]}", "value": "..." },
    { "label": "${factLabels[4]}", "value": "..." },
    { "label": "${factLabels[5]}", "value": "..." },
    { "label": "${factLabels[6]}", "value": "..." },
    { "label": "${factLabels[7]}", "value": "..." },
    { "label": "${factLabels[8]}", "value": "..." },
    { "label": "${factLabels[9]}", "value": "..." }
  ],
  "vitals": [
    { "label": "${vitalLabels[0]}", "value": "${simulatedPrefix}..." },
    { "label": "${vitalLabels[1]}", "value": "${simulatedPrefix}..." },
    { "label": "${vitalLabels[2]}", "value": "${simulatedPrefix}..." },
    { "label": "${vitalLabels[3]}", "value": "${simulatedPrefix}..." },
    { "label": "${vitalLabels[4]}", "value": "${simulatedPrefix}..." },
    { "label": "${vitalLabels[5]}", "value": "${simulatedPrefix}..." }
  ],
  "clinicalContext": ["..."],
  "safetyFlags": ["..."],
  "learnerTask": "what the student should accomplish in this encounter",
  "chiefComplaint": "paragraph in the style of 此次入院主述及情況",
  "currentSituation": "paragraph describing the current room/unit situation and observable change"
}`;

  const prompt = {
    locale,
    scenario: {
      id: scenario.id,
      title: scenarioCaseField(scenario, 'title', locale, getScenarioField),
      patient: scenario.patient,
      age: scenario.age,
      gender: scenario.gender,
      specialty: scenario.specialty,
      category: scenario.category,
      difficulty: scenario.difficulty,
      duration: scenario.duration,
      background: scenarioCaseField(scenario, 'background', locale, getScenarioField),
      sceneHeader: scenarioCaseField(scenario, 'sceneHeader', locale, getScenarioField),
      techniques: scenario.techniques,
      baselineArousal: scenario.baselineArousal,
      personaExcerpt: String(scenario.persona || '').slice(0, 900),
    },
    deterministicFallback: fallback,
  };

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 1800,
      temperature: 0.2,
      system,
      messages: [{ role: 'user', content: JSON.stringify(prompt, null, 2) }],
      ragScenarioId: scenario.id,
      ragSpecialty: scenario.specialty,
      ragCategory: scenario.category,
      ragTechniques: scenario.techniques,
    }),
  });
  const data = await res.json();
  if (data.error) throw new Error(data.error.message || 'Case sheet generation failed');

  const raw = (data.content || []).map(c => c.text || '').join('').trim();
  const parsed = JSON.parse(cleanJsonText(raw));
  const sheet = normalizeCaseSheet(parsed, fallback);
  const citationTitles = (data.rag?.citations || []).map(c => c.title).filter(Boolean).slice(0, 3);
  if (citationTitles.length > 0) {
    sheet.source = `RAG: ${citationTitles.join(' · ')}`;
  }
  return sheet;
}
