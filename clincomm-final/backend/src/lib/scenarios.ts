export const SCENARIO_CATALOG_VERSION = '2026.04-production';
export const DEFAULT_SCENARIO_VERSION = SCENARIO_CATALOG_VERSION;
export const DEFAULT_RUBRIC_VERSION = 'clincomm-communication-rubric-v1';
export const DEFAULT_EVALUATION_VERSION = 'server-evaluator-v1';

export type RubricDefinition = {
  id: string;
  version: string;
  name: string;
  purpose: 'formative' | 'summative';
  dimensions: Array<{ key: 'empathy' | 'technique' | 'safety' | 'overall'; label: string; description: string }>;
  safetyCriticalCategories: string[];
};

export type ScenarioDefinition = {
  id: string;
  specialty: string;
  category: string;
  title: string;
  version: string;
  rubricVersion: string;
  rubricProfile: 'standard' | 'safety-critical' | 'family-meeting' | 'shared-decision';
};

type RawScenarioDefinition = Omit<ScenarioDefinition, 'version' | 'rubricVersion' | 'rubricProfile'>;

export const RUBRIC_REGISTRY: RubricDefinition[] = [
  {
    id: DEFAULT_RUBRIC_VERSION,
    version: DEFAULT_RUBRIC_VERSION,
    name: 'ClinComm communication formative rubric',
    purpose: 'formative',
    dimensions: [
      { key: 'empathy', label: 'Empathy', description: 'Responds to emotion, validates concerns, and avoids dismissive or stigmatizing language.' },
      { key: 'technique', label: 'Technique', description: 'Uses scenario-appropriate communication techniques such as open questions, reflection, teach-back, SPIKES, or shared decision-making.' },
      { key: 'safety', label: 'Safety', description: 'Recognizes urgent psychosocial/clinical communication risks and avoids unsafe reassurance or unsupported clinical claims.' },
      { key: 'overall', label: 'Overall', description: 'Integrates empathy, structure, clarity, and safety into a realistic encounter.' },
    ],
    safetyCriticalCategories: [
      'assault', 'crisis', 'overdose', 'peds_safety', 'bad_news', 'sepsis',
      'obstetric_er', 'preg_loss', 'advance_care', 'family_mtg', 'neurocritical',
      'organ_support', 'intox_er', 'surg_trauma', 'consent', 'sensitive',
    ],
  },
];

function rubricProfileFor(scenario: RawScenarioDefinition): ScenarioDefinition['rubricProfile'] {
  if (['family_mtg', 'bad_news', 'advance_care', 'hospice', 'prognosis', 'peds_pall'].includes(scenario.category)) return 'family-meeting';
  if (['consent', 'contraception', 'transplant', 'preop', 'vascular', 'genetic'].includes(scenario.category)) return 'shared-decision';
  if (RUBRIC_REGISTRY[0].safetyCriticalCategories.includes(scenario.category)) return 'safety-critical';
  return 'standard';
}

