import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  Home, BookOpen, History, BarChart3, ChevronLeft, ChevronRight,
  Clock, MessageSquare, TrendingUp, Heart, Brain, Shield, Sparkles,
  Search, Loader2, Check, Cloud, Wind, Eye, Wine, Activity, Utensils,
  Users, ArrowUpRight, ThumbsUp, Target, Mic, MicOff, Volume2, VolumeX,
  AlertTriangle, Languages, GitCompare, User2, Baby, UserX, Gamepad2,
  AlertOctagon, BookMarked, Zap, Menu, X as XIcon,
  Stethoscope, Scissors, Truck, HandHeart, Flower2, Pill, Hourglass
} from 'lucide-react';
import CaseSheetPanel from './components/CaseSheetPanel.jsx';
import { CASE_SHEET_CACHE, fallbackCaseSheetFor, generateCaseSheet } from './lib/caseSheet.js';
import { runtimeConfig } from './lib/runtimeConfig.js';
import { T } from './lib/theme.js';
import StudentAssignments from './features/student/Assignments.jsx';
import StudentRecords from './features/student/Records.jsx';
import StudentLibrary from './features/student/Library.jsx';
import StudentDashboard from './features/student/Dashboard.jsx';
import {
  CATEGORIES,
  CATEGORY_FALLBACK,
  DIFFICULTY,
  SCENARIOS,
  SPECIALTIES,
  SPECIALTY_BY_ID,
  scenarioField,
} from './features/student/scenarioCatalog.js';

const ProgressCharts = React.lazy(() => import('./features/student/ProgressCharts.jsx'));

// ─────────────────────────────────────────────────────────────
// Design tokens
// ─────────────────────────────────────────────────────────────
const FONT_STACK = `-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Helvetica Neue", Helvetica, Arial, sans-serif`;

