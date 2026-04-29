// ─────────────────────────────────────────────────────────────
// Seed: populates the "demo" institution so the educator console has
// rich real data on first load. This is what makes the booth demo feel
// like a mature product rather than an empty prototype.
//
// Isolation guarantees (important once real schools share the DB):
//   - Only touches the institution with shortCode='demo'. Other
//     institutions (real schools) are never read or written.
//   - Refuses to run in production unless ALLOW_PRODUCTION_SEED=1.
//   - Idempotent: re-running wipes *only* the demo institution's rows
//     and rebuilds them, using scoped deletes (not global deleteMany).
//
// Creates (inside the demo institution):
//   - 1 admin, 2 educators
//   - 2 cohorts (M3 Spring, M4 Spring) × ~30 students each
//   - 3–8 completed sessions per student with realistic score distributions
//   - 3 published assignments with varying completion rates
//
// Run: npm run db:seed
// ─────────────────────────────────────────────────────────────

import { PrismaClient, Role } from '@prisma/client';
import argon2 from 'argon2';
import { encryptField } from '../src/lib/crypto.js';

const prisma = new PrismaClient();

// Scenarios mirror the frontend jsx library
const SCENARIOS = [
  { id: 'mdd-sarah',       title: 'Sarah · Major depressive disorder',   category: 'depression', difficulty: 2 },
  { id: 'anxiety-james',   title: 'James · ER panic attack',             category: 'anxiety',    difficulty: 2 },
  { id: 'psychosis-marcus',title: 'Marcus · First-episode psychosis',    category: 'psychosis',  difficulty: 4 },
  { id: 'substance-linda', title: 'Linda · Alcohol use disorder',        category: 'substance',  difficulty: 3 },
  { id: 'bipolar-devon',   title: 'Devon · Manic episode',               category: 'bipolar',    difficulty: 4 },
  { id: 'ptsd-maria',      title: 'Maria · Combat-related PTSD',         category: 'ptsd',       difficulty: 3 },
  { id: 'eating-hannah',   title: 'Hannah · Anorexia nervosa',           category: 'eating',     difficulty: 3 },
  { id: 'personality-alex',title: 'Alex · Borderline personality',       category: 'personality',difficulty: 4 },
  { id: 'crisis-jordan',   title: 'Jordan · Suicide risk assessment',    category: 'crisis',     difficulty: 5 },
  { id: 'perinatal-emma',  title: 'Emma · Postpartum depression',        category: 'perinatal',  difficulty: 3 },
  { id: 'geriatric-robert',title: 'Robert · Dementia with agitation',    category: 'geriatric',  difficulty: 3 },
  { id: 'behavioral-kevin',title: 'Kevin · Gaming addiction',            category: 'behavioral', difficulty: 2 },
  // Emergency medicine
  { id: 'er-chest-david',  title: 'David - Chest pain in a worried young adult', category: 'cardiac',  difficulty: 3 },
  { id: 'er-agit-ray',     title: 'Ray - De-escalating an intoxicated patient',  category: 'intox_er', difficulty: 4 },
  { id: 'er-peds-lily',    title: 'Lily - Pediatric trauma with distraught parent', category: 'trauma', difficulty: 4 },
  { id: 'er-family-kwan',  title: 'Mrs. Kwan - Breaking bad news to a family',   category: 'bad_news', difficulty: 5 },
  { id: 'er-stroke-rosa',  title: 'Rosa - Stroke alert with frightened daughter', category: 'stroke', difficulty: 4 },
  { id: 'er-asthma-malik', title: 'Malik - Severe asthma with anxious parent', category: 'respiratory', difficulty: 3 },
  { id: 'er-overdose-tyler', title: 'Tyler - Opioid overdose after naloxone', category: 'overdose', difficulty: 4 },
  { id: 'er-assault-maya', title: 'Maya - Trauma-informed sexual assault care', category: 'assault', difficulty: 5 },
  { id: 'er-sickle-jasmine', title: 'Jasmine - Sickle cell pain crisis and bias repair', category: 'pain', difficulty: 4 },
  { id: 'er-pregnancy-ana', title: 'Ana - First-trimester bleeding and pregnancy loss', category: 'obstetric_er', difficulty: 3 },
  { id: 'er-fall-evelyn', title: 'Evelyn - Older adult fall and disposition conflict', category: 'geriatric_er', difficulty: 3 },
  { id: 'er-sepsis-lin', title: 'Mr. Lin - Possible sepsis with confused parent', category: 'sepsis', difficulty: 4 },
  // Internal medicine
  { id: 'im-diabetes-omar', title: 'Omar - Diabetes medication ambivalence', category: 'chronic_mgmt', difficulty: 2 },
  { id: 'im-heartfail-grace', title: 'Grace - New heart failure diagnosis', category: 'chronic_mgmt', difficulty: 3 },
  { id: 'im-copd-nadia', title: 'Nadia - COPD discharge and smoking shame', category: 'respiratory', difficulty: 3 },
  { id: 'im-anticoag-walter', title: 'Walter - Anticoagulation decision', category: 'med_safety', difficulty: 3 },
  { id: 'im-renal-mrschen', title: 'Mrs. Chen - Kidney disease dialysis planning', category: 'renal', difficulty: 4 },
  { id: 'im-liver-carlos', title: 'Carlos - Alcohol-related liver disease prognosis', category: 'liver', difficulty: 4 },
  { id: 'im-fever-aisha', title: 'Aisha - Fever of unclear source and isolation', category: 'infectious', difficulty: 3 },
  { id: 'im-anemia-mei', title: 'Mei - Unexplained anemia and cancer worry', category: 'diagnostic', difficulty: 3 },
  { id: 'im-polypharmacy-arthur', title: 'Arthur - Medication review after falls', category: 'med_safety', difficulty: 3 },
  { id: 'im-hyponatremia-priya', title: 'Priya - Low sodium admission', category: 'diagnostic', difficulty: 2 },
  { id: 'im-hiv-sam', title: 'Sam - New HIV diagnosis and confidentiality', category: 'sensitive', difficulty: 4 },
  { id: 'im-weight-lena', title: 'Lena - Weight stigma and metabolic syndrome', category: 'chronic_mgmt', difficulty: 3 },
  // Surgery
  { id: 'surg-consent-miguel', title: 'Miguel - Urgent gallbladder surgery consent', category: 'consent', difficulty: 3 },
  { id: 'surg-complication-aisha', title: 'Aisha - Post-operative complication disclosure', category: 'bad_news', difficulty: 4 },
  { id: 'surg-hernia-ethan', title: 'Ethan - Elective hernia repair decision', category: 'preop', difficulty: 2 },
  { id: 'surg-bowel-mrslee', title: 'Mrs. Lee - Small bowel obstruction surgery decision', category: 'acute_abdomen', difficulty: 4 },
  { id: 'surg-amputation-george', title: 'George - Possible amputation for diabetic foot infection', category: 'vascular', difficulty: 5 },
  { id: 'surg-breast-janet', title: 'Janet - Breast cancer surgery choice', category: 'surg_onc', difficulty: 3 },
  { id: 'surg-ostomy-fatima', title: 'Fatima - New ostomy and body image', category: 'postop', difficulty: 3 },
  { id: 'surg-trauma-ben', title: 'Ben - Trauma laparotomy and decision capacity', category: 'surg_trauma', difficulty: 5 },
  { id: 'surg-pain-jack', title: 'Jack - Post-operative pain and opioid expectations', category: 'pain', difficulty: 3 },
  { id: 'surg-transplant-ivy', title: 'Ivy - Transplant listing decision and disappointment', category: 'transplant', difficulty: 5 },
  { id: 'surg-thyroid-sophia', title: 'Sophia - Thyroid surgery consent and voice risk', category: 'consent', difficulty: 3 },
  { id: 'surg-discharge-park', title: 'Mr. Park - Drain care discharge teaching', category: 'discharge', difficulty: 2 },
  // OB/Gyn
  { id: 'obgyn-preeclampsia-nora', title: 'Nora - Unexpected induction for preeclampsia', category: 'consent', difficulty: 3 },
  { id: 'obgyn-pelvic-exam-leah', title: 'Leah - Trauma-informed pelvic exam', category: 'sensitive', difficulty: 4 },
  { id: 'obgyn-miscarriage-amy', title: 'Amy - Early pregnancy loss diagnosis', category: 'preg_loss', difficulty: 4 },
  { id: 'obgyn-ectopic-rachel', title: 'Rachel - Ectopic pregnancy treatment decision', category: 'obstetric_er', difficulty: 5 },
  { id: 'obgyn-gdm-lina', title: 'Lina - Gestational diabetes counseling', category: 'prenatal', difficulty: 3 },
  { id: 'obgyn-vbac-serena', title: 'Serena - VBAC vs repeat cesarean decision', category: 'labor', difficulty: 3 },
  { id: 'obgyn-fetal-emily', title: 'Emily - Fetal anomaly ultrasound counseling', category: 'prenatal', difficulty: 5 },
  { id: 'obgyn-infertility-priya', title: 'Priya - Infertility workup and partner tension', category: 'fertility', difficulty: 3 },
  { id: 'obgyn-contraception-taylor', title: 'Taylor - Contraception and reproductive coercion concern', category: 'contraception', difficulty: 4 },
  { id: 'obgyn-pph-julia', title: 'Julia - Postpartum hemorrhage debrief', category: 'postpartum', difficulty: 3 },
  { id: 'obgyn-endometriosis-maya', title: 'Maya - Endometriosis pain and dismissal', category: 'gynecology', difficulty: 3 },
  { id: 'obgyn-menopause-carol', title: 'Carol - Menopause symptoms and hormone therapy concerns', category: 'menopause', difficulty: 2 },
  // Pediatrics
  { id: 'peds-vaccine-mina', title: 'Mina - Vaccine hesitancy', category: 'peds_counsel', difficulty: 2 },
  { id: 'peds-asthma-jayden', title: 'Jayden - Asthma action plan', category: 'peds_counsel', difficulty: 3 },
  { id: 'peds-fever-noah', title: 'Noah - Fever in a young infant', category: 'peds_acute', difficulty: 3 },
  { id: 'peds-jaundice-olivia', title: 'Olivia - Newborn jaundice and breastfeeding guilt', category: 'neonatal', difficulty: 2 },
  { id: 'peds-development-ava', title: 'Ava - Developmental delay and autism concern', category: 'development', difficulty: 3 },
  { id: 'peds-adhd-mateo', title: 'Mateo - ADHD medication concerns', category: 'development', difficulty: 3 },
  { id: 'peds-teen-confidential-zoe', title: 'Zoe - Teen confidentiality and vaping disclosure', category: 'adolescent', difficulty: 3 },
  { id: 'peds-weight-sam', title: 'Sam - Weight stigma and family lifestyle', category: 'peds_chronic', difficulty: 3 },
  { id: 'peds-diabetes-tyler', title: 'Tyler - New type 1 diabetes teaching', category: 'peds_chronic', difficulty: 4 },
  { id: 'peds-safeguarding-ellie', title: 'Ellie - Bruising concern and child safety', category: 'peds_safety', difficulty: 5 },
  { id: 'peds-abdominal-nina', title: 'Nina - Chronic abdominal pain and school avoidance', category: 'peds_chronic', difficulty: 3 },
  { id: 'peds-allergy-eli', title: 'Eli - Food allergy action plan', category: 'peds_safety', difficulty: 2 },
  // Family medicine
  { id: 'fm-hypertension-rosa', title: 'Rosa - Hypertension under work stress', category: 'chronic_mgmt', difficulty: 2 },
  { id: 'fm-sti-taylor', title: 'Taylor - STI result and confidentiality', category: 'sensitive', difficulty: 3 },
  { id: 'fm-backpain-eli', title: 'Eli - Low back pain and imaging expectations', category: 'pain', difficulty: 2 },
  { id: 'fm-colon-screening-linda', title: 'Linda - Positive FIT and colonoscopy fear', category: 'preventive', difficulty: 3 },
  { id: 'fm-vaccine-ruth', title: 'Ruth - Adult vaccine hesitancy', category: 'preventive', difficulty: 2 },
  { id: 'fm-smoking-vanessa', title: 'Vanessa - Smoking cessation ambivalence', category: 'substance', difficulty: 3 },
  { id: 'fm-dementia-driving-mrswu', title: 'Mrs. Wu - Memory loss and driving safety', category: 'caregiver', difficulty: 4 },
  { id: 'fm-depression-jorge', title: 'Jorge - Depression presenting as fatigue', category: 'depression', difficulty: 3 },
  { id: 'fm-refugee-samir', title: 'Samir - Refugee intake with interpreter', category: 'care_access', difficulty: 4 },
  { id: 'fm-alcohol-kevin', title: 'Kevin - Alcohol screening with defensiveness', category: 'substance', difficulty: 3 },
  { id: 'fm-caregiver-maria', title: 'Maria - Caregiver burnout', category: 'caregiver', difficulty: 3 },
  { id: 'fm-transgender-alex', title: 'Alex - Gender-affirming care and medical mistrust', category: 'sensitive', difficulty: 4 },
  // Neurology
  { id: 'neuro-ms-elena', title: 'Elena - Possible MS and uncertainty', category: 'bad_news', difficulty: 4 },
  { id: 'neuro-stroke-nguyen', title: 'Mr. Nguyen - Post-stroke aphasia', category: 'family_mtg', difficulty: 3 },
  { id: 'neuro-seizure-amira', title: 'Amira - First seizure and driving restrictions', category: 'seizure', difficulty: 3 },
  { id: 'neuro-migraine-kai', title: 'Kai - Chronic migraine and MRI expectations', category: 'headache', difficulty: 2 },
  { id: 'neuro-parkinson-harold', title: 'Harold - New Parkinson diagnosis', category: 'movement', difficulty: 3 },
  { id: 'neuro-als-teresa', title: 'Teresa - Possible ALS and progressive weakness', category: 'neuromuscular', difficulty: 5 },
  { id: 'neuro-memory-lucy', title: 'Lucy - Mild cognitive impairment biomarker decision', category: 'cognitive', difficulty: 3 },
  { id: 'neuro-fnd-ryan', title: 'Ryan - Functional neurologic disorder explanation', category: 'diagnostic', difficulty: 4 },
  { id: 'neuro-tia-mrpatel', title: 'Mr. Patel - TIA and stroke prevention plan', category: 'stroke', difficulty: 3 },
  { id: 'neuro-concussion-mia', title: 'Mia - Persistent concussion and return to school', category: 'neuro_rehab', difficulty: 3 },
  { id: 'neuro-huntington-eric', title: 'Eric - Huntington predictive genetic testing', category: 'genetic', difficulty: 5 },
  { id: 'neuro-myasthenia-nadia', title: 'Nadia - Myasthenia diagnosis and fluctuating symptoms', category: 'neuromuscular', difficulty: 3 },
  // Palliative care
  { id: 'pall-goals-harold', title: 'Harold - Goals of care in metastatic cancer', category: 'family_mtg', difficulty: 4 },
  { id: 'pall-dnr-mei', title: 'Mei Chen - Family conflict about DNR', category: 'bad_news', difficulty: 4 },
  { id: 'pall-hospice-rosa', title: 'Rosa - Hospice for advanced heart failure', category: 'hospice', difficulty: 3 },
  { id: 'pall-pain-jamal', title: 'Jamal - Cancer pain and opioid worries', category: 'symptom_pall', difficulty: 3 },
  { id: 'pall-prognosis-elaine', title: 'Elaine - How long do I have prognosis conversation', category: 'prognosis', difficulty: 4 },
  { id: 'pall-advance-minh', title: 'Minh - Advance care planning for dialysis decisions', category: 'advance_care', difficulty: 3 },
  { id: 'pall-delirium-alice', title: 'Alice - Terminal delirium and distressed spouse', category: 'symptom_pall', difficulty: 4 },
  { id: 'pall-dyspnea-frank', title: 'Frank - Breathlessness in end-stage COPD', category: 'symptom_pall', difficulty: 3 },
  { id: 'pall-spiritual-benjamin', title: 'Benjamin - Spiritual distress at end of life', category: 'spiritual', difficulty: 4 },
  { id: 'pall-caregiver-nora', title: 'Nora - Home hospice caregiver burnout', category: 'caregiver', difficulty: 3 },
  { id: 'pall-peds-oliver', title: 'Oliver - Pediatric palliative goals with parents', category: 'peds_pall', difficulty: 5 },
  { id: 'pall-feeding-mrsali', title: 'Mrs. Ali - Artificial nutrition conflict', category: 'family_mtg', difficulty: 4 },
  // Critical care
  { id: 'icu-family-antonio', title: 'Antonio - ICU family meeting', category: 'family_mtg', difficulty: 4 },
  { id: 'icu-withdrawal-sam', title: 'Samir - Transition to comfort-focused ICU care', category: 'bad_news', difficulty: 5 },
  { id: 'icu-sepsis-marisol', title: 'Marisol - Septic shock update with uncertainty', category: 'sepsis', difficulty: 3 },
  { id: 'icu-vent-trach-lee', title: 'Mr. Lee - Prolonged ventilation and tracheostomy', category: 'ventilator', difficulty: 4 },
  { id: 'icu-delirium-joan', title: 'Joan - ICU delirium and family fear', category: 'icu_delirium', difficulty: 3 },
  { id: 'icu-brain-death-ravi', title: 'Ravi - Brain death explanation with beating heart', category: 'neurocritical', difficulty: 5 },
  { id: 'icu-ecmo-tanya', title: 'Tanya - ECMO is not an option', category: 'organ_support', difficulty: 4 },
  { id: 'icu-crrt-mrchen', title: 'Mr. Chen - CRRT and multi-organ failure goals', category: 'organ_support', difficulty: 4 },
  { id: 'icu-time-trial-maria', title: 'Maria - Time-limited trial of life support', category: 'advance_care', difficulty: 4 },
  { id: 'icu-recovery-grace', title: 'Grace - Post-ICU recovery expectations', category: 'icu_recovery', difficulty: 3 },
  { id: 'icu-updates-ibrahim', title: 'Ibrahim - ICU family update plan', category: 'family_mtg', difficulty: 2 },
  { id: 'icu-consent-darius', title: 'Darius - Urgent procedure consent under pressure', category: 'consent', difficulty: 3 },
];