const RAW_SCENARIO_REGISTRY: RawScenarioDefinition[] = [
  { id: 'mdd-sarah', specialty: 'psychiatry', category: 'depression', title: 'Managing Major Depressive Episode' },
  { id: 'anxiety-james', specialty: 'psychiatry', category: 'anxiety', title: 'De-escalating Acute Anxiety Attack' },
  { id: 'psychosis-marcus', specialty: 'psychiatry', category: 'psychosis', title: 'First Episode Psychosis Assessment' },
  { id: 'substance-linda', specialty: 'psychiatry', category: 'substance', title: 'Motivational Interviewing for Alcohol Dependence' },
  { id: 'bipolar-devon', specialty: 'psychiatry', category: 'bipolar', title: 'Manic Episode on Inpatient Unit' },
  { id: 'ptsd-maria', specialty: 'psychiatry', category: 'ptsd', title: 'PTSD and Trauma-Informed Care' },
  { id: 'eating-hannah', specialty: 'psychiatry', category: 'eating', title: 'Adolescent with Restrictive Eating' },
  { id: 'personality-alex', specialty: 'psychiatry', category: 'personality', title: 'Borderline Crisis in Emergency Department' },
  { id: 'crisis-jordan', specialty: 'psychiatry', category: 'crisis', title: 'Suicide Risk Assessment in Walk-in' },
  { id: 'perinatal-emma', specialty: 'psychiatry', category: 'perinatal', title: 'Postpartum Depression Screening' },
  { id: 'geriatric-robert', specialty: 'psychiatry', category: 'geriatric', title: 'Agitation in Moderate Dementia' },
  { id: 'behavioral-kevin', specialty: 'psychiatry', category: 'behavioral', title: 'Gaming Disorder in Adolescent' },
  { id: 'er-chest-david', specialty: 'emergency', category: 'cardiac', title: 'Chest Pain in a Worried Young Adult' },
  { id: 'er-agit-ray', specialty: 'emergency', category: 'intox_er', title: 'De-escalating an Intoxicated Patient' },
  { id: 'er-peds-lily', specialty: 'emergency', category: 'trauma', title: 'Pediatric Trauma with Distraught Parent' },
  { id: 'er-family-kwan', specialty: 'emergency', category: 'bad_news', title: 'Breaking Bad News to a Family' },
  { id: 'er-stroke-rosa', specialty: 'emergency', category: 'stroke', title: 'Stroke Alert with Frightened Daughter' },
  { id: 'er-asthma-malik', specialty: 'emergency', category: 'respiratory', title: 'Severe Asthma with Anxious Parent' },
  { id: 'er-overdose-tyler', specialty: 'emergency', category: 'overdose', title: 'Opioid Overdose After Naloxone' },
  { id: 'er-assault-maya', specialty: 'emergency', category: 'assault', title: 'Trauma-informed Sexual Assault Care' },
  { id: 'er-sickle-jasmine', specialty: 'emergency', category: 'pain', title: 'Sickle Cell Pain Crisis and Bias Repair' },
  { id: 'er-pregnancy-ana', specialty: 'emergency', category: 'obstetric_er', title: 'First-trimester Bleeding and Pregnancy Loss' },
  { id: 'er-fall-evelyn', specialty: 'emergency', category: 'geriatric_er', title: 'Older Adult Fall and Disposition Conflict' },
  { id: 'er-sepsis-lin', specialty: 'emergency', category: 'sepsis', title: 'Possible Sepsis with Confused Parent' },
  { id: 'im-diabetes-omar', specialty: 'internal', category: 'chronic_mgmt', title: 'Diabetes Follow-up with Medication Ambivalence' },
  { id: 'im-heartfail-grace', specialty: 'internal', category: 'chronic_mgmt', title: 'New Heart Failure Diagnosis and Lifestyle Change' },
  { id: 'im-copd-nadia', specialty: 'internal', category: 'respiratory', title: 'COPD Exacerbation Discharge and Smoking Shame' },
  { id: 'im-anticoag-walter', specialty: 'internal', category: 'med_safety', title: 'Atrial Fibrillation Anticoagulation Decision' },
  { id: 'im-renal-mrschen', specialty: 'internal', category: 'renal', title: 'Advanced Kidney Disease and Dialysis Planning' },
  { id: 'im-liver-carlos', specialty: 'internal', category: 'liver', title: 'Alcohol-related Liver Disease and Prognosis' },
  { id: 'im-fever-aisha', specialty: 'internal', category: 'infectious', title: 'Fever of Unclear Source and Infection Precautions' },
  { id: 'im-anemia-mei', specialty: 'internal', category: 'diagnostic', title: 'Unexplained Anemia and Cancer Worry' },
  { id: 'im-polypharmacy-arthur', specialty: 'internal', category: 'med_safety', title: 'Medication Review After Falls and Confusion' },
  { id: 'im-hyponatremia-priya', specialty: 'internal', category: 'diagnostic', title: 'Low Sodium Admission and Confusing Lab Results' },
  { id: 'im-hiv-sam', specialty: 'internal', category: 'sensitive', title: 'New HIV Diagnosis and Confidentiality' },
  { id: 'im-weight-lena', specialty: 'internal', category: 'chronic_mgmt', title: 'Weight Stigma and Metabolic Syndrome Follow-up' },
  { id: 'surg-consent-miguel', specialty: 'surgery', category: 'consent', title: 'Informed Consent for Urgent Gallbladder Surgery' },
  { id: 'surg-complication-aisha', specialty: 'surgery', category: 'bad_news', title: 'Disclosure After a Post-operative Complication' },
  { id: 'surg-hernia-ethan', specialty: 'surgery', category: 'preop', title: 'Elective Hernia Repair and Watchful Waiting' },
  { id: 'surg-bowel-mrslee', specialty: 'surgery', category: 'acute_abdomen', title: 'Small Bowel Obstruction and Possible Emergency Surgery' },
  { id: 'surg-amputation-george', specialty: 'surgery', category: 'vascular', title: 'Diabetic Foot Infection and Possible Amputation' },
  { id: 'surg-breast-janet', specialty: 'surgery', category: 'surg_onc', title: 'Breast Cancer Surgery Choice and Body Image' },
  { id: 'surg-ostomy-fatima', specialty: 'surgery', category: 'postop', title: 'New Ostomy and Body Image Before Discharge' },
  { id: 'surg-trauma-ben', specialty: 'surgery', category: 'surg_trauma', title: 'Trauma Laparotomy and Capacity Under Shock' },
  { id: 'surg-pain-jack', specialty: 'surgery', category: 'pain', title: 'Post-operative Pain and Opioid Expectations' },
  { id: 'surg-transplant-ivy', specialty: 'surgery', category: 'transplant', title: 'Transplant Listing Decision and Disappointment' },
  { id: 'surg-thyroid-sophia', specialty: 'surgery', category: 'consent', title: 'Thyroid Surgery Consent and Voice Risk' },
  { id: 'surg-discharge-park', specialty: 'surgery', category: 'discharge', title: 'Drain Care Discharge with Overwhelmed Caregiver' },
  { id: 'obgyn-preeclampsia-nora', specialty: 'obgyn', category: 'consent', title: 'Unexpected Induction for Preeclampsia' },
  { id: 'obgyn-pelvic-exam-leah', specialty: 'obgyn', category: 'sensitive', title: 'Trauma-informed Pelvic Exam Conversation' },
  { id: 'obgyn-miscarriage-amy', specialty: 'obgyn', category: 'preg_loss', title: 'Early Pregnancy Loss Diagnosis and Grief' },
  { id: 'obgyn-ectopic-rachel', specialty: 'obgyn', category: 'obstetric_er', title: 'Ectopic Pregnancy and Urgent Treatment Decision' },
  { id: 'obgyn-gdm-lina', specialty: 'obgyn', category: 'prenatal', title: 'Gestational Diabetes Counseling and Shame' },
  { id: 'obgyn-vbac-serena', specialty: 'obgyn', category: 'labor', title: 'VBAC vs Repeat Cesarean Shared Decision' },
  { id: 'obgyn-fetal-emily', specialty: 'obgyn', category: 'prenatal', title: 'Fetal Anomaly Ultrasound Counseling' },
  { id: 'obgyn-infertility-priya', specialty: 'obgyn', category: 'fertility', title: 'Infertility Workup and Partner Tension' },
  { id: 'obgyn-contraception-taylor', specialty: 'obgyn', category: 'contraception', title: 'Contraception Counseling and Reproductive Coercion Concern' },
  { id: 'obgyn-pph-julia', specialty: 'obgyn', category: 'postpartum', title: 'Postpartum Hemorrhage Debrief and Birth Trauma' },
  { id: 'obgyn-endometriosis-maya', specialty: 'obgyn', category: 'gynecology', title: 'Endometriosis Pain and Medical Dismissal' },
  { id: 'obgyn-menopause-carol', specialty: 'obgyn', category: 'menopause', title: 'Menopause Symptoms and Hormone Therapy Concerns' },
  { id: 'peds-vaccine-mina', specialty: 'pediatrics', category: 'peds_counsel', title: 'Vaccine Hesitancy in a New Parent' },
  { id: 'peds-asthma-jayden', specialty: 'pediatrics', category: 'peds_counsel', title: 'Asthma Action Plan with Teen and Parent' },
  { id: 'peds-fever-noah', specialty: 'pediatrics', category: 'peds_acute', title: 'Fever in a Young Infant with Worried Parents' },
  { id: 'peds-jaundice-olivia', specialty: 'pediatrics', category: 'neonatal', title: 'Newborn Jaundice and Breastfeeding Guilt' },
  { id: 'peds-development-ava', specialty: 'pediatrics', category: 'development', title: 'Developmental Delay and Autism Concern' },
  { id: 'peds-adhd-mateo', specialty: 'pediatrics', category: 'development', title: 'ADHD Medication Concerns and School Pressure' },
  { id: 'peds-teen-confidential-zoe', specialty: 'pediatrics', category: 'adolescent', title: 'Teen Confidentiality and Vaping Disclosure' },
  { id: 'peds-weight-sam', specialty: 'pediatrics', category: 'peds_chronic', title: 'Weight Stigma and Family Lifestyle Conversation' },
  { id: 'peds-diabetes-tyler', specialty: 'pediatrics', category: 'peds_chronic', title: 'New Type 1 Diabetes Diagnosis Teaching' },
  { id: 'peds-safeguarding-ellie', specialty: 'pediatrics', category: 'peds_safety', title: 'Bruising Concern and Child Safety Conversation' },
  { id: 'peds-abdominal-nina', specialty: 'pediatrics', category: 'peds_chronic', title: 'Chronic Abdominal Pain and School Avoidance' },
  { id: 'peds-allergy-eli', specialty: 'pediatrics', category: 'peds_safety', title: 'Food Allergy Action Plan and Daycare Anxiety' },
  { id: 'fm-hypertension-rosa', specialty: 'family', category: 'chronic_mgmt', title: 'Hypertension Visit Under Work Stress' },
  { id: 'fm-sti-taylor', specialty: 'family', category: 'sensitive', title: 'Sensitive STI Result and Confidentiality' },
  { id: 'fm-backpain-eli', specialty: 'family', category: 'pain', title: 'Low Back Pain and Imaging Expectations' },
  { id: 'fm-colon-screening-linda', specialty: 'family', category: 'preventive', title: 'Positive FIT Result and Colonoscopy Fear' },
  { id: 'fm-vaccine-ruth', specialty: 'family', category: 'preventive', title: 'Adult Vaccine Hesitancy After Online Misinformation' },
  { id: 'fm-smoking-vanessa', specialty: 'family', category: 'substance', title: 'Smoking Cessation with Ambivalence and Stress' },
  { id: 'fm-dementia-driving-mrswu', specialty: 'family', category: 'caregiver', title: 'Memory Loss and Driving Safety Conflict' },
  { id: 'fm-depression-jorge', specialty: 'family', category: 'depression', title: 'Depression Presenting as Fatigue in Primary Care' },
  { id: 'fm-refugee-samir', specialty: 'family', category: 'care_access', title: 'New Refugee Visit with Interpreter and Trust Concerns' },
  { id: 'fm-alcohol-kevin', specialty: 'family', category: 'substance', title: 'Alcohol Use Screening with Defensive Patient' },
  { id: 'fm-caregiver-maria', specialty: 'family', category: 'caregiver', title: 'Caregiver Burnout in a Multigenerational Family' },
  { id: 'fm-transgender-alex', specialty: 'family', category: 'sensitive', title: 'Gender-affirming Care and Prior Medical Mistrust' },
  { id: 'neuro-ms-elena', specialty: 'neurology', category: 'bad_news', title: 'Possible Multiple Sclerosis and Diagnostic Uncertainty' },
  { id: 'neuro-stroke-nguyen', specialty: 'neurology', category: 'family_mtg', title: 'Post-stroke Aphasia with Frustrated Spouse' },
  { id: 'neuro-seizure-amira', specialty: 'neurology', category: 'seizure', title: 'First Seizure and Driving Restrictions' },
  { id: 'neuro-migraine-kai', specialty: 'neurology', category: 'headache', title: 'Chronic Migraine and MRI Expectations' },
  { id: 'neuro-parkinson-harold', specialty: 'neurology', category: 'movement', title: 'New Parkinson Disease Diagnosis with Spouse' },
  { id: 'neuro-als-teresa', specialty: 'neurology', category: 'neuromuscular', title: 'Possible ALS and Progressive Weakness' },
  { id: 'neuro-memory-lucy', specialty: 'neurology', category: 'cognitive', title: 'Mild Cognitive Impairment and Biomarker Testing' },
  { id: 'neuro-fnd-ryan', specialty: 'neurology', category: 'diagnostic', title: 'Functional Neurologic Disorder Explanation' },
  { id: 'neuro-tia-mrpatel', specialty: 'neurology', category: 'stroke', title: 'TIA Diagnosis and Stroke Prevention Plan' },
  { id: 'neuro-concussion-mia', specialty: 'neurology', category: 'neuro_rehab', title: 'Persistent Concussion Symptoms and Return to School' },
  { id: 'neuro-huntington-eric', specialty: 'neurology', category: 'genetic', title: 'Huntington Genetic Testing and Family Implications' },
  { id: 'neuro-myasthenia-nadia', specialty: 'neurology', category: 'neuromuscular', title: 'Myasthenia Gravis Diagnosis and Fluctuating Symptoms' },
  { id: 'pall-goals-harold', specialty: 'palliative', category: 'family_mtg', title: 'Goals of Care in Metastatic Cancer' },
  { id: 'pall-dnr-mei', specialty: 'palliative', category: 'bad_news', title: 'Family Conflict About DNR Status' },
  { id: 'pall-hospice-rosa', specialty: 'palliative', category: 'hospice', title: 'Introducing Hospice for Advanced Heart Failure' },
  { id: 'pall-pain-jamal', specialty: 'palliative', category: 'symptom_pall', title: 'Cancer Pain and Opioid Worries' },
  { id: 'pall-prognosis-elaine', specialty: 'palliative', category: 'prognosis', title: 'Responding to "How Long Do I Have?"' },
  { id: 'pall-advance-minh', specialty: 'palliative', category: 'advance_care', title: 'Advance Care Planning for Dialysis Decisions' },
  { id: 'pall-delirium-alice', specialty: 'palliative', category: 'symptom_pall', title: 'Terminal Delirium and Distressed Spouse' },
  { id: 'pall-dyspnea-frank', specialty: 'palliative', category: 'symptom_pall', title: 'Breathlessness in End-stage COPD with Family Fear' },
  { id: 'pall-spiritual-benjamin', specialty: 'palliative', category: 'spiritual', title: 'Spiritual Distress and Meaning at End of Life' },
  { id: 'pall-caregiver-nora', specialty: 'palliative', category: 'caregiver', title: 'Home Hospice Caregiver Burnout' },
  { id: 'pall-peds-oliver', specialty: 'palliative', category: 'peds_pall', title: 'Pediatric Palliative Goals with Parents' },
  { id: 'pall-feeding-mrsali', specialty: 'palliative', category: 'family_mtg', title: 'Artificial Nutrition Conflict in Advanced Illness' },
  { id: 'icu-family-antonio', specialty: 'critical', category: 'family_mtg', title: 'ICU Family Meeting with Uncertain Prognosis' },
  { id: 'icu-withdrawal-sam', specialty: 'critical', category: 'bad_news', title: 'Transitioning to Comfort-focused ICU Care' },
  { id: 'icu-sepsis-marisol', specialty: 'critical', category: 'sepsis', title: 'Septic Shock Update with Uncertain Trajectory' },
  { id: 'icu-vent-trach-lee', specialty: 'critical', category: 'ventilator', title: 'Prolonged Ventilation and Tracheostomy Decision' },
  { id: 'icu-delirium-joan', specialty: 'critical', category: 'icu_delirium', title: 'ICU Delirium and Family Fear' },
  { id: 'icu-brain-death-ravi', specialty: 'critical', category: 'neurocritical', title: 'Brain Death Explanation with a Beating Heart' },
  { id: 'icu-ecmo-tanya', specialty: 'critical', category: 'organ_support', title: 'When ECMO Is Not an Option' },
  { id: 'icu-crrt-mrchen', specialty: 'critical', category: 'organ_support', title: 'CRRT and Multi-organ Failure Goals' },
  { id: 'icu-time-trial-maria', specialty: 'critical', category: 'advance_care', title: 'Time-limited Trial of Life Support' },
  { id: 'icu-recovery-grace', specialty: 'critical', category: 'icu_recovery', title: 'Post-ICU Recovery Expectations and Fear' },
  { id: 'icu-updates-ibrahim', specialty: 'critical', category: 'family_mtg', title: 'Setting an ICU Family Update Plan' },
  { id: 'icu-consent-darius', specialty: 'critical', category: 'consent', title: 'Urgent Procedure Consent Under Pressure' },
];