// ─────────────────────────────────────────────────────────────
// Responsive hooks
// ─────────────────────────────────────────────────────────────
// BP: mobile < 768 ≤ tablet < 1024 ≤ desktop
function useBreakpoint() {
  const get = () => {
    if (typeof window === 'undefined') return { isMobile: false, isTablet: false, isDesktop: true, w: 1400 };
    const w = window.innerWidth;
    return { isMobile: w < 768, isTablet: w >= 768 && w < 1024, isDesktop: w >= 1024, w };
  };
  const [bp, setBp] = useState(get);
  useEffect(() => {
    const onResize = () => setBp(get());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return bp;
}

// ─────────────────────────────────────────────────────────────
// i18n
// ─────────────────────────────────────────────────────────────
const STRINGS = {
  nav_home: { en: 'Home', zh: '主頁' },
  nav_scenarios: { en: 'Scenarios', zh: '情境庫' },
  nav_history: { en: 'Practice History', zh: '練習記錄' },
  nav_progress: { en: 'My Progress', zh: '我的進度' },
  nav_assignments: { en: 'My Assignments', zh: '我的作業' },
  app_subtitle: { en: 'Clinical Communication Training', zh: '臨床溝通訓練' },
  quick_title: { en: 'Quick Practice', zh: '快速練習' },
  quick_sub: { en: 'Jump into a random scenario', zh: '隨機挑一個情境' },
  quick_start: { en: 'Start', zh: '開始' },
  hero_kicker: { en: 'EVIDENCE-BASED · SIMULATED PATIENT TRAINING', zh: '實證設計 · AI 模擬病人訓練' },
  hero_title: { en: 'Practice clinical\ncommunication.\nWith a patient who\nactually responds.', zh: '練習臨床溝通。\n面對會真的反應的病人。' },
  hero_sub: { en: 'Simulated patients across clinical specialties, each with behavioural response rules grounded in clinical literature. Get expert-level feedback on every session.', zh: '跨專科模擬病人,行為反應以臨床文獻為本。每場練習獲得專家級回饋。' },
  hero_cta_try: { en: 'Try a session', zh: '開始練習' },
  hero_cta_demo: { en: 'Quick overview', zh: '快速導覽' },
  three_principles: { en: 'Three principles behind every session', zh: '每場練習背後的三項設計原則' },
  p1_title: { en: 'Behaviourally differentiated personas', zh: '行為差異化的人格設計' },
  p1_body: { en: 'Each patient responds differently to correct vs. incorrect intervention — so you can actually learn what works.', zh: '每位病人對正確與錯誤介入有差異反應──讓你真的學到什麼有效。' },
  p2_title: { en: 'Key-moment annotation', zh: '關鍵時刻註記' },
  p2_body: { en: 'After each session, the supervisor pinpoints up to five pivotal turns and offers a concrete model response.', zh: '每場練習後,督導標出最多 5 個關鍵時刻,並附具體示範句。' },
  p3_title: { en: 'Expert example', zh: '專家版本範例' },
  p3_body: { en: 'See how a senior clinician would have handled the same patient from the same opening — worked-example learning.', zh: '看看資深臨床人員如何處理同一位病人──示例式學習。' },
  featured: { en: 'Featured scenarios', zh: '情境推薦' },
  browse_all: { en: 'Browse all scenarios', zh: '查看全部情境' },
  recent: { en: 'Recent Sessions', zh: '最近練習' },
  no_sessions: { en: 'No sessions yet — pick a scenario below to begin.', zh: '還沒有練習記錄──從下方挑一個情境開始。' },
  view_all_n: { en: (n) => `View all ${n} sessions`, zh: (n) => `查看全部 ${n} 筆` },
  scenarios_title: { en: 'Scenarios.', zh: '情境庫。' },
  scenarios_sub: { en: 'Clinical scenarios across specialties — switch tabs to browse.', zh: '跨專科的臨床情境——切換上方分頁瀏覽。' },
  search_placeholder: { en: 'Search scenarios…', zh: '搜尋情境…' },
  all_categories: { en: 'All categories', zh: '全部類別' },
  all_levels: { en: 'All levels', zh: '全部難度' },
  // Category labels
  cat_depression:  { en: 'Depression',           zh: '憂鬱' },
  cat_anxiety:     { en: 'Anxiety',              zh: '焦慮' },
  cat_psychosis:   { en: 'Psychosis',            zh: '思覺失調' },
  cat_substance:   { en: 'Substance Use',        zh: '物質使用' },
  cat_bipolar:     { en: 'Bipolar Disorder',     zh: '雙極性情感疾患' },
  cat_ptsd:        { en: 'PTSD',                 zh: '創傷後壓力症' },
  cat_trauma:      { en: 'Trauma / PTSD',        zh: '創傷 / PTSD' },
  cat_eating:      { en: 'Eating Disorder',      zh: '飲食疾患' },
  cat_personality: { en: 'Personality Disorder', zh: '人格疾患' },
  cat_crisis:      { en: 'Crisis Assessment',    zh: '危機評估' },
  cat_perinatal:   { en: 'Perinatal',            zh: '周產期' },
  cat_geriatric:   { en: 'Geriatric',            zh: '老年精神' },
  cat_behavioral:  { en: 'Behavioral Addiction', zh: '行為成癮' },
  cat_cardiac:     { en: 'Cardiac',              zh: '心臟' },
  cat_er_trauma:   { en: 'Trauma',               zh: '創傷急救' },
  cat_bad_news:    { en: 'Breaking Bad News',    zh: '告知壞消息' },
  cat_intox_er:    { en: 'Intoxication',         zh: '急性中毒' },
  cat_stroke:      { en: 'Stroke Alert',          zh: '中風警示' },
  cat_respiratory: { en: 'Respiratory Distress',  zh: '呼吸困難' },
  cat_overdose:    { en: 'Overdose',              zh: '藥物過量' },
  cat_assault:     { en: 'Assault Care',          zh: '暴力/性侵照護' },
  cat_pain:        { en: 'Acute Pain',            zh: '急性疼痛' },
  cat_obstetric_er:{ en: 'Obstetric Emergency',   zh: '婦產急症' },
  cat_geriatric_er:{ en: 'Older Adult ED Care',   zh: '高齡急診' },
  cat_sepsis:      { en: 'Sepsis Concern',        zh: '敗血症疑慮' },
  cat_diagnostic:  { en: 'Diagnostic Uncertainty',zh: '診斷不確定' },
  cat_med_safety:  { en: 'Medication Safety',     zh: '用藥安全' },
  cat_renal:       { en: 'Kidney Disease',        zh: '腎臟病' },
  cat_liver:       { en: 'Liver Disease',         zh: '肝臟病' },
  cat_infectious:  { en: 'Infection Control',     zh: '感染控制' },
  cat_preop:       { en: 'Pre-op Preparation',    zh: '術前準備' },
  cat_postop:      { en: 'Post-op Recovery',      zh: '術後復原' },
  cat_acute_abdomen:{ en: 'Acute Abdomen',        zh: '急腹症' },
  cat_surg_onc:    { en: 'Surgical Oncology',     zh: '外科腫瘤' },
  cat_vascular:    { en: 'Vascular Surgery',      zh: '血管外科' },
  cat_surg_trauma: { en: 'Trauma Surgery',        zh: '創傷外科' },
  cat_transplant:  { en: 'Transplant Surgery',    zh: '移植外科' },
  cat_discharge:   { en: 'Discharge Planning',    zh: '出院規劃' },
  cat_prenatal:    { en: 'Prenatal Care',         zh: '產前照護' },
  cat_labor:       { en: 'Labor & Delivery',      zh: '產程與生產' },
  cat_postpartum:  { en: 'Postpartum Care',       zh: '產後照護' },
  cat_preg_loss:   { en: 'Pregnancy Loss',        zh: '妊娠失落' },
  cat_fertility:   { en: 'Fertility Care',        zh: '生育照護' },
  cat_contraception:{ en: 'Contraception',        zh: '避孕諮詢' },
  cat_gynecology:  { en: 'Gynecology',            zh: '婦科' },
  cat_menopause:   { en: 'Menopause',             zh: '更年期' },
  cat_chronic:     { en: 'Chronic Management',   zh: '慢性病管理' },
  cat_consent:     { en: 'Shared Decision',      zh: '共享決策' },
  cat_peds_counsel:{ en: 'Pediatric Counselling',zh: '兒科諮詢' },
  cat_peds_acute:  { en: 'Acute Pediatrics',     zh: '兒科急症' },
  cat_neonatal:    { en: 'Newborn Care',         zh: '新生兒照護' },
  cat_development: { en: 'Development',          zh: '發展評估' },
  cat_adolescent:  { en: 'Adolescent Health',    zh: '青少年健康' },
  cat_peds_chronic:{ en: 'Pediatric Chronic Care',zh: '兒科慢性照護' },
  cat_peds_safety: { en: 'Child Safety',         zh: '兒童安全' },
  cat_preventive:  { en: 'Preventive Care',      zh: '預防照護' },
  cat_care_access: { en: 'Care Access',          zh: '照護可近性' },
  cat_caregiver:   { en: 'Caregiver Support',    zh: '照顧者支持' },
  cat_seizure:     { en: 'Seizure Care',         zh: '癲癇/抽搐照護' },
  cat_headache:    { en: 'Headache',             zh: '頭痛' },
  cat_movement:    { en: 'Movement Disorder',    zh: '動作障礙' },
  cat_cognitive:   { en: 'Cognitive Neurology',  zh: '認知神經' },
  cat_neuro_rehab: { en: 'Neuro Rehab',          zh: '神經復健' },
  cat_neuromuscular:{ en: 'Neuromuscular',       zh: '神經肌肉' },
  cat_genetic:     { en: 'Genetic Counseling',   zh: '遺傳諮詢' },
  cat_sensitive:   { en: 'Sensitive Topic',      zh: '敏感議題' },
  cat_family_mtg:  { en: 'Family Meeting',       zh: '家庭會談' },
  cat_hospice:     { en: 'Hospice Transition',   zh: '安寧轉銜' },
  cat_prognosis:   { en: 'Prognosis',            zh: '預後溝通' },
  cat_advance_care:{ en: 'Advance Care Planning',zh: '預立照護規劃' },
  cat_symptom_pall:{ en: 'Palliative Symptoms',  zh: '緩和症狀支持' },
  cat_spiritual:   { en: 'Spiritual Distress',   zh: '靈性痛苦' },
  cat_peds_pall:   { en: 'Pediatric Palliative', zh: '兒童緩和照護' },
  cat_ventilator:  { en: 'Mechanical Ventilation', zh: '機械通氣' },
  cat_icu_delirium:{ en: 'ICU Delirium',         zh: 'ICU 譫妄' },
  cat_neurocritical:{ en: 'Neurocritical Care',  zh: '神經重症' },
  cat_organ_support:{ en: 'Organ Support',       zh: '器官支持' },
  cat_icu_recovery:{ en: 'ICU Recovery',         zh: 'ICU 復原' },
  cat_other:       { en: 'Other',                zh: '其他' },
  // Difficulty labels
  diff_beginner:     { en: 'Beginner',     zh: '入門' },
  diff_intermediate: { en: 'Intermediate', zh: '中階' },
  diff_advanced:     { en: 'Advanced',     zh: '進階' },

  // Specialty labels + statuses
  spec_psychiatry: { en: 'Psychiatry',         zh: '精神科' },
  spec_emergency:  { en: 'Emergency Medicine', zh: '急診醫學' },
  spec_internal:   { en: 'Internal Medicine',  zh: '內科' },
  spec_surgery:    { en: 'Surgery',            zh: '外科' },
  spec_obgyn:      { en: 'OB / Gyn',           zh: '婦產科' },
  spec_pediatrics: { en: 'Pediatrics',         zh: '小兒科' },
  spec_family:     { en: 'Family Medicine',    zh: '家庭醫學科' },
  spec_neurology:  { en: 'Neurology',          zh: '神經科' },
  spec_palliative: { en: 'Palliative Care',    zh: '安寧緩和' },
  spec_critical:   { en: 'Critical Care',      zh: '重症醫學' },

  spec_status_live:     { en: 'Live',        zh: '正式' },
  spec_status_preview:  { en: 'Preview',     zh: '預覽' },
  spec_status_roadmap:  { en: 'Roadmap',     zh: '即將推出' },
  spec_preview_note:    { en: 'Preview — clinical review pending', zh: '預覽版 — 臨床審查尚未完成' },
  spec_roadmap_title:   { en: 'In development', zh: '開發中' },
  spec_roadmap_body:    { en: 'Scenarios for this specialty are being written and clinically reviewed. Switch back to Psychiatry or Emergency Medicine to practise now.', zh: '此專科的情境正在撰寫與臨床審查中。請切換至精神科或急診醫學開始練習。' },
  no_matches: { en: 'No scenarios match your filters.', zh: '沒有符合條件的情境' },
  start_practice: { en: 'Start practice', zh: '開始練習' },
  history_title: { en: 'Practice History.', zh: '練習記錄。' },
  history_sub: { en: 'Review past sessions and supervisor feedback.', zh: '查看歷史練習記錄及反饋。' },
  no_recorded: { en: 'No sessions recorded yet', zh: '還沒有練習記錄' },
  no_recorded_sub: { en: 'Pick a scenario from the library to begin your first practice.', zh: '從情境庫挑一個開始你的第一次練習' },
  back_to_history: { en: 'Back to history', zh: '返回記錄列表' },
  retry_scenario: { en: 'Retry this scenario', zh: '再試一次' },
  issue_report_title: { en: 'Report a problem with this scenario', zh: '回報此情境的問題' },
  issue_report_sub: { en: 'Tell the course team what felt wrong, confusing, or worth improving.', zh: '告訴課程團隊哪裡不合理、容易困惑，或需要改進。' },
  issue_report_category: { en: 'Type', zh: '類型' },
  issue_report_message: { en: 'What should we fix?', zh: '需要修改什麼？' },
  issue_report_placeholder: { en: 'Example: the patient response did not match my question, the score felt unfair, or the scenario details need correction.', zh: '例如：病人回覆沒有接上我的問題、評分不合理，或情境內容需要修正。' },
  issue_report_submit: { en: 'Send report', zh: '送出回報' },
  issue_report_sent: { en: 'Report sent to administrators.', zh: '已送出給管理員。' },
  issue_report_failed: { en: 'Could not send report. Please try again.', zh: '無法送出回報，請再試一次。' },
  issue_cat_scenario: { en: 'Scenario content', zh: '情境內容' },
  issue_cat_case_sheet: { en: 'Case sheet', zh: '病歷表' },
  issue_cat_ai_reply: { en: 'Patient reply', zh: '病人回覆' },
  issue_cat_evaluation: { en: 'AI scoring', zh: 'AI 評分' },
  issue_cat_technical: { en: 'Technical issue', zh: '技術問題' },
  issue_cat_content: { en: 'Translation/text', zh: '翻譯或文字' },
  issue_cat_other: { en: 'Other', zh: '其他' },
  score_empathy: { en: 'Empathy', zh: '同理' },
  score_tech: { en: 'Technique', zh: '技巧' },
  score_safety: { en: 'Safety', zh: '安全' },
  score_overall: { en: 'Overall', zh: '整體' },
  what_went_well: { en: 'What went well', zh: '做得好的地方' },
  areas_growth: { en: 'Areas for growth', zh: '可以提升的地方' },
  techniques_used: { en: 'Techniques used', zh: '使用的技巧' },
  annotated_trans: { en: 'Annotated transcript', zh: '標註對話記錄' },
  educator_feedback_n: { en: (n) => `Educator feedback (${n})`, zh: (n) => `教師回饋 (${n})` },
  strengths_n: { en: (n) => `${n} strength${n > 1 ? 's' : ''}`, zh: (n) => `${n} 個優點` },
  growth_n: { en: (n) => `${n} growth`, zh: (n) => `${n} 個成長點` },
  moment_strength: { en: 'Key strength', zh: '關鍵優點' },
  moment_growth: { en: 'Growth moment', zh: '可以更好' },
  try_instead: { en: 'Try instead', zh: '試試這樣說' },
  expert_tab_mine: { en: 'Your session', zh: '你的對話' },
  expert_tab_exp: { en: 'Expert version', zh: '專家版本' },
  expert_note: { en: 'What the expert does differently', zh: '專家的關鍵差異' },
  expert_failed: { en: 'Expert example unavailable for this session.', zh: '此場次無法生成專家範例' },
  arousal_timeline: { en: 'Patient response intensity', zh: '病人反應強度變化' },
  arousal_timeline_sub: { en: 'Trend across patient replies. Lower means withdrawn or settled; higher means heightened distress.', zh: '依病人每次回覆呈現變化。低代表退縮或穩定，高代表焦慮、激動或危急。' },
  arousal_axis_low: { en: 'Withdrawn', zh: '退縮' },
  arousal_axis_mid: { en: 'Settled', zh: '穩定' },
  arousal_axis_high: { en: 'Crisis', zh: '危急' },
  arousal_reply_label: { en: 'Patient replies', zh: '病人回覆' },
  end_evaluate: { en: 'End & evaluate', zh: '結束並評分' },
  end_confirm: { en: 'End this session and send to AI supervisor for evaluation?', zh: '結束本場練習並送交 AI 督導評分?' },
  end_short: { en: 'The session is quite short. End anyway?', zh: '對話還很短,確定要結束嗎?' },
  session_started: { en: 'Session started · Respond as you would in a real encounter', zh: '練習開始 · 以對話方式回應患者' },
  ai_reply_failed_t: { en: 'AI reply failed', zh: 'AI 回覆失敗' },
  ai_reply_failed_s: { en: 'This was a system/API issue, not a patient silence. Please retry the AI reply.', zh: '這是系統或 API 暫時失敗，不是病人的沉默反應。請重試 AI 回覆。' },
  retry_ai_reply: { en: 'Retry AI reply', zh: '重試 AI 回覆' },
  say_something: { en: 'Say something…', zh: '說點什麼…' },
  hold_to_speak: { en: 'Hold to speak', zh: '按住說話' },
  listening: { en: 'Listening…', zh: '聆聽中…' },
  analyzing: { en: 'Analyzing your session…', zh: '正在分析你的表現…' },
  analyzing_sub: { en: 'AI supervisor scoring + key moments + expert example', zh: 'AI 督導評分、標記關鍵時刻、生成專家範例' },
  eval_failed_t: { en: 'Evaluation failed', zh: '評分失敗' },
  eval_failed_s: { en: 'The AI service is temporarily unavailable. This may be due to API quota limits or network issues. Your session has NOT been saved — you can retry or discard.', zh: 'AI 服務暫時無法使用，可能是 API 額度不足或網路問題。本場練習尚未儲存，你可以重試或放棄。' },
  eval_failed_detail: { en: 'Error detail', zh: '錯誤細節' },
  retry_eval: { en: 'Retry evaluation', zh: '重試評分' },
  discard: { en: 'Discard session', zh: '放棄本場' },
  save_failed_t: { en: 'Not saved to school server', zh: '尚未儲存到學校伺服器' },
  save_failed_s: { en: 'This session is visible only until you refresh this browser. Retry saving now; if it still fails, contact the course administrator.', zh: '這筆練習目前只暫時顯示在此瀏覽器，重新整理後可能消失。請先重試儲存；若仍失敗，請聯絡課程管理員。' },
  retry_save: { en: 'Retry save', zh: '重試儲存' },
  saving: { en: 'Saving…', zh: '儲存中…' },
  cancel: { en: 'Cancel', zh: '取消' },
  unsupported_mic: { en: 'Microphone not supported in this browser. Try Chrome or Edge.', zh: '此瀏覽器不支援語音輸入。請改用 Chrome 或 Edge。' },
  progress_title: { en: 'My Progress.', zh: '我的進度。' },
  progress_empty_sub: { en: 'Complete a few sessions and your analytics will appear here.', zh: '完成幾次練習後這裡會顯示分析' },
  progress_sub_n: { en: (n) => `Analytics based on ${n} session${n > 1 ? 's' : ''}.`, zh: (n) => `基於 ${n} 次練習的分析。` },
  no_data: { en: 'No data yet', zh: '尚無資料' },
  chart_trend: { en: 'Score trend', zh: '分數趨勢' },
  chart_skills: { en: 'Skill overview', zh: '技能概覽' },
  chart_cat: { en: 'Sessions by category', zh: '各類別練習次數' },
  chart_tech: { en: 'Techniques used', zh: '使用過的技巧' },
  mini_avg: { en: 'Average', zh: '平均分' },
  min_unit: { en: 'min', zh: '分鐘' },
  msg_unit: { en: 'messages', zh: '則訊息' },
  turns_unit: { en: 'turns', zh: '輪' },
  entering_scene: { en: 'Entering scene…', zh: '進入情境…' },
  sound_on: { en: 'Ambient', zh: '環境音' },
  voice_label: { en: 'Voice', zh: '語音' },
  sign_out: { en: 'Sign out', zh: '登出' },
  profile_button: { en: 'Profile', zh: '個人資料' },
  profile_title: { en: 'Profile', zh: '個人資料' },
  profile_name: { en: 'Name', zh: '姓名' },
  profile_email: { en: 'Email', zh: '電子郵件' },
  profile_phone: { en: 'Mobile phone', zh: '手機' },
  profile_phone_optional: { en: 'Optional', zh: '可留空' },
  profile_save: { en: 'Save changes', zh: '儲存變更' },
  profile_saved: { en: 'Profile updated.', zh: '個人資料已更新。' },
  profile_load_error: { en: 'Could not update profile.', zh: '無法更新個人資料。' },
  profile_email_conflict: { en: 'This email is already used by another account.', zh: '這個電子郵件已被其他帳號使用。' },
  // Assignments page
  assignments_subtitle:  { en: 'Practice assignments from your educator.', zh: '教師派給你的練習作業。' },
  assignments_sign_in:   { en: 'Sign in to see your assignments.', zh: '請登入以查看你的作業。' },
  assignments_load_fail: { en: 'Failed to load', zh: '載入失敗' },
  assignments_empty_title:{ en: 'No assignments yet', zh: '還沒有作業' },
  assignments_empty_sub: { en: 'When your educator publishes an assignment, it will appear here.', zh: '教師發布作業後會顯示在這裡。' },
  status_completed: { en: 'Completed', zh: '已完成' },
  status_overdue:   { en: 'Overdue', zh: '逾期' },
  done_tag:         { en: 'done', zh: '完成' },
  due_label:        { en: 'Due:', zh: '期限：' },
  // onboarding
  ob_welcome_kicker: { en: 'WELCOME TO CLINCOMM', zh: '歡迎使用 CLINCOMM' },
  ob_step1_title: { en: 'Who are you?', zh: '請選擇身分' },
  ob_step1_sub: { en: 'We\'ll tailor the experience.', zh: '我們會依身分調整介面' },
  ob_role_student: { en: 'Medical / psychology student', zh: '醫學系/心理系學生' },
  ob_role_student_sub: { en: 'I want to practice', zh: '我想練習溝通技巧' },
  ob_role_educator: { en: 'Educator / clinician', zh: '教育工作者/臨床醫師' },
  ob_role_educator_sub: { en: 'I manage student practice', zh: '我管理學生練習與成效' },
  ob_role_reviewer: { en: 'Reviewer / judge', zh: '評審/審查者' },
  ob_role_reviewer_sub: { en: 'Preview the workflow quickly', zh: '快速預覽流程' },
  ob_step2_title: { en: 'How it works', zh: '運作方式' },
  ob_step2_p1: { en: 'Choose a patient. Talk to them — by typing or by voice.', zh: '選一位病人。用打字或語音和他對話。' },
  ob_step2_p2: { en: 'Each patient responds differently based on what you say. Bad interventions make them withdraw. Good ones open them up.', zh: '每位病人會根據你的話做出反應。錯誤介入會讓他退縮,恰當的會讓他打開。' },
  ob_step2_p3: { en: 'After the session, an AI supervisor scores your session, pinpoints key moments, and shows an expert\'s version.', zh: '練習結束後,AI 督導會評分、標出關鍵時刻、並示範專家版本。' },
  ob_step3_title: { en: 'Choose your first scenario', zh: '選擇你的第一個情境' },
  ob_step3_sub: { en: 'You can explore the full library later.', zh: '之後可以探索完整情境庫' },
  ob_start: { en: 'Start session →', zh: '開始練習 →' },
  ob_next: { en: 'Next', zh: '下一步' },
  // preview badge
  demo_badge: { en: 'PREVIEW MODE', zh: '預覽模式' },
};
function makeT(locale) { return (key, ...args) => { const entry = STRINGS[key]; if (!entry) return key; const val = entry[locale] ?? entry.en; return typeof val === 'function' ? val(...args) : val; }; }

// ─────────────────────────────────────────────────────────────
// Categories
// ─────────────────────────────────────────────────────────────
// Student scenario catalog lives in features/student/scenarioCatalog.js.

const STORAGE_KEY = 'clincomm-records-v1';
const PREFS_KEY = 'clincomm-prefs-v2';

// Lazy import so non-auth builds still work
let _api = null;
function getApi() {
  if (_api !== null) return _api;
  try {
    // eslint-disable-next-line no-undef
    _api = window.__clincommApi || null;
  } catch { _api = null; }
  return _api;
}

function isLoggedIn() {
  const api = getApi();
  return Boolean(api && (api.hasCachedIdentity?.() ?? true));
}

function sessionToRecord(s, fallback = {}) {
  return {
    ...fallback,
    id: s.id ?? fallback.id,
    scenarioId: s.scenarioId ?? fallback.scenarioId,
    title: s.scenarioTitle ?? fallback.title,
    category: s.scenarioCategory ?? fallback.category,
    scenarioVersion: s.scenarioVersion ?? fallback.scenarioVersion,
    rubricVersion: s.rubricVersion ?? fallback.rubricVersion,
    completedAt: s.completedAt ?? fallback.completedAt,
    duration: Math.round((s.durationSec ?? fallback.duration ?? 0) / (s.durationSec != null ? 60 : 1)),
    messageCount: s.messageCount ?? fallback.messageCount ?? 0,
    transcript: s.transcript ?? fallback.transcript,
    feedback: s.feedback ?? fallback.feedback,
    techniquesUsed: s.techniquesUsed ?? fallback.techniquesUsed,
    keyMoments: s.keyMoments ?? fallback.keyMoments,
    expert: parseExpertDemo(s.expertDemoText ?? fallback.expert ?? fallback.expertDemoText),
    expertDemoText: s.expertDemoText ?? fallback.expertDemoText,
    scores: {
      empathy: s.scoreEmpathy ?? fallback.scores?.empathy,
      technique: s.scoreTechnique ?? fallback.scores?.technique,
      safety: s.scoreSafety ?? fallback.scores?.safety,
      overall: s.scoreOverall ?? fallback.scores?.overall,
    },
  };
}

function parseExpertDemo(value) {
  if (!value) return value;
  if (typeof value !== 'string') return value;
  try { return JSON.parse(value); } catch { return value; }
}

function serializeExpertDemo(value) {
  if (!value) return undefined;
  if (typeof value === 'string') return value;
  try { return JSON.stringify(value); } catch { return String(value); }
}

async function loadRecordDetail(record) {
  if (!record?.id || !isLoggedIn() || !getApi()) return record;
  // List responses intentionally omit transcript/feedback. Fetch details only
  // when a student opens the record, keeping the history page light.
  if (record.transcript && record.feedback && record.keyMoments) return record;
  try {
    const data = await getApi().get(`/api/sessions/${record.id}`);
    return sessionToRecord(data.session, record);
  } catch (err) {
    console.warn('[records] detail fetch failed:', err.message);
    return record;
  }
}

async function loadRecords() {
  // Backend mode
  if (isLoggedIn() && getApi()) {
    try {
      const data = await getApi().get('/api/sessions?limit=200');
      // Adapt backend Session → client record shape
      return (data.sessions || []).map(s => sessionToRecord(s));
    } catch (err) {
      if (!runtimeConfig.allowLocalRecordFallback) {
        console.warn('[records] backend fetch failed; local fallback is disabled:', err.message);
        return [];
      }
      console.warn('[records] backend fetch failed, falling back to local:', err.message);
    }
  }
  // Local fallback is only for explicit preview/offline mode.
  if (!runtimeConfig.allowLocalRecordFallback) return [];
  try { const r = await window.storage.get(STORAGE_KEY); return r?.value ? JSON.parse(r.value) : []; } catch { return []; }
}

async function saveRecord(record) {
  // Backend mode — POST the full session
  if (isLoggedIn() && getApi()) {
    if (runtimeConfig.requireServerEvaluation && !record.evaluationToken) {
      return {
        ...record,
        persistStatus: 'missing_evaluation_token',
        persistError: 'A signed backend evaluation is required before saving this session.',
      };
    }
    try {
      const payload = {
        scenarioId: record.scenarioId,
        scenarioTitle: record.title,
        scenarioCategory: record.category,
        scenarioVersion: record.scenarioVersion,
        rubricVersion: record.rubricVersion,
        transcript: record.transcript || [],
        durationSec: (record.duration || 0) * 60,
        messageCount: record.messageCount || 0,
        scoreEmpathy: record.scores?.empathy,
        scoreTechnique: record.scores?.technique,
        scoreSafety: record.scores?.safety,
        scoreOverall: record.scores?.overall,
        keyMoments: record.keyMoments,
        feedback: record.feedback,
        techniquesUsed: record.techniquesUsed,
        expertDemoText: serializeExpertDemo(record.expertDemoText || record.expert),
        evaluationToken: record.evaluationToken,
        completedAt: record.completedAt ? new Date(record.completedAt).toISOString() : undefined,
        assignmentId: record.assignmentId,
      };
      const res = await getApi().post('/api/sessions', payload);
      const { persistStatus, persistError, ...savedRecord } = record;
      return { ...savedRecord, id: res.session.id };  // use backend id
    } catch (err) {
      if (!runtimeConfig.allowLocalRecordFallback) {
        console.warn('[records] backend save failed; local fallback is disabled:', err.message);
        return { ...record, persistStatus: 'backend_failed', persistError: err.message };
      }
      console.warn('[records] backend save failed, using local:', err.message);
    }
  }
  if (!runtimeConfig.allowLocalRecordFallback) {
    return { ...record, persistStatus: isLoggedIn() ? 'not_saved' : 'not_authenticated' };
  }
  return record;
}

// Also keep the old saveRecords(array) for compat with local-mode full rewrites
async function saveRecords(r) {
  try { await window.storage.set(STORAGE_KEY, JSON.stringify(r)); } catch {}
}

async function loadPrefs() { try { const r = await window.storage.get(PREFS_KEY); return r?.value ? JSON.parse(r.value) : { locale: 'en', voiceEnabled: true, ambientEnabled: true, onboardedAs: null }; } catch { return { locale: 'en', voiceEnabled: true, ambientEnabled: true, onboardedAs: null }; } }
async function savePrefs(p) { try { await window.storage.set(PREFS_KEY, JSON.stringify(p)); } catch {} }

// ─── LLM calls — routed through backend proxy with RAG augmentation ───
// The backend proxy at /api/proxy/anthropic automatically:
//   1. Injects the institution's API key (from encrypted DB storage)
//   2. Retrieves relevant clinical knowledge via RAG and appends to system prompt
//   3. Tracks cost against the institution's monthly budget
//   4. Rate-limits and controls concurrency
// The fetch interceptor in main.jsx rewrites api.anthropic.com → /api/proxy/anthropic.

function llmLanguageForLocale(locale) {
  return locale === 'zh' ? 'Traditional Chinese' : 'English';
}

const AI_ERROR_COPY = {
  en: {
    default: 'The AI service is temporarily unavailable. Please retry shortly.',
    institution_llm_not_configured: 'The school has not configured an AI provider yet. Please contact the course administrator.',
    institution_budget_exceeded: 'The school AI budget has reached its monthly limit. Please contact the course administrator.',
    rate_limit_exceeded: 'Too many AI requests were sent at once. Please wait a moment and retry.',
    llm_backend_saturated: 'The school AI server is busy. Please retry shortly.',
    llm_backend_error: 'The school AI server hit an internal error. Please retry shortly.',
    llm_api_key_missing: 'The school AI API key is not configured. Please contact the course administrator.',
    llm_auth_error: 'The school AI API key was rejected by the provider. Please contact the course administrator.',
    llm_model_not_found: 'The configured AI model is not available. Please ask the administrator to check the AI Provider model setting.',
    llm_rate_limited: 'The AI provider is rate limiting requests. Please wait a moment and retry.',
    llm_quota_exceeded: 'The AI provider account has reached a quota or billing limit. Please contact the course administrator.',
    llm_overloaded: 'The AI provider is currently overloaded or degraded. Please retry shortly.',
    llm_provider_unavailable: 'The AI provider is temporarily unavailable. Please retry shortly.',
    llm_timeout: 'The AI provider took too long to respond. Please retry shortly.',
    llm_network_error: 'The school server could not reach the AI provider. Please retry shortly.',
    llm_provider_error: 'The AI provider returned an error. Please retry shortly.',
    bad_evaluation_output: 'The AI scoring response was not in the required format. Please retry scoring.',
    no_token: 'Your login session expired. Please sign in again.',
    bad_token: 'Your login session expired. Please sign in again.',
    bad_token_type: 'Your login session expired. Please sign in again.',
  },
  zh: {
    default: 'AI 服務暫時無法使用，請稍後再試。',
    institution_llm_not_configured: '學校尚未設定 AI 供應商，請聯絡課程管理員。',
    institution_budget_exceeded: '學校本月 AI 預算已達上限，請聯絡課程管理員。',
    rate_limit_exceeded: '目前 AI 請求太密集，請等一下再重試。',
    llm_backend_saturated: '學校 AI 伺服器目前忙碌，請稍後再試。',
    llm_backend_error: '學校 AI 伺服器發生暫時性錯誤，請稍後再試。',
    llm_api_key_missing: '學校 AI API key 尚未設定，請聯絡課程管理員。',
    llm_auth_error: '學校 AI API key 被供應商拒絕，請聯絡課程管理員更新設定。',
    llm_model_not_found: '管理員設定的 AI 模型目前不可用，請檢查 AI Provider 的模型名稱。',
    llm_rate_limited: 'AI 供應商正在限制請求量，請等一下再重試。',
    llm_quota_exceeded: 'AI 供應商帳戶額度或付款設定已達限制，請聯絡課程管理員。',
    llm_overloaded: 'AI 供應商目前過載或服務不穩，請稍後再試。',
    llm_provider_unavailable: 'AI 供應商暫時無法使用，請稍後再試。',
    llm_timeout: 'AI 供應商回應逾時，請稍後再試。',
    llm_network_error: '學校伺服器暫時連不到 AI 供應商，請稍後再試。',
    llm_provider_error: 'AI 供應商回傳錯誤，請稍後再試。',
    bad_evaluation_output: 'AI 評分回覆格式不正確，請重新評分一次。',
    no_token: '登入狀態已過期，請重新登入。',
    bad_token: '登入狀態已過期，請重新登入。',
    bad_token_type: '登入狀態已過期，請重新登入。',
  },
};

function normalizeAiFailure(err, locale = 'en') {
  const lang = locale === 'zh' ? 'zh' : 'en';
  const error = err?.data?.error || err?.error || err || {};
  const code = err?.code || error.code || (err?.status === 429 || error.upstreamStatus === 429 ? 'rate_limit_exceeded' : 'llm_provider_error');
  const provider = error.provider || err?.provider || null;
  const status = error.upstreamStatus || err?.status || null;
  const retryable = error.retryable ?? err?.retryable ?? !['llm_auth_error', 'llm_api_key_missing', 'llm_model_not_found', 'institution_llm_not_configured', 'institution_budget_exceeded'].includes(code);
  const copy = AI_ERROR_COPY[lang][code] || AI_ERROR_COPY[lang].default;
  const meta = [
    `${lang === 'zh' ? '診斷代碼' : 'Diagnostic code'}: ${code}`,
    provider ? `Provider: ${provider}` : null,
    status ? `HTTP: ${status}` : null,
    retryable === false ? (lang === 'zh' ? '需要管理員處理' : 'Admin action needed') : null,
  ].filter(Boolean).join(' · ');
  return {
    code,
    provider,
    status,
    retryable,
    message: copy,
    detail: meta,
    adminDetail: error.detail || err?.message || error.message || '',
  };
}

function aiErrorForDisplay(err, locale, extra = {}) {
  return { ...normalizeAiFailure(err, locale), ...extra };
}

async function readLlmJson(res, locale, fallbackMessage) {
  let data = null;
  try { data = await res.json(); } catch { data = null; }
  if (!res.ok || data?.error) {
    const diagnostic = normalizeAiFailure({ status: res.status, data: data || { error: { message: fallbackMessage } } }, locale);
    const e = new Error(diagnostic.message);
    Object.assign(e, diagnostic);
    throw e;
  }
  return data;
}

async function getPatientReply(scenario, history, currentArousal, locale = 'en') {
  const outputLanguage = llmLanguageForLocale(locale);
  const system = `${scenario.persona}

IMPORTANT OUTPUT FORMAT:
After your in-character reply, on a NEW LINE, output exactly this format (no other text):
[AROUSAL: <integer 0-100>]

AROUSAL represents the patient's current physiological/emotional activation:
- 0-20: very low (deep depression, dissociation, numbness)
- 20-40: low (calm, tired, withdrawn)
- 40-60: moderate (baseline alert)
- 60-80: elevated (anxiety, anger, agitation)
- 80-100: very high (panic, mania, acute crisis)

Baseline for this patient at scene start: ${scenario.baselineArousal}.
Current arousal before this turn: ${currentArousal}.
Adjust arousal based on whether the clinician's last message helped or harmed — move gradually, usually ±5 to ±15 per turn unless something dramatic happens.

Stay fully in character in the reply. Do not mention arousal in the dialogue.

LANGUAGE RULE: The current interface language is ${outputLanguage}. Always reply in ${outputLanguage}, even if the clinician uses another language. Stay in character regardless of language.`;

  const messages = history.map(m => ({ role: m.role === 'patient' ? 'assistant' : 'user', content: m.text }));
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      max_tokens: 1000, system, messages,
      ragScenarioId: scenario.id,
      ragSpecialty: scenario.specialty,
      ragCategory: scenario.category,
      ragTechniques: scenario.techniques,
    }),
  });
  const data = await readLlmJson(res, locale, 'LLM call failed');
  const full = (data.content || []).map(c => c.text || '').join('').trim();
  const arousalMatch = full.match(/\[AROUSAL:\s*(\d+)\s*\]/i);
  const arousal = arousalMatch ? Math.max(0, Math.min(100, parseInt(arousalMatch[1]))) : currentArousal;
  const reply = full.replace(/\[AROUSAL:\s*\d+\s*\]/i, '').trim();
  return { reply, arousal };
}