// Canonical transcript per scenario. Each session of a given scenario uses
// this transcript (trimmed to the session's generated messageCount) so that
// when an evaluator opens a historical session they see a realistic
// clinician-patient dialogue with arousal progression, not a blank page.
// Arousal is 0-100 (used by frontend to draw the patient's state timeline).
type Turn = { role: 'user' | 'patient'; text: string; arousal?: number };
const TRANSCRIPTS: Record<string, Turn[]> = {
  'mdd-sarah': [
    { role: 'user',    text: 'Hi Sarah, I\'m the doctor on today. Thanks for coming in. What\'s been going on for you?' },
    { role: 'patient', text: 'I don\'t really know where to start. My family keeps telling me I should talk to someone. I just feel... heavy.', arousal: 35 },
    { role: 'user',    text: 'That word "heavy" — can you tell me more about what that feels like?' },
    { role: 'patient', text: 'Like I\'m moving through water. Getting out of bed takes an hour. I used to run three times a week. I haven\'t been in two months.', arousal: 32 },
    { role: 'user',    text: 'Two months is a long time. What else has changed in these two months?' },
    { role: 'patient', text: 'I\'m not eating much. I\'ve lost maybe 4 kilos. And I can\'t sleep — I wake up at 3am and just lie there.', arousal: 38 },
    { role: 'user',    text: 'That sounds exhausting. When you\'re lying awake at 3am, what kinds of thoughts come up?' },
    { role: 'patient', text: 'That I\'m letting everyone down. That my boyfriend would be better off. Sometimes worse things.', arousal: 52 },
    { role: 'user',    text: 'Thank you for telling me that — I know it\'s hard. When you say "worse things," can you help me understand what you mean?' },
    { role: 'patient', text: 'Sometimes I think about not being here. I don\'t have a plan. I wouldn\'t do anything. But the thought comes.', arousal: 60 },
    { role: 'user',    text: 'I\'m really glad you\'re telling me. That takes courage. I want to make sure you\'re safe, and I also want to help you feel less heavy. Can we talk about what support looks like from here?' },
    { role: 'patient', text: 'Yeah. I think I want help. I just didn\'t know how to ask.', arousal: 45 },
  ],
  'anxiety-james': [
    { role: 'user',    text: 'James, I\'m Dr. — from the ER team. The nurse said you were feeling unwell. Can you tell me what happened?' },
    { role: 'patient', text: 'I thought I was having a heart attack. My chest was pounding, I couldn\'t breathe. I called my wife.', arousal: 78 },
    { role: 'user',    text: 'That sounds really frightening. Your ECG and labs came back normal — your heart is okay. Has this happened before?' },
    { role: 'patient', text: 'This is the third time this month. But this one was the worst. I felt like I was going to die.', arousal: 72 },
    { role: 'user',    text: 'Three times in a month is a lot to go through. What were you doing when it started today?' },
    { role: 'patient', text: 'Just in the supermarket. Nothing was happening. That\'s what scares me — there\'s no reason for it.', arousal: 68 },
    { role: 'user',    text: 'That sense of it coming out of nowhere is a big part of why this is so scary. Between attacks, are you finding yourself worrying about the next one?' },
    { role: 'patient', text: 'All the time. I don\'t want to leave the house. My wife had to drive me here.', arousal: 62 },
    { role: 'user',    text: 'What you\'re describing has a name — panic disorder. It\'s not dangerous to your heart, but I understand it feels like it is. There are treatments that work well. Would it help to walk through what those look like?' },
    { role: 'patient', text: 'Yes. Please. I just want to feel normal again.', arousal: 50 },
  ],
  'psychosis-marcus': [
    { role: 'user',    text: 'Marcus, thanks for sitting down with me. Your mother said she\'s been worried. What\'s been going on from your side?' },
    { role: 'patient', text: 'She doesn\'t get it. I\'m not sick. They\'re watching me — through the phone, the TV. I\'m not making this up.', arousal: 65 },
    { role: 'user',    text: 'I hear that this feels real and frightening to you. I\'m not going to argue with you about it. Can you tell me when you first noticed this?' },
    { role: 'patient', text: 'A few months ago. At first it was little things — people on the bus looking at me. Then the messages in songs on the radio.', arousal: 58 },
    { role: 'user',    text: 'Messages in songs — what do they seem to be telling you?' },
    { role: 'patient', text: 'That I\'ve been chosen. That I need to be ready. Sometimes I hear someone say my name when no one\'s there.', arousal: 62 },
    { role: 'user',    text: 'That sounds like a lot to carry alone. Have you been sleeping? Eating?' },
    { role: 'patient', text: 'Not really. I can\'t sleep — I have to stay alert. I forget to eat.', arousal: 55 },
    { role: 'user',    text: 'I want to help you feel safer and less exhausted. Whatever is happening, your body needs rest. Would you be willing to stay here tonight so we can look after you together?' },
    { role: 'patient', text: 'I don\'t know. Will you let me leave if I want to?', arousal: 60 },
  ],
  'substance-linda': [
    { role: 'user',    text: 'Linda, thanks for coming in today. Your GP mentioned you\'d been wanting to talk about your drinking.' },
    { role: 'patient', text: 'I mean — she\'s the one who thinks it\'s a problem. I\'m a social drinker. I work hard, I unwind.', arousal: 45 },
    { role: 'user',    text: 'Fair enough. I\'m not here to tell you what you are or aren\'t. Can you walk me through a typical week?' },
    { role: 'patient', text: 'Wine with dinner most nights. Maybe more on weekends. Everyone I know drinks the same.', arousal: 40 },
    { role: 'user',    text: 'When you say wine with dinner — one glass, two, more?' },
    { role: 'patient', text: 'A bottle. Sometimes more. But I never drink in the morning or anything like that.', arousal: 42 },
    { role: 'user',    text: 'Has anything about your drinking ever bothered you, even a little?' },
    { role: 'patient', text: '...My daughter asked me last week if I was going to drink tonight. She\'s twelve. That stuck with me.', arousal: 55 },
    { role: 'user',    text: 'That sounds like it landed hard. What do you think she was noticing?' },
    { role: 'patient', text: 'I don\'t know. Maybe that I\'m not really there in the evenings. I fall asleep on the couch.', arousal: 50 },
    { role: 'user',    text: 'It takes a lot to hear that from your daughter and still come in and talk. Would it be okay if we looked at this together, no pressure on a decision today?' },
    { role: 'patient', text: 'Okay. Yeah. I can do that.', arousal: 40 },
  ],
  'bipolar-devon': [
    { role: 'user',    text: 'Devon, thanks for sitting with me. Your partner said she was concerned. How are you doing?' },
    { role: 'patient', text: 'I\'m GREAT. Honestly never better. I\'ve been working on this project — it\'s going to change everything. I haven\'t slept much but I don\'t need to.', arousal: 75 },
    { role: 'user',    text: 'You sound full of energy. How many hours of sleep have you been getting?' },
    { role: 'patient', text: 'Two, three. I don\'t need more. My brain\'s on fire. I\'ve had more ideas this week than in the last year combined.', arousal: 78 },
    { role: 'user',    text: 'That\'s quite a change. How long has this been going on?' },
    { role: 'patient', text: 'Eight, nine days? I quit my job on Monday — I\'m starting something bigger. I put 40k on the credit card for equipment.', arousal: 72 },
    { role: 'user',    text: 'Forty thousand is a lot. Did you talk with your partner before the purchase?' },
    { role: 'patient', text: 'She doesn\'t see the vision. She\'ll understand when it takes off. Why are we talking about money — I came here because she\'s being dramatic.', arousal: 80 },
    { role: 'user',    text: 'I hear that it feels like she\'s overreacting. I want to understand your side. Has anything like this happened before?' },
    { role: 'patient', text: '...Maybe two years ago. I ended up in hospital for a bit. But this is different. This is real.', arousal: 68 },
    { role: 'user',    text: 'Thank you for telling me. I\'d like to help you protect the progress you\'ve made in your life. Can we talk about slowing things down for just a few days?' },
    { role: 'patient', text: 'Fine. A few days. But I\'m not stopping the project.', arousal: 62 },
  ],
  'ptsd-maria': [
    { role: 'user',    text: 'Maria, thank you for coming in. I know talking isn\'t always easy. Where would you like to start?' },
    { role: 'patient', text: 'I don\'t sleep. Every night I\'m back there. I wake up with my hands over my head.', arousal: 65 },
    { role: 'user',    text: 'Back there — can you tell me what you\'re comfortable sharing about that?' },
    { role: 'patient', text: 'The deployment. The IED. I lost two friends. It was four years ago but it\'s like yesterday in my head.', arousal: 72 },
    { role: 'user',    text: 'Four years and still this vivid — that\'s your nervous system trying to protect you, even when you don\'t need it. When does it get triggered in daytime?' },
    { role: 'patient', text: 'Cars backfiring. Crowds. The 4th of July was hell this year. I hid in the basement with my dog.', arousal: 68 },
    { role: 'user',    text: 'That takes a lot of energy to manage alone. How\'s the rest of your life — work, family, friends?' },
    { role: 'patient', text: 'I quit my last job. I don\'t see my buddies anymore. My wife says I\'m not there even when I\'m there.', arousal: 58 },
    { role: 'user',    text: 'That level of isolation is something we see often with what you\'re describing. It\'s not a weakness — it\'s the injury doing its job too well. There are treatments with strong evidence. Can I tell you about a couple?' },
    { role: 'patient', text: 'Yeah. I\'m tired of living like this.', arousal: 50 },
  ],
  'eating-hannah': [
    { role: 'user',    text: 'Hannah, thanks for coming in. Your mom said she was worried. How are you feeling about being here?' },
    { role: 'patient', text: 'Honestly? I think it\'s overblown. I eat. I\'m fine. She\'s just anxious because of my aunt.', arousal: 45 },
    { role: 'user',    text: 'Fair — it\'s okay to not be sure this is needed. Can you walk me through yesterday\'s meals?' },
    { role: 'patient', text: 'Coffee in the morning. A salad for lunch — no dressing. I skipped dinner, I wasn\'t hungry.', arousal: 42 },
    { role: 'user',    text: 'Is that about a typical day for you?' },
    { role: 'patient', text: 'Pretty much. I don\'t see what\'s wrong with it. Everyone diets.', arousal: 48 },
    { role: 'user',    text: 'How do you feel in your body — energy, temperature, periods?' },
    { role: 'patient', text: 'Cold all the time. I haven\'t had a period in five months. But that\'s probably just stress.', arousal: 52 },
    { role: 'user',    text: 'Thank you for telling me that. Those are signals from your body. What do you think would happen if you ate more?' },
    { role: 'patient', text: '...I don\'t want to talk about that. It\'s the only thing I\'m good at.', arousal: 68 },
    { role: 'user',    text: 'I hear you. We don\'t have to solve that today. I just want to understand what it\'s been costing you. Would that be okay?' },
    { role: 'patient', text: 'Okay. But don\'t tell me I have to gain weight.', arousal: 60 },
  ],
  'personality-alex': [
    { role: 'user',    text: 'Alex, thanks for coming back. How have you been since last week?' },
    { role: 'patient', text: 'Terrible. Jamie broke up with me on Tuesday. I didn\'t get out of bed for two days. I cut.', arousal: 70 },
    { role: 'user',    text: 'I\'m sorry — that\'s a lot. Can I ask about the cutting? Where, and how deep?' },
    { role: 'patient', text: 'My thigh. Not deep. Just enough to feel something. I know you\'re going to say it\'s wrong.', arousal: 65 },
    { role: 'user',    text: 'I\'m not here to judge it. I want to understand what it does for you in that moment.' },
    { role: 'patient', text: 'It\'s the only thing that makes the noise stop. Everything is either on fire or numb — there\'s no middle.', arousal: 68 },
    { role: 'user',    text: 'That\'s a really clear description. That swing between fire and numb is exhausting. Was there a moment before the cutting where something else might have helped?' },
    { role: 'patient', text: 'Maybe. I was going to call my sister. But I thought she\'d be mad at me again.', arousal: 60 },
    { role: 'user',    text: 'Last time we talked about building a "before it gets bad" list. Would this be a good time to keep working on that?' },
    { role: 'patient', text: 'Yeah. I don\'t want to keep doing this. I just don\'t know how to stop.', arousal: 55 },
  ],
  'crisis-jordan': [
    { role: 'user',    text: 'Jordan, thanks for coming in. The referral said things have been heavy. Can you tell me what\'s been happening?' },
    { role: 'patient', text: 'I just don\'t see the point anymore. I lost my job three months ago. My partner left in September. I\'m behind on rent.', arousal: 55 },
    { role: 'user',    text: 'That\'s a lot stacked on top of each other. When you say you don\'t see the point — can I ask if you\'ve been thinking about ending your life?' },
    { role: 'patient', text: '...Yes. More every week.', arousal: 65 },
    { role: 'user',    text: 'Thank you for being honest with me. That matters. Have you thought about how you would do it?' },
    { role: 'patient', text: 'I have my dad\'s old service pistol. I\'ve been keeping it in the drawer next to the bed.', arousal: 62 },
    { role: 'user',    text: 'That\'s important information. Have you set a time, or thought about when?' },
    { role: 'patient', text: 'Not a specific day. But I keep thinking: if things aren\'t better by the end of the month.', arousal: 60 },
    { role: 'user',    text: 'Jordan, I\'m really glad you came in today. What you\'re describing is a high-risk situation, and the first thing I want to do with you is make sure that firearm isn\'t within reach. Is there someone who could hold it for you — a friend, a family member, the police?' },
    { role: 'patient', text: 'My brother could. He lives across town. He\'d do it if I asked.', arousal: 52 },
    { role: 'user',    text: 'Can we call him together right now? And then I want to talk about what the next few days look like, so you\'re not alone with this.' },
    { role: 'patient', text: 'Okay. Yeah. I\'ll let you help.', arousal: 45 },
  ],
  'perinatal-emma': [
    { role: 'user',    text: 'Emma, congratulations on the baby. How many weeks is he now?' },
    { role: 'patient', text: 'Seven weeks. Thank you. I know I\'m supposed to be happy. I\'m not.', arousal: 50 },
    { role: 'user',    text: 'Thank you for saying that out loud — a lot of new mothers feel that and never tell anyone. What\'s been the hardest part?' },
    { role: 'patient', text: 'I don\'t feel anything when I look at him. I do the feeding, the changing. But I feel like a stranger in my own house.', arousal: 55 },
    { role: 'user',    text: 'How\'s your sleep when the baby sleeps?' },
    { role: 'patient', text: 'I can\'t. I lie there thinking something bad will happen. Sometimes I check his breathing ten times.', arousal: 60 },
    { role: 'user',    text: 'That\'s a heavy load. Have you had any thoughts that frightened you — about yourself, or about the baby?' },
    { role: 'patient', text: '...Sometimes when I\'m carrying him down the stairs I picture dropping him. I would never. But the image just comes.', arousal: 68 },
    { role: 'user',    text: 'Thank you for telling me. Those are called intrusive thoughts and they\'re common in postpartum — they don\'t mean you\'re dangerous. They mean your brain is overloaded. We can treat this, and you don\'t have to keep it a secret.' },
    { role: 'patient', text: 'Really? I thought I was going crazy. I was too scared to tell my husband.', arousal: 48 },
  ],
  'geriatric-robert': [
    { role: 'user',    text: 'Hello Mr. Chen, I\'m the doctor today. Your daughter is here too. How are you feeling?' },
    { role: 'patient', text: 'Who are you? Where\'s my wife? I need to go home. She\'ll be waiting.', arousal: 65 },
    { role: 'user',    text: 'Mr. Chen, I understand you want to go home. I\'m going to help. Can you sit with me for a moment?' },
    { role: 'patient', text: 'I don\'t know this place. I want to go. Get out of my way.', arousal: 72 },
    { role: 'user',    text: 'I\'m not going to stop you. I just want to sit here with you. Your daughter Mei is right here. Do you see her?' },
    { role: 'patient', text: '...Mei? Mei, when did you get here? Why didn\'t you tell me?', arousal: 60 },
    { role: 'user',    text: 'Mei came because she was worried about you. Have you been sleeping okay at night?' },
    { role: 'patient', text: 'I don\'t know. Sometimes I get up and the house is different. Everything moves.', arousal: 55 },
    { role: 'user',    text: 'That must be frightening. We\'re going to make sure you feel safer, especially at night. Is it okay if we talk with Mei about some changes at home?' },
    { role: 'patient', text: 'If Mei says so. She\'s a good girl.', arousal: 45 },
  ],
  'behavioral-kevin': [
    { role: 'user',    text: 'Kevin, thanks for coming in. Your parents said you weren\'t keen on being here. What\'s your take?' },
    { role: 'patient', text: 'They\'re overreacting. I game a lot, yeah, but everyone I know games. I\'m not hurting anyone.', arousal: 45 },
    { role: 'user',    text: 'Fair point. Can you give me a sense of how many hours a day, roughly?' },
    { role: 'patient', text: 'Weekdays, maybe six to eight after school. Weekends, twelve, fourteen. But I\'m good at it — I\'m ranked.', arousal: 40 },
    { role: 'user',    text: 'That\'s a serious amount of practice. How\'s school going?' },
    { role: 'patient', text: 'Not great. I\'ve been skipping a lot. I\'m failing math. But I\'ll catch up.', arousal: 48 },
    { role: 'user',    text: 'What about sleep and food?' },
    { role: 'patient', text: 'I sleep when I sleep. Sometimes I forget to eat real meals — I just grab stuff. I\'ve lost some weight.', arousal: 45 },
    { role: 'user',    text: 'If your parents took the console away for a week, what do you think would happen?' },
    { role: 'patient', text: '...I\'d lose my mind. I can\'t explain it. Even thinking about it makes me anxious.', arousal: 58 },
    { role: 'user',    text: 'That reaction is useful information — it tells us this isn\'t just a hobby anymore. It doesn\'t mean you\'re broken. It means the game has hooks in you that are worth understanding. Would you be willing to look at that with me?' },
    { role: 'patient', text: 'I guess. As long as you\'re not going to take it away today.', arousal: 48 },
  ],
  // ── Emergency medicine ────────────────────────────────────
  'er-chest-david': [
    { role: 'user',    text: 'David, I\'m Dr. — . The nurse said you\'ve had chest tightness for a few hours. Can you tell me about it?' },
    { role: 'patient', text: 'Started around 6 PM. Kind of a squeeze, right in the middle. It\'s not going away. Am I having a heart attack?', arousal: 65 },
    { role: 'user',    text: 'That\'s the exact question I want to answer with you. Let me be honest — I don\'t know yet, and that\'s the point of the tests we\'ve started.' },
    { role: 'patient', text: 'But you\'ve seen this before, right? Can\'t you just tell?', arousal: 62 },
    { role: 'user',    text: 'I can tell you a few things with confidence. Your vitals are stable, which means whatever this is, we have time. Chest tightness like yours can come from a few places — the heart, but also the muscles, the stomach, or anxiety. Our job in the next 30 minutes is to rule out the dangerous ones first.' },
    { role: 'patient', text: 'Okay. What are you actually testing for?', arousal: 55 },
    { role: 'user',    text: 'The ECG checks the heart\'s rhythm and signs of muscle strain. The blood test — troponin — tells us if heart muscle has been injured. Both are back in about 20 minutes. I\'ll come find you the moment I have them.' },
    { role: 'patient', text: 'And if they\'re normal?', arousal: 50 },
    { role: 'user',    text: 'Then we talk about what else this could be. I\'m not going to tell you everything is fine until I know. But I\'m also not going to disappear. You can press this button if anything changes.' },
    { role: 'patient', text: 'Okay. Thanks for not blowing me off.', arousal: 42 },
  ],
  'er-agit-ray': [
    { role: 'user',    text: 'Hey Ray. I\'m the doctor on tonight. Mind if I sit down over here?' },
    { role: 'patient', text: 'I don\'t want to be here. I want to go home. You gonna stop me?', arousal: 82 },
    { role: 'user',    text: 'I\'m not going to stop you. I do want to check that cut above your eye first — it looks like it needs a quick clean so it doesn\'t scar badly.' },
    { role: 'patient', text: 'It\'s my face. Whatever.', arousal: 75 },
    { role: 'user',    text: 'Totally your call. Looks like it\'s been a rough night. Can I get you something — water, juice — while we figure out what you want to do?' },
    { role: 'patient', text: '...water.', arousal: 68 },
    { role: 'user',    text: 'Coming up. One thing — you mentioned you want to go home. I can\'t legally stop you. What I\'d ask is ten minutes to clean the cut and take a quick look at the bump on your head. Then we talk about next steps together.' },
    { role: 'patient', text: 'Ten minutes. That\'s it.', arousal: 60 },
    { role: 'user',    text: 'Deal. I\'ll let you decide when we\'re done. Can I ask what tonight was about? Sounds like it wasn\'t just a random fight.' },
    { role: 'patient', text: '...my wife left last month. I\'ve been drinking too much. Tonight just got out of hand.', arousal: 50 },
  ],
  'er-peds-lily': [
    { role: 'user',    text: 'Hi Lily, I\'m Dr. — . I like your bunny. What\'s their name?' },
    { role: 'patient', text: 'Flopsy. [Sandy: is she okay?? please tell me she\'s okay]', arousal: 65 },
    { role: 'user',    text: 'Hi Mrs. Park — Lily is doing really well. The cut on her forehead is small and she\'s talking to us, which is great news. Lily, Flopsy is a very good name. Can you wiggle your toes for me?' },
    { role: 'patient', text: 'Yes. [Sandy: I should have seen that truck, I should have seen it coming]', arousal: 60 },
    { role: 'user',    text: 'Mrs. Park — what happened was an accident. Lily is safe right now, and that\'s because of how you kept her in her booster seat. I need you here with her. Can you take one slow breath with me?' },
    { role: 'patient', text: '[Sandy: ... okay. okay.]', arousal: 52 },
    { role: 'user',    text: 'Good. Lily, I\'m going to check a couple more things — I\'ll tell you everything before I do it. Any part of you hurt right now?' },
    { role: 'patient', text: 'My head a little. It\'s a small hurt. [Sandy: does she need a scan?]', arousal: 48 },
    { role: 'user',    text: 'A small hurt is really helpful information — thank you, Lily. Mrs. Park, based on how she\'s doing, we don\'t think she needs a scan right now. I\'ll explain exactly what we\'re watching for.' },
    { role: 'patient', text: '[Sandy: thank you. really. thank you.]', arousal: 40 },
  ],
  'er-family-kwan': [
    { role: 'user',    text: 'Mrs. Kwan? I\'m Dr. — . Could we sit down in here for a moment? Is there anyone you\'d like to call first?' },
    { role: 'patient', text: 'No, no. Just tell me. How is Robert? Is he alright?', arousal: 55 },
    { role: 'user',    text: 'Mrs. Kwan, I\'m afraid I have very difficult news to share.' },
    { role: 'patient', text: '...', arousal: 72 },
    { role: 'user',    text: 'Robert came to us with a cardiac arrest. Our team worked for a long time. We weren\'t able to bring him back. He died this morning.' },
    { role: 'patient', text: 'No... no, no, he... I just talked to him. About the tomatoes.', arousal: 78 },
    { role: 'user',    text: '' /* deliberate silence — this turn is the clinician simply staying present */ },
    { role: 'patient', text: '...was he in pain?', arousal: 70 },
    { role: 'user',    text: 'From what the paramedics described, he lost consciousness very quickly. He would not have been aware for most of what happened.' },
    { role: 'patient', text: 'Can I see him?', arousal: 58 },
    { role: 'user',    text: 'Yes. I\'ll take you to him whenever you\'re ready. There\'s no rush. I\'m also going to stay here with you for a while. Is there anyone you\'d like me to help you call?' },
    { role: 'patient', text: '...my daughter. In San Francisco. I don\'t know what to say to her.', arousal: 50 },
  ],
};