export const SCENARIO_REGISTRY: ScenarioDefinition[] = RAW_SCENARIO_REGISTRY.map((scenario) => ({
  ...scenario,
  version: DEFAULT_SCENARIO_VERSION,
  rubricVersion: DEFAULT_RUBRIC_VERSION,
  rubricProfile: rubricProfileFor(scenario),
}));

export const SCENARIO_BY_ID = new Map(SCENARIO_REGISTRY.map((scenario) => [scenario.id, scenario]));

export function getScenarioDefinition(id: string): ScenarioDefinition | undefined {
  return SCENARIO_BY_ID.get(id);
}

export function getRubricDefinition(version = DEFAULT_RUBRIC_VERSION): RubricDefinition | undefined {
  return RUBRIC_REGISTRY.find((rubric) => rubric.version === version || rubric.id === version);
}

export function scenarioSnapshotFor(id: string): Pick<ScenarioDefinition, 'id' | 'version' | 'rubricVersion' | 'rubricProfile'> | undefined {
  const scenario = getScenarioDefinition(id);
  return scenario ? {
    id: scenario.id,
    version: scenario.version,
    rubricVersion: scenario.rubricVersion,
    rubricProfile: scenario.rubricProfile,
  } : undefined;
}

export function scenarioVersionSnapshot(ids: string[]): Record<string, { scenarioVersion: string; rubricVersion: string; rubricProfile: ScenarioDefinition['rubricProfile'] }> {
  return Object.fromEntries(ids.map((id) => {
    const scenario = getScenarioDefinition(id);
    return [id, {
      scenarioVersion: scenario?.version || DEFAULT_SCENARIO_VERSION,
      rubricVersion: scenario?.rubricVersion || DEFAULT_RUBRIC_VERSION,
      rubricProfile: scenario?.rubricProfile || 'standard',
    }];
  }));
}

export function validateScenarioIds(ids: string[]): { ids: string[]; unknown: string[]; duplicate: string[]; scenarios: ScenarioDefinition[] } {
  const seen = new Set<string>();
  const duplicate = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) duplicate.add(id);
    seen.add(id);
  }
  const uniqueIds = [...seen];
  const scenarios = uniqueIds.map((id) => SCENARIO_BY_ID.get(id)).filter(Boolean) as ScenarioDefinition[];
  return {
    ids: uniqueIds,
    unknown: uniqueIds.filter((id) => !SCENARIO_BY_ID.has(id)),
    duplicate: [...duplicate],
    scenarios,
  };
}