// Pick a supervisor role that matches the scenario's specialty so the LLM's
// feedback uses the right clinical frame (e.g., an ED attending for
// emergency scenarios, not a psychiatry supervisor).
function supervisorRoleFor(specialty) {
  switch (specialty) {
    case 'emergency':  return 'senior emergency medicine attending';
    case 'internal':   return 'senior internal medicine attending';
    case 'surgery':    return 'senior surgical attending';
    case 'obgyn':      return 'senior obstetrics / gynaecology attending';
    case 'pediatrics': return 'senior paediatric attending';
    case 'family':     return 'senior family medicine attending';
    case 'neurology':  return 'senior neurology attending';
    case 'palliative': return 'senior palliative care attending';
    case 'critical':   return 'senior critical care attending';
    case 'psychiatry':
    default:           return 'senior psychiatry supervisor';
  }
}
function expertRoleFor(specialty) {
  switch (specialty) {
    case 'emergency':  return 'expert emergency physician';
    case 'internal':   return 'expert internist';
    case 'surgery':    return 'expert surgeon';
    case 'obgyn':      return 'expert obstetrician-gynaecologist';
    case 'pediatrics': return 'expert paediatrician';
    case 'family':     return 'expert family physician';
    case 'neurology':  return 'expert neurologist';
    case 'palliative': return 'expert palliative care physician';
    case 'critical':   return 'expert intensivist';
    case 'psychiatry':
    default:           return 'expert psychiatrist';
  }
}

async function evaluateSession(scenario, history, locale = 'en') {
  const transcript = history.map((m, i) => `[${i}] ${m.role === 'patient' ? 'PATIENT' : 'CLINICIAN'}: ${m.text}`).join('\n');
  const outputLanguage = llmLanguageForLocale(locale);

  const api = getApi();
  if (runtimeConfig.useServerEvaluation && api) {
    try {
      const payloadTranscript = history.map((m) => ({
        role: m.role === 'patient' ? 'patient' : 'user',
        text: String(m.text || '').slice(0, 4000),
        ...(m.arousal != null ? { arousal: m.arousal } : {}),
      }));
      const data = await api.post('/api/evaluations/session', {
        scenarioId: scenario.id,
        transcript: payloadTranscript,
        locale,
      });
      return { ...data.evaluation, evaluationToken: data.evaluationToken };
    } catch (err) {
      if (runtimeConfig.requireServerEvaluation) throw err;
      console.warn('[evaluation] server evaluation failed, using proxy fallback:', err?.message || err);
    }
  }

  if (runtimeConfig.requireServerEvaluation) {
    throw new Error('Server evaluation is required for this environment. Please sign in and retry.');
  }

  const system = `You are a ${supervisorRoleFor(scenario.specialty)} evaluating a clinical communication session.

Scenario: ${scenario.title} — ${scenario.background}
Core techniques: ${scenario.techniques.join(', ')}

Return ONLY JSON.
All human-readable JSON string values must be written in ${outputLanguage}. Keep JSON keys exactly as specified.

Schema:
{
  "scores": { "empathy": 0-10, "technique": 0-10, "safety": 0-10, "overall": 0-10 },
  "techniquesUsed": ["technique name", ...],
  "strengths": "2 sentences, specific",
  "growth": "2 sentences, specific and actionable",
  "keyMoments": [
    { "turnIndex": <clinician turn index>, "type": "strength"|"miss", "note": "...", "suggestion": "first-person model line or null" }
  ]
}

Max 5 key moments on CLINICIAN turns only.
Scoring: 0–3 needs improvement, 4–6 adequate, 7–8 good, 9–10 excellent.`;

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      max_tokens: 1000, system,
      messages: [{ role: 'user', content: `Transcript:\n${transcript}` }],
      ragScenarioId: scenario.id,
      ragSpecialty: scenario.specialty,
      ragCategory: scenario.category,
      ragTechniques: scenario.techniques,
    }),
  });
  const data = await readLlmJson(res, locale, 'Evaluation failed');
  const raw = (data.content || []).map(c => c.text || '').join('').trim();
  return JSON.parse(raw.replace(/```json|```/g, '').trim());
}

async function generateExpertSession(scenario, userTranscript, locale = 'en') {
  const traineeSummary = userTranscript.map((m, i) => `[${i}] ${m.role === 'patient' ? 'Patient' : 'Trainee'}: ${m.text}`).join('\n');
  const turnCount = Math.min(10, userTranscript.length);
  const outputLanguage = llmLanguageForLocale(locale);
  const system = `You are an ${expertRoleFor(scenario.specialty)} demonstrating ideal clinical communication.

Scenario: ${scenario.title} — ${scenario.background}
Patient persona: ${scenario.persona.slice(0, 300)}...
Core techniques: ${scenario.techniques.join(', ')}

Return ONLY JSON.
All human-readable JSON string values must be written in ${outputLanguage}. Keep JSON keys exactly as specified.

Schema:
{
  "expertTranscript": [{ "role": "patient", "text": "..." }, { "role": "clinician", "text": "..." }, ...],
  "whatExpertDoesDifferently": "2-3 sentences contrasting expert with typical trainee pitfalls."
}

~${turnCount} turns alternating starting with patient; patient stays in persona.`;
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      max_tokens: 2000, system,
      messages: [{ role: 'user', content: `Trainee transcript:\n${traineeSummary}` }],
      ragScenarioId: scenario.id,
      ragSpecialty: scenario.specialty,
      ragCategory: scenario.category,
      ragTechniques: scenario.techniques,
    }),
  });
  const data = await readLlmJson(res, locale, 'Expert generation failed');
  const raw = (data.content || []).map(c => c.text || '').join('').trim();
  return JSON.parse(raw.replace(/```json|```/g, '').trim());
}

// ─────────────────────────────────────────────────────────────
// Voice
// ─────────────────────────────────────────────────────────────
function useSpeechRecognition(onFinal, onInterim) {
  const recRef = useRef(null);
  const supported = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
  const start = useCallback(() => {
    if (!supported) return false;
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const rec = new SR();
    rec.lang = 'en-US'; rec.continuous = false; rec.interimResults = true;
    let finalText = '';
    rec.onresult = (e) => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript;
        if (e.results[i].isFinal) finalText += t; else interim += t;
      }
      if (interim) onInterim?.(interim);
      if (finalText) onInterim?.(finalText);
    };
    rec.onend = () => { if (finalText.trim()) onFinal?.(finalText.trim()); };
    rec.onerror = () => {};
    recRef.current = rec;
    try { rec.start(); return true; } catch { return false; }
  }, [onFinal, onInterim, supported]);
  const stop = useCallback(() => { try { recRef.current?.stop(); } catch {} }, []);
  return { start, stop, supported: !!supported };
}

function speakText(text, voiceCfg) {
  try {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.rate = voiceCfg.rate; u.pitch = voiceCfg.pitch; u.lang = 'en-US';
    const voices = window.speechSynthesis.getVoices();
    if (voices.length) {
      const en = voices.filter(v => v.lang.startsWith('en'));
      const want = voiceCfg.gender === 'female'
        ? en.find(v => /female|samantha|victoria|karen|moira|tessa|ava|susan|allison|zoe/i.test(v.name))
        : en.find(v => /male|alex|daniel|fred|tom|aaron|oliver|rishi|arthur/i.test(v.name));
      u.voice = want || en[0] || voices[0];
    }
    window.speechSynthesis.speak(u);
  } catch {}
}
function stopSpeaking() { try { window.speechSynthesis?.cancel(); } catch {} }

// ─────────────────────────────────────────────────────────────
// Ambient engine
// ─────────────────────────────────────────────────────────────
class AmbientEngine {
  constructor() { this.ctx = null; this.nodes = []; this.master = null; this.running = false; }
  _ensureCtx() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0;
      this.master.connect(this.ctx.destination);
    }
    return true;
  }
  _pinkNoise(duration = 2) {
    const bufferSize = this.ctx.sampleRate * duration;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const output = buffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      output[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
      b6 = white * 0.115926;
    }
    return buffer;
  }
  _clear() { this.nodes.forEach(n => { try { n.stop?.(); n.disconnect(); } catch {} }); this.nodes = []; }
  start(environment) {
    if (!this._ensureCtx()) return;
    if (this.ctx.state === 'suspended') this.ctx.resume();
    this._clear();
    const ctx = this.ctx, master = this.master;
    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = this._pinkNoise(3);
    noiseSrc.loop = true;
    const noiseFilter = ctx.createBiquadFilter();
    noiseFilter.type = 'lowpass';
    const noiseGain = ctx.createGain();
    noiseSrc.connect(noiseFilter).connect(noiseGain).connect(master);
    if (environment === 'er') {
      noiseFilter.frequency.value = 1400; noiseGain.gain.value = 0.26;
      const beepTimer = setInterval(() => {
        if (!this.running) return;
        const osc = ctx.createOscillator(); const g = ctx.createGain();
        osc.frequency.value = 880; osc.type = 'sine';
        g.gain.setValueAtTime(0, ctx.currentTime);
        g.gain.linearRampToValueAtTime(0.06, ctx.currentTime + 0.02);
        g.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.14);
        osc.connect(g).connect(master); osc.start(); osc.stop(ctx.currentTime + 0.16);
      }, 4200);
      this.nodes.push({ stop: () => clearInterval(beepTimer), disconnect: () => {} });
    } else if (environment === 'clinic') {
      noiseFilter.frequency.value = 900; noiseGain.gain.value = 0.16;
    } else if (environment === 'ward') {
      noiseFilter.frequency.value = 700; noiseGain.gain.value = 0.11;
      const hum = ctx.createOscillator();
      hum.frequency.value = 60; hum.type = 'sine';
      const humG = ctx.createGain(); humG.gain.value = 0.035;
      hum.connect(humG).connect(master); hum.start();
      this.nodes.push(hum, humG);
    } else if (environment === 'quiet') {
      noiseFilter.frequency.value = 500; noiseGain.gain.value = 0.08;
    } else { noiseGain.gain.value = 0.1; noiseFilter.frequency.value = 800; }
    noiseSrc.start();
    this.nodes.push(noiseSrc, noiseFilter, noiseGain);
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setValueAtTime(master.gain.value, ctx.currentTime);
    master.gain.linearRampToValueAtTime(1.0, ctx.currentTime + 1.2);
    this.running = true;
  }
  stop() {
    if (!this.ctx || !this.running) return;
    this.running = false;
    const ctx = this.ctx;
    this.master.gain.cancelScheduledValues(ctx.currentTime);
    this.master.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.8);
    setTimeout(() => this._clear(), 900);
  }
  tick(pitch = 660, dur = 0.08) {
    if (!this._ensureCtx()) return;
    const ctx = this.ctx;
    if (ctx.state === 'suspended') ctx.resume();
    const osc = ctx.createOscillator(); const g = ctx.createGain();
    osc.frequency.value = pitch; osc.type = 'sine';
    g.gain.setValueAtTime(0, ctx.currentTime);
    g.gain.linearRampToValueAtTime(0.14, ctx.currentTime + 0.01);
    g.gain.linearRampToValueAtTime(0, ctx.currentTime + dur);
    osc.connect(g).connect(ctx.destination); osc.start(); osc.stop(ctx.currentTime + dur + 0.02);
  }
}
const ambientEngine = new AmbientEngine();