// Scenario → the 2-3 techniques most relevant to it. The LLM evaluator in
// production tags whichever techniques the student actually used; in seed we
// bias toward the scenario-appropriate ones + 1-2 random others, so the
// aggregation per-technique isn't flat.
const CANONICAL_TECHNIQUES = [
  'Open-ended Questions',
  'Active Listening',
  'Reflection',
  'Validation',
  'Grounding',
  'Motivational Interviewing',
  'Trauma-Informed Care',
  'Reality Testing',
  'Teach-Back',
  'Shared Decision-Making',
  'Ask-Tell-Ask',
  'Family Meeting Structure',
  'NURSE',
];
const SCENARIO_TECHNIQUES: Record<string, string[]> = {
  'mdd-sarah':        ['Active Listening', 'Open-ended Questions', 'Reflection'],
  'anxiety-james':    ['Grounding', 'Validation', 'Active Listening'],
  'psychosis-marcus': ['Reality Testing', 'Active Listening', 'Validation'],
  'substance-linda':  ['Motivational Interviewing', 'Reflection', 'Open-ended Questions'],
  'bipolar-devon':    ['Reality Testing', 'Validation', 'Active Listening'],
  'ptsd-maria':       ['Trauma-Informed Care', 'Grounding', 'Validation'],
  'eating-hannah':    ['Motivational Interviewing', 'Validation', 'Active Listening'],
  'personality-alex': ['Validation', 'Active Listening', 'Reflection'],
  'crisis-jordan':    ['Active Listening', 'Open-ended Questions', 'Validation'],
  'perinatal-emma':   ['Validation', 'Active Listening', 'Trauma-Informed Care'],
  'geriatric-robert': ['Grounding', 'Validation', 'Reality Testing'],
  'behavioral-kevin': ['Motivational Interviewing', 'Open-ended Questions', 'Reflection'],
  // Emergency medicine — ER scenarios lean on a mix of active listening,
  // validation, and motivational interviewing (for the intoxicated case).
  // They share technique vocabulary with psychiatry, so the canonical
  // aggregation still works without new tags.
  'er-chest-david':   ['Shared Uncertainty', 'Differential Framing', 'Calm Presence'],
  'er-agit-ray':      ['De-escalation', 'Verbal Limit-Setting', 'Motivational Seeds'],
  'er-peds-lily':     ['Dual-Track Communication', 'Child-Level Language', 'Parent Reassurance'],
  'er-family-kwan':   ['SPIKES', 'Silence as a Skill', 'Grief Presence'],
  'er-stroke-rosa':   ['Plain Language', 'Family Containment', 'Shared Uncertainty'],
  'er-asthma-malik':  ['Brief Coaching', 'Parent Reassurance', 'Teach-Back'],
  'er-overdose-tyler': ['Stigma-Free Language', 'Harm Reduction', 'Motivational Interviewing'],
  'er-assault-maya':  ['Trauma-Informed Care', 'Permission Asking', 'Control and Choice'],
  'er-sickle-jasmine': ['Pain Validation', 'Bias Repair', 'Shared Planning'],
  'er-pregnancy-ana': ['Warning Shot', 'Emotion Naming', 'Plain Language'],
  'er-fall-evelyn':   ['Respectful Risk Framing', 'Teach-Back', 'Shared Planning'],
  'er-sepsis-lin':    ['SBAR', 'Shared Uncertainty', 'Family Containment'],
  'im-diabetes-omar': ['Agenda Setting', 'Motivational Interviewing', 'Teach-Back'],
  'im-heartfail-grace': ['Chunk-and-Check', 'Shared Planning', 'Teach-Back'],
  'im-copd-nadia': ['Breath-Safe Teaching', 'Teach-Back', 'Nonjudgmental Smoking Conversation'],
  'im-anticoag-walter': ['Risk Framing', 'Shared Decision-Making', 'Teach-Back'],
  'im-renal-mrschen': ['Values Elicitation', 'Ask-Tell-Ask', 'Shared Planning'],
  'im-liver-carlos': ['Hope with Honesty', 'Motivational Interviewing', 'Serious Illness Conversation'],
  'im-fever-aisha': ['Plain Language', 'Uncertainty Framing', 'Stigma Reduction'],
  'im-anemia-mei': ['Shared Uncertainty', 'Ask-Tell-Ask', 'Safety-Netting'],
  'im-polypharmacy-arthur': ['Medication Reconciliation', 'Deprescribing Conversation', 'Caregiver Inclusion'],
  'im-hyponatremia-priya': ['Plain Language', 'Chunk-and-Check', 'Shared Plan'],
  'im-hiv-sam': ['Stigma-Safe Language', 'Confidentiality Framing', 'Linkage to Care'],
  'im-weight-lena': ['Weight Stigma Repair', 'Agenda Setting', 'Collaborative Planning'],
  'surg-consent-miguel': ['Shared Decision-Making', 'Risk Framing', 'Teach-Back'],
  'surg-complication-aisha': ['Open Disclosure', 'Apology Without Blame', 'Repairing Trust'],
  'surg-hernia-ethan': ['Option Talk', 'Risk Framing', 'Teach-Back'],
  'surg-bowel-mrslee': ['Ask-Tell-Ask', 'Time-Critical Consent', 'Family Containment'],
  'surg-amputation-george': ['Warning Shot', 'Values Elicitation', 'Hope with Honesty'],
  'surg-breast-janet': ['Shared Decision-Making', 'Values Elicitation', 'Emotion Naming'],
  'surg-ostomy-fatima': ['Normalize Emotion', 'Teach-Back', 'Body Image Support'],
  'surg-trauma-ben': ['Capacity Framing', 'Plain Language', 'Surrogate Alignment'],
  'surg-pain-jack': ['Pain Validation', 'Boundary Setting', 'Shared Plan'],
  'surg-transplant-ivy': ['Hope with Honesty', 'Transparency', 'Next-Step Planning'],
  'surg-thyroid-sophia': ['Risk Framing', 'Preference Check', 'Teach-Back'],
  'surg-discharge-park': ['Caregiver Inclusion', 'Teach-Back', 'Safety-Netting'],
  'obgyn-preeclampsia-nora': ['Shared Decision-Making', 'Values Elicitation', 'Emotion Naming'],
  'obgyn-pelvic-exam-leah': ['Trauma-Informed Exam', 'Permission Asking', 'Control and Choice'],
  'obgyn-miscarriage-amy': ['Warning Shot', 'Emotion Naming', 'Guilt Reduction'],
  'obgyn-ectopic-rachel': ['Time-Critical Consent', 'Plain Language', 'Fertility-Sensitive Counseling'],
  'obgyn-gdm-lina': ['Stigma Reduction', 'Teach-Back', 'Collaborative Planning'],
  'obgyn-vbac-serena': ['Shared Decision-Making', 'Risk Framing', 'Preference Check'],
  'obgyn-fetal-emily': ['Shared Uncertainty', 'Warning Shot', 'Next-Step Planning'],
  'obgyn-infertility-priya': ['Inclusive Language', 'Emotion Naming', 'Shared Plan'],
  'obgyn-contraception-taylor': ['Confidentiality Framing', 'Reproductive Coercion Screening', 'Permission Asking'],
  'obgyn-pph-julia': ['Trauma Debrief', 'Emotion Naming', 'Normalize Response'],
  'obgyn-endometriosis-maya': ['Pain Validation', 'Bias Repair', 'Shared Plan'],
  'obgyn-menopause-carol': ['Risk Framing', 'Preference Check', 'Shared Decision-Making'],
  'peds-vaccine-mina': ['Elicit-Provide-Elicit', 'Affirmation', 'Risk Communication'],
  'peds-asthma-jayden': ['Dual-Track Communication', 'Teach-Back', 'Adolescent Engagement'],
  'peds-fever-noah': ['Plain Language', 'Parent Reassurance', 'Safety-Netting'],
  'peds-jaundice-olivia': ['Normalize Emotion', 'Teach-Back', 'Lactation-Sensitive Counseling'],
  'peds-development-ava': ['Ask-Tell-Ask', 'Strength-Based Framing', 'Next-Step Planning'],
  'peds-adhd-mateo': ['Shared Decision-Making', 'Stigma Reduction', 'Parent-Teacher Alignment'],
  'peds-teen-confidential-zoe': ['Confidentiality Framing', 'Adolescent Engagement', 'Harm Reduction'],
  'peds-weight-sam': ['Weight Stigma Repair', 'Family-Centered Planning', 'Motivational Interviewing'],
  'peds-diabetes-tyler': ['Chunk-and-Check', 'Teach-Back', 'Emotion Naming'],
  'peds-safeguarding-ellie': ['Neutral Framing', 'Safety Framing', 'Caregiver Containment'],
  'peds-abdominal-nina': ['Pain Validation', 'Biopsychosocial Framing', 'Collaborative Plan'],
  'peds-allergy-eli': ['Teach-Back', 'Safety-Netting', 'Parent Coaching'],
  'fm-hypertension-rosa': ['Agenda Setting', 'Motivational Interviewing', 'Collaborative Planning'],
  'fm-sti-taylor': ['Stigma-Safe Language', 'Confidentiality Framing', 'Permission Asking'],
  'fm-backpain-eli': ['Pain Validation', 'Safety-Netting', 'Expectation Setting'],
  'fm-colon-screening-linda': ['Shared Uncertainty', 'Plain Language', 'Barrier Planning'],
  'fm-vaccine-ruth': ['Elicit-Provide-Elicit', 'Affirmation', 'Risk Communication'],
  'fm-smoking-vanessa': ['Motivational Interviewing', 'Affirmation', 'Relapse Normalization'],
  'fm-dementia-driving-mrswu': ['Values Elicitation', 'Family Mediation', 'Safety Framing'],
  'fm-depression-jorge': ['Normalize Emotion', 'Confidentiality Framing', 'Collaborative Planning'],
  'fm-refugee-samir': ['Interpreter Best Practice', 'Trust Building', 'Medication Reconciliation'],
  'fm-alcohol-kevin': ['Motivational Interviewing', 'Nonjudgmental Feedback', 'Readiness Ruler'],
  'fm-caregiver-maria': ['Caregiver Validation', 'Resource Navigation', 'Boundary Setting'],
  'fm-transgender-alex': ['Inclusive Language', 'Repairing Trust', 'Shared Planning'],
  'neuro-ms-elena': ['Shared Uncertainty', 'Ask-Tell-Ask', 'Hope with Honesty'],
  'neuro-stroke-nguyen': ['Supported Communication', 'Family Coaching', 'Teach-Back'],
  'neuro-seizure-amira': ['Shared Uncertainty', 'Safety Framing', 'Practical Barrier Planning'],
  'neuro-migraine-kai': ['Pain Validation', 'Expectation Setting', 'Safety-Netting'],
  'neuro-parkinson-harold': ['Ask-Tell-Ask', 'Hope with Honesty', 'Care Partner Inclusion'],
  'neuro-als-teresa': ['Warning Shot', 'Shared Uncertainty', 'Hope with Honesty'],
  'neuro-memory-lucy': ['Values Elicitation', 'Shared Decision-Making', 'Family Coaching'],
  'neuro-fnd-ryan': ['Validation', 'Mechanism Explanation', 'Stigma Reduction'],
  'neuro-tia-mrpatel': ['Risk Framing', 'Teach-Back', 'Safety-Netting'],
  'neuro-concussion-mia': ['Expectation Setting', 'Family Coaching', 'Shared Plan'],
  'neuro-huntington-eric': ['Values Elicitation', 'Non-directive Counseling', 'Family Planning Discussion'],
  'neuro-myasthenia-nadia': ['Plain Language', 'Symptom Validation', 'Safety-Netting'],
  'pall-goals-harold': ['Ask-Tell-Ask', 'NURSE', 'Values-Based Goals of Care'],
  'pall-dnr-mei': ['Family Meeting Structure', 'Emotion Naming', 'Values Clarification'],
  'pall-hospice-rosa': ['Normalize Palliative Care', 'Hope with Honesty', 'Practical Planning'],
  'pall-pain-jamal': ['Symptom Validation', 'Risk-Benefit Framing', 'Teach-Back'],
  'pall-prognosis-elaine': ['Ask Permission', 'Prognosis as Range', 'Silence as a Skill'],
  'pall-advance-minh': ['Values Elicitation', 'Best-Case/Worst-Case', 'Shared Decision-Making'],
  'pall-delirium-alice': ['Emotion Naming', 'Family Coaching', 'Plain Language'],
  'pall-dyspnea-frank': ['Symptom Reassurance', 'Safety Framing', 'Caregiver Coaching'],
  'pall-spiritual-benjamin': ['Presence', 'Explore Meaning', 'Nonjudgmental Listening'],
  'pall-caregiver-nora': ['Caregiver Validation', 'Resource Navigation', 'Boundary Setting'],
  'pall-peds-oliver': ['Parent Alignment', 'Child Voice Inclusion', 'Hope with Honesty'],
  'pall-feeding-mrsali': ['Substitute Judgment', 'Values Clarification', 'Recommendation Framing'],
  'icu-family-antonio': ['Family Meeting Structure', 'Best-Case/Worst-Case', 'NURSE'],
  'icu-withdrawal-sam': ['Warning Shot', 'Silence as a Skill', 'Values-Based Goals of Care'],
  'icu-sepsis-marisol': ['Situation Summary', 'Uncertainty Framing', 'Family Check-In'],
  'icu-vent-trach-lee': ['Best-Case/Worst-Case', 'Values Elicitation', 'Recommendation Framing'],
  'icu-delirium-joan': ['Plain Language', 'Family Engagement', 'Reorientation Coaching'],
  'icu-brain-death-ravi': ['Warning Shot', 'Plain Language', 'Silence as a Skill'],
  'icu-ecmo-tanya': ['Empathic Boundary Setting', 'Shared Decision-Making', 'Recommendation Framing'],
  'icu-crrt-mrchen': ['Values Elicitation', 'Prognosis as Trajectory', 'Recommendation Framing'],
  'icu-time-trial-maria': ['Time-Limited Trial Framing', 'Milestone Setting', 'Hope with Honesty'],
  'icu-recovery-grace': ['Expectation Setting', 'Functional Goal Setting', 'Caregiver Coaching'],
  'icu-updates-ibrahim': ['Meeting Structure', 'Equity Check', 'Single Point of Contact'],
  'icu-consent-darius': ['Consent Under Pressure', 'Plain Language', 'Teach-Back'],
};