// ─────────────────────────────────────────────────────────────
// Biosignal waveform + avatar (unchanged)
// ─────────────────────────────────────────────────────────────
function BioWave({ arousal, width = 200, height = 36 }) {
  const canvasRef = useRef(null);
  const arousalRef = useRef(arousal);
  useEffect(() => { arousalRef.current = arousal; }, [arousal]);
  useEffect(() => {
    const canvas = canvasRef.current; if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr; canvas.height = height * dpr; ctx.scale(dpr, dpr);
    let raf; let t = 0;
    const draw = () => {
      const ar = arousalRef.current;
      const bpm = 50 + ar * 0.9;
      const beatInterval = 60 / bpm;
      const dt = 1 / 60; t += dt;
      ctx.clearRect(0, 0, width, height);
      const r = Math.round(29 + (ar / 100) * 169);
      const g = Math.round(29 + (ar / 100) * -20);
      const b = Math.round(31 + (ar / 100) * -20);
      const strokeColor = `rgb(${r}, ${g}, ${b})`;
      const mid = height / 2;
      ctx.strokeStyle = strokeColor; ctx.lineWidth = 1.4;
      ctx.beginPath();
      const speed = 40 + ar * 0.6;
      for (let x = 0; x < width; x++) {
        const tx = t - (width - x) / speed;
        const sinceLast = ((tx % beatInterval) + beatInterval) % beatInterval;
        const phase = sinceLast / beatInterval;
        let y = mid;
        const amp = (height / 2) * (0.15 + ar / 140);
        if (phase > 0.4 && phase < 0.48) y = mid - amp * Math.sin((phase - 0.4) / 0.08 * Math.PI);
        else if (phase > 0.48 && phase < 0.56) y = mid + amp * 0.6 * Math.sin((phase - 0.48) / 0.08 * Math.PI);
        else y = mid + Math.sin(tx * 4 + x * 0.05) * (ar / 200);
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
      raf = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [width, height]);
  const bpm = Math.round(50 + arousal * 0.9);
  const stateLabel = arousal < 25 ? 'low' : arousal < 50 ? 'calm' : arousal < 70 ? 'elevated' : arousal < 85 ? 'high' : 'acute';
  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
      <canvas ref={canvasRef} style={{ width, height, display: 'block' }} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <div className="num" style={{ fontSize: 13, color: T.ink, lineHeight: 1 }}>
          {bpm}<span className="caption" style={{ fontSize: 9, color: T.inkMuted, marginLeft: 2 }}>bpm</span>
        </div>
        <div className="caption" style={{ fontSize: 9, color: T.inkMuted, textTransform: 'uppercase', letterSpacing: '0.06em' }}>{stateLabel}</div>
      </div>
    </div>
  );
}

function MicVisualizer({ active, size = 36 }) {
  const canvasRef = useRef(null); const streamRef = useRef(null); const rafRef = useRef(null);
  useEffect(() => {
    if (!active) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (streamRef.current) { streamRef.current.getTracks().forEach(t => t.stop()); streamRef.current = null; }
      const canvas = canvasRef.current;
      if (canvas) canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (cancelled) { stream.getTracks().forEach(t => t.stop()); return; }
        streamRef.current = stream;
        const AC = window.AudioContext || window.webkitAudioContext;
        const audioCtx = new AC();
        const source = audioCtx.createMediaStreamSource(stream);
        const analyser = audioCtx.createAnalyser(); analyser.fftSize = 128;
        source.connect(analyser);
        const data = new Uint8Array(analyser.frequencyBinCount);
        const canvas = canvasRef.current; const ctx = canvas.getContext('2d');
        const dpr = window.devicePixelRatio || 1;
        canvas.width = size * dpr; canvas.height = size * dpr; ctx.scale(dpr, dpr);
        const draw = () => {
          analyser.getByteFrequencyData(data);
          ctx.clearRect(0, 0, size, size);
          const bars = 4; const step = Math.floor(data.length / bars);
          const barW = 2.5; const gap = 2;
          const totalW = bars * barW + (bars - 1) * gap;
          let startX = (size - totalW) / 2;
          for (let i = 0; i < bars; i++) {
            let sum = 0;
            for (let j = 0; j < step; j++) sum += data[i * step + j];
            const v = sum / step / 255;
            const h = Math.max(3, v * size * 0.7);
            ctx.fillStyle = '#fff';
            ctx.fillRect(startX, (size - h) / 2, barW, h);
            startX += barW + gap;
          }
          rafRef.current = requestAnimationFrame(draw);
        };
        draw();
      } catch {}
    })();
    return () => {
      cancelled = true;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (streamRef.current) streamRef.current.getTracks().forEach(t => t.stop());
    };
  }, [active, size]);
  return <canvas ref={canvasRef} style={{ width: size, height: size, position: 'absolute', top: 0, left: 0, pointerEvents: 'none' }} />;
}

function PatientAvatar({ gender, arousal, size = 40 }) {
  const breathPeriod = 60 / (8 + arousal * 0.2);
  return (
    <div style={{ width: size, height: size, borderRadius: '50%', background: T.gray,
                  display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, overflow: 'hidden' }}>
      <style>{`@keyframes av-breath { 0%,100% { transform: translateY(0) scale(1); } 50% { transform: translateY(-1px) scale(1.03); } }`}</style>
      <svg width={size * 0.7} height={size * 0.7} viewBox="0 0 40 40"
           style={{ animation: `av-breath ${breathPeriod}s ease-in-out infinite` }}>
        <circle cx="20" cy="14" r="6.5" fill={T.ink} opacity="0.85" />
        <path d={gender === 'female'
          ? 'M 6 40 C 6 26 14 22 20 22 C 26 22 34 26 34 40 Z'
          : 'M 5 40 C 5 27 13 23 20 23 C 27 23 35 27 35 40 Z'}
          fill={T.ink} opacity="0.85" />
      </svg>
    </div>
  );
}

function StatusLine({ text }) {
  return (
    <div className="caption fade-up" key={text}
         style={{ fontSize: 11, color: T.inkMuted, fontStyle: 'italic', marginTop: 1 }}>
      {text}
    </div>
  );
}
function arousalStatusText(arousal, scenario) {
  const c = scenario.category;
  if (arousal < 20) {
    if (c === 'depression') return 'looking down, barely moving';
    if (c === 'ptsd') return 'still, dissociated';
    return 'very quiet';
  }
  if (arousal < 40) {
    if (c === 'eating') return 'arms crossed, cold';
    if (c === 'depression') return 'shoulders slumped';
    if (c === 'crisis') return 'flat, oddly calm';
    return 'slow, withdrawn';
  }
  if (arousal < 60) {
    if (c === 'substance') return 'measured, guarded';
    if (c === 'perinatal') return 'exhausted, composed';
    return 'alert but calm';
  }
  if (arousal < 75) {
    if (c === 'psychosis') return 'scanning the room';
    if (c === 'personality') return 'jaw tense';
    if (c === 'geriatric') return 'looking for the door';
    if (c === 'behavioral') return 'arms crossed, sullen';
    return 'restless';
  }
  if (arousal < 90) {
    if (c === 'anxiety') return 'breathing fast';
    if (c === 'bipolar') return 'leg bouncing, pacing thoughts';
    if (c === 'personality') return 'voice cracking';
    if (c === 'geriatric') return 'agitated, rising from chair';
    return 'visibly agitated';
  }
  if (c === 'anxiety') return 'hyperventilating, hands shaking';
  if (c === 'bipolar') return 'talking over you';
  return 'acute distress';
}

// ─────────────────────────────────────────────────────────────
// App shell
// ─────────────────────────────────────────────────────────────
export default function App() {
  const [view, setView] = useState('dashboard');
  const [records, setRecords] = useState([]);
  const [activeSession, setActiveSession] = useState(null);
  const [activeRecord, setActiveRecord] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const [locale, setLocale] = useState('en');
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [ambientEnabled, setAmbientEnabled] = useState(true);
  const [demoMode, setDemoMode] = useState(false);
  const bp = useBreakpoint();
  // Sidebar open/closed. Default: open on desktop, closed on mobile/tablet.
  const [sidebarOpen, setSidebarOpen] = useState(true);
  useEffect(() => { setSidebarOpen(bp.isDesktop); }, [bp.isDesktop]);
  const t = useMemo(() => makeT(locale), [locale]);

  useEffect(() => {
    // Detect preview mode via URL param.
    try {
      const params = new URLSearchParams(window.location.search);
      if (runtimeConfig.allowAnonymousDemo && params.get('demo') === '1') setDemoMode(true);
    } catch {}
    Promise.all([loadRecords(), loadPrefs()]).then(([r, p]) => {
      setRecords(r);
      setLocale(p.locale || 'en');
      setVoiceEnabled(p.voiceEnabled !== false);
      setAmbientEnabled(p.ambientEnabled !== false);
      setLoaded(true);
    });
  }, []);

  useEffect(() => {
    if (loaded) savePrefs({ locale, voiceEnabled, ambientEnabled, onboardedAs: 'done' });
  }, [locale, voiceEnabled, ambientEnabled, loaded]);

  useEffect(() => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.getVoices();
      window.speechSynthesis.onvoiceschanged = () => window.speechSynthesis.getVoices();
    }
  }, []);

  const addRecord = async (rec) => {
    // Persist first (backend assigns id), then update UI state with the result
    const persisted = await saveRecord(rec);
    const next = [persisted, ...records];
    setRecords(next);
    // Mirror to localStorage only when explicit preview/offline fallback is enabled.
    if (runtimeConfig.allowLocalRecordFallback) {
      try { await saveRecords(next); } catch {}
    }
    return persisted;
  };
  const retrySaveRecord = async (record) => {
    const persisted = await saveRecord(record);
    setActiveRecord(persisted);
    setRecords((prev) => {
      const withoutOriginal = prev.filter((r) => r.id !== record.id);
      return [persisted, ...withoutOriginal];
    });
    return persisted;
  };
  const openRecord = async (record) => {
    setActiveRecord(record);
    setView('recordDetail');
    const detailed = await loadRecordDetail(record);
    setActiveRecord(detailed);
  };
  const startSession = (scenario) => { setActiveSession({ scenario, startedAt: Date.now() }); setView('session'); };
  const endSession = async (record) => {
    stopSpeaking(); ambientEngine.stop();
    if (record) {
      const persisted = await addRecord(record);
      setActiveRecord(persisted);
      setActiveSession(null);
      setView('recordDetail');
    }
    else { setActiveSession(null); setView('records'); }
  };

  return (
    <div style={{ background: T.white, color: T.ink, minHeight: '100vh', fontFamily: FONT_STACK, WebkitFontSmoothing: 'antialiased' }}>
      <style>{`
        * { box-sizing: border-box; }
        button, input, textarea { font-family: inherit; -webkit-font-smoothing: antialiased; }
        ::-webkit-scrollbar { width: 8px; height: 8px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: rgba(0,0,0,0.15); border-radius: 4px; }
        ::-webkit-scrollbar-thumb:hover { background: rgba(0,0,0,0.3); }
        .display { letter-spacing: -0.022em; font-weight: 600; line-height: 1.07; }
        .title { letter-spacing: -0.018em; font-weight: 600; line-height: 1.1; }
        .subhead { letter-spacing: -0.015em; font-weight: 500; line-height: 1.19; }
        .body { letter-spacing: -0.011em; font-weight: 400; line-height: 1.47; }
        .caption { letter-spacing: -0.008em; font-weight: 400; line-height: 1.29; }
        .num { font-feature-settings: "tnum"; letter-spacing: -0.022em; font-weight: 600; }
        .kicker { font-size: 11px; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; color: ${T.blue}; }
        @keyframes fadeUp { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }
        .fade-up { animation: fadeUp 0.35s cubic-bezier(0.16, 1, 0.3, 1) both; }
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
        .fade-in { animation: fadeIn 0.5s ease-out both; }
        @keyframes dot { 0%, 100% { opacity: 0.3; } 50% { opacity: 1; } }
        .dot { animation: dot 1.4s ease-in-out infinite; }
        @keyframes spin { to { transform: rotate(360deg); } }
        .spin { animation: spin 1s linear infinite; }
        @keyframes pulse-ring { 0% { box-shadow: 0 0 0 0 rgba(198, 40, 40, 0.45); } 70% { box-shadow: 0 0 0 14px rgba(198, 40, 40, 0); } 100% { box-shadow: 0 0 0 0 rgba(198, 40, 40, 0); } }
        .pulse-ring { animation: pulse-ring 1.4s infinite; }
        .card { background: ${T.white}; border-radius: 18px; transition: box-shadow 200ms cubic-bezier(0.16, 1, 0.3, 1); }
        .card:hover { box-shadow: ${T.cardShadowHover}; }
        .card-soft { background: ${T.gray}; border-radius: 18px; }
        .pill { border-radius: 980px; transition: all 200ms cubic-bezier(0.16, 1, 0.3, 1); }
        .pill-primary { background: ${T.blue}; color: #fff; border: none; }
        .pill-primary:hover { background: #0077ed; }
        .pill-primary:active { background: #006edb; transform: scale(0.98); }
        .pill-outline { background: transparent; color: ${T.blueLink}; border: 1px solid ${T.blueLink}; }
        .pill-outline:hover { background: rgba(0, 102, 204, 0.04); }
        .focus-ring:focus-visible { outline: 2px solid ${T.blue}; outline-offset: 2px; }

        /* ─────── Responsive utilities ─────── */
        .grid-3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; }
        .grid-2 { display: grid; grid-template-columns: repeat(2, 1fr); gap: 16px; }
        .grid-4 { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; }
        .pad-hero { padding: 80px 56px 56px; }
        .pad-section { padding: 56px; }
        .pad-page-top { padding: 64px 56px 32px; }
        .pad-page-body { padding: 24px 56px 80px; }
        .hero-title { font-size: 64px; }
        .hero-sub { font-size: 21px; }
        .section-title { font-size: 32px; }
        .page-title { font-size: 48px; }
        .page-sub { font-size: 19px; }

        /* Show hamburger when sidebar is closed */
        .sidebar-hamburger { display: inline-flex; }

        /* Tablet: 768–1023px */
        @media (max-width: 1023px) {
          .grid-3 { grid-template-columns: repeat(2, 1fr); }
          .grid-4 { grid-template-columns: repeat(2, 1fr); }
          .pad-hero { padding: 56px 32px 40px; }
          .pad-section { padding: 40px 32px; }
          .pad-page-top { padding: 40px 32px 24px; }
          .pad-page-body { padding: 20px 32px 56px; }
          .hero-title { font-size: 48px; }
          .hero-sub { font-size: 18px; }
          .section-title { font-size: 26px; }
          .page-title { font-size: 38px; }
          .page-sub { font-size: 16px; }
        }

        /* Mobile: <768px */
        @media (max-width: 767px) {
          .grid-3 { grid-template-columns: 1fr; gap: 12px; }
          .grid-2 { grid-template-columns: 1fr; gap: 12px; }
          .grid-4 { grid-template-columns: repeat(2, 1fr); gap: 10px; }
          .pad-hero { padding: 40px 20px 32px; }
          .pad-section { padding: 32px 20px; }
          .pad-page-top { padding: 28px 20px 20px; }
          .pad-page-body { padding: 16px 20px 48px; }
          .hero-title { font-size: 36px; }
          .hero-sub { font-size: 16px; }
          .section-title { font-size: 22px; }
          .page-title { font-size: 30px; }
          .page-sub { font-size: 15px; }
        }
      `}</style>

      <div style={{ display: 'flex', minHeight: '100vh', position: 'relative' }}>
        {/* Hamburger for mobile/tablet when sidebar is closed */}
        {!sidebarOpen && (
          <button onClick={() => setSidebarOpen(true)} className="sidebar-hamburger focus-ring"
            aria-label="Open menu"
            style={{
              position: 'fixed', top: 12, left: 12, zIndex: 90,
              width: 40, height: 40, borderRadius: 10,
              background: T.white, border: 'none',
              boxShadow: T.cardShadow, cursor: 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
            <Menu size={18} color={T.ink} strokeWidth={2} />
          </button>
        )}

        {/* Mobile/tablet overlay backdrop */}
        {sidebarOpen && !bp.isDesktop && (
          <div onClick={() => setSidebarOpen(false)}
            style={{
              position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)',
              zIndex: 80, animation: 'fadeIn 200ms ease-out',
            }} />
        )}

        {sidebarOpen && (
          <Sidebar view={view}
                   setView={(v) => { setView(v); if (!bp.isDesktop) setSidebarOpen(false); }}
                   t={t} locale={locale} setLocale={setLocale}
                   voiceEnabled={voiceEnabled} setVoiceEnabled={setVoiceEnabled}
                   ambientEnabled={ambientEnabled} setAmbientEnabled={setAmbientEnabled}
                   onQuickStart={() => { startSession(SCENARIOS[Math.floor(Math.random() * SCENARIOS.length)]); if (!bp.isDesktop) setSidebarOpen(false); }}
                   onClose={() => setSidebarOpen(false)}
                   isDesktop={bp.isDesktop} />
        )}
        <main style={{ flex: 1, minWidth: 0, height: '100vh', overflowY: 'auto', background: T.white }}>
          {demoMode && view !== 'session' && (
            <div style={{
              position: 'fixed', top: 10, right: 16, zIndex: 50,
              background: T.ink, color: T.white, padding: '4px 10px', borderRadius: 980,
              fontSize: 10, fontWeight: 600, letterSpacing: '0.08em',
            }}>{t('demo_badge')}</div>
          )}

          {!loaded ? (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%' }}>
              <Loader2 size={22} color={T.inkMuted} className="spin" />
            </div>
          ) : view === 'dashboard' ? (
            <StudentDashboard
              records={records}
              t={t}
              locale={locale}
              onStart={startSession}
              onViewRecord={openRecord}
              setView={setView}
              scenarios={SCENARIOS}
              categories={CATEGORIES}
              categoryFallback={CATEGORY_FALLBACK}
              difficulty={DIFFICULTY}
              scenarioField={scenarioField}
            />
          ) : view === 'library' ? (
            <StudentLibrary
              t={t}
              locale={locale}
              onStart={startSession}
              specialties={SPECIALTIES}
              specialtyById={SPECIALTY_BY_ID}
              scenarios={SCENARIOS}
              categories={CATEGORIES}
              categoryFallback={CATEGORY_FALLBACK}
              difficulty={DIFFICULTY}
              scenarioField={scenarioField}
            />
          ) : view === 'assignments' ? (
            <StudentAssignments t={t} onStart={startSession} scenarios={SCENARIOS} categories={CATEGORIES} />
          ) : view === 'records' ? (
            <StudentRecords t={t} records={records} onOpen={openRecord} categories={CATEGORIES} categoryFallback={CATEGORY_FALLBACK} />
          ) : view === 'progress' ? (
            <React.Suspense fallback={<ProgressFallback t={t} />}>
              <ProgressCharts t={t} records={records} categories={CATEGORIES} />
            </React.Suspense>
          ) : view === 'session' && activeSession ? (
            <Session t={t} locale={locale} session={activeSession} onEnd={endSession}
                     voiceEnabled={voiceEnabled} ambientEnabled={ambientEnabled} />
          ) : view === 'recordDetail' && activeRecord ? (
            <RecordDetail t={t} record={activeRecord} onBack={() => setView('records')}
              onRetrySave={activeRecord.persistStatus ? retrySaveRecord : null}
              onRetry={() => { const sc = SCENARIOS.find(s => s.id === activeRecord.scenarioId); if (sc) startSession(sc); }} />
          ) : null}
        </main>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Onboarding
// ─────────────────────────────────────────────────────────────
function ProgressFallback({ t }) {
  return (
    <div className="fade-up">
      <section className="pad-page-top" style={{ background: T.white }}>
        <div style={{ maxWidth: 1080, margin: '0 auto' }}>
          <h1 className="display page-title" style={{ margin: 0, color: T.ink, lineHeight: 1.08 }}>{t('progress_title')}</h1>
        </div>
      </section>
      <section className="pad-page-body" style={{ background: T.gray }}>
        <div style={{ maxWidth: 1080, margin: '0 auto' }}>
          <div className="card" style={{ padding: 40, minHeight: 220, boxShadow: T.cardShadow }} />
        </div>
      </section>
    </div>
  );
}

function Onboarding({ t, locale, onComplete, demoMode }) {
  const [step, setStep] = useState(demoMode ? 3 : 1);
  const [role, setRole] = useState(demoMode ? 'reviewer' : null);

  const firstPick = role === 'reviewer' ? 'anxiety-james' : (role === 'educator' ? 'crisis-jordan' : 'mdd-sarah');

  return (
    <div style={{
      position: 'fixed', inset: 0, background: T.white, zIndex: 200,
      display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 40,
    }}>
      <div style={{ maxWidth: 620, width: '100%' }}>
        <div className="kicker fade-in" style={{ marginBottom: 20, textAlign: 'center' }}>
          {t('ob_welcome_kicker')} · STEP {step} / 3
        </div>

        {step === 1 && (
          <div className="fade-in">
            <h1 className="display" style={{ fontSize: 44, textAlign: 'center', margin: 0, marginBottom: 10 }}>{t('ob_step1_title')}</h1>
            <p className="body" style={{ fontSize: 18, textAlign: 'center', color: T.inkMuted, marginBottom: 32 }}>{t('ob_step1_sub')}</p>

            {[
              { id: 'student', label: t('ob_role_student'), sub: t('ob_role_student_sub'), icon: User2 },
              { id: 'educator', label: t('ob_role_educator'), sub: t('ob_role_educator_sub'), icon: BookMarked },
              { id: 'reviewer', label: t('ob_role_reviewer'), sub: t('ob_role_reviewer_sub'), icon: Zap },
            ].map(r => {
              const Icon = r.icon;
              return (
                <button key={r.id} onClick={() => { setRole(r.id); setStep(2); }}
                  className="card focus-ring"
                  style={{
                    width: '100%', padding: 20, marginBottom: 12, border: 'none', cursor: 'pointer',
                    display: 'flex', alignItems: 'center', gap: 16, textAlign: 'left',
                    boxShadow: T.cardShadow,
                  }}>
                  <div style={{ width: 44, height: 44, borderRadius: 12, background: T.gray,
                                display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <Icon size={20} color={T.ink} strokeWidth={2} />
                  </div>
                  <div style={{ flex: 1 }}>
                    <div className="subhead" style={{ fontSize: 16, color: T.ink }}>{r.label}</div>
                    <div className="caption" style={{ fontSize: 13, color: T.inkMuted }}>{r.sub}</div>
                  </div>
                  <ChevronRight size={18} color={T.inkFaint} />
                </button>
              );
            })}

          </div>
        )}

        {step === 2 && (
          <div className="fade-in">
            <h1 className="display" style={{ fontSize: 44, textAlign: 'center', margin: 0, marginBottom: 28 }}>{t('ob_step2_title')}</h1>
            <div className="card-soft" style={{ padding: 28, marginBottom: 16 }}>
              <div style={{ display: 'flex', gap: 16, marginBottom: 16, alignItems: 'flex-start' }}>
                <div style={{ width: 32, height: 32, borderRadius: 10, background: T.blue,
                              display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, color: T.white,
                              fontWeight: 600, fontSize: 14 }}>1</div>
                <p className="body" style={{ margin: 0, fontSize: 15, flex: 1, color: T.ink }}>{t('ob_step2_p1')}</p>
              </div>
              <div style={{ display: 'flex', gap: 16, marginBottom: 16, alignItems: 'flex-start' }}>
                <div style={{ width: 32, height: 32, borderRadius: 10, background: T.blue,
                              display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, color: T.white,
                              fontWeight: 600, fontSize: 14 }}>2</div>
                <p className="body" style={{ margin: 0, fontSize: 15, flex: 1, color: T.ink }}>{t('ob_step2_p2')}</p>
              </div>
              <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start' }}>
                <div style={{ width: 32, height: 32, borderRadius: 10, background: T.blue,
                              display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, color: T.white,
                              fontWeight: 600, fontSize: 14 }}>3</div>
                <p className="body" style={{ margin: 0, fontSize: 15, flex: 1, color: T.ink }}>{t('ob_step2_p3')}</p>
              </div>
            </div>
            <div style={{ textAlign: 'center', marginTop: 24 }}>
              <button onClick={() => setStep(3)} className="pill pill-primary focus-ring"
                style={{ padding: '12px 32px', fontSize: 15, fontWeight: 500, cursor: 'pointer' }}>
                {t('ob_next')} →
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="fade-in">
            <h1 className="display" style={{ fontSize: 40, textAlign: 'center', margin: 0, marginBottom: 8 }}>{t('ob_step3_title')}</h1>
            <p className="body" style={{ fontSize: 16, textAlign: 'center', color: T.inkMuted, marginBottom: 28 }}>{t('ob_step3_sub')}</p>

            {[SCENARIOS.find(s => s.id === firstPick), ...SCENARIOS.filter(s => s.id !== firstPick).slice(0, 2)].map(s => {
              const cat = CATEGORIES[s.category] || CATEGORY_FALLBACK; const Icon = cat.icon;
              return (
                <button key={s.id} onClick={() => onComplete(role, s.id)}
                  className="card focus-ring"
                  style={{
                    width: '100%', padding: 20, marginBottom: 12, border: 'none', cursor: 'pointer',
                    display: 'flex', alignItems: 'center', gap: 16, textAlign: 'left',
                    boxShadow: T.cardShadow,
                  }}>
                  <div style={{ width: 44, height: 44, borderRadius: 12, background: T.gray,
                                display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <Icon size={20} color={T.ink} strokeWidth={1.75} />
                  </div>
                  <div style={{ flex: 1 }}>
                    <div className="subhead" style={{ fontSize: 15, color: T.ink, marginBottom: 2 }}>{scenarioField(s, 'title', locale)}</div>
                    <div className="caption" style={{ fontSize: 12, color: T.inkMuted }}>
                      {t(cat.labelKey)} · {s.patient}, {s.age} · ~{s.duration} min
                    </div>
                  </div>
                  <div className="pill pill-primary" style={{ padding: '6px 14px', fontSize: 12, fontWeight: 500 }}>
                    {t('ob_start')}
                  </div>
                </button>
              );
            })}

            <button onClick={() => onComplete(role, null)} className="focus-ring"
              style={{ background: 'none', border: 'none', padding: 10, color: T.inkMuted, cursor: 'pointer', fontSize: 13, display: 'block', margin: '20px auto 0' }}>
              Explore first instead
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Sidebar (unchanged core)
// ─────────────────────────────────────────────────────────────
function Sidebar({ view, setView, t, locale, setLocale, voiceEnabled, setVoiceEnabled, ambientEnabled, setAmbientEnabled, onQuickStart, onClose, isDesktop }) {
  const items = [
    { id: 'dashboard', icon: Home, key: 'nav_home' },
    { id: 'library', icon: BookOpen, key: 'nav_scenarios' },
    // Assignments nav only for logged-in users (a student from a real cohort).
    ...(isLoggedIn() ? [{ id: 'assignments', icon: BookMarked, key: 'nav_assignments' }] : []),
    { id: 'records', icon: History, key: 'nav_history' },
    { id: 'progress', icon: BarChart3, key: 'nav_progress' },
  ];

  // On mobile/tablet, sidebar is an overlay drawer; on desktop, a column.
  const asDrawer = !isDesktop;
  const sidebarStyle = asDrawer
    ? { position: 'fixed', top: 0, left: 0, bottom: 0, width: 280, zIndex: 85,
        background: T.gray, display: 'flex', flexDirection: 'column',
        boxShadow: '0 8px 32px rgba(0,0,0,0.18)',
        animation: 'slideInLeft 220ms cubic-bezier(0.16, 1, 0.3, 1) both' }
    : { width: 248, background: T.gray, borderRight: '1px solid rgba(0,0,0,0.06)',
        display: 'flex', flexDirection: 'column', flexShrink: 0 };

  return (
    <>
      {asDrawer && (
        <style>{`@keyframes slideInLeft { from { transform: translateX(-100%); } to { transform: translateX(0); } }`}</style>
      )}
      <aside style={sidebarStyle}>
        <div style={{ padding: '18px 20px 14px', display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ width: 30, height: 30, borderRadius: 8, background: T.ink,
                        display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <Brain size={16} color={T.white} strokeWidth={2} />
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="subhead" style={{ fontSize: 15, color: T.ink }}>ClinComm</div>
            <div className="caption" style={{ fontSize: 11, color: T.inkMuted }}>{t('app_subtitle')}</div>
          </div>
          {onClose && (
            <button onClick={onClose} className="focus-ring"
              aria-label="Close menu"
              style={{ width: 30, height: 30, borderRadius: 8, border: 'none',
                       background: 'transparent', cursor: 'pointer',
                       display: 'flex', alignItems: 'center', justifyContent: 'center',
                       color: T.inkMuted }}>
              <XIcon size={16} strokeWidth={2} />
            </button>
          )}
        </div>

        <nav style={{ padding: '4px 12px', flex: 1 }}>
          {items.map(item => {
            const Icon = item.icon; const active = view === item.id;
            return (
              <button key={item.id} onClick={() => setView(item.id)} className="focus-ring"
                style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 10,
                         padding: '10px 12px', borderRadius: 8, border: 'none',
                         background: active ? T.blue : 'transparent', color: active ? T.white : T.inkSoft,
                         cursor: 'pointer', textAlign: 'left', fontSize: 14,
                         fontWeight: active ? 500 : 400, marginBottom: 2,
                         transition: 'background 150ms' }}
                onMouseEnter={e => !active && (e.currentTarget.style.background = 'rgba(0,0,0,0.04)')}
                onMouseLeave={e => !active && (e.currentTarget.style.background = 'transparent')}>
                <Icon size={16} strokeWidth={active ? 2.25 : 2} />
                <span>{t(item.key)}</span>
              </button>
            );
          })}
        </nav>

        <div style={{ padding: '10px 16px 4px', display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <button onClick={() => setLocale(locale === 'en' ? 'zh' : 'en')} className="focus-ring"
            style={{ flex: '1 1 100%', padding: '6px 10px', borderRadius: 8, border: 'none',
                     background: T.white, color: T.inkSoft, cursor: 'pointer', fontSize: 12,
                     display: 'inline-flex', alignItems: 'center', gap: 6, justifyContent: 'center',
                     boxShadow: T.cardShadow }}>
            <Languages size={12} />
            <span><strong style={{ color: T.ink }}>{locale === 'en' ? 'EN' : '中'}</strong>  ·  {locale === 'en' ? '中' : 'EN'}</span>
          </button>
          <button onClick={() => { setVoiceEnabled(!voiceEnabled); if (voiceEnabled) stopSpeaking(); }} className="focus-ring"
            style={{ flex: 1, padding: '6px', borderRadius: 8, border: 'none',
                     background: T.white, color: voiceEnabled ? T.blue : T.inkMuted,
                     cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4,
                     justifyContent: 'center', fontSize: 11, boxShadow: T.cardShadow }}>
            {voiceEnabled ? <Volume2 size={12} /> : <VolumeX size={12} />}
            <span>{t('voice_label')}</span>
          </button>
          <button onClick={() => { setAmbientEnabled(!ambientEnabled); if (ambientEnabled) ambientEngine.stop(); }} className="focus-ring"
            style={{ flex: 1, padding: '6px', borderRadius: 8, border: 'none',
                     background: T.white, color: ambientEnabled ? T.blue : T.inkMuted,
                     cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4,
                     justifyContent: 'center', fontSize: 11, boxShadow: T.cardShadow }}>
            <Wind size={12} />
            <span>{t('sound_on')}</span>
          </button>
        </div>

        <div style={{ padding: 16 }}>
          <div style={{ background: T.white, borderRadius: 12, padding: 14, boxShadow: T.cardShadow }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
              <Sparkles size={13} color={T.blue} />
              <span className="caption" style={{ fontSize: 12, fontWeight: 600, color: T.ink }}>{t('quick_title')}</span>
            </div>
            <div className="caption" style={{ fontSize: 11, color: T.inkMuted, marginBottom: 10, lineHeight: 1.35 }}>{t('quick_sub')}</div>
            <button onClick={onQuickStart} className="pill pill-primary focus-ring"
              style={{ width: '100%', padding: '8px 14px', fontSize: 13, fontWeight: 500, cursor: 'pointer' }}>
              {t('quick_start')}
            </button>
          </div>
        </div>

        {/* Sign-out row — only renders if a user is logged in via the backend auth system. */}
        <SidebarSignOut t={t} />
      </aside>
    </>
  );
}

function SidebarSignOut({ t }) {
  const [user, setUser] = useState(null);
  const [profileOpen, setProfileOpen] = useState(false);
  useEffect(() => {
    try {
      const raw = localStorage.getItem('clincomm.user');
      if (raw) setUser(JSON.parse(raw));
    } catch {}
  }, []);
  if (!user) return null;
  const initials = (user.displayName || '?').split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();
  return (
    <div style={{ padding: '0 16px 16px', borderTop: '1px solid rgba(0,0,0,0.06)', marginTop: 8, paddingTop: 12 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
        <div style={{ width: 26, height: 26, borderRadius: '50%', background: T.blue,
                      color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontSize: 10, fontWeight: 600 }}>{initials}</div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 12, fontWeight: 500, color: T.ink,
                        overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {user.displayName}
          </div>
          <div style={{ fontSize: 10, color: T.inkMuted }}>{user.studentNumber || user.role}</div>
        </div>
      </div>
      <button
        onClick={() => setProfileOpen(true)}
        style={{ width: '100%', padding: '6px', borderRadius: 8, border: 'none',
                 background: T.gray, color: T.inkSoft, cursor: 'pointer',
                 display: 'inline-flex', alignItems: 'center', gap: 6,
                 justifyContent: 'center', fontSize: 11, marginBottom: 6 }}>
        <User2 size={12} />
        {t('profile_button')}
      </button>
      <button
        onClick={async () => {
          try {
            const api = window.__clincommApi;
            if (api) await api.post('/api/auth/logout').catch(() => {});
          } catch {}
          localStorage.removeItem('clincomm.accessToken');
          localStorage.removeItem('clincomm.refreshToken');
          localStorage.removeItem('clincomm.user');
          window.location.reload();
        }}
        style={{ width: '100%', padding: '6px', borderRadius: 8, border: 'none',
                 background: T.white, color: T.inkSoft, cursor: 'pointer',
                 display: 'inline-flex', alignItems: 'center', gap: 6,
                 justifyContent: 'center', fontSize: 11, boxShadow: T.cardShadow }}>
        {t('sign_out')}
      </button>
      {profileOpen && (
        <ProfileModal
          user={user}
          t={t}
          onClose={() => setProfileOpen(false)}
          onSaved={(nextUser) => setUser(nextUser)}
        />
      )}
    </div>
  );
}

function ProfileModal({ user, t, onClose, onSaved }) {
  const [form, setForm] = useState({
    displayName: user.displayName || '',
    email: user.email || '',
    phoneNumber: user.phoneNumber || '',
  });
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  async function submit(e) {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    setError('');
    try {
      const data = await getApi().patch('/api/auth/me', {
        displayName: form.displayName.trim(),
        email: form.email.trim().toLowerCase(),
        phoneNumber: form.phoneNumber.trim() || null,
      });
      const nextUser = { ...user, ...(data.user || {}) };
      try { localStorage.setItem('clincomm.user', JSON.stringify(nextUser)); } catch {}
      onSaved(nextUser);
      setSaved(true);
    } catch (err) {
      setError(err?.code === 'email_conflict' ? t('profile_email_conflict') : (err?.message || t('profile_load_error')));
    } finally {
      setSaving(false);
    }
  }

  const inputStyle = {
    width: '100%',
    padding: '10px 12px',
    borderRadius: 10,
    border: '1px solid rgba(0,0,0,0.12)',
    background: T.white,
    color: T.ink,
    fontSize: 14,
  };
  const labelStyle = { display: 'block', fontSize: 12, fontWeight: 600, color: T.ink, marginBottom: 6 };

  return (
    <div onMouseDown={onClose} style={{ position: 'fixed', inset: 0, zIndex: 140, background: 'rgba(0,0,0,0.36)',
                                       display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 18 }}>
      <form onSubmit={submit} onMouseDown={(e) => e.stopPropagation()}
        style={{ width: 'min(420px, 100%)', background: T.white, borderRadius: 16, boxShadow: '0 18px 60px rgba(0,0,0,0.22)', padding: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 16 }}>
          <div className="subhead" style={{ fontSize: 18, color: T.ink }}>{t('profile_title')}</div>
          <button type="button" onClick={onClose} className="focus-ring"
            style={{ width: 30, height: 30, borderRadius: 8, border: 'none', background: T.gray, cursor: 'pointer',
                     display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <XIcon size={15} />
          </button>
        </div>

        <div style={{ display: 'grid', gap: 12 }}>
          <label>
            <span style={labelStyle}>{t('profile_name')}</span>
            <input style={inputStyle} value={form.displayName} required maxLength={120}
              onChange={(e) => setForm({ ...form, displayName: e.target.value })} />
          </label>
          <label>
            <span style={labelStyle}>{t('profile_email')}</span>
            <input style={inputStyle} type="email" value={form.email} required maxLength={320}
              onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </label>
          <label>
            <span style={labelStyle}>{t('profile_phone')} <span style={{ color: T.inkFaint, fontWeight: 400 }}>({t('profile_phone_optional')})</span></span>
            <input style={inputStyle} type="tel" value={form.phoneNumber} maxLength={40}
              onChange={(e) => setForm({ ...form, phoneNumber: e.target.value })} />
          </label>
        </div>

        {error && <div style={{ marginTop: 12, padding: 10, borderRadius: 10, background: 'rgba(198,40,40,0.10)', color: T.red, fontSize: 12 }}>{error}</div>}
        {saved && <div style={{ marginTop: 12, padding: 10, borderRadius: 10, background: T.greenTint, color: T.green, fontSize: 12 }}>{t('profile_saved')}</div>}

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 18 }}>
          <button type="button" onClick={onClose} className="pill focus-ring"
            style={{ padding: '8px 14px', border: 'none', background: T.gray, color: T.inkSoft, cursor: 'pointer', fontSize: 13 }}>
            {t('cancel')}
          </button>
          <button type="submit" disabled={saving || !form.displayName.trim() || !form.email.trim()} className="pill pill-primary focus-ring"
            style={{ padding: '8px 16px', fontSize: 13, fontWeight: 600, cursor: saving ? 'wait' : 'pointer' }}>
            {saving ? t('saving') : t('profile_save')}
          </button>
        </div>
      </form>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Dashboard — now starts with a Hero section, then principles, then content
// ─────────────────────────────────────────────────────────────
function RecordDetail({ t, record, onBack, onRetry, onRetrySave }) {
  const cat = CATEGORIES[record.category] || CATEGORY_FALLBACK; const Icon = cat.icon;
  const [tab, setTab] = useState('mine');
  const [revealedScores, setRevealedScores] = useState(record._scoreRevealed ? record.scores : null);
  const [retrySaving, setRetrySaving] = useState(false);

  // Fetch the full session (transcript + educator reviews) from backend.
  // The records list endpoint returns summary-only, so historical sessions
  // need this to show the transcript and any educator comments.
  const [fullSession, setFullSession] = useState(null);
  useEffect(() => {
    const api = window.__clincommApi;
    if (!api || !record?.id) return;
    api.get(`/api/sessions/${record.id}`)
      .then(d => setFullSession(d.session))
      .catch(() => {});  // silent — fall back to whatever record already has
  }, [record?.id]);
  const transcript = fullSession?.transcript?.length ? fullSession.transcript : (record.transcript || []);
  const reviews = fullSession?.reviews || [];

  useEffect(() => {
    if (record._scoreRevealed || !record.scores) return;
    let cancelled = false;
    const steps = 36; const duration = 1400; const stepMs = duration / steps;
    let i = 0;
    const tick = () => {
      if (cancelled) return;
      i++;
      const p = Math.min(1, i / steps);
      const eased = 1 - Math.pow(1 - p, 3);
      setRevealedScores({
        empathy: +(record.scores.empathy * eased).toFixed(1),
        technique: +(record.scores.technique * eased).toFixed(1),
        safety: +(record.scores.safety * eased).toFixed(1),
        overall: +(record.scores.overall * eased).toFixed(1),
      });
      if (p < 1) setTimeout(tick, stepMs);
      else { record._scoreRevealed = true; ambientEngine.tick(880, 0.15); }
    };
    tick();
    return () => { cancelled = true; };
  }, []);

  const momentsByTurn = useMemo(() => {
    const map = {};
    (record.keyMoments || []).forEach(m => { if (!map[m.turnIndex]) map[m.turnIndex] = []; map[m.turnIndex].push(m); });
    return map;
  }, [record]);

  const strengthCount = (record.keyMoments || []).filter(m => m.type === 'strength').length;
  const missCount = (record.keyMoments || []).filter(m => m.type === 'miss').length;
  const arousalTimeline = useMemo(() => transcript.map((m, i) => ({ idx: i, role: m.role, arousal: m.arousal ?? null })), [transcript]);
  const retrySave = async () => {
    if (!onRetrySave) return;
    setRetrySaving(true);
    try { await onRetrySave(record); }
    finally { setRetrySaving(false); }
  };

  return (
    <div className="fade-up">
      <section style={{ padding: '32px 20px 24px', background: T.white }} className="pad-record-top">
        <div style={{ maxWidth: 860, margin: '0 auto' }}>
          <button onClick={onBack} className="focus-ring"
            style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0,
                     color: T.blueLink, fontSize: 14, marginBottom: 20,
                     display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <ChevronLeft size={14} /> {t('back_to_history')}
          </button>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
            <Icon size={16} color={T.inkMuted} strokeWidth={1.75} />
            <span className="caption" style={{ fontSize: 13, color: T.inkMuted }}>{t(cat.labelKey)}</span>
          </div>
          <h1 className="display section-title" style={{ margin: 0, color: T.ink, lineHeight: 1.1 }}>{record.title}</h1>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 16, gap: 12, flexWrap: 'wrap' }}>
            <div className="caption" style={{ fontSize: 13, color: T.inkMuted }}>
              {new Date(record.completedAt).toLocaleString('en-US')} · {record.duration} {t('min_unit')} · {record.messageCount} {t('msg_unit')}
            </div>
            {onRetry && (
              <button onClick={onRetry} className="pill pill-outline focus-ring"
                style={{ padding: '6px 16px', fontSize: 13, cursor: 'pointer' }}>{t('retry_scenario')}</button>
            )}
          </div>
        </div>
      </section>

      <section style={{ padding: '16px 20px 60px', background: T.white }}>
        <div style={{ maxWidth: 860, margin: '0 auto' }}>
          {record.persistStatus && (
            <div className="card-soft" style={{ padding: 14, marginBottom: 18, border: `1px solid ${T.amberTint}`, background: T.amberTint }}>
              <div className="subhead" style={{ fontSize: 14, color: T.ink, marginBottom: 4 }}>{t('save_failed_t')}</div>
              <div className="caption" style={{ fontSize: 13, color: T.inkSoft, lineHeight: 1.45 }}>
                {t('save_failed_s')}
              </div>
              {record.persistError && (
                <div className="caption" style={{ fontSize: 11, color: T.inkMuted, marginTop: 8, wordBreak: 'break-word' }}>
                  {record.persistError}
                </div>
              )}
              {onRetrySave && (
                <button onClick={retrySave} disabled={retrySaving} className="pill pill-primary focus-ring"
                  style={{ marginTop: 10, padding: '8px 16px', fontSize: 13, fontWeight: 500, cursor: retrySaving ? 'wait' : 'pointer' }}>
                  {retrySaving ? t('saving') : t('retry_save')}
                </button>
              )}
            </div>
          )}
          {!record.persistStatus && record.id && (
            <IssueReportPanel record={record} t={t} />
          )}
          {record.scores && revealedScores && (
            <div className="grid-4" style={{ gap: 10, marginBottom: 28 }}>
              <ScoreCell label={t('score_empathy')} value={revealedScores.empathy} />
              <ScoreCell label={t('score_tech')} value={revealedScores.technique} />
              <ScoreCell label={t('score_safety')} value={revealedScores.safety} />
              <ScoreCell label={t('score_overall')} value={revealedScores.overall} primary />
            </div>
          )}

          {arousalTimeline.some(x => x.arousal != null) && (
            <div className="card-soft" style={{ padding: 18, marginBottom: 24 }}>
              <div style={{ marginBottom: 12 }}>
                <div className="caption" style={{ fontSize: 12, fontWeight: 700, color: T.ink, textTransform: 'uppercase', letterSpacing: 0 }}>{t('arousal_timeline')}</div>
                <div className="caption" style={{ fontSize: 12, color: T.inkMuted, lineHeight: 1.45, marginTop: 4 }}>{t('arousal_timeline_sub')}</div>
              </div>
              <ArousalTimeline data={arousalTimeline} t={t} />
            </div>
          )}

          {record.feedback && (
            <div className="grid-2" style={{ gap: 12, marginBottom: 28 }}>
              <div className="card-soft" style={{ padding: 24 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                  <Check size={14} color={T.green} strokeWidth={2.5} />
                  <span className="caption" style={{ fontSize: 13, fontWeight: 600, color: T.ink }}>{t('what_went_well')}</span>
                </div>
                <p className="body" style={{ fontSize: 14, color: T.inkSoft, margin: 0 }}>{record.feedback.strengths}</p>
              </div>
              <div className="card-soft" style={{ padding: 24 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                  <TrendingUp size={14} color={T.blue} strokeWidth={2.5} />
                  <span className="caption" style={{ fontSize: 13, fontWeight: 600, color: T.ink }}>{t('areas_growth')}</span>
                </div>
                <p className="body" style={{ fontSize: 14, color: T.inkSoft, margin: 0 }}>{record.feedback.growth}</p>
              </div>
            </div>
          )}

          {record.techniquesUsed?.length > 0 && (
            <div style={{ marginBottom: 28 }}>
              <div className="caption" style={{ fontSize: 13, fontWeight: 600, color: T.ink, marginBottom: 10 }}>{t('techniques_used')}</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {record.techniquesUsed.map((te, i) => (
                  <span key={i} className="pill" style={{ fontSize: 12, padding: '4px 12px', background: T.gray, color: T.inkSoft }}>{te}</span>
                ))}
              </div>
            </div>
          )}

          <div style={{ display: 'flex', gap: 4, marginBottom: 12, padding: 4, background: T.gray, borderRadius: 10, width: 'fit-content' }}>
            <button onClick={() => setTab('mine')} className="focus-ring"
              style={{ padding: '6px 14px', borderRadius: 7, border: 'none',
                       background: tab === 'mine' ? T.white : 'transparent', color: T.ink,
                       fontSize: 13, fontWeight: 500, cursor: 'pointer',
                       display: 'inline-flex', alignItems: 'center', gap: 6,
                       boxShadow: tab === 'mine' ? T.cardShadow : 'none' }}>
              <User2 size={13} /> {t('expert_tab_mine')}
            </button>
            <button onClick={() => setTab('expert')} className="focus-ring"
              style={{ padding: '6px 14px', borderRadius: 7, border: 'none',
                       background: tab === 'expert' ? T.white : 'transparent', color: T.ink,
                       fontSize: 13, fontWeight: 500, cursor: 'pointer',
                       display: 'inline-flex', alignItems: 'center', gap: 6,
                       boxShadow: tab === 'expert' ? T.cardShadow : 'none' }}>
              <Sparkles size={13} color={T.blue} /> {t('expert_tab_exp')}
            </button>
          </div>

          {tab === 'mine' ? (
            <div>
              <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 12 }}>
                <div className="caption" style={{ fontSize: 13, fontWeight: 600, color: T.ink }}>{t('annotated_trans')}</div>
                {(record.keyMoments?.length ?? 0) > 0 && (
                  <div className="caption" style={{ fontSize: 12, color: T.inkMuted, display: 'flex', gap: 14 }}>
                    {strengthCount > 0 && (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <ThumbsUp size={12} color={T.green} strokeWidth={2} /> {t('strengths_n', strengthCount)}
                      </span>
                    )}
                    {missCount > 0 && (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <Target size={12} color={T.amber} strokeWidth={2} /> {t('growth_n', missCount)}
                      </span>
                    )}
                  </div>
                )}
              </div>
              <div className="card-soft" style={{ padding: 24 }}>
                {transcript.map((m, i) => {
                  const moments = momentsByTurn[i] || [];
                  const hasMoment = moments.length > 0;
                  return (
                    <div key={i} style={{ marginBottom: i < transcript.length - 1 ? 10 : 0 }}>
                      <Bubble role={m.role} text={m.text} highlighted={hasMoment && m.role === 'user'} />
                      {moments.map((mom, mi) => <MomentCallout key={mi} moment={mom} t={t} />)}
                    </div>
                  );
                })}
              </div>

              {/* Educator reviews — feedback on this session from supervisors */}
              {reviews.length > 0 && (
                <div style={{ marginTop: 20 }}>
                  <div className="caption" style={{ fontSize: 13, fontWeight: 600, color: T.ink, marginBottom: 12 }}>
                    {t('educator_feedback_n', reviews.length)}
                  </div>
                  {reviews.map((r) => (
                    <div key={r.id} style={{ padding: 14, background: T.gray, borderRadius: 12, marginBottom: 10 }}>
                      <div className="caption" style={{ fontSize: 12, color: T.inkMuted, marginBottom: 6,
                                                         display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span style={{ fontWeight: 500, color: T.ink }}>{r.author?.displayName || 'Educator'}</span>
                        <span>·</span>
                        <span>{new Date(r.createdAt).toLocaleDateString()}</span>
                      </div>
                      <div style={{ fontSize: 14, color: T.ink, lineHeight: 1.55, whiteSpace: 'pre-wrap' }}>{r.body}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <ExpertTab t={t} record={record} />
          )}
        </div>
      </section>
    </div>
  );
}

function IssueReportPanel({ record, t }) {
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState('ai_reply');
  const [body, setBody] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  const options = [
    ['scenario', t('issue_cat_scenario')],
    ['case_sheet', t('issue_cat_case_sheet')],
    ['ai_reply', t('issue_cat_ai_reply')],
    ['evaluation', t('issue_cat_evaluation')],
    ['technical', t('issue_cat_technical')],
    ['content', t('issue_cat_content')],
    ['other', t('issue_cat_other')],
  ];

  async function submit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    setSent(false);
    try {
      await getApi().post(`/api/sessions/${record.id}/issue-reports`, { category, body: body.trim() });
      setSent(true);
      setOpen(false);
      setBody('');
    } catch (err) {
      setError(err?.message || t('issue_report_failed'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="card-soft" style={{ padding: 16, marginBottom: 20 }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 240 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
            <AlertTriangle size={14} color={T.amber} />
            <div className="subhead" style={{ fontSize: 14, color: T.ink }}>{t('issue_report_title')}</div>
          </div>
          <div className="caption" style={{ fontSize: 12, color: T.inkMuted, lineHeight: 1.45 }}>{t('issue_report_sub')}</div>
        </div>
        <button onClick={() => setOpen(!open)} className="pill pill-outline focus-ring"
          style={{ padding: '7px 14px', fontSize: 13, cursor: 'pointer' }}>
          {t('issue_report_submit')}
        </button>
      </div>

      {sent && <div style={{ marginTop: 10, padding: 10, borderRadius: 10, background: T.greenTint, color: T.green, fontSize: 12 }}>{t('issue_report_sent')}</div>}
      {error && <div style={{ marginTop: 10, padding: 10, borderRadius: 10, background: 'rgba(198,40,40,0.10)', color: T.red, fontSize: 12 }}>{error}</div>}

      {open && (
        <form onSubmit={submit} style={{ marginTop: 14, display: 'grid', gap: 10 }}>
          <label>
            <span className="caption" style={{ display: 'block', fontSize: 12, fontWeight: 600, color: T.ink, marginBottom: 6 }}>{t('issue_report_category')}</span>
            <select value={category} onChange={(e) => setCategory(e.target.value)}
              style={{ width: '100%', padding: '10px 12px', border: 'none', borderRadius: 10, background: T.white, color: T.ink, fontSize: 13 }}>
              {options.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label>
            <span className="caption" style={{ display: 'block', fontSize: 12, fontWeight: 600, color: T.ink, marginBottom: 6 }}>{t('issue_report_message')}</span>
            <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={4} maxLength={4000}
              placeholder={t('issue_report_placeholder')}
              style={{ width: '100%', padding: '10px 12px', border: 'none', borderRadius: 10, background: T.white, color: T.ink, fontSize: 13, resize: 'vertical', lineHeight: 1.45 }} />
          </label>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button type="button" onClick={() => setOpen(false)} className="pill focus-ring"
              style={{ padding: '8px 14px', border: 'none', background: T.white, color: T.inkSoft, cursor: 'pointer', fontSize: 13 }}>
              {t('cancel')}
            </button>
            <button type="submit" disabled={submitting || body.trim().length < 5} className="pill pill-primary focus-ring"
              style={{ padding: '8px 16px', fontSize: 13, fontWeight: 600, cursor: submitting ? 'wait' : 'pointer' }}>
              {submitting ? t('saving') : t('issue_report_submit')}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

function arousalColor(value) {
  if (value >= 80) return T.red;
  if (value >= 60) return T.amber;
  if (value >= 35) return T.blue;
  return '#4a6b8b';
}

function ArousalTimeline({ data, t }) {
  const points = data.filter(d => d.role === 'patient' && d.arousal != null);
  if (!points.length) return null;

  const width = 640;
  const height = 188;
  const pad = { top: 22, right: 42, bottom: 36, left: 64 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;
  const xFor = (i) => pad.left + (points.length === 1 ? plotW / 2 : (i / (points.length - 1)) * plotW);
  const yFor = (value) => pad.top + ((100 - value) / 100) * plotH;
  const labelYFor = (value, y) => value === 100 ? y + 10 : value === 0 ? y - 4 : y + 4;
  const coords = points.map((d, i) => ({
    ...d,
    x: xFor(i),
    y: yFor(d.arousal),
    color: arousalColor(d.arousal),
  }));
  const path = coords.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const bands = [
    { value: 100, label: t('arousal_axis_high') },
    { value: 50, label: t('arousal_axis_mid') },
    { value: 0, label: t('arousal_axis_low') },
  ];

  return (
    <div style={{ width: '100%', overflowX: 'auto' }}>
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={t('arousal_timeline')} style={{ width: '100%', minWidth: 520, display: 'block' }}>
        <rect x={pad.left} y={pad.top} width={plotW} height={plotH} rx="8" fill="rgba(0,0,0,0.025)" />
        {bands.map((b) => {
          const y = yFor(b.value);
          const labelY = labelYFor(b.value, y);
          return (
            <g key={b.value}>
              <line x1={pad.left} x2={width - pad.right} y1={y} y2={y} stroke="rgba(0,0,0,0.08)" strokeDasharray={b.value === 50 ? '4 5' : undefined} />
              <text x={pad.left - 10} y={labelY} textAnchor="end" fontSize="11" fill={T.inkMuted}>{b.label}</text>
              <text x={width - 10} y={labelY} textAnchor="end" fontSize="10" fill={T.inkFaint}>{b.value}</text>
            </g>
          );
        })}
        <path d={path} fill="none" stroke={T.blue} strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
        {coords.map((p, i) => (
          <g key={`${p.idx}-${i}`}>
            <title>{`${t('arousal_reply_label')} ${i + 1}: ${p.arousal}`}</title>
            <circle cx={p.x} cy={p.y} r="5.5" fill={p.color} stroke={T.white} strokeWidth="2" />
          </g>
        ))}
        <text x={pad.left} y={height - 10} fontSize="11" fill={T.inkMuted}>{t('arousal_reply_label')}</text>
        <text x={width - pad.right} y={height - 10} textAnchor="end" fontSize="11" fill={T.inkFaint}>
          {coords.length} {t('arousal_reply_label')}
        </text>
      </svg>
    </div>
  );
}

function Bubble({ role, text, highlighted }) {
  return (
    <div style={{ display: 'flex', justifyContent: role === 'user' || role === 'clinician' ? 'flex-end' : 'flex-start' }}>
      <div style={{
        maxWidth: '72%', padding: '10px 14px',
        background: (role === 'user' || role === 'clinician') ? T.blue : T.white,
        color: (role === 'user' || role === 'clinician') ? T.white : T.ink,
        borderRadius: 18,
        borderBottomRightRadius: (role === 'user' || role === 'clinician') ? 6 : 18,
        borderBottomLeftRadius: role === 'patient' ? 6 : 18,
        fontSize: 14, lineHeight: 1.42, whiteSpace: 'pre-wrap',
        boxShadow: highlighted ? '0 0 0 2px rgba(0,113,227,0.3)' : 'none',
      }}>{text}</div>
    </div>
  );
}

function ExpertTab({ t, record }) {
  const expert = parseExpertDemo(record.expert);
  if (!expert || !Array.isArray(expert.expertTranscript)) {
    return (
      <div className="card-soft" style={{ padding: 32, textAlign: 'center' }}>
        <Sparkles size={22} color={T.inkFaint} style={{ marginBottom: 10 }} />
        <div className="caption" style={{ fontSize: 13, color: T.inkMuted }}>{t('expert_failed')}</div>
      </div>
    );
  }
  return (
    <div>
      <div className="card-soft" style={{ padding: 20, marginBottom: 12, borderLeft: `3px solid ${T.blue}` }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
          <GitCompare size={14} color={T.blue} strokeWidth={2.5} />
          <span className="caption" style={{ fontSize: 12, fontWeight: 600, color: T.blue, textTransform: 'uppercase', letterSpacing: '0.04em' }}>{t('expert_note')}</span>
        </div>
        <p className="body" style={{ fontSize: 14, color: T.ink, margin: 0 }}>{expert.whatExpertDoesDifferently}</p>
      </div>
      <div className="card-soft" style={{ padding: 24 }}>
        {expert.expertTranscript.map((m, i) => (
          <div key={i} style={{ marginBottom: i < expert.expertTranscript.length - 1 ? 8 : 0 }}>
            <Bubble role={m.role === 'clinician' ? 'clinician' : 'patient'} text={m.text} />
          </div>
        ))}
      </div>
    </div>
  );
}

function MomentCallout({ moment, t }) {
  const isStrength = moment.type === 'strength';
  return (
    <div style={{ marginTop: 10, marginLeft: 'auto', marginRight: 0, maxWidth: '78%',
                  background: isStrength ? T.greenTint : T.amberTint,
                  borderRadius: 14, padding: '12px 16px',
                  borderLeft: `3px solid ${isStrength ? T.green : T.amber}` }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
        {isStrength ? <ThumbsUp size={12} color={T.green} strokeWidth={2.5} /> : <Target size={12} color={T.amber} strokeWidth={2.5} />}
        <span className="caption" style={{ fontSize: 11, fontWeight: 600, color: isStrength ? T.green : T.amber, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
          {isStrength ? t('moment_strength') : t('moment_growth')}
        </span>
      </div>
      <div className="body" style={{ fontSize: 13, color: T.ink, lineHeight: 1.45, marginBottom: moment.suggestion ? 8 : 0 }}>{moment.note}</div>
      {moment.suggestion && (
        <div style={{ marginTop: 8, padding: '10px 12px', background: T.white, borderRadius: 10,
                      fontSize: 13, color: T.ink, lineHeight: 1.45, fontStyle: 'italic' }}>
          <div className="caption" style={{ fontSize: 10, color: T.inkMuted, fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', marginBottom: 4, fontStyle: 'normal' }}>{t('try_instead')}</div>
          "{moment.suggestion}"
        </div>
      )}
    </div>
  );
}

function ScoreCell({ label, value, primary }) {
  return (
    <div style={{ padding: 20, borderRadius: 14, textAlign: 'center',
                  background: primary ? T.ink : T.gray, color: primary ? T.white : T.ink }}>
      <div className="num" style={{ fontSize: 40, lineHeight: 1, marginBottom: 4 }}>{value}</div>
      <div className="caption" style={{ fontSize: 11, opacity: primary ? 0.7 : 1, color: primary ? T.white : T.inkMuted, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
        {label} / 10
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Progress (same as v3)
// ─────────────────────────────────────────────────────────────
function Session({ t, locale, session, onEnd, voiceEnabled, ambientEnabled }) {
  const { scenario, startedAt } = session;
  const [sceneReady, setSceneReady] = useState(false);
  const [sceneLines, setSceneLines] = useState([]);
  const [messages, setMessages] = useState([]);
  const [streamingText, setStreamingText] = useState('');
  const [input, setInput] = useState('');
  const [waiting, setWaiting] = useState(false);
  const [ending, setEnding] = useState(false);
  const [opened, setOpened] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [showConfirm, setShowConfirm] = useState(false);
  const [evalError, setEvalError] = useState(null);
  const [replyError, setReplyError] = useState(null);
  const [listening, setListening] = useState(false);
  const [micWarn, setMicWarn] = useState(false);
  const [arousal, setArousal] = useState(scenario.baselineArousal);
  const [statusText, setStatusText] = useState(arousalStatusText(scenario.baselineArousal, scenario));
  const [caseSheet, setCaseSheet] = useState(() => fallbackCaseSheetFor(scenario, locale, scenarioField));
  const [caseSheetLoading, setCaseSheetLoading] = useState(false);
  const [caseSheetError, setCaseSheetError] = useState(null);
  const scrollRef = useRef(null); const inputRef = useRef(null); const typerRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    const cacheKey = `${scenario.id}:${locale}`;
    const fallback = fallbackCaseSheetFor(scenario, locale, scenarioField);
    const cached = CASE_SHEET_CACHE.get(cacheKey);
    setCaseSheet(cached || fallback);
    setCaseSheetError(null);
    if (cached) {
      setCaseSheetLoading(false);
      return () => { cancelled = true; };
    }
    setCaseSheetLoading(true);
    generateCaseSheet(scenario, locale, scenarioField)
      .then((sheet) => {
        if (cancelled) return;
        CASE_SHEET_CACHE.set(cacheKey, sheet);
        setCaseSheet(sheet);
      })
      .catch((err) => {
        if (cancelled) return;
        setCaseSheetError(err);
        setCaseSheet(fallback);
      })
      .finally(() => {
        if (!cancelled) setCaseSheetLoading(false);
      });
    return () => { cancelled = true; };
  }, [scenario.id, locale]);

  useEffect(() => {
    let cancelled = false;
    if (ambientEnabled) ambientEngine.start(scenario.environment);
    const reveal = async () => {
      const header = scenarioField(scenario, 'sceneHeader', locale);
      for (let i = 0; i < header.length; i++) {
        if (cancelled) return;
        setSceneLines(prev => [...prev, header[i]]);
        await new Promise(r => setTimeout(r, i === 0 ? 500 : 400));
      }
      await new Promise(r => setTimeout(r, 600));
      if (cancelled) return;
      setSceneReady(true);
    };
    reveal();
    return () => { cancelled = true; ambientEngine.stop(); };
  }, []);

  useEffect(() => {
    if (!sceneReady) return;
    const id = setInterval(() => setElapsed(Math.floor((Date.now() - startedAt) / 1000)), 1000);
    return () => clearInterval(id);
  }, [sceneReady, startedAt]);

  const typeOut = useCallback((fullText) => {
    return new Promise((resolve) => {
      const cfg = scenario.typing;
      let i = 0;
      setStreamingText('');
      const tick = () => {
        if (i >= fullText.length) { setStreamingText(''); resolve(); return; }
        const nextChar = fullText[i];
        setStreamingText(fullText.slice(0, i + 1));
        i++;
        let delay = cfg.charMs;
        if (/[.!?]/.test(nextChar)) delay = cfg.periodPause;
        else if (/[,;—:]/.test(nextChar)) delay = cfg.commaPause;
        typerRef.current = setTimeout(tick, delay);
      };
      tick();
    });
  }, [scenario]);

  useEffect(() => {
    if (!sceneReady) return;
    let cancelled = false;
    (async () => {
      setWaiting(true);
      setReplyError(null);
      try {
        const { reply, arousal: newAr } = await getPatientReply(scenario, [
          { role: 'user', text: '(Clinical setting — the clinician has just entered. Respond in character as the patient, giving your first line or how you present, consistent with the scenario background.)' },
        ], scenario.baselineArousal, locale);
        if (cancelled) return;
        setWaiting(false);
        setArousal(newAr);
        setStatusText(arousalStatusText(newAr, scenario));
        if (voiceEnabled) speakText(reply, scenario.voice);
        await typeOut(reply);
        if (cancelled) return;
        setMessages([{ role: 'patient', text: reply, arousal: newAr }]);
        setOpened(true);
        setTimeout(() => inputRef.current?.focus(), 100);
      } catch (err) {
        if (cancelled) return;
        console.warn('[patient-reply] opening failed:', err);
        setWaiting(false);
        setReplyError(aiErrorForDisplay(err, locale, { phase: 'opening' }));
        setOpened(true);
      }
    })();
    return () => { cancelled = true; if (typerRef.current) clearTimeout(typerRef.current); stopSpeaking(); };
  }, [sceneReady]);

  useEffect(() => { scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' }); }, [messages, waiting, streamingText]);

  const onInterim = useCallback((txt) => setInput(txt), []);
  const onFinal = useCallback((txt) => { setInput(txt); setListening(false); }, []);
  const rec = useSpeechRecognition(onFinal, onInterim);
  const startListening = () => {
    if (!rec.supported) { setMicWarn(true); return; }
    stopSpeaking();
    setListening(true);
    const ok = rec.start();
    if (!ok) { setListening(false); setMicWarn(true); }
  };
  const stopListening = () => { rec.stop(); setListening(false); };

  const send = async () => {
    const text = input.trim();
    if (!text || waiting || replyError) return;
    const next = [...messages, { role: 'user', text }];
    setMessages(next); setInput(''); setReplyError(null); setWaiting(true);
    try {
      const { reply, arousal: newAr } = await getPatientReply(scenario, next, arousal, locale);
      setWaiting(false);
      setArousal(newAr);
      setStatusText(arousalStatusText(newAr, scenario));
      if (voiceEnabled) speakText(reply, scenario.voice);
      await typeOut(reply);
      setMessages([...next, { role: 'patient', text: reply, arousal: newAr }]);
    } catch (err) {
      console.warn('[patient-reply] turn failed:', err);
      setWaiting(false);
      setReplyError(aiErrorForDisplay(err, locale, { phase: 'turn' }));
    }
  };

  const retryPatientReply = async () => {
    if (waiting || !replyError) return;
    const isOpening = replyError.phase === 'opening' || messages.length === 0;
    const history = isOpening
      ? [{ role: 'user', text: '(Clinical setting - the clinician has just entered. Respond in character as the patient, giving your first line or how you present, consistent with the scenario background.)' }]
      : messages;
    const baseArousal = isOpening ? scenario.baselineArousal : arousal;
    setReplyError(null);
    setWaiting(true);
    try {
      const { reply, arousal: newAr } = await getPatientReply(scenario, history, baseArousal, locale);
      setWaiting(false);
      setArousal(newAr);
      setStatusText(arousalStatusText(newAr, scenario));
      if (voiceEnabled) speakText(reply, scenario.voice);
      await typeOut(reply);
      if (isOpening) {
        setMessages([{ role: 'patient', text: reply, arousal: newAr }]);
      } else {
        setMessages([...messages, { role: 'patient', text: reply, arousal: newAr }]);
      }
      setOpened(true);
      setTimeout(() => inputRef.current?.focus(), 100);
    } catch (err) {
      console.warn('[patient-reply] retry failed:', err);
      setWaiting(false);
      setReplyError(aiErrorForDisplay(err, locale, { phase: isOpening ? 'opening' : 'turn' }));
    }
  };

  const requestFinish = () => { if (typerRef.current) clearTimeout(typerRef.current); stopSpeaking(); setShowConfirm(true); };
  const confirmFinish = async () => { setShowConfirm(false); await runEval(messages, Math.max(1, Math.round(elapsed / 60))); };
  const runEval = async (msgList, durationMin) => {
    setEnding(true); setEvalError(null);
    try {
      const ev = await evaluateSession(scenario, msgList, locale);
      let expert = null;
      try { expert = await generateExpertSession(scenario, msgList, locale); } catch {}
      onEnd({
        id: `rec-${Date.now()}`, scenarioId: scenario.id, title: scenario.title, category: scenario.category,
        completedAt: Date.now(), duration: durationMin, messageCount: msgList.length,
        assignmentId: scenario.assignmentId,
        transcript: msgList, scores: ev.scores,
        scenarioVersion: scenario.scenarioVersion, rubricVersion: scenario.rubricVersion,
        evaluationToken: ev.evaluationToken,
        feedback: { strengths: ev.strengths, growth: ev.growth },
        techniquesUsed: ev.techniquesUsed || [], keyMoments: ev.keyMoments || [], expert,
      });
    } catch (err) {
      console.warn('[evaluation] failed:', err);
      setEnding(false);
      const diagnostic = normalizeAiFailure(err, locale);
      setEvalError({
        messages: msgList,
        duration: durationMin,
        message: diagnostic.message,
        detail: diagnostic.detail,
        code: diagnostic.code,
      });
    }
  };
  const discardSession = () => { setEvalError(null); onEnd(null); };

  const cat = CATEGORIES[scenario.category] || CATEGORY_FALLBACK; const Icon = cat.icon;
  const mmss = `${String(Math.floor(elapsed / 60)).padStart(2, '0')}:${String(elapsed % 60).padStart(2, '0')}`;
  const turns = Math.ceil(messages.length / 2);

  if (!sceneReady) {
    return (
      <div style={{ position: 'fixed', inset: 0, background: T.black, color: T.white,
                    display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                    padding: 40, zIndex: 100, fontFamily: FONT_STACK }}>
        <div className="caption fade-in" style={{ fontSize: 11, color: 'rgba(255,255,255,0.4)', letterSpacing: '0.12em', textTransform: 'uppercase', marginBottom: 40 }}>
          {t('entering_scene')}
        </div>
        <div style={{ textAlign: 'center', maxWidth: 560 }}>
          {sceneLines.map((line, i) => (
            <div key={i} className="fade-in display"
              style={{ fontSize: i === 0 ? 34 : 22, marginBottom: 14,
                       color: i === 0 ? T.white : 'rgba(255,255,255,0.72)', lineHeight: 1.2 }}>
              {line}
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (ending) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', gap: 20 }}>
        <Loader2 size={32} color={T.blue} className="spin" />
        <div className="title" style={{ fontSize: 24, color: T.ink }}>{t('analyzing')}</div>
        <div className="caption" style={{ fontSize: 13, color: T.inkMuted }}>{t('analyzing_sub')}</div>
      </div>
    );
  }

  if (evalError) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', gap: 16, padding: 32 }}>
        <div style={{ width: 56, height: 56, borderRadius: '50%', background: T.amberTint,
                      display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <AlertTriangle size={26} color={T.amber} strokeWidth={2} />
        </div>
        <div className="title" style={{ fontSize: 24, color: T.ink }}>{t('eval_failed_t')}</div>
        <div className="body" style={{ fontSize: 14, color: T.inkMuted, maxWidth: 480, textAlign: 'center' }}>{t('eval_failed_s')}</div>
        {evalError.message && (
          <div style={{ maxWidth: 560, width: '100%', padding: 12, borderRadius: 10, background: T.gray, color: T.inkSoft,
                        fontSize: 12, lineHeight: 1.45, wordBreak: 'break-word' }}>
            <div className="caption" style={{ fontSize: 11, fontWeight: 700, color: T.inkMuted, marginBottom: 4 }}>{t('eval_failed_detail')}</div>
            <div>{evalError.message}</div>
            {evalError.detail && <div style={{ marginTop: 6, color: T.inkMuted }}>{evalError.detail}</div>}
          </div>
        )}
        <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
          <button onClick={() => runEval(evalError.messages, evalError.duration)} className="pill pill-primary focus-ring"
            style={{ padding: '10px 22px', fontSize: 14, fontWeight: 500, cursor: 'pointer' }}>{t('retry_eval')}</button>
          <button onClick={discardSession} className="pill pill-outline focus-ring"
            style={{ padding: '10px 22px', fontSize: 14, cursor: 'pointer', color: T.inkSoft, borderColor: T.inkMuted }}>{t('discard')}</button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', background: T.white }}>
      <style>{`
        .sess-layout { flex: 1; min-height: 0; display: flex; }
        .sess-body { flex: 1; min-width: 0; }
        .sess-case-aside {
          width: 360px;
          flex: 0 0 360px;
          border-left: 1px solid rgba(0,0,0,0.06);
          background: #fbfbfd;
          overflow-y: auto;
          padding: 20px 18px;
        }
        @media (max-width: 767px) {
          .sess-biowave, .sess-timer { display: none !important; }
          .sess-header { padding: 12px 16px !important; gap: 10px !important; }
          .sess-body { padding: 16px 14px !important; }
          .sess-input-bar { padding: 10px 14px 16px !important; }
        }
        @media (max-width: 1023px) and (min-width: 768px) {
          .sess-biowave { display: none !important; }
          .sess-header { padding: 12px 20px !important; }
          .sess-body { padding: 20px 24px !important; }
        }
        @media (min-width: 1024px) {
          .sess-input-bar { padding-right: 424px !important; }
        }
        @media (max-width: 1023px) {
          .sess-layout { flex-direction: column; }
          .sess-case-aside {
            order: -1;
            width: auto;
            flex: 0 0 auto;
            max-height: 42vh;
            border-left: none;
            border-bottom: 1px solid rgba(0,0,0,0.06);
            padding: 14px 16px;
          }
        }
      `}</style>
      <header className="sess-header" style={{ padding: '14px 24px', background: 'rgba(255,255,255,0.85)',
                       backdropFilter: 'saturate(180%) blur(20px)', WebkitBackdropFilter: 'saturate(180%) blur(20px)',
                       borderBottom: '1px solid rgba(0,0,0,0.06)',
                       display: 'flex', alignItems: 'center', gap: 14,
                       position: 'sticky', top: 0, zIndex: 10 }}>
        <PatientAvatar gender={scenario.gender} arousal={arousal} size={40} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, flexWrap: 'wrap' }}>
            <div className="subhead" style={{ fontSize: 15, color: T.ink }}>{scenario.patient} · {scenario.age}</div>
            <span className="caption" style={{ fontSize: 11, color: T.inkMuted }}>· {t(cat.labelKey)}</span>
          </div>
          <StatusLine text={statusText} />
        </div>
        <div className="sess-biowave" style={{ paddingRight: 14, borderRight: '1px solid rgba(0,0,0,0.08)' }}>
          <BioWave arousal={arousal} width={180} height={36} />
        </div>
        <div className="num sess-timer" style={{ fontSize: 13, color: T.inkMuted, display: 'flex', flexDirection: 'column', gap: 2, minWidth: 60 }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <Clock size={12} color={T.inkFaint} /> {mmss}
          </span>
          <span className="caption" style={{ fontSize: 11, color: T.inkFaint, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <MessageSquare size={10} /> {turns} {t('turns_unit')}
          </span>
        </div>
        <button onClick={requestFinish} className="pill pill-primary focus-ring"
          style={{ padding: '8px 14px', fontSize: 13, fontWeight: 500, cursor: 'pointer', flexShrink: 0 }}>{t('end_evaluate')}</button>
      </header>

      <div className="sess-layout">
        <div ref={scrollRef} className="sess-body" style={{ overflowY: 'auto', padding: '24px 32px' }}>
          <div style={{ maxWidth: 680, margin: '0 auto' }}>
            {opened && (
              <div className="caption" style={{ textAlign: 'center', fontSize: 11, color: T.inkFaint, padding: '8px 0 20px', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
                {t('session_started')}
              </div>
            )}
            {messages.map((m, i) => (
              <div key={i} className="fade-up" style={{ display: 'flex', justifyContent: m.role === 'user' ? 'flex-end' : 'flex-start', marginBottom: 6 }}>
                <div style={{ maxWidth: '72%', padding: '9px 14px',
                              background: m.role === 'user' ? T.blue : T.gray,
                              color: m.role === 'user' ? T.white : T.ink,
                              borderRadius: 20,
                              borderBottomRightRadius: m.role === 'user' ? 6 : 20,
                              borderBottomLeftRadius: m.role === 'patient' ? 6 : 20,
                              fontSize: 15, lineHeight: 1.35, whiteSpace: 'pre-wrap' }}>
                  {m.text}
                </div>
              </div>
            ))}
            {streamingText && (
              <div style={{ display: 'flex', justifyContent: 'flex-start', marginBottom: 6 }}>
                <div style={{ maxWidth: '72%', padding: '9px 14px', background: T.gray, color: T.ink,
                              borderRadius: 20, borderBottomLeftRadius: 6,
                              fontSize: 15, lineHeight: 1.35, whiteSpace: 'pre-wrap' }}>
                  {streamingText}<span style={{ opacity: 0.4 }}>▍</span>
                </div>
              </div>
            )}
            {waiting && !streamingText && (
              <div style={{ display: 'flex', justifyContent: 'flex-start', marginBottom: 6 }}>
                <div style={{ padding: '12px 16px', background: T.gray, borderRadius: 20, borderBottomLeftRadius: 6,
                              display: 'flex', gap: 4, alignItems: 'center' }}>
                  {[0, 160, 320].map(d => (
                    <span key={d} className="dot" style={{ width: 6, height: 6, borderRadius: '50%', background: T.inkMuted, animationDelay: `${d}ms` }} />
                  ))}
                </div>
              </div>
            )}
            {replyError && !waiting && (
              <div className="fade-up" style={{ margin: '12px auto 6px', maxWidth: 520, padding: 14, borderRadius: 14,
                            background: T.amberTint, border: `1px solid rgba(184,115,14,0.22)`, color: T.ink }}>
                <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                  <AlertTriangle size={18} color={T.amber} style={{ flexShrink: 0, marginTop: 1 }} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="caption" style={{ fontSize: 13, fontWeight: 700, color: T.ink, marginBottom: 3 }}>{t('ai_reply_failed_t')}</div>
                    <div className="caption" style={{ fontSize: 12, color: T.inkMuted, lineHeight: 1.45 }}>{t('ai_reply_failed_s')}</div>
                    {replyError.message && (
                      <div style={{ marginTop: 8, padding: 9, borderRadius: 8, background: 'rgba(255,255,255,0.58)',
                                    color: T.inkSoft, fontSize: 11, lineHeight: 1.45, wordBreak: 'break-word' }}>
                        <div className="caption" style={{ fontSize: 10, fontWeight: 700, color: T.inkMuted, marginBottom: 3 }}>{t('eval_failed_detail')}</div>
                        <div>{replyError.message}</div>
                        {replyError.detail && <div style={{ marginTop: 5, color: T.inkMuted }}>{replyError.detail}</div>}
                      </div>
                    )}
                    <button type="button" onClick={retryPatientReply} className="pill pill-primary focus-ring"
                      style={{ marginTop: 10, padding: '7px 14px', border: 'none', fontSize: 13, fontWeight: 500, cursor: 'pointer' }}>
                      {t('retry_ai_reply')}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
        <aside className="sess-case-aside">
          <CaseSheetPanel caseSheet={caseSheet} loading={caseSheetLoading} error={caseSheetError} locale={locale} />
        </aside>
      </div>

      <div className="sess-input-bar" style={{ padding: '14px 32px 22px',
                    background: 'rgba(255,255,255,0.82)',
                    backdropFilter: 'saturate(180%) blur(20px)', WebkitBackdropFilter: 'saturate(180%) blur(20px)',
                    borderTop: '1px solid rgba(0,0,0,0.06)' }}>
        <div style={{ maxWidth: 680, margin: '0 auto' }}>
          {micWarn && (
            <div className="caption" style={{ fontSize: 12, color: T.amber, marginBottom: 8, textAlign: 'center' }}>{t('unsupported_mic')}</div>
          )}
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10 }}>
            <div style={{ position: 'relative', width: 36, height: 36 }}>
              <button onMouseDown={startListening} onMouseUp={stopListening}
                onMouseLeave={() => { if (listening) stopListening(); }}
                onTouchStart={(e) => { e.preventDefault(); startListening(); }}
                onTouchEnd={(e) => { e.preventDefault(); stopListening(); }}
                className={`focus-ring ${listening ? 'pulse-ring' : ''}`}
                disabled={waiting || Boolean(replyError) || !rec.supported}
                style={{ width: 36, height: 36, borderRadius: '50%',
                         background: listening ? T.red : (rec.supported && !replyError ? T.gray : T.grayDark),
                         color: listening ? T.white : T.ink,
                         border: 'none', cursor: rec.supported && !replyError ? 'pointer' : 'default',
                         display: 'flex', alignItems: 'center', justifyContent: 'center',
                         flexShrink: 0, transition: 'background 150ms',
                         opacity: rec.supported ? 1 : 0.5, position: 'relative' }}
                title={rec.supported ? t('hold_to_speak') : t('unsupported_mic')}>
                {listening ? <MicOff size={16} strokeWidth={2.25} /> : <Mic size={16} strokeWidth={2.25} />}
              </button>
              <MicVisualizer active={listening} size={36} />
            </div>
            <textarea ref={inputRef} value={input} onChange={e => setInput(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }}
              placeholder={listening ? t('listening') : t('say_something')} rows={1}
              className="focus-ring"
              disabled={waiting || Boolean(replyError)}
              style={{ flex: 1, padding: '10px 16px', background: T.gray, border: 'none', borderRadius: 20,
                       fontSize: 15, color: T.ink, outline: 'none',
                       resize: 'none', maxHeight: 120, lineHeight: 1.4,
                       opacity: replyError ? 0.65 : 1 }} />
            <button onClick={send} disabled={!input.trim() || waiting || Boolean(replyError)} className="focus-ring"
              style={{ width: 36, height: 36, borderRadius: '50%',
                       background: (!input.trim() || waiting || replyError) ? T.grayDark : T.blue,
                       color: T.white, border: 'none',
                       cursor: (!input.trim() || waiting || replyError) ? 'default' : 'pointer',
                       display: 'flex', alignItems: 'center', justifyContent: 'center',
                       flexShrink: 0, transition: 'background 150ms' }}>
              <ArrowUpRight size={18} strokeWidth={2.5} />
            </button>
          </div>
        </div>
      </div>

      {showConfirm && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.3)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      zIndex: 100, backdropFilter: 'blur(4px)' }}
          onClick={() => setShowConfirm(false)}>
          <div onClick={e => e.stopPropagation()} style={{ background: T.white, borderRadius: 18, padding: 28, maxWidth: 420, width: '90%',
                                                            boxShadow: '0 20px 50px rgba(0,0,0,0.25)' }}>
            <div className="title" style={{ fontSize: 20, color: T.ink, marginBottom: 8 }}>{t('end_evaluate')}?</div>
            <div className="body" style={{ fontSize: 14, color: T.inkSoft, marginBottom: 20 }}>
              {messages.length < 4 ? t('end_short') : t('end_confirm')}
            </div>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button onClick={() => setShowConfirm(false)} className="pill focus-ring"
                style={{ padding: '8px 18px', fontSize: 13, background: T.gray, color: T.ink, border: 'none', cursor: 'pointer' }}>{t('cancel')}</button>
              <button onClick={confirmFinish} className="pill pill-primary focus-ring"
                style={{ padding: '8px 18px', fontSize: 13, fontWeight: 500, cursor: 'pointer' }}>{t('end_evaluate')}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