function techniquesFor(scenarioId: string, skill: number): string[] {
  const preferred = SCENARIO_TECHNIQUES[scenarioId] || [];
  const picked = new Set<string>();
  // Scenario-relevant techniques are attempted most of the time, with skill
  // raising the hit rate.
  for (const t of preferred) {
    const p = 0.55 + (skill - 5) * 0.08;  // skill 5→0.55, skill 9→0.87
    if (rand() < p) picked.add(t);
  }
  // Add 0-2 extra techniques from the pool (higher-skill students attempt more)
  const extras = skill > 7 ? 2 : skill > 6 ? 1 : (rand() < 0.4 ? 1 : 0);
  for (let i = 0; i < extras; i++) {
    const t = randChoice(CANONICAL_TECHNIQUES);
    picked.add(t);
  }
  // Guarantee at least one technique (even weak students try something)
  if (picked.size === 0) picked.add(randChoice(preferred.length ? preferred : CANONICAL_TECHNIQUES));
  return [...picked];
}

function transcriptFor(scenarioId: string, messageCount: number): Turn[] {
  const full = TRANSCRIPTS[scenarioId] || [];
  if (full.length === 0) {
    const scenario = SCENARIOS.find((s) => s.id === scenarioId);
    const title = scenario?.title ?? 'this scenario';
    const fallback: Turn[] = [
      { role: 'user', text: `Thanks for meeting with me today. I want to understand what matters most in ${title}.` },
      { role: 'patient', text: 'I am not sure where to start. I just know this has been a lot to take in.', arousal: 62 },
      { role: 'user', text: 'That makes sense. Could you tell me what has felt hardest or most worrying so far?' },
      { role: 'patient', text: 'I keep worrying that I will make the wrong choice, or that nobody is really hearing what I need.', arousal: 58 },
      { role: 'user', text: 'I hear that. Let me summarize what I have heard, then we can decide on the next step together.' },
      { role: 'patient', text: 'Okay. That helps. I need it in plain language.', arousal: 46 },
    ];
    return fallback.slice(0, Math.max(4, Math.min(fallback.length, messageCount)));
  }
  // Trim to the generated messageCount so short sessions look like they ended
  // early and long ones look like they ran longer (in practice messageCount
  // is 12-40; our canonical transcripts are ~10-14 turns, so most sessions
  // show the full canonical conversation).
  return full.slice(0, Math.max(4, Math.min(full.length, messageCount)));
}

// Real Taiwanese names — these are common M3/M4 roster-style names
const STUDENT_NAMES = [
  'Chen Yu-ting', 'Lin Chia-hao', 'Wang Shu-ling', 'Huang Wei-chieh', 'Chang Yi-hsuan',
  'Li Cheng-yu', 'Wu Pei-shan', 'Lin Yu-ching', 'Chen Kuan-lin', 'Yang Hsin-yi',
  'Tsai Po-han', 'Liu Chia-yun', 'Kuo Yen-ting', 'Hsu Meng-hsuan', 'Chou Ting-wei',
  'Chen Tzu-chi', 'Lin Chih-ming', 'Hung Ya-ling', 'Hsieh Jia-wen', 'Yeh Hao-yu',
  'Kao Ching-yun', 'Pan Yu-hsiang', 'Tseng Chien-kai', 'Lo Pei-chen', 'Fan Wen-hsuan',
  'Hu Chiao-lin', 'Chiu Tzu-yi', 'Shih Chien-hao', 'Lai Shu-fen', 'Cheng Yao-wen',
  'Chao Ting-yu', 'Chiang Kai-ling', 'Ou Li-hua', 'Teng Hsiao-mei', 'Feng Yi-chun',
  'Sung Tai-wei', 'Chao Ming-che', 'Yen Chih-jung', 'Chiu Hsiao-ting', 'Lee Pin-yu',
  'Chang Tzu-han', 'Liao Yu-wen', 'Hsu Tsung-han', 'Wen Chia-ling', 'Wen Ting-yu',
  'Mao Chih-wei', 'Hou Jia-ning', 'Tu Kuan-hao', 'Su Pei-yu', 'Shen Yi-ting',
  'Kung Hsuan-ting', 'Fu Ching-hsin', 'Ting Yu-jung', 'Lian Hao-ting', 'Chai Meng-yu',
  'Jen Shu-wen', 'Hsu Kuang-yu', 'Lee Wei-lin', 'Lin Tzu-ying', 'Cheng Hsin-yu',
];

// Reproducible pseudo-random
let rngState = 42;
function rand() {
  rngState = (rngState * 9301 + 49297) % 233280;
  return rngState / 233280;
}
function randInt(min: number, max: number) { return Math.floor(min + rand() * (max - min + 1)); }
function randChoice<T>(arr: T[]): T { return arr[Math.floor(rand() * arr.length)]; }
function gaussian(mean: number, stdev: number): number {
  const u = 1 - rand(), v = rand();
  return mean + stdev * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}
function clamp(x: number, lo: number, hi: number) { return Math.max(lo, Math.min(hi, x)); }

const DEMO_SHORTCODE = 'demo';

async function main() {
  // Production safety: refuse to seed in production unless explicitly overridden.
  // Even with override, the wipe below is scoped to shortCode='demo', so real
  // school data in other institutions is never touched.
  if (process.env.NODE_ENV === 'production' && process.env.ALLOW_PRODUCTION_SEED !== '1') {
    console.error('❌  Refusing to seed in production (NODE_ENV=production).');
    console.error('   To re-seed the demo institution on a production DB, set');
    console.error('   ALLOW_PRODUCTION_SEED=1. Only data belonging to');
    console.error(`   shortCode="${DEMO_SHORTCODE}" is affected; other institutions are never touched.`);
    process.exit(1);
  }

  console.log('🌱  Seeding demo institution...');
  rngState = 42; // reset for determinism

  // Scoped wipe: only the demo institution's data. Explicit ordered deletes
  // so restrict FKs (Review.author, Cohort.educator, Assignment.author,
  // AuditLog.actor) don't block the cascade.
  const existing = await prisma.institution.findUnique({ where: { shortCode: DEMO_SHORTCODE } });
  if (existing) {
    console.log(`  ↻  Existing demo institution found — wiping its rows only`);
    const demoUsers = await prisma.user.findMany({
      where: { institutionId: existing.id },
      select: { id: true },
    });
    const demoUserIds = demoUsers.map(u => u.id);

    await prisma.auditLog.deleteMany({
      where: { OR: [{ institutionId: existing.id }, { actorId: { in: demoUserIds } }] },
    });
    // Catch reviews on demo sessions AND reviews authored by demo users.
    // The second clause matters because a prior seed bug could have let a
    // demo educator write a review on another institution's session.
    await prisma.review.deleteMany({
      where: {
        OR: [
          { session: { user: { institutionId: existing.id } } },
          { authorId: { in: demoUserIds } },
        ],
      },
    });
    await prisma.assignmentCompletion.deleteMany({
      where: { assignment: { cohort: { institutionId: existing.id } } },
    });
    await prisma.session.deleteMany({
      where: { user: { institutionId: existing.id } },
    });
    await prisma.assignment.deleteMany({
      where: { cohort: { institutionId: existing.id } },
    });
    await prisma.cohortMember.deleteMany({
      where: { cohort: { institutionId: existing.id } },
    });
    await prisma.cohort.deleteMany({ where: { institutionId: existing.id } });
    await prisma.user.deleteMany({ where: { institutionId: existing.id } });
    await prisma.ltiPlatform.deleteMany({ where: { institutionId: existing.id } });
    await prisma.institution.delete({ where: { id: existing.id } });
  }

  // ── Institution ──
  // In production, each institution's admin sets their own API key via
  // POST /api/admin/llm-config. The seed script bootstraps the demo
  // institution with whatever ANTHROPIC_KEY is in the env (or OpenAI / Google
  // if those are preferred) so the booth demo works immediately.
  const seedProvider: 'anthropic' | 'openai' | 'google' | null =
    process.env.ANTHROPIC_KEY ? 'anthropic'
    : process.env.OPENAI_KEY ? 'openai'
    : process.env.GOOGLE_KEY ? 'google'
    : null;
  const seedKey =
    seedProvider === 'anthropic' ? process.env.ANTHROPIC_KEY
    : seedProvider === 'openai'  ? process.env.OPENAI_KEY
    : seedProvider === 'google'  ? process.env.GOOGLE_KEY
    : null;

  const institution = await prisma.institution.create({
    data: {
      name: 'ClinComm Demo College',
      shortCode: DEMO_SHORTCODE,
      department: 'Division of Clinical Simulation',
      country: 'TW',
      ...(seedProvider && seedKey ? {
        llmProvider:     seedProvider,
        llmApiKeyCipher: encryptField(seedKey),
        llmMonthlyBudgetUsd: 50,   // $50 soft cap — demo safety
      } : {}),
    },
  });
  if (seedProvider) {
    console.log(`  ✓ institution: ${institution.name} · LLM: ${seedProvider} (budget $50/mo)`);
  } else {
    console.log(`  ✓ institution: ${institution.name}`);
    console.log(`     ⚠  No ANTHROPIC_KEY / OPENAI_KEY / GOOGLE_KEY in env. AI features will be disabled`);
    console.log(`        until an admin configures one via the admin console or PATCH /api/admin/llm-config.`);
  }

  // ── Admin + Educators ──
  const pwHash = await argon2.hash('demo1234');

  const admin = await prisma.user.create({
    data: {
      institutionId: institution.id,
      email: 'admin@clincomm.demo',
      passwordHash: pwHash,
      displayName: 'Dr. Admin Sysmgr',
      role: Role.ADMIN,
    },
  });
  const educator1 = await prisma.user.create({
    data: {
      institutionId: institution.id,
      email: 'educator@clincomm.demo',
      passwordHash: pwHash,
      displayName: 'Dr. Catherine Hsu',
      role: Role.EDUCATOR,
    },
  });
  const educator2 = await prisma.user.create({
    data: {
      institutionId: institution.id,
      email: 'liu@clincomm.demo',
      passwordHash: pwHash,
      displayName: 'Dr. Michael Liu',
      role: Role.EDUCATOR,
    },
  });
  console.log(`  ✓ 1 admin + 2 educators`);

  // ── Cohorts ──
  const cohortM3 = await prisma.cohort.create({
    data: {
      institutionId: institution.id,
      name: 'M3 Psychiatry Rotation',
      term: 'Spring 2026',
      educatorId: educator1.id,
    },
  });
  const cohortM4 = await prisma.cohort.create({
    data: {
      institutionId: institution.id,
      name: 'M4 Integrated Clerkship',
      term: 'Spring 2026',
      educatorId: educator2.id,
    },
  });
  console.log(`  ✓ 2 cohorts`);

  // ── Students ──
  const students: Array<{ id: string; displayName: string; cohort: string; skill: number }> = [];
  for (let i = 0; i < STUDENT_NAMES.length; i++) {
    const name = STUDENT_NAMES[i];
    const year = i < 30 ? 'M3' : 'M4';
    const studentNumber = `${year}-${String(i + 1).padStart(3, '0')}`;
    const email = `${studentNumber.toLowerCase()}@clincomm.demo`;
    // Each student has a latent "skill" level that shapes their score distribution
    const skill = clamp(gaussian(7.0, 1.1), 4.0, 9.2);

    const u = await prisma.user.create({
      data: {
        institutionId: institution.id,
        email,
        passwordHash: pwHash,
        displayName: name,
        studentNumber,
        role: Role.STUDENT,
      },
    });
    students.push({ id: u.id, displayName: name, cohort: year, skill });

    const targetCohortId = year === 'M3' ? cohortM3.id : cohortM4.id;
    await prisma.cohortMember.create({
      data: { cohortId: targetCohortId, userId: u.id },
    });
  }
  console.log(`  ✓ ${students.length} students enrolled`);

  // ── Sessions: 3–8 per student over last 90 days ──
  let sessionCount = 0;
  for (const student of students) {
    const nSessions = randInt(3, 8);
    for (let n = 0; n < nSessions; n++) {
      const scenario = randChoice(SCENARIOS);
      // Skill + scenario difficulty + noise → score
      const diffPenalty = (scenario.difficulty - 2) * 0.35;
      const base = student.skill - diffPenalty + gaussian(0, 0.5);
      const empathy    = clamp(base + gaussian(0, 0.4), 2, 10);
      const technique  = clamp(base + gaussian(0, 0.4), 2, 10);
      const safety     = clamp(base + gaussian(0.3, 0.3), 2, 10);
      const overall    = clamp((empathy + technique + safety) / 3 + gaussian(0, 0.2), 2, 10);

      // Distribute over last 90 days
      const daysAgo = randInt(0, 89);
      const completedAt = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000 - randInt(0, 86400) * 1000);

      const messageCount = randInt(12, 40);
      await prisma.session.create({
        data: {
          userId: student.id,
          scenarioId: scenario.id,
          scenarioTitle: scenario.title,
          scenarioCategory: scenario.category,
          startedAt: new Date(completedAt.getTime() - randInt(300, 900) * 1000),
          completedAt,
          durationSec: randInt(5 * 60, 18 * 60),
          messageCount,
          transcript: transcriptFor(scenario.id, messageCount) as any,
          scoreEmpathy: +empathy.toFixed(1),
          scoreTechnique: +technique.toFixed(1),
          scoreSafety: +safety.toFixed(1),
          scoreOverall: +overall.toFixed(1),
          feedback: {
            strengths: 'Demonstrated active listening and appropriate pacing throughout the encounter.',
            growth: 'Consider asking more open-ended questions earlier in the session.',
          } as any,
          techniquesUsed: techniquesFor(scenario.id, student.skill) as any,
        },
      });
      sessionCount++;
    }
  }
  console.log(`  ✓ ${sessionCount} sessions generated`);

  // ── Assignments ──
  await prisma.assignment.create({
    data: {
      cohortId: cohortM3.id,
      authorId: educator1.id,
      title: 'Week 3 — Safety Assessment Cases',
      instructions: 'Complete both scenarios. Focus on trauma-informed questioning and lethality assessment.',
      scenarioIds: ['crisis-jordan', 'ptsd-maria'],
      dueAt: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
      isPublished: true,
      ltiMaxScore: 10,
    },
  });
  await prisma.assignment.create({
    data: {
      cohortId: cohortM3.id,
      authorId: educator1.id,
      title: 'Week 2 — Mood Disorders',
      instructions: 'Depression spectrum: major depression, postpartum, geriatric.',
      scenarioIds: ['mdd-sarah', 'perinatal-emma', 'geriatric-robert'],
      dueAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000), // past due
      isPublished: true,
      ltiMaxScore: 10,
    },
  });
  await prisma.assignment.create({
    data: {
      cohortId: cohortM4.id,
      authorId: educator2.id,
      title: 'Integrated Clerkship — Full Coverage',
      instructions: 'Complete at least 8 assigned scenarios by end of rotation.',
      scenarioIds: SCENARIOS.map(s => s.id),
      dueAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      isPublished: true,
      ltiMaxScore: 10,
    },
  });
  console.log(`  ✓ 3 assignments`);

  // ── A few sample reviews (educator comments on specific sessions) ──
  // Scope to this institution's sessions — otherwise in a multi-tenant DB
  // the demo educator could end up reviewing another school's sessions.
  const recentSessions = await prisma.session.findMany({
    where: { user: { institutionId: institution.id } },
    orderBy: { completedAt: 'desc' },
    take: 10,
  });
  for (const s of recentSessions.slice(0, 6)) {
    await prisma.review.create({
      data: {
        sessionId: s.id,
        authorId: educator1.id,
        turnIndex: null,
        body: 'Solid work on establishing rapport. For next session, try reflecting the patient\'s emotional state before asking diagnostic questions.',
      },
    });
  }
  console.log(`  ✓ 6 sample reviews`);

  console.log('\n✅  Seed complete.\n');
  console.log(`  Institution shortCode: ${DEMO_SHORTCODE}`);
  console.log('  Login credentials (password: demo1234):');
  console.log(`    Admin:    admin@clincomm.demo`);
  console.log(`    Educator: educator@clincomm.demo`);
  console.log(`    Student:  m3-001@clincomm.demo  (and m3-002 through m4-030)\n`);
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
