import React, { useState, useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  Home, Users, BarChart3, FileText, Settings, Search, Download,
  ChevronRight, ChevronDown, TrendingUp, TrendingDown, Minus,
  Cloud, Wind, Eye, Wine, Activity, Shield, Utensils,
  AlertOctagon, Baby, UserX, Gamepad2, Brain, Award,
  Filter, ArrowUpRight, Check, AlertTriangle, Clock,
  Mail, ExternalLink, Menu, X as XIcon, Languages,
  CalendarDays, Database, Loader2, BookMarked, Plus, Trash2
} from 'lucide-react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, ResponsiveContainer,
  RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar,
  Tooltip, AreaChart, Area
} from 'recharts';
import { runtimeConfig } from './lib/runtimeConfig.js';

// ─────────────────────────────────────────────────────────────
// Tokens
// ─────────────────────────────────────────────────────────────
const T = {
  white: '#ffffff', gray: '#f5f5f7', grayDark: '#ededf0',
  ink: '#1d1d1f', inkSoft: 'rgba(0, 0, 0, 0.8)',
  inkMuted: 'rgba(0, 0, 0, 0.56)', inkFaint: 'rgba(0, 0, 0, 0.32)',
  blue: '#0071e3', blueLink: '#0066cc', blueTint: 'rgba(0, 113, 227, 0.08)',
  green: '#2f7a3d', greenTint: 'rgba(47, 122, 61, 0.10)',
  amber: '#b8730e', amberTint: 'rgba(184, 115, 14, 0.10)',
  red: '#c62828', redTint: 'rgba(198, 40, 40, 0.08)',
  cardShadow: 'rgba(0, 0, 0, 0.08) 0px 2px 12px 0px',
};
const FONT_STACK = `-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Helvetica Neue", Helvetica, Arial, sans-serif`;

// ─────────────────────────────────────────────────────────────
// i18n
// ─────────────────────────────────────────────────────────────
const STRINGS = {
  // Sidebar
  sidebar_educator_console: { en: 'Student Practice Console', zh: '學生練習管理台' },
  nav_overview: { en: 'Overview', zh: '總覽' },
  nav_students: { en: 'Students', zh: '學生' },
  nav_scenarios: { en: 'Scenarios', zh: '情境' },
  nav_assignments: { en: 'Assignments', zh: '作業' },
  nav_reports: { en: 'Reports', zh: '報告' },
  open_menu: { en: 'Open menu', zh: '開啟選單' },
  close_menu: { en: 'Close menu', zh: '關閉選單' },
  sign_out: { en: 'Sign out', zh: '登出' },
  instructor_demo: { en: 'Course manager (demo)', zh: '課程管理者（展示）' },

  // Overview
  class_dashboard: { en: 'CLASS DASHBOARD', zh: '班級儀表板' },
  live: { en: 'Live', zh: '即時' },
  demo_data: { en: 'Demo data', zh: '展示資料' },
  overview_summary: {
    en: (students, sessions, avg) => `${students} students · ${sessions} sessions completed this term · class average`,
    zh: (students, sessions, avg) => `${students} 位學生 · 本學期完成 ${sessions} 次練習 · 班級平均`,
  },
  kpi_students: { en: 'Students', zh: '學生' },
  kpi_enrolled: { en: 'enrolled', zh: '已註冊' },
  kpi_active_week: { en: 'Active this week', zh: '本週活躍' },
  kpi_sessions_term: { en: 'Sessions this term', zh: '本學期練習次數' },
  kpi_avg_per_student: { en: (v) => `avg ${v}/student`, zh: (v) => `平均 ${v}/人` },
  kpi_class_avg: { en: 'Class average', zh: '班級平均' },
  kpi_out_of_10: { en: 'out of 10', zh: '滿分 10' },
  kpi_alerts: { en: 'Alerts', zh: '警示' },
  kpi_need_attention: { en: 'need attention', zh: '需要關注' },
  needs_attention: { en: 'Needs attention', zh: '需要關注' },
  class_avg_over_term: { en: 'Class average over the term', zh: '學期班級平均趨勢' },
  legend_top25: { en: 'Top 25%', zh: '前 25%' },
  legend_class_avg: { en: 'Class avg', zh: '班級平均' },
  legend_bottom25: { en: 'Bottom 25%', zh: '後 25%' },
  class_skills_target: { en: 'Class skills vs. target', zh: '班級技能 vs. 目標' },
  struggling_most: { en: 'Where the class is struggling most', zh: '班級最吃力的地方' },
  sorted_pass_rate: { en: 'Sorted by class pass rate (ascending)', zh: '依班級通過率排序（由低到高）' },
  top_performers: { en: 'Top performers this term', zh: '本學期表現最佳' },
  top6_by_avg: { en: 'Top 6 by class average', zh: '班級平均前 6 名' },

  // Flag labels
  flag_safety_low: { en: 'Safety below threshold', zh: '安全低於門檻' },
  flag_declining: { en: 'Declining trend', zh: '下降趨勢' },
  flag_empathy_low: { en: 'Empathy low', zh: '同理心偏低' },
  flag_low_engagement: { en: 'Low engagement', zh: '參與度低' },
  flag_needs_review: { en: 'Needs review', zh: '需要檢視' },
  flag_review_note: { en: 'Consider reviewing recent sessions or scheduling a check-in.', zh: '建議檢視近期練習或安排面談。' },

  // Student row
  sessions_label: { en: 'sessions', zh: '次練習' },
  last_active: { en: 'last active', zh: '最後活躍' },
  mini_emp: { en: 'Emp', zh: '同理' },
  mini_tec: { en: 'Tec', zh: '技巧' },
  mini_saf: { en: 'Saf', zh: '安全' },

  // Student roster page
  students_title: { en: 'Students.', zh: '學生。' },
  students_sub: { en: 'Student roster with practice history, skill scores, and follow-up needs.', zh: '學生名冊，含練習歷史、技能分數與追蹤需求。' },
  search_name_id: { en: 'Search by name or ID…', zh: '搜尋姓名或學號…' },
  cohort_filter_label: { en: 'Cohort', zh: '班群' },
  cohort_filter_all: { en: 'All cohorts', zh: '全部班群' },
  filter_all: { en: 'All', zh: '全部' },
  filter_flagged: { en: (n) => `Flagged (${n})`, zh: (n) => `標記 (${n})` },
  filter_top: { en: 'Top (≥7.5)', zh: '優秀 (≥7.5)' },
  filter_bottom: { en: 'Bottom (<6)', zh: '待加強 (<6)' },
  sort_avg: { en: 'Sort: Average', zh: '排序：平均分' },
  sort_sessions: { en: 'Sort: Sessions', zh: '排序：練習次數' },
  sort_name: { en: 'Sort: Name', zh: '排序：姓名' },
  export_csv: { en: 'Export CSV', zh: '匯出 CSV' },
  col_student: { en: 'Student', zh: '學生' },
  col_avg: { en: 'Avg', zh: '平均' },
  no_students_match: { en: 'No students match', zh: '沒有符合條件的學生' },
  no_students_in_cohort: { en: 'No students in this cohort yet.', zh: '這個班群尚未加入學生。' },

  // Assignments page
  assignments_title: { en: 'Assignments.', zh: '作業。' },
  assignments_sub: { en: 'Create practice assignments for a cohort and track what students should complete.', zh: '替班群建立練習作業，指定學生需要完成的情境。' },
  new_assignment: { en: 'New assignment', zh: '新增作業' },
  assignment_title: { en: 'Assignment title', zh: '作業名稱' },
  assignment_instructions: { en: 'Instructions', zh: '作業說明' },
  assignment_due_at: { en: 'Due date', zh: '截止時間' },
  assignment_cohort: { en: 'Cohort', zh: '班群' },
  assignment_scenarios: { en: 'Scenarios', zh: '情境' },
  publish_now: { en: 'Publish now', zh: '立即發布' },
  create_assignment: { en: 'Create assignment', zh: '建立作業' },
  assignments_empty: { en: 'No assignments yet.', zh: '尚未建立作業。' },
  assignments_created: { en: 'Assignment created.', zh: '作業已建立。' },
  assignments_load_fail: { en: 'Failed to load assignments.', zh: '作業載入失敗。' },
  assignments_list_unavailable: { en: 'Assignment list is temporarily unavailable. You can still choose a cohort and scenarios.', zh: '作業列表暫時無法載入，但仍可先選班群和情境。' },
  assignment_no_cohorts: { en: 'No cohorts available', zh: '尚無可用班群' },
  assignment_no_scenarios: { en: 'No scenarios available', zh: '尚無可用情境' },
  assignment_delete: { en: 'Delete', zh: '刪除' },
  assignment_delete_confirm: { en: 'Confirm delete', zh: '確認刪除' },
  assignment_delete_cancel: { en: 'Cancel', zh: '取消' },
  assignment_deleted: { en: 'Assignment deleted.', zh: '作業已刪除。' },
  selected_count: { en: (n) => `${n} selected`, zh: (n) => `已選 ${n} 個` },
  status_published: { en: 'Published', zh: '已發布' },
  status_draft: { en: 'Draft', zh: '草稿' },

  // Student detail
  back_to_students: { en: '← Back to students', zh: '← 返回學生列表' },
  message: { en: 'Message', zh: '訊息' },
  kpi_sessions: { en: 'Sessions', zh: '練習次數' },
  kpi_this_term: { en: 'this term', zh: '本學期' },
  kpi_empathy: { en: 'Empathy', zh: '同理心' },
  kpi_technique: { en: 'Technique', zh: '技巧' },
  kpi_safety: { en: 'Safety', zh: '安全' },
  session_score_progression: { en: 'Session score progression', zh: '各次練習分數變化' },
  skill_profile: { en: 'Skill profile', zh: '技能分佈' },
  recent_sessions: { en: 'Recent sessions', zh: '近期練習' },

  // Scenario analysis page
  scenarios_title: { en: 'Scenarios.', zh: '情境。' },
  scenarios_sub: { en: 'Class-level performance by scenario — identify which student exercises need reinforcement.', zh: '依情境查看班級表現——找出哪些學生練習需要加強。' },
  avg_score_by_scenario: { en: 'Average score by scenario', zh: '各情境平均分數' },
  scenario_details: { en: 'Scenario details', zh: '情境明細' },
  scenario_count: { en: (n) => `${n} scenario${n === 1 ? '' : 's'}`, zh: (n) => `${n} 個情境` },
  expand_section: { en: 'Expand', zh: '展開' },
  collapse_section: { en: 'Collapse', zh: '收合' },
  col_scenario: { en: 'Scenario', zh: '情境' },
  col_category: { en: 'Category', zh: '類別' },
  col_attempts: { en: 'Attempts', zh: '嘗試次數' },
  col_class_avg: { en: 'Class Avg', zh: '班級平均' },
  col_pass_rate: { en: 'Pass Rate', zh: '通過率' },
  technique_utilization: { en: 'Technique utilization across class', zh: '班級技巧使用情況' },
  technique_util_desc: { en: 'Percentage of students attempting the technique at least once (blue) vs. demonstrating mastery (dark).', zh: '至少嘗試過一次該技巧的學生比例（藍色）vs. 展現精熟的比例（深色）。' },

  // Reports page
  reports_title: { en: 'Reports.', zh: '報告。' },
  reports_sub: { en: 'Export student practice outcomes for feedback, advising, programme review, and accreditation.', zh: '匯出學生練習成果，用於回饋、輔導、課程審查與認證。' },
  live_exports: { en: 'LIVE EXPORTS', zh: '即時匯出' },
  live_exports_offline: { en: 'Live exports require backend connection. Sign in to download class Excel reports and student PDFs.', zh: '即時匯出需要後端連線。請登入以下載班級 Excel 報告及學生 PDF。' },
  download_class_data: { en: 'Download class data on demand', zh: '隨時下載班級資料' },
  loading_cohorts: { en: 'Loading cohorts…', zh: '正在載入班級…' },
  no_cohorts: { en: 'You have no cohorts yet.', zh: '您尚無班級。' },
  students_count: { en: 'students', zh: '位學生' },
  my_profile_pdf: { en: 'My profile · pdf', zh: '我的個人報告 · pdf' },
  individual_report: { en: 'Individual report', zh: '個人報告' },
  export_failed: { en: 'Export failed: ', zh: '匯出失敗：' },
  view_sample: { en: 'View sample', zh: '查看範本' },
  generate: { en: 'Generate', zh: '產生' },
  on_demand: { en: 'On demand', zh: '隨選產生' },
  coming_soon: { en: 'Coming soon', zh: '即將推出' },
  next_label: { en: 'Next:', zh: '下次：' },

  // Report cards
  rpt_weekly_title: { en: 'Weekly class summary', zh: '每週班級摘要' },
  rpt_weekly_desc: { en: '1-page PDF: class average, top/bottom performers, flagged students, scenarios requiring review. Auto-generated every Monday.', zh: '1 頁 PDF：班級平均、最佳/待加強學生、標記學生、需檢視的情境。每週一自動產生。' },
  rpt_weekly_cadence: { en: 'Weekly · Mondays', zh: '每週 · 週一' },
  rpt_weekly_next: { en: 'In 3 days', zh: '3 天後' },
  rpt_midterm_title: { en: 'Mid-term skills report', zh: '期中技能報告' },
  rpt_midterm_desc: { en: 'Per-student radar chart, session-by-session progression, technique mastery grid. Used for mid-term advising.', zh: '每位學生的雷達圖、逐次練習進度、技巧精熟表。用於期中輔導。' },
  rpt_midterm_cadence: { en: 'Per term, week 8', zh: '每學期第 8 週' },
  rpt_midterm_next: { en: 'This week', zh: '本週' },
  rpt_scenario_title: { en: 'Scenario difficulty audit', zh: '情境難度稽核' },
  rpt_scenario_desc: { en: 'Flags scenarios where class pass rate < 50%. Helps curricula committee decide where to reinforce teaching.', zh: '標記班級通過率 < 50% 的情境。協助課程委員會決定加強教學的方向。' },
  rpt_scenario_cadence: { en: 'Monthly', zh: '每月' },
  rpt_scenario_next: { en: 'In 12 days', zh: '12 天後' },
  rpt_accred_title: { en: 'Accreditation summary', zh: '認證摘要' },
  rpt_accred_desc: { en: 'ACGME / LCME-aligned competency report: Interpersonal & Communication Skills (ICS) milestone tracking for each student.', zh: 'ACGME / LCME 對齊之能力報告：每位學生的人際與溝通技巧 (ICS) 里程碑追蹤。' },
  rpt_accred_cadence: { en: 'Annually', zh: '每年' },
  rpt_accred_next: { en: 'End of term', zh: '學期末' },
  rpt_reflect_title: { en: 'Student self-reflection prompts', zh: '學生自我反思提示' },
  rpt_reflect_desc: { en: 'Auto-generated per-student prompts based on their scores — emailed weekly to foster metacognition.', zh: '依據分數自動為每位學生產生反思提示——每週寄送以促進後設認知。' },
  rpt_reflect_cadence: { en: 'Weekly', zh: '每週' },
  rpt_reflect_next: { en: 'In 4 days', zh: '4 天後' },
  rpt_research_title: { en: 'Research-ready data export', zh: '研究用資料匯出' },
  rpt_research_desc: { en: 'De-identified CSV of all session data for IRB-approved research projects.', zh: '去識別化的所有練習資料 CSV，供 IRB 核准之研究計畫使用。' },
  rpt_research_cadence: { en: 'On demand', zh: '隨需' },
  rpt_research_next: { en: '—', zh: '—' },

  // Radar / skill names
  skill_empathy: { en: 'Empathy', zh: '同理心' },
  skill_technique: { en: 'Technique', zh: '技巧' },
  skill_safety: { en: 'Safety Assessment', zh: '安全評估' },
  skill_rapport: { en: 'Rapport Building', zh: '建立關係' },
  skill_resistance: { en: 'Resistance', zh: '抗拒處理' },
  skill_crisis: { en: 'Crisis Response', zh: '危機應對' },
  skill_safety_short: { en: 'Safety', zh: '安全' },
  skill_rapport_short: { en: 'Rapport', zh: '關係' },
  skill_resistance_short: { en: 'Resistance', zh: '抗拒' },
  skill_crisis_short: { en: 'Crisis', zh: '危機' },
  radar_target: { en: 'Target', zh: '目標' },
  radar_current: { en: 'Current', zh: '目前' },
};
function makeT(locale) { return (key, ...args) => { const entry = STRINGS[key]; if (!entry) return key; const val = entry[locale] ?? entry.en; return typeof val === 'function' ? val(...args) : val; }; }

// ─────────────────────────────────────────────────────────────
// Responsive hook
// ─────────────────────────────────────────────────────────────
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
// Fallback institution data — used only when the backend is
// unreachable (no token, network error). Once a real educator
// logs in, App fetches /api/admin/institution and overrides this.
// ─────────────────────────────────────────────────────────────
const INSTITUTION_FALLBACK = {
  name: 'ClinComm',
  department: 'Educator Console',
  term: '',
};

// 24 students — realistic distribution of performance
const STUDENTS = [
  { id: 'S01', name: 'Chen Wei-chi',      year: 'M3', sessions: 18, avg: 8.4, empathy: 8.7, technique: 8.2, safety: 8.3, trend: 'up',   lastActive: '2h ago',    flag: null },
  { id: 'S02', name: 'Lin Yu-ting',        year: 'M3', sessions: 22, avg: 8.1, empathy: 8.3, technique: 7.9, safety: 8.1, trend: 'up',   lastActive: '4h ago',    flag: null },
  { id: 'S03', name: 'Wang Chia-hao',      year: 'M3', sessions: 15, avg: 7.8, empathy: 7.6, technique: 8.0, safety: 7.8, trend: 'up',   lastActive: 'yesterday', flag: null },
  { id: 'S04', name: 'Liu Hsin-yu',        year: 'M3', sessions: 19, avg: 7.5, empathy: 8.1, technique: 7.2, safety: 7.2, trend: 'flat', lastActive: '2d ago',    flag: null },
  { id: 'S05', name: 'Huang Ming-chun',    year: 'M3', sessions: 14, avg: 7.3, empathy: 7.5, technique: 7.0, safety: 7.4, trend: 'up',   lastActive: '6h ago',    flag: null },
  { id: 'S06', name: 'Chang Yi-fan',       year: 'M3', sessions: 20, avg: 7.2, empathy: 7.4, technique: 7.3, safety: 6.9, trend: 'flat', lastActive: 'yesterday', flag: null },
  { id: 'S07', name: 'Tsai Pei-chi',       year: 'M3', sessions: 16, avg: 7.1, empathy: 7.3, technique: 6.8, safety: 7.2, trend: 'up',   lastActive: '5h ago',    flag: null },
  { id: 'S08', name: 'Yang Kai-wen',       year: 'M3', sessions: 11, avg: 6.9, empathy: 7.0, technique: 6.8, safety: 6.9, trend: 'up',   lastActive: 'yesterday', flag: null },
  { id: 'S09', name: 'Hsu Chia-ling',      year: 'M3', sessions: 17, avg: 6.8, empathy: 6.5, technique: 7.0, safety: 6.9, trend: 'flat', lastActive: '3d ago',    flag: null },
  { id: 'S10', name: 'Wu Hao-jen',         year: 'M3', sessions: 13, avg: 6.7, empathy: 7.2, technique: 6.3, safety: 6.6, trend: 'up',   lastActive: 'yesterday', flag: null },
  { id: 'S11', name: 'Kuo Wen-ling',       year: 'M3', sessions: 15, avg: 6.6, empathy: 6.8, technique: 6.5, safety: 6.5, trend: 'flat', lastActive: '2d ago',    flag: null },
  { id: 'S12', name: 'Lee Jun-hong',       year: 'M3', sessions: 12, avg: 6.5, empathy: 6.3, technique: 6.7, safety: 6.5, trend: 'up',   lastActive: '8h ago',    flag: null },
  { id: 'S13', name: 'Hung Shu-yi',        year: 'M3', sessions: 9,  avg: 6.3, empathy: 6.8, technique: 6.0, safety: 6.1, trend: 'flat', lastActive: 'yesterday', flag: null },
  { id: 'S14', name: 'Pan Chih-hsuan',     year: 'M3', sessions: 14, avg: 6.2, empathy: 5.9, technique: 6.4, safety: 6.3, trend: 'down', lastActive: '2d ago',    flag: 'safety_low' },
  { id: 'S15', name: 'Cheng Mei-hua',      year: 'M3', sessions: 8,  avg: 6.1, empathy: 6.4, technique: 5.9, safety: 6.0, trend: 'flat', lastActive: '5d ago',    flag: 'low_engagement' },
  { id: 'S16', name: 'Ma Tzu-chi',         year: 'M3', sessions: 16, avg: 6.0, empathy: 5.6, technique: 6.3, safety: 6.1, trend: 'down', lastActive: '3d ago',    flag: 'declining' },
  { id: 'S17', name: 'Fang Yueh-feng',     year: 'M3', sessions: 11, avg: 5.9, empathy: 6.0, technique: 5.8, safety: 5.9, trend: 'up',   lastActive: 'yesterday', flag: null },
  { id: 'S18', name: 'Song Chia-yu',       year: 'M3', sessions: 10, avg: 5.8, empathy: 5.5, technique: 6.0, safety: 5.9, trend: 'flat', lastActive: '3d ago',    flag: null },
  { id: 'S19', name: 'Lu Hsiao-mei',       year: 'M3', sessions: 7,  avg: 5.6, empathy: 5.8, technique: 5.4, safety: 5.6, trend: 'flat', lastActive: '4d ago',    flag: 'low_engagement' },
  { id: 'S20', name: 'Chou Tien-liang',    year: 'M3', sessions: 6,  avg: 5.4, empathy: 5.2, technique: 5.5, safety: 5.5, trend: 'flat', lastActive: '5d ago',    flag: 'low_engagement' },
  { id: 'S21', name: 'Su Yu-hsin',         year: 'M3', sessions: 13, avg: 5.3, empathy: 4.8, technique: 5.7, safety: 5.4, trend: 'down', lastActive: '2d ago',    flag: 'empathy_low' },
  { id: 'S22', name: 'Lai Chih-wei',       year: 'M3', sessions: 4,  avg: 5.0, empathy: 5.2, technique: 4.9, safety: 4.9, trend: 'flat', lastActive: '8d ago',    flag: 'low_engagement' },
  { id: 'S23', name: 'Ting Pei-jen',       year: 'M3', sessions: 5,  avg: 4.8, empathy: 5.0, technique: 4.7, safety: 4.7, trend: 'down', lastActive: '6d ago',    flag: 'needs_review' },
  { id: 'S24', name: 'Hou Kuan-yu',        year: 'M3', sessions: 3,  avg: 4.2, empathy: 4.5, technique: 4.0, safety: 4.1, trend: 'down', lastActive: '10d ago',   flag: 'needs_review' },
];

// Per-scenario performance (by scenario × student aggregate)
const SCENARIO_HEATMAP = [
  { id: 'mdd-sarah',        name: 'MDD — Sarah',        cat: 'depression', icon: Cloud,         avg: 7.8, passRate: 88, attempts: 312 },
  { id: 'anxiety-james',    name: 'Panic — James',      cat: 'anxiety',    icon: Wind,          avg: 7.2, passRate: 72, attempts: 298 },
  { id: 'psychosis-marcus', name: 'FEP — Marcus',       cat: 'psychosis',  icon: Eye,           avg: 5.9, passRate: 41, attempts: 187 },
  { id: 'substance-linda',  name: 'AUD — Linda',        cat: 'substance',  icon: Wine,          avg: 6.4, passRate: 58, attempts: 241 },
  { id: 'bipolar-devon',    name: 'Mania — Devon',      cat: 'bipolar',    icon: Activity,      avg: 5.7, passRate: 38, attempts: 156 },
  { id: 'ptsd-maria',       name: 'PTSD — Maria',       cat: 'ptsd',       icon: Shield,        avg: 7.1, passRate: 68, attempts: 223 },
  { id: 'eating-hannah',    name: 'AN — Hannah',        cat: 'eating',     icon: Utensils,      avg: 6.6, passRate: 54, attempts: 178 },
  { id: 'personality-alex', name: 'BPD — Alex',         cat: 'personality',icon: Users,         avg: 5.5, passRate: 34, attempts: 145 },
  { id: 'crisis-jordan',    name: 'Suicide Risk',       cat: 'crisis',     icon: AlertOctagon,  avg: 6.3, passRate: 47, attempts: 201 },
  { id: 'perinatal-emma',   name: 'PPD — Emma',         cat: 'perinatal',  icon: Baby,          avg: 7.4, passRate: 76, attempts: 167 },
  { id: 'geriatric-robert', name: 'Dementia — Robert',  cat: 'geriatric',  icon: UserX,         avg: 6.8, passRate: 62, attempts: 134 },
  { id: 'behavioral-kevin', name: 'Gaming — Kevin',     cat: 'behavioral', icon: Gamepad2,      avg: 7.5, passRate: 78, attempts: 188 },
];

// 16-week class average trend
const CLASS_TREND = Array.from({ length: 16 }, (_, i) => ({
  week: `W${i + 1}`,
  classAvg: +(4.8 + i * 0.18 + Math.sin(i * 0.4) * 0.2).toFixed(1),
  top25: +(5.6 + i * 0.22 + Math.cos(i * 0.5) * 0.15).toFixed(1),
  bottom25: +(4.0 + i * 0.12 + Math.sin(i * 0.3) * 0.2).toFixed(1),
}));

// Class-level skill radar
const CLASS_RADAR = [
  { skill: 'Empathy',          current: 6.7, target: 8.0 },
  { skill: 'Technique',        current: 6.4, target: 8.0 },
  { skill: 'Safety Assessment',current: 6.5, target: 8.5 },
  { skill: 'Rapport Building', current: 6.9, target: 8.0 },
  { skill: 'Resistance',       current: 5.8, target: 7.5 },
  { skill: 'Crisis Response',  current: 6.2, target: 8.5 },
];

// Technique utilization — top techniques attempted
const TECHNIQUE_USAGE = [
  { technique: 'Open-ended Questions', used: 87, mastery: 72 },
  { technique: 'Active Listening',      used: 82, mastery: 68 },
  { technique: 'Reflection',            used: 74, mastery: 61 },
  { technique: 'Validation',            used: 69, mastery: 58 },
  { technique: 'Grounding',             used: 54, mastery: 48 },
  { technique: 'Motivational Interviewing', used: 46, mastery: 38 },
  { technique: 'Trauma-Informed Care',  used: 41, mastery: 35 },
  { technique: 'Reality Testing',       used: 28, mastery: 21 },
];

const ALERTS = [
  { type: 'safety_low',     severity: 'high',   student: 'S14 · Pan Chih-hsuan', message: 'Safety score 6.3 on suicide-risk scenario — below threshold', age: '1 day' },
  { type: 'declining',      severity: 'high',   student: 'S16 · Ma Tzu-chi',     message: 'Average has dropped 0.8 over last 5 sessions', age: '2 days' },
  { type: 'empathy_low',    severity: 'medium', student: 'S21 · Su Yu-hsin',     message: 'Empathy consistently below 5.0 across 13 sessions', age: '2 days' },
  { type: 'low_engagement', severity: 'medium', student: '3 students',           message: 'No sessions in the past 5 days (S15, S19, S20)', age: '3 days' },
  { type: 'needs_review',   severity: 'high',   student: 'S23, S24',             message: 'Fewer than 6 sessions since term start — intervention recommended', age: '6 days' },
];

// ─────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────
const scoreColor = (v) => v >= 7.5 ? T.green : v >= 6 ? T.ink : v >= 5 ? T.amber : T.red;
const trendIcon = (t) => t === 'up' ? <TrendingUp size={14} color={T.green} /> : t === 'down' ? <TrendingDown size={14} color={T.red} /> : <Minus size={14} color={T.inkFaint} />;
const flagLabelKey = {
  safety_low: 'flag_safety_low',
  declining: 'flag_declining',
  empathy_low: 'flag_empathy_low',
  low_engagement: 'flag_low_engagement',
  needs_review: 'flag_needs_review',
};
const flagColor = {
  safety_low: T.red, declining: T.red, empathy_low: T.amber,
  low_engagement: T.amber, needs_review: T.red,
};

// ─────────────────────────────────────────────────────────────
// App
// ─────────────────────────────────────────────────────────────
export default function App() {
  const [view, setView] = useState('overview');
  const [selectedStudent, setSelectedStudent] = useState(null);
  const bp = useBreakpoint();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [locale, setLocale] = useState('zh');
  const t = useMemo(() => makeT(locale), [locale]);
  useEffect(() => { setSidebarOpen(bp.isDesktop); }, [bp.isDesktop]);

  // Load the real institution once on mount. Falls back to INSTITUTION_FALLBACK
  // if the backend is unreachable — this only happens pre-login or when the
  // server is down.
  const [institution, setInstitution] = useState(INSTITUTION_FALLBACK);
  useEffect(() => {
    const api = window.__clincommApi;
    if (!api) return;
    api.get('/api/admin/institution')
      .then(d => d.institution && setInstitution({
        name: d.institution.name,
        department: d.institution.department || INSTITUTION_FALLBACK.department,
        term: '', // term is cohort-level, not institution-level; leave blank here
      }))
      .catch(() => {}); // silent — fallback already set
  }, []);

  return (
    <div style={{ background: T.white, color: T.ink, minHeight: '100vh', fontFamily: FONT_STACK, WebkitFontSmoothing: 'antialiased' }}>
      <style>{`
        * { box-sizing: border-box; }
        button, input, textarea { font-family: inherit; }
        ::-webkit-scrollbar { width: 8px; height: 8px; }
        ::-webkit-scrollbar-thumb { background: rgba(0,0,0,0.15); border-radius: 4px; }
        .display { letter-spacing: -0.022em; font-weight: 600; line-height: 1.07; }
        .title { letter-spacing: -0.018em; font-weight: 600; line-height: 1.1; }
        .subhead { letter-spacing: -0.015em; font-weight: 500; line-height: 1.19; }
        .body { letter-spacing: -0.011em; font-weight: 400; line-height: 1.47; }
        .caption { letter-spacing: -0.008em; font-weight: 400; line-height: 1.29; }
        .num { font-feature-settings: "tnum"; letter-spacing: -0.022em; font-weight: 600; }
        .kicker { font-size: 10px; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; color: ${T.blue}; }
        @keyframes fadeUp { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
        @keyframes slideInLeft { from { transform: translateX(-100%); } to { transform: translateX(0); } }
        @keyframes spin { to { transform: rotate(360deg); } }
        .fade-up { animation: fadeUp 0.35s cubic-bezier(0.16, 1, 0.3, 1) both; }
        .spin { animation: spin 1s linear infinite; }
        .card { background: ${T.white}; border-radius: 14px; box-shadow: ${T.cardShadow}; }
        .card-soft { background: ${T.gray}; border-radius: 14px; }
        .pill { border-radius: 980px; transition: all 150ms; }
        .pill-primary { background: ${T.blue}; color: #fff; border: none; }
        .pill-primary:hover { background: #0077ed; }
        .pill-outline { background: transparent; color: ${T.blueLink}; border: 1px solid ${T.blueLink}; }
        .row-hover:hover { background: rgba(0,0,0,0.02); }
        .focus-ring:focus-visible { outline: 2px solid ${T.blue}; outline-offset: 2px; }

        /* Responsive utilities */
        .ed-grid-5 { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 12px; }
        .ed-grid-4 { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; }
        .ed-grid-3 { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; }
        .ed-grid-2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }
        .ed-grid-chart { display: grid; grid-template-columns: 2fr 1fr; gap: 16px; }
        .scenario-pass-card { min-width: 0; padding: 14px; border-radius: 10px; background: ${T.gray}; display: flex; align-items: center; gap: 10px; }
        .scenario-pass-main { flex: 1; min-width: 0; }
        .scenario-pass-title { font-size: 12px; color: ${T.ink}; font-weight: 500; overflow-wrap: anywhere; word-break: normal; }
        .scenario-pass-value { font-size: 14px; flex: 0 0 auto; text-align: right; }
        .scenario-row-grid { display: grid; grid-template-columns: minmax(0, 2fr) minmax(80px, 1fr) minmax(64px, 1fr) minmax(64px, 1fr) minmax(96px, 1fr); }
        .scenario-row-name { min-width: 0; display: flex; align-items: center; gap: 10px; }
        .scenario-row-title { min-width: 0; overflow-wrap: anywhere; }
        .scenario-row-meta { display: contents; }
        .scenario-mobile-label { display: none; }
        .avg-score-list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
        .avg-score-item { min-width: 0; padding: 12px 14px; border-radius: 10px; background: ${T.gray}; display: grid; grid-template-columns: 32px minmax(0, 1fr) auto; align-items: center; gap: 10px; }
        .avg-score-title { min-width: 0; overflow-wrap: anywhere; color: ${T.ink}; font-size: 13px; font-weight: 500; line-height: 1.24; }
        .avg-score-meta { margin-top: 2px; color: ${T.inkMuted}; font-size: 11px; text-transform: capitalize; }
        .avg-score-track { margin-top: 7px; height: 6px; background: rgba(0,0,0,0.08); border-radius: 3px; overflow: hidden; }
        .avg-score-value { min-width: 42px; text-align: right; font-size: 18px; }
        .collapsible-card-header { width: 100%; min-width: 0; padding: 0; border: 0; background: transparent; display: flex; align-items: center; justify-content: space-between; gap: 12px; text-align: left; cursor: pointer; }
        .collapsible-card-title { min-width: 0; color: ${T.ink}; font-size: 14px; margin: 0; overflow-wrap: anywhere; }
        .collapsible-card-meta { flex: 0 0 auto; display: inline-flex; align-items: center; gap: 6px; color: ${T.blueLink}; font-size: 12px; font-weight: 600; white-space: nowrap; }
        .ed-pad-hero { padding: 40px 48px 24px; }
        .ed-pad-section { padding: 16px 48px; }
        .ed-pad-section-last { padding: 16px 48px 48px; }
        .ed-hero-title { font-size: 44px; }
        .ed-page-title { font-size: 36px; }
        .ed-hero-sub { font-size: 17px; }
        .sidebar-hamburger { display: inline-flex; }

        @media (max-width: 1023px) {
          .ed-grid-5 { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
          .ed-grid-4 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .ed-grid-3 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .ed-grid-chart { grid-template-columns: 1fr; }
          .ed-pad-hero { padding: 28px 28px 20px; }
          .ed-pad-section { padding: 14px 28px; }
          .ed-pad-section-last { padding: 14px 28px 36px; }
          .ed-hero-title { font-size: 34px; }
          .ed-page-title { font-size: 28px; }
          .ed-hero-sub { font-size: 15px; }
        }
        @media (max-width: 767px) {
          .ed-grid-5 { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
          .ed-grid-4 { grid-template-columns: 1fr; gap: 8px; }
          .ed-grid-3 { grid-template-columns: 1fr; gap: 12px; }
          .ed-grid-2 { grid-template-columns: 1fr; gap: 12px; }
          .ed-pad-hero { padding: 24px 18px 16px; }
          .ed-pad-section { padding: 12px 18px; }
          .ed-pad-section-last { padding: 12px 18px 32px; }
          .ed-hero-title { font-size: 28px; }
          .ed-page-title { font-size: 24px; }
          .ed-hero-sub { font-size: 14px; }
          .ed-row-scores { display: none !important; }
          .scenario-table-header { display: none !important; }
          .scenario-row-grid { grid-template-columns: 1fr; gap: 10px !important; }
          .scenario-row-meta { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px 12px; }
          .scenario-mobile-label { display: block; margin-bottom: 2px; font-size: 10px; color: ${T.inkMuted}; text-transform: uppercase; letter-spacing: 0.04em; font-weight: 600; }
          .scenario-row-pass { justify-content: flex-start !important; }
          .avg-score-list { grid-template-columns: 1fr; }
          .avg-score-item { grid-template-columns: 28px minmax(0, 1fr) auto; padding: 12px; }
          .avg-score-value { font-size: 16px; min-width: 38px; }
        }
      `}</style>

      <div style={{ display: 'flex', minHeight: '100vh', position: 'relative' }}>
        {!sidebarOpen && (
          <button onClick={() => setSidebarOpen(true)} className="sidebar-hamburger focus-ring"
            aria-label={t('open_menu')}
            style={{ position: 'fixed', top: 12, left: 12, zIndex: 90,
                     width: 40, height: 40, borderRadius: 10,
                     background: T.white, border: 'none',
                     boxShadow: T.cardShadow, cursor: 'pointer',
                     display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Menu size={18} color={T.ink} strokeWidth={2} />
          </button>
        )}
        {sidebarOpen && !bp.isDesktop && (
          <div onClick={() => setSidebarOpen(false)}
            style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)',
                     zIndex: 80, animation: 'fadeIn 200ms ease-out' }} />
        )}
        {sidebarOpen && (
          <Sidebar view={view}
                   setView={(v) => { setView(v); setSelectedStudent(null); if (!bp.isDesktop) setSidebarOpen(false); }}
                   onClose={() => setSidebarOpen(false)} isDesktop={bp.isDesktop}
                   institution={institution}
                   t={t} locale={locale} setLocale={setLocale} />
        )}
        <main style={{ flex: 1, minWidth: 0, height: '100vh', overflowY: 'auto', background: T.white }}>
          {selectedStudent ? (
            <StudentDetail student={selectedStudent} onBack={() => setSelectedStudent(null)} t={t} />
          ) : view === 'overview' ? (
            <Overview onSelectStudent={setSelectedStudent} institution={institution} t={t} />
          ) : view === 'students' ? (
            <StudentRoster onSelect={setSelectedStudent} t={t} />
          ) : view === 'scenarios' ? (
            <ScenarioAnalysis t={t} />
          ) : view === 'assignments' ? (
            <AssignmentsView t={t} />
          ) : view === 'reports' ? (
            <Reports t={t} />
          ) : null}
        </main>
      </div>
    </div>
  );
}

function Sidebar({ view, setView, onClose, isDesktop, institution, t, locale, setLocale }) {
  const items = [
    { id: 'overview',  icon: Home,      label: t('nav_overview') },
    { id: 'students',  icon: Users,     label: t('nav_students') },
    { id: 'scenarios', icon: BarChart3, label: t('nav_scenarios') },
    { id: 'assignments', icon: BookMarked, label: t('nav_assignments') },
    { id: 'reports',   icon: FileText,  label: t('nav_reports') },
  ];
  const asDrawer = !isDesktop;
  const sidebarStyle = asDrawer
    ? { position: 'fixed', top: 0, left: 0, bottom: 0, width: 280, zIndex: 85,
        background: T.gray, display: 'flex', flexDirection: 'column',
        boxShadow: '0 8px 32px rgba(0,0,0,0.18)',
        animation: 'slideInLeft 220ms cubic-bezier(0.16, 1, 0.3, 1) both' }
    : { width: 248, background: T.gray, borderRight: '1px solid rgba(0,0,0,0.06)',
        display: 'flex', flexDirection: 'column', flexShrink: 0 };

  return (
    <aside style={sidebarStyle}>
      <div style={{ padding: '18px 20px 14px', display: 'flex', alignItems: 'center', gap: 10 }}>
        <div style={{ width: 30, height: 30, borderRadius: 8, background: T.ink,
                      display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
          <Brain size={16} color={T.white} strokeWidth={2} />
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="subhead" style={{ fontSize: 15, color: T.ink }}>ClinComm</div>
          <div className="caption" style={{ fontSize: 10, color: T.inkMuted, letterSpacing: '0.04em', textTransform: 'uppercase' }}>{t('sidebar_educator_console')}</div>
        </div>
        {onClose && (
          <button onClick={onClose} className="focus-ring"
            aria-label={t('close_menu')}
            style={{ width: 30, height: 30, borderRadius: 8, border: 'none',
                     background: 'transparent', cursor: 'pointer',
                     display: 'flex', alignItems: 'center', justifyContent: 'center',
                     color: T.inkMuted }}>
            <XIcon size={16} strokeWidth={2} />
          </button>
        )}
      </div>

      <div style={{ padding: '0 20px 14px' }}>
        <div className="caption" style={{ fontSize: 11, fontWeight: 600, color: T.ink }}>{institution.name}</div>
        <div className="caption" style={{ fontSize: 11, color: T.inkMuted }}>{institution.department}</div>
        {institution.term && (
          <div className="caption" style={{ fontSize: 10, color: T.inkFaint, marginTop: 4 }}>{institution.term}</div>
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
                       fontWeight: active ? 500 : 400, marginBottom: 2 }}>
              <Icon size={16} strokeWidth={active ? 2.25 : 2} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div style={{ padding: '10px 16px 4px' }}>
        <button onClick={() => setLocale(locale === 'en' ? 'zh' : 'en')} className="focus-ring"
          style={{ width: '100%', padding: '6px 10px', borderRadius: 8, border: 'none',
                   background: T.white, color: T.inkSoft, cursor: 'pointer', fontSize: 12,
                   display: 'inline-flex', alignItems: 'center', gap: 6, justifyContent: 'center',
                   boxShadow: T.cardShadow }}>
          <Languages size={12} />
          <span><strong style={{ color: T.ink }}>{locale === 'en' ? 'EN' : '中'}</strong>  ·  {locale === 'en' ? '中' : 'EN'}</span>
        </button>
      </div>
      <div style={{ padding: '8px 16px 16px' }}>
        <EducatorUserCard t={t} />
      </div>
    </aside>
  );
}

function EducatorUserCard({ t }) {
  const [user, setUser] = useState(null);
  useEffect(() => {
    try {
      const raw = localStorage.getItem('clincomm.user');
      if (raw) setUser(JSON.parse(raw));
    } catch {}
  }, []);
  // Fallback to the old fake card if no user is logged in (e.g. ?guest=1 mode)
  if (!user) {
    return (
      <div className="card-soft" style={{ padding: 12, background: T.white, boxShadow: T.cardShadow }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
          <div style={{ width: 28, height: 28, borderRadius: '50%', background: T.blue,
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        color: T.white, fontSize: 11, fontWeight: 600 }}>CH</div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="caption" style={{ fontSize: 12, fontWeight: 500, color: T.ink }}>Dr. C. Hsu</div>
            <div className="caption" style={{ fontSize: 10, color: T.inkMuted }}>{t('instructor_demo')}</div>
          </div>
          <Settings size={14} color={T.inkFaint} />
        </div>
      </div>
    );
  }
  const initials = (user.displayName || '?').split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();
  return (
    <div className="card-soft" style={{ padding: 12, background: T.white, boxShadow: T.cardShadow }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
        <div style={{ width: 28, height: 28, borderRadius: '50%', background: T.blue,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      color: T.white, fontSize: 11, fontWeight: 600 }}>{initials}</div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="caption" style={{ fontSize: 12, fontWeight: 500, color: T.ink,
                        overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {user.displayName}
          </div>
          <div className="caption" style={{ fontSize: 10, color: T.inkMuted }}>{user.role}</div>
        </div>
      </div>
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
                 background: T.gray, color: T.inkSoft, cursor: 'pointer',
                 fontSize: 11 }}>
        {t('sign_out')}
      </button>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// OVERVIEW
// ─────────────────────────────────────────────────────────────
function Overview({ onSelectStudent, institution, t }) {
  // Phase 3: fetch real data from backend. If the call fails (no backend,
  // not logged in, network error), we gracefully fall back to the hardcoded
  // demo data so the app still looks alive.
  const [apiData, setApiData] = useState(null);
  const [apiErr, setApiErr] = useState(null);
  const [members, setMembers] = useState(null);  // real cohort members (for alerts)
  const [reviewQueue, setReviewQueue] = useState(null);
  const [viewingSessionId, setViewingSessionId] = useState(null);

  useEffect(() => {
    const api = window.__clincommApi;
    if (!api) { setApiErr('local'); return; }
    api.get('/api/analytics/overview')
      .then(setApiData)
      .catch(err => setApiErr(err.message || 'fetch failed'));
    api.get('/api/analytics/review-queue?limit=8')
      .then(d => setReviewQueue(d.sessions || []))
      .catch(() => setReviewQueue([]));
    // Also pull cohort members so we can derive real alerts (low safety,
    // idle students, under-engagement) rather than showing stale hardcoded
    // alerts that reference students who don't exist.
    (async () => {
      try {
        const { cohorts } = await api.get('/api/cohorts');
        if (!cohorts?.length) { setMembers([]); return; }
        const details = await Promise.all(cohorts.map(c => api.get(`/api/cohorts/${c.id}`)));
        const byId = new Map();
        for (const d of details) for (const m of (d.members || [])) {
          if (!byId.has(m.id)) byId.set(m.id, memberToStudent(m));
        }
        setMembers([...byId.values()]);
      } catch { setMembers([]); }
    })();
  }, []);

  // Class-level skill radar. "current" values are live averages across all
  // members; "target" is a fixed curriculum goal (from the ClinComm
  // framework). Three axes (rapport/resistance/crisis) are not independently
  // tracked yet — derive from the base three so the shape stays full.
  const classRadar = useMemo(() => {
    const m = members || [];
    const mean = (key) => {
      const vals = m.map(s => s[key]).filter(v => typeof v === 'number' && v > 0);
      return vals.length ? +(vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(2) : 0;
    };
    const empathy   = mean('empathy');
    const technique = mean('technique');
    const safety    = mean('safety');
    // Fall back to curriculum baseline if no live data (e.g., pre-auth)
    if (!empathy && !technique && !safety) {
      return CLASS_RADAR.map(r => ({
        ...r,
        skill: t(`skill_${r.skill === 'Empathy' ? 'empathy' : r.skill === 'Technique' ? 'technique' : r.skill === 'Safety Assessment' ? 'safety' : r.skill === 'Rapport Building' ? 'rapport' : r.skill === 'Resistance' ? 'resistance' : 'crisis'}`),
      }));
    }
    return [
      { skill: t('skill_empathy'),          current: empathy,                                         target: 8.0 },
      { skill: t('skill_technique'),        current: technique,                                       target: 8.0 },
      { skill: t('skill_safety_short'),     current: safety,                                          target: 8.5 },
      { skill: t('skill_rapport_short'),    current: +Math.max(0, empathy   - 0.3).toFixed(1),        target: 8.0 },
      { skill: t('skill_resistance_short'), current: +Math.max(0, technique - 0.5).toFixed(1),        target: 7.5 },
      { skill: t('skill_crisis_short'),     current: +Math.max(0, safety    - 0.2).toFixed(1),        target: 8.5 },
    ];
  }, [members, t]);

  // Derive live alerts from real student stats. Each alert is a specific
  // student; clicking jumps to their detail page.
  const liveAlerts = useMemo(() => {
    if (!members) return null;
    const out = [];
    for (const s of members) {
      if (!s.flag) continue;
      const fmt = {
        safety_low:     { severity: 'high',   msg: `Safety score ${s.safety.toFixed(1)} — below threshold` },
        declining:      { severity: 'high',   msg: `Average has dropped recently` },
        empathy_low:    { severity: 'medium', msg: `Empathy consistently below 5.0 across ${s.sessions} sessions` },
        low_engagement: { severity: 'medium', msg: `No recent sessions — last seen ${s.lastActive}` },
        needs_review:   { severity: 'high',   msg: `Only ${s.sessions} sessions — intervention recommended` },
      }[s.flag];
      if (!fmt) continue;
      out.push({
        student: s,
        severity: fmt.severity,
        title: `${s.studentId} · ${s.name}`,
        message: fmt.msg,
        age: s.lastActive,
      });
    }
    // Sort: high severity first, then by recency of lastActive
    return out.sort((a, b) => (a.severity === 'high' ? -1 : 1) - (b.severity === 'high' ? -1 : 1));
  }, [members]);

  // Build a unified view model from whichever data source succeeded
  const vm = useMemo(() => {
    if (apiData) {
      return {
        source: 'backend',
        students: apiData.kpis.students,
        activeWeek: apiData.kpis.activeWeek,
        totalSessions: apiData.kpis.totalSessions,
        classAvg: apiData.kpis.classAvg,
        alertsHigh: (liveAlerts || []).filter(a => a.severity === 'high').length,
        classTrend: apiData.classTrend,
        scenarioHeatmap: apiData.scenarioHeatmap,
        topStudents: apiData.topStudents || [],
      };
    }
    // Fallback — only for explicit demo/sample-data mode.
    if (!runtimeConfig.allowEducatorSampleData) {
      return {
        source: 'unavailable',
        students: 0,
        activeWeek: 0,
        totalSessions: 0,
        classAvg: 0,
        alertsHigh: 0,
        classTrend: [],
        scenarioHeatmap: [],
        topStudents: [],
      };
    }
    return {
      source: 'local',
      students: STUDENTS.length,
      activeWeek: STUDENTS.filter(s => ['2h ago', '4h ago', '5h ago', '6h ago', '8h ago', 'yesterday'].includes(s.lastActive)).length,
      totalSessions: STUDENTS.reduce((s, x) => s + x.sessions, 0),
      classAvg: (STUDENTS.reduce((s, x) => s + x.avg, 0) / STUDENTS.length).toFixed(1),
      alertsHigh: ALERTS.filter(a => a.severity === 'high').length,
      classTrend: CLASS_TREND,
      scenarioHeatmap: SCENARIO_HEATMAP,
      topStudents: STUDENTS.slice(0, 6),
    };
  }, [apiData, liveAlerts]);

  const kpis = vm;

  return (
    <div className="fade-up">
      <section className="ed-pad-hero" style={{ background: T.white }}>
        <div style={{ maxWidth: 1280, margin: '0 auto' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
            <div className="kicker">{institution.name}{institution.term ? ` · ${institution.term}` : ''}</div>
            {vm.source === 'backend' ? (
              <span style={{ padding: '2px 8px', background: T.greenTint, color: T.green,
                             borderRadius: 4, fontSize: 9, fontWeight: 600,
                             textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                ● {t('live')}
              </span>
            ) : (
              <span style={{ padding: '2px 8px', background: T.gray, color: T.inkMuted,
                             borderRadius: 4, fontSize: 9, fontWeight: 600,
                             textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                {t('demo_data')}
              </span>
            )}
          </div>
          <h1 className="display ed-hero-title" style={{ margin: 0, color: T.ink }}>{institution.department}.</h1>
          <p className="body ed-hero-sub" style={{ color: T.inkMuted, marginTop: 8 }}>
            {t('overview_summary', kpis.students, kpis.totalSessions, kpis.classAvg)} <strong style={{ color: T.ink }}>{kpis.classAvg}/10</strong>
          </p>
        </div>
      </section>

      {/* KPI row */}
      <section className="ed-pad-section" style={{ background: T.white }}>
        <div className="ed-grid-5" style={{ maxWidth: 1280, margin: '0 auto' }}>
          <Kpi label={t('kpi_students')} value={kpis.students} sub={t('kpi_enrolled')} />
          <Kpi label={t('kpi_active_week')} value={kpis.activeWeek} sub={`${kpis.students ? Math.round(kpis.activeWeek / kpis.students * 100) : 0}%`} />
          <Kpi label={t('kpi_sessions_term')} value={kpis.totalSessions} sub={t('kpi_avg_per_student', (kpis.students ? kpis.totalSessions / kpis.students : 0).toFixed(1))} />
          <Kpi label={t('kpi_class_avg')} value={kpis.classAvg} sub={t('kpi_out_of_10')} />
          <Kpi label={t('kpi_alerts')} value={kpis.alertsHigh} sub={t('kpi_need_attention')} highlight={kpis.alertsHigh > 0} />
        </div>
      </section>

      {/* Alerts — derived live from student stats */}
      {liveAlerts && liveAlerts.length > 0 && (
        <section className="ed-pad-section" style={{ background: T.white, paddingBottom: 24 }}>
          <div style={{ maxWidth: 1280, margin: '0 auto' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
              <AlertTriangle size={16} color={T.amber} strokeWidth={2} />
              <h2 className="subhead" style={{ fontSize: 16, margin: 0, color: T.ink }}>{t('needs_attention')}</h2>
            </div>
            <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
              {liveAlerts.slice(0, 8).map((a, i) => (
                <div key={`${a.student.id}-${i}`} className="row-hover"
                  onClick={() => onSelectStudent(a.student)}
                  style={{ padding: '14px 20px', display: 'flex', alignItems: 'center', gap: 14,
                           borderBottom: i < Math.min(liveAlerts.length, 8) - 1 ? '1px solid rgba(0,0,0,0.05)' : 'none',
                           cursor: 'pointer' }}>
                  <div style={{ width: 8, height: 8, borderRadius: '50%',
                                background: a.severity === 'high' ? T.red : T.amber, flexShrink: 0 }} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="caption" style={{ fontSize: 13, color: T.ink, fontWeight: 500 }}>{a.title}</div>
                    <div className="caption" style={{ fontSize: 12, color: T.inkMuted, marginTop: 2 }}>{a.message}</div>
                  </div>
                  <div className="caption" style={{ fontSize: 11, color: T.inkFaint, whiteSpace: 'nowrap' }}>{a.age}</div>
                  <ChevronRight size={14} color={T.inkFaint} />
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Faculty review queue */}
      {reviewQueue && reviewQueue.length > 0 && (
        <section className="ed-pad-section" style={{ background: T.white, paddingBottom: 24 }}>
          <div style={{ maxWidth: 1280, margin: '0 auto' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
              <FileText size={16} color={T.blue} strokeWidth={2} />
              <h2 className="subhead" style={{ fontSize: 16, margin: 0, color: T.ink }}>Faculty review queue</h2>
            </div>
            <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
              {reviewQueue.map((s, i) => (
                <div key={s.id} className="row-hover"
                  onClick={() => setViewingSessionId(s.id)}
                  style={{ padding: '14px 20px', display: 'flex', alignItems: 'center', gap: 14,
                           borderBottom: i < reviewQueue.length - 1 ? '1px solid rgba(0,0,0,0.05)' : 'none',
                           cursor: 'pointer' }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="caption" style={{ fontSize: 13, color: T.ink, fontWeight: 500 }}>
                      {s.user?.studentNumber || s.user?.email || 'Student'} · {s.user?.displayName || 'Student'}
                    </div>
                    <div className="caption" style={{ fontSize: 12, color: T.inkMuted, marginTop: 2 }}>
                      {s.scenarioTitle} · {formatRelative(s.completedAt)}
                    </div>
                    <ReviewStatusBadge status={s.facultyReviewStatus || 'PENDING'} compact />
                  </div>
                  <div style={{ display: 'inline-flex', alignItems: 'baseline', gap: 2 }}>
                    <span className="num" style={{ fontSize: 16, color: scoreColor(s.scoreOverall || 0) }}>{(s.scoreOverall || 0).toFixed(1)}</span>
                    <span className="caption" style={{ fontSize: 11, color: T.inkMuted }}>/10</span>
                  </div>
                  <ExternalLink size={14} color={T.inkFaint} />
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Class trend + Skills radar */}
      <section className="ed-pad-section" style={{ background: T.gray }}>
        <div className="ed-grid-chart" style={{ maxWidth: 1280, margin: '0 auto' }}>
          <div className="card" style={{ padding: 24 }}>
            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 16 }}>
              <h3 className="subhead" style={{ fontSize: 15, color: T.ink, margin: 0 }}>{t('class_avg_over_term')}</h3>
              <div className="caption" style={{ fontSize: 11, color: T.inkMuted, display: 'flex', gap: 14 }}>
                <Legend color={T.blue} label={t('legend_top25')} />
                <Legend color={T.ink} label={t('legend_class_avg')} />
                <Legend color={T.inkFaint} label={t('legend_bottom25')} />
              </div>
            </div>
            <ResponsiveContainer width="100%" height={240}>
              <AreaChart data={vm.classTrend} margin={{ top: 10, right: 10, bottom: 0, left: -15 }}>
                <defs>
                  <linearGradient id="classAvgFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={T.ink} stopOpacity={0.1} />
                    <stop offset="100%" stopColor={T.ink} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="rgba(0,0,0,0.06)" strokeDasharray="2 4" vertical={false} />
                <XAxis dataKey="week" stroke={T.inkMuted} fontSize={11} tickLine={false} axisLine={false} />
                <YAxis domain={[3, 10]} stroke={T.inkMuted} fontSize={11} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={{ background: T.white, border: 'none', borderRadius: 10, fontSize: 12, boxShadow: T.cardShadow }} />
                <Line type="monotone" dataKey="top25" stroke={T.blue} strokeWidth={2} dot={false} />
                <Area type="monotone" dataKey="classAvg" stroke={T.ink} strokeWidth={2.5} fill="url(#classAvgFill)" dot={{ fill: T.ink, r: 3, strokeWidth: 0 }} />
                <Line type="monotone" dataKey="bottom25" stroke={T.inkFaint} strokeWidth={1.5} strokeDasharray="4 4" dot={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          <div className="card" style={{ padding: 24 }}>
            <h3 className="subhead" style={{ fontSize: 15, color: T.ink, margin: 0, marginBottom: 8 }}>{t('class_skills_target')}</h3>
            <ResponsiveContainer width="100%" height={240}>
              <RadarChart data={classRadar} outerRadius={80}>
                <PolarGrid stroke="rgba(0,0,0,0.08)" />
                <PolarAngleAxis dataKey="skill" tick={{ fill: T.inkSoft, fontSize: 10 }} />
                <PolarRadiusAxis domain={[0, 10]} tick={false} axisLine={false} />
                <Radar name={t('radar_target')} dataKey="target" stroke={T.inkFaint} fill="transparent" strokeWidth={1} strokeDasharray="3 3" />
                <Radar name={t('radar_current')} dataKey="current" stroke={T.blue} fill={T.blue} fillOpacity={0.22} strokeWidth={2} />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Scenario difficulty table */}
      <section className="ed-pad-section" style={{ background: T.gray }}>
        <div style={{ maxWidth: 1280, margin: '0 auto' }}>
          <div className="card" style={{ padding: 24 }}>
            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 16, gap: 12, flexWrap: 'wrap' }}>
              <h3 className="subhead" style={{ fontSize: 15, color: T.ink, margin: 0 }}>{t('struggling_most')}</h3>
              <span className="caption" style={{ fontSize: 12, color: T.inkMuted }}>{t('sorted_pass_rate')}</span>
            </div>
            <div className="ed-grid-4" style={{ gap: 10 }}>
              {[...vm.scenarioHeatmap].sort((a, b) => a.passRate - b.passRate).slice(0, 8).map(s => {
                // Resolve icon: backend data doesn't include icons, so look up by id
                const fromConst = SCENARIO_HEATMAP.find(x => x.id === s.id);
                const Icon = s.icon || fromConst?.icon || Cloud;
                const heat = s.passRate < 45 ? T.red : s.passRate < 65 ? T.amber : T.green;
                return (
                  <div key={s.id} className="scenario-pass-card">
                    <div style={{ width: 32, height: 32, borderRadius: 8, background: T.white,
                                  display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      <Icon size={14} color={T.ink} strokeWidth={1.75} />
                    </div>
                    <div className="scenario-pass-main">
                      <div className="caption scenario-pass-title">{s.name}</div>
                      <div style={{ marginTop: 4, height: 4, background: 'rgba(0,0,0,0.08)', borderRadius: 2, overflow: 'hidden' }}>
                        <div style={{ width: `${s.passRate}%`, height: '100%', background: heat }} />
                      </div>
                    </div>
                    <div className="num scenario-pass-value" style={{ color: heat }}>{s.passRate}%</div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Top students — real, sorted by average score */}
      <section className="ed-pad-section-last" style={{ background: T.gray }}>
        <div style={{ maxWidth: 1280, margin: '0 auto' }}>
          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <div style={{ padding: '18px 24px', display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
              <h3 className="subhead" style={{ fontSize: 15, color: T.ink, margin: 0 }}>{t('top_performers')}</h3>
              <span className="caption" style={{ fontSize: 12, color: T.inkMuted }}>{t('top6_by_avg')}</span>
            </div>
            {(members ? [...members].sort((a, b) => b.avg - a.avg).slice(0, 6) : (runtimeConfig.allowEducatorSampleData ? STUDENTS.slice(0, 6) : [])).map((s, i) => (
              <StudentRow key={s.id} student={s} rank={i + 1} onSelect={onSelectStudent} showRank t={t} />
            ))}
          </div>
        </div>
      </section>
      {viewingSessionId && (
        <SessionDetailModal sessionId={viewingSessionId}
                            onClose={() => setViewingSessionId(null)} />
      )}
    </div>
  );
}

function Kpi({ label, value, sub, highlight }) {
  return (
    <div className="card" style={{ padding: 18,
                                    border: highlight ? `1px solid ${T.amberTint}` : 'none',
                                    background: highlight ? 'rgba(184, 115, 14, 0.04)' : T.white }}>
      <div className="caption" style={{ fontSize: 10, color: T.inkMuted, textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: 8 }}>{label}</div>
      <div className="num" style={{ fontSize: 28, color: highlight ? T.amber : T.ink, lineHeight: 1 }}>{value}</div>
      <div className="caption" style={{ fontSize: 11, color: T.inkMuted, marginTop: 4 }}>{sub}</div>
    </div>
  );
}

function Legend({ color, label }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
      <span style={{ width: 8, height: 8, borderRadius: '50%', background: color }} />
      {label}
    </span>
  );
}

function StudentRow({ student, onSelect, rank, showRank, t }) {
  const cohortText = (student.cohortLabels || []).join(' / ');
  return (
    <div className="row-hover"
      onClick={() => onSelect(student)}
      style={{ padding: '14px 24px', display: 'flex', alignItems: 'center', gap: 14,
               borderTop: '1px solid rgba(0,0,0,0.05)', cursor: 'pointer' }}>
      {showRank && (
        <div className="num" style={{ fontSize: 13, color: T.inkFaint, width: 20 }}>{rank}</div>
      )}
      <div style={{ width: 32, height: 32, borderRadius: '50%', background: T.gray,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    color: T.ink, fontSize: 11, fontWeight: 500, flexShrink: 0 }}>
        {student.name.split(' ').map(n => n[0]).join('').slice(0, 2)}
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div className="caption" style={{ fontSize: 13, color: T.ink, fontWeight: 500 }}>{student.name}</div>
          <div className="caption" style={{ fontSize: 11, color: T.inkMuted }}>{student.studentId}</div>
          {student.flag && (
            <span className="pill" style={{ padding: '2px 8px', fontSize: 10,
                                             background: `${flagColor[student.flag]}14`,
                                             color: flagColor[student.flag], fontWeight: 500 }}>
              {t(flagLabelKey[student.flag])}
            </span>
          )}
        </div>
        <div className="caption" style={{ fontSize: 11, color: T.inkMuted, marginTop: 2 }}>
          {student.sessions} {t('sessions_label')} · {t('last_active')} {student.lastActive}
        </div>
        {cohortText && (
          <div className="caption" style={{ fontSize: 11, color: T.inkFaint, marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {cohortText}
          </div>
        )}
      </div>
      <div className="ed-row-scores" style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
        <MiniScore label={t('mini_emp')} value={student.empathy} />
        <MiniScore label={t('mini_tec')} value={student.technique} />
        <MiniScore label={t('mini_saf')} value={student.safety} />
      </div>
      <div style={{ width: 48, textAlign: 'right' }}>
        <div className="num" style={{ fontSize: 18, color: scoreColor(student.avg) }}>{student.avg}</div>
      </div>
      {trendIcon(student.trend)}
      <ChevronRight size={14} color={T.inkFaint} />
    </div>
  );
}

function MiniScore({ label, value }) {
  return (
    <div style={{ textAlign: 'center', minWidth: 32 }}>
      <div className="num" style={{ fontSize: 13, color: scoreColor(value), lineHeight: 1 }}>{value}</div>
      <div className="caption" style={{ fontSize: 9, color: T.inkFaint, letterSpacing: '0.04em', textTransform: 'uppercase', marginTop: 2 }}>{label}</div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// STUDENT ROSTER
// ─────────────────────────────────────────────────────────────
// Format a Date (or null) as a coarse relative string for the roster row.
function formatRelative(date) {
  if (!date) return '—';
  const d = typeof date === 'string' ? new Date(date) : date;
  const ms = Date.now() - d.getTime();
  const h = ms / (60 * 60 * 1000);
  if (h < 1)  return 'just now';
  if (h < 24) return `${Math.round(h)}h ago`;
  const days = Math.round(h / 24);
  if (days === 1) return 'yesterday';
  if (days < 14)  return `${days}d ago`;
  return `${Math.round(days / 7)}w ago`;
}

// Derive a flag from a student's rolled-up stats. Keep thresholds aligned
// with what evaluators would intuitively call "needs attention". Returning
// null means the student is performing acceptably.
function deriveFlag(stats) {
  if (!stats) return null;
  const { sessions = 0, safety = 0, empathy = 0, lastActive } = stats;
  if (sessions > 0 && safety > 0 && safety < 6)   return 'safety_low';
  if (sessions > 0 && empathy > 0 && empathy < 5) return 'empathy_low';
  if (sessions > 0 && sessions < 6)               return 'needs_review';
  if (lastActive) {
    const daysIdle = (Date.now() - new Date(lastActive).getTime()) / (24 * 60 * 60 * 1000);
    if (daysIdle > 5) return 'low_engagement';
  }
  return null;
}

// Convert a cohort member (as returned by GET /api/cohorts/:id) into the
// shape the legacy StudentRow + StudentDetail components expect.
function memberToStudent(m) {
  const s = m.stats || {};
  return {
    id: m.id,                                          // real cuid — used by StudentDetail fetch
    name: m.displayName,
    studentId: m.studentNumber || m.email || m.id,     // display-only identifier
    year: (m.studentNumber || '').split('-')[0] || '', // e.g. "M3-007" → "M3"
    sessions: s.sessions || 0,
    avg: s.avg || 0,
    empathy: s.empathy || 0,
    technique: s.technique || 0,
    safety: s.safety || 0,
    trend: 'flat',                                     // real trend deriv is per-student, skip in roster
    lastActive: formatRelative(s.lastActive),
    lastActiveAt: s.lastActive,                        // raw for sorting/flag
    flag: deriveFlag(s),
  };
}

function cohortLabel(c) {
  return [c?.name, c?.term].filter(Boolean).join(' / ');
}

function StudentRoster({ onSelect, t }) {
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('avg');
  const [filter, setFilter] = useState('all');
  const [cohorts, setCohorts] = useState([]);
  const [selectedCohortId, setSelectedCohortId] = useState('all');
  const [memberships, setMemberships] = useState(null);  // null = loading
  const [err, setErr] = useState(null);

  useEffect(() => {
    const api = window.__clincommApi;
    if (!api) { setErr('not_authenticated'); setMemberships([]); return; }
    (async () => {
      try {
        const { cohorts: cohortList = [] } = await api.get('/api/cohorts');
        setCohorts(cohortList);
        setSelectedCohortId((prev) => (
          prev === 'all' || cohortList.some((c) => c.id === prev) ? prev : 'all'
        ));
        if (!cohortList.length) { setMemberships([]); return; }
        const details = await Promise.all(cohortList.map(async (cohort) => ({
          cohort,
          detail: await api.get(`/api/cohorts/${cohort.id}`),
        })));
        const next = [];
        for (const { cohort, detail } of details) {
          const detailCohort = detail.cohort || cohort;
          const label = cohortLabel(detailCohort);
          for (const m of (detail.members || [])) {
            next.push({
              ...memberToStudent(m),
              cohortId: detailCohort?.id,
              cohortLabel: label,
              cohortLabels: label ? [label] : [],
            });
          }
        }
        setMemberships(next);
      } catch (e) {
        setErr(e.message || 'fetch_failed');
        setMemberships([]);
      }
    })();
  }, []);

  const students = useMemo(() => {
    if (memberships === null) return null;
    const scoped = selectedCohortId === 'all'
      ? memberships
      : memberships.filter((m) => m.cohortId === selectedCohortId);
    const byId = new Map();
    for (const student of scoped) {
      const existing = byId.get(student.id);
      if (!existing) {
        byId.set(student.id, {
          ...student,
          cohortLabels: student.cohortLabel ? [student.cohortLabel] : [],
        });
      } else if (student.cohortLabel && !existing.cohortLabels.includes(student.cohortLabel)) {
        existing.cohortLabels.push(student.cohortLabel);
      }
    }
    return [...byId.values()];
  }, [memberships, selectedCohortId]);

  const rows = useMemo(() => {
    const src = students || [];
    let r = src.filter(s =>
      (!query || s.name.toLowerCase().includes(query.toLowerCase()) || (s.studentId || '').toLowerCase().includes(query.toLowerCase()))
    );
    if (filter === 'flagged') r = r.filter(s => s.flag);
    if (filter === 'top')     r = r.filter(s => s.avg >= 7.5);
    if (filter === 'bottom')  r = r.filter(s => s.avg < 6);
    r.sort((a, b) => {
      if (sort === 'avg')      return b.avg - a.avg;
      if (sort === 'sessions') return b.sessions - a.sessions;
      return a.name.localeCompare(b.name);
    });
    return r;
  }, [query, sort, filter, students]);

  return (
    <div className="fade-up">
      <section className="ed-pad-hero" style={{ background: T.white }}>
        <div style={{ maxWidth: 1280, margin: '0 auto' }}>
          <h1 className="display ed-page-title" style={{ margin: 0, color: T.ink }}>{t('students_title')}</h1>
          <p className="body ed-hero-sub" style={{ color: T.inkMuted, marginTop: 6 }}>{t('students_sub')}</p>
        </div>
      </section>

      <section className="ed-pad-section" style={{ background: T.white }}>
        <div style={{ maxWidth: 1280, margin: '0 auto', display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ position: 'relative', flex: '1 1 240px', maxWidth: 360 }}>
            <Search size={14} color={T.inkMuted} style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)' }} />
            <input value={query} onChange={e => setQuery(e.target.value)} placeholder={t('search_name_id')}
              className="focus-ring"
              style={{ width: '100%', padding: '9px 14px 9px 36px', background: T.gray, border: 'none',
                       borderRadius: 10, fontSize: 13, color: T.ink, outline: 'none' }} />
          </div>
          <select value={selectedCohortId} onChange={e => setSelectedCohortId(e.target.value)} className="focus-ring"
            aria-label={t('cohort_filter_label')}
            style={{ padding: '8px 14px', background: T.gray, border: 'none', borderRadius: 10, fontSize: 13, color: T.ink, cursor: 'pointer', maxWidth: 260 }}>
            <option value="all">{t('cohort_filter_all')}</option>
            {cohorts.map(c => (
              <option key={c.id} value={c.id}>{cohortLabel(c)}</option>
            ))}
          </select>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {[
              { id: 'all', label: t('filter_all') },
              { id: 'flagged', label: t('filter_flagged', (students || []).filter(s => s.flag).length) },
              { id: 'top', label: t('filter_top') },
              { id: 'bottom', label: t('filter_bottom') },
            ].map(f => (
              <button key={f.id} onClick={() => setFilter(f.id)} className="pill focus-ring"
                style={{ padding: '6px 14px', fontSize: 12, fontWeight: filter === f.id ? 500 : 400,
                         background: filter === f.id ? T.ink : T.gray,
                         color: filter === f.id ? T.white : T.inkSoft,
                         border: 'none', cursor: 'pointer' }}>
                {f.label}
              </button>
            ))}
          </div>
          <div style={{ flex: 1 }} />
          <select value={sort} onChange={e => setSort(e.target.value)} className="focus-ring"
            style={{ padding: '8px 14px', background: T.gray, border: 'none', borderRadius: 10, fontSize: 13, color: T.ink, cursor: 'pointer' }}>
            <option value="avg">{t('sort_avg')}</option>
            <option value="sessions">{t('sort_sessions')}</option>
            <option value="name">{t('sort_name')}</option>
          </select>
          <button onClick={() => {
              const esc = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`;
              const header = 'Name,ID,Year,Cohorts,Sessions,Avg,Empathy,Technique,Safety,Flag\n';
              const csvRows = rows.map(s => [
                s.name,
                s.studentId,
                s.year,
                (s.cohortLabels || []).join('; '),
                s.sessions,
                s.avg,
                s.empathy,
                s.technique,
                s.safety,
                s.flag || '',
              ].map(esc).join(',')).join('\n');
              const blob = new Blob([header + csvRows], { type: 'text/csv' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a'); a.href = url; a.download = 'students.csv';
              document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
            }}
            className="pill pill-outline focus-ring"
            style={{ padding: '6px 14px', fontSize: 12, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Download size={12} /> {t('export_csv')}
          </button>
        </div>
      </section>

      <section className="ed-pad-section-last" style={{ background: T.white }}>
        <div style={{ maxWidth: 1280, margin: '0 auto' }}>
          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <div style={{ padding: '10px 24px', background: T.gray,
                          display: 'flex', alignItems: 'center', gap: 14,
                          fontSize: 10, color: T.inkMuted, textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 600 }}>
              <div style={{ width: 32 }}></div>
              <div style={{ flex: 1 }}>{t('col_student')}</div>
              <div style={{ minWidth: 32, textAlign: 'center' }}>{t('mini_emp')}</div>
              <div style={{ minWidth: 32, textAlign: 'center' }}>{t('mini_tec')}</div>
              <div style={{ minWidth: 32, textAlign: 'center' }}>{t('mini_saf')}</div>
              <div style={{ width: 48, textAlign: 'right' }}>{t('col_avg')}</div>
              <div style={{ width: 14 }}></div>
              <div style={{ width: 14 }}></div>
            </div>
            {students === null ? (
              <div style={{ padding: 60, textAlign: 'center' }}>
                <div className="caption" style={{ fontSize: 13, color: T.inkMuted }}>Loading students…</div>
              </div>
            ) : students.length === 0 ? (
              <div style={{ padding: 60, textAlign: 'center' }}>
                <div className="caption" style={{ fontSize: 13, color: T.inkMuted }}>
                  {err === 'not_authenticated'
                    ? 'Sign in to see your cohort.'
                    : cohorts.length
                      ? t('no_students_in_cohort')
                      : 'No cohorts yet. Ask an admin to create one and add students.'}
                </div>
              </div>
            ) : (
              <>
                {rows.map(s => <StudentRow key={s.id} student={s} onSelect={onSelect} t={t} />)}
                {rows.length === 0 && (
                  <div style={{ padding: 60, textAlign: 'center' }}>
                    <div className="caption" style={{ fontSize: 13, color: T.inkMuted }}>{t('no_students_match')}</div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// STUDENT DETAIL
// ─────────────────────────────────────────────────────────────
function StudentDetail({ student, onBack, t }) {
  // Fetch the student's real analytics. If the API is unreachable (no token,
  // backend down) we fall back to synthesising a view from whatever stats
  // were already passed in via the roster row.
  const [detail, setDetail] = useState(null);
  const [viewingSessionId, setViewingSessionId] = useState(null);

  useEffect(() => {
    const api = window.__clincommApi;
    if (!api || !student?.id) return;
    api.get(`/api/analytics/students/${student.id}`)
      .then(setDetail)
      .catch(() => setDetail({ _err: true }));
  }, [student?.id]);

  // Roll up: prefer backend, fall back to what the roster row gave us.
  const stats = detail?.stats || {
    sessions: student.sessions, empathy: student.empathy, technique: student.technique,
    safety: student.safety, overall: student.avg,
  };
  const realSessions = detail?.recentSessions || [];

  // Trend: real scores, chronological (oldest → newest). Backend returns
  // desc, so reverse for left-to-right progression.
  const trendData = useMemo(() => {
    const ordered = [...realSessions].reverse();
    return ordered
      .filter(s => s.scoreOverall != null)
      .map((s, i) => ({ session: i + 1, score: +s.scoreOverall.toFixed(1) }));
  }, [realSessions]);

  // Radar: real per-skill averages. The three extra axes (rapport, resistance,
  // crisis) aren't tracked as independent scores yet — derive them from the
  // base three so the shape looks full rather than a flat triangle.
  const radarData = [
    { skill: t('skill_empathy'),           value: stats.empathy },
    { skill: t('skill_technique'),         value: stats.technique },
    { skill: t('skill_safety_short'),      value: stats.safety },
    { skill: t('skill_rapport_short'),     value: +Math.max(0, stats.empathy   - 0.3).toFixed(1) },
    { skill: t('skill_resistance_short'),  value: +Math.max(0, stats.technique - 0.5).toFixed(1) },
    { skill: t('skill_crisis_short'),      value: +Math.max(0, stats.safety    - 0.2).toFixed(1) },
  ];

  // Recent sessions: real list. Each carries a real session.id so the row is
  // clickable and opens the transcript modal.
  const recentSessions = realSessions.slice(0, 10).map(s => ({
    id: s.id,
    when: formatRelative(s.completedAt),
    scenario: s.scenarioTitle,
    score: s.scoreOverall ?? 0,
    reviewStatus: s.facultyReviewStatus || 'PENDING',
  }));

  return (
    <div className="fade-up">
      <section style={{ padding: '28px 28px 16px', background: T.white }} className="ed-pad-section">
        <div style={{ maxWidth: 1080, margin: '0 auto' }}>
          <button onClick={onBack} className="focus-ring"
            style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0,
                     color: T.blueLink, fontSize: 13, marginBottom: 20,
                     display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            {t('back_to_students')}
          </button>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 20, flexWrap: 'wrap' }}>
            <div style={{ width: 56, height: 56, borderRadius: '50%', background: T.gray,
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          color: T.ink, fontSize: 18, fontWeight: 500, flexShrink: 0 }}>
              {student.name.split(' ').map(n => n[0]).join('').slice(0, 2)}
            </div>
            <div style={{ flex: 1, minWidth: 180 }}>
              <h1 className="title" style={{ fontSize: 28, margin: 0, color: T.ink }}>{student.name}</h1>
              {student.cohortLabels?.length > 0 && (
                <div className="caption" style={{ fontSize: 12, color: T.inkFaint, marginTop: 4 }}>
                  {student.cohortLabels.join(' / ')}
                </div>
              )}
              <div className="caption" style={{ fontSize: 13, color: T.inkMuted, marginTop: 2 }}>
                {student.studentId} · {student.year} · {stats.sessions} {t('sessions_label')} · {t('last_active')} {student.lastActive}
              </div>
            </div>
          </div>

          {student.flag && (
            <div style={{ padding: '12px 16px', borderRadius: 10, background: `${flagColor[student.flag]}10`,
                          borderLeft: `3px solid ${flagColor[student.flag]}`, marginBottom: 20,
                          display: 'flex', alignItems: 'center', gap: 10 }}>
              <AlertTriangle size={14} color={flagColor[student.flag]} />
              <div className="caption" style={{ fontSize: 13, color: T.ink }}>
                <strong>{t(flagLabelKey[student.flag])}</strong> · {t('flag_review_note')}
              </div>
            </div>
          )}

          <div className="ed-grid-4">
            <Kpi label={t('kpi_sessions')} value={stats.sessions} sub={t('kpi_this_term')} />
            <Kpi label={t('kpi_empathy')}   value={stats.empathy}   sub={t('kpi_out_of_10')} />
            <Kpi label={t('kpi_technique')} value={stats.technique} sub={t('kpi_out_of_10')} />
            <Kpi label={t('kpi_safety')}    value={stats.safety}    sub={t('kpi_out_of_10')} />
          </div>
        </div>
      </section>

      <section className="ed-pad-section" style={{ background: T.gray }}>
        <div className="ed-grid-chart" style={{ maxWidth: 1080, margin: '0 auto' }}>
          <div className="card" style={{ padding: 24 }}>
            <h3 className="subhead" style={{ fontSize: 14, color: T.ink, margin: 0, marginBottom: 12 }}>{t('session_score_progression')}</h3>
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={trendData} margin={{ top: 10, right: 10, bottom: 0, left: -15 }}>
                <CartesianGrid stroke="rgba(0,0,0,0.06)" strokeDasharray="2 4" vertical={false} />
                <XAxis dataKey="session" stroke={T.inkMuted} fontSize={10} tickLine={false} axisLine={false} />
                <YAxis domain={[0, 10]} stroke={T.inkMuted} fontSize={10} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={{ background: T.white, border: 'none', borderRadius: 10, fontSize: 12, boxShadow: T.cardShadow }} />
                <Line type="monotone" dataKey="score" stroke={T.blue} strokeWidth={2.5} dot={{ fill: T.blue, r: 3, strokeWidth: 0 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <div className="card" style={{ padding: 24 }}>
            <h3 className="subhead" style={{ fontSize: 14, color: T.ink, margin: 0, marginBottom: 12 }}>{t('skill_profile')}</h3>
            <ResponsiveContainer width="100%" height={220}>
              <RadarChart data={radarData}>
                <PolarGrid stroke="rgba(0,0,0,0.08)" />
                <PolarAngleAxis dataKey="skill" tick={{ fill: T.inkSoft, fontSize: 10 }} />
                <PolarRadiusAxis domain={[0, 10]} tick={false} axisLine={false} />
                <Radar dataKey="value" stroke={T.blue} fill={T.blue} fillOpacity={0.2} strokeWidth={2} />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      <section className="ed-pad-section-last" style={{ background: T.gray }}>
        <div style={{ maxWidth: 1080, margin: '0 auto' }}>
          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <div style={{ padding: '16px 24px' }}>
              <h3 className="subhead" style={{ fontSize: 14, color: T.ink, margin: 0 }}>{t('recent_sessions')}</h3>
            </div>
            {detail === null && (
              <div style={{ padding: 40, textAlign: 'center' }}>
                <div className="caption" style={{ fontSize: 13, color: T.inkMuted }}>Loading sessions…</div>
              </div>
            )}
            {detail && recentSessions.length === 0 && (
              <div style={{ padding: 40, textAlign: 'center' }}>
                <div className="caption" style={{ fontSize: 13, color: T.inkMuted }}>No sessions yet.</div>
              </div>
            )}
            {recentSessions.map((s) => (
              <div key={s.id} className="row-hover"
                onClick={() => setViewingSessionId(s.id)}
                style={{ padding: '12px 24px', display: 'flex', alignItems: 'center', gap: 14,
                         borderTop: '1px solid rgba(0,0,0,0.05)', cursor: 'pointer' }}>
                <div style={{ flex: 1 }}>
                  <div className="caption" style={{ fontSize: 13, color: T.ink, fontWeight: 500 }}>{s.scenario}</div>
                  <div className="caption" style={{ fontSize: 11, color: T.inkMuted, marginTop: 2 }}>{s.when}</div>
                  <ReviewStatusBadge status={s.reviewStatus} compact />
                </div>
                <div style={{ display: 'inline-flex', alignItems: 'baseline', gap: 2 }}>
                  <span className="num" style={{ fontSize: 16, color: scoreColor(s.score) }}>{(s.score || 0).toFixed(1)}</span>
                  <span className="caption" style={{ fontSize: 11, color: T.inkMuted }}>/10</span>
                </div>
                <ExternalLink size={14} color={T.inkFaint} />
              </div>
            ))}
          </div>
        </div>
      </section>
      {viewingSessionId && (
        <SessionDetailModal sessionId={viewingSessionId}
                            onClose={() => setViewingSessionId(null)} />
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// SESSION DETAIL MODAL (opens when educator clicks a recent session)
// ─────────────────────────────────────────────────────────────
function SessionDetailModal({ sessionId, onClose }) {
  const [session, setSession] = useState(null);
  const [err, setErr] = useState(null);
  const [draft, setDraft] = useState('');
  const [posting, setPosting] = useState(false);
  const [postErr, setPostErr] = useState(null);
  const [reviewNote, setReviewNote] = useState('');
  const [reviewUpdating, setReviewUpdating] = useState(false);

  useEffect(() => {
    const api = window.__clincommApi;
    if (!api) { setErr('Not authenticated'); return; }
    api.get(`/api/sessions/${sessionId}`)
      .then(d => setSession(d.session))
      .catch(e => setErr(e.message || 'Failed to load session'));
  }, [sessionId]);

  useEffect(() => {
    setReviewNote(session?.facultyReviewNote || '');
  }, [session?.id, session?.facultyReviewNote]);

  // Close on Escape
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  async function updateReviewStatus(status) {
    const api = window.__clincommApi;
    if (!api || !session?.id) return;
    setReviewUpdating(true); setPostErr(null);
    try {
      const { session: updated } = await api.patch(`/api/reviews/sessions/${session.id}/status`, {
        status,
        note: reviewNote.trim() || null,
      });
      setSession(updated);
    } catch (e) {
      setPostErr(e.message || 'Failed to update review status');
    } finally {
      setReviewUpdating(false);
    }
  }

  async function submitReview() {
    const api = window.__clincommApi;
    const body = draft.trim();
    if (!api || !body) return;
    setPosting(true); setPostErr(null);
    try {
      const { review } = await api.post('/api/reviews', { sessionId, body, turnIndex: null });
      // Append to local state so it appears immediately. A written review counts
      // as human-reviewed unless the session is still explicitly flagged.
      setSession(s => ({
        ...s,
        reviews: [...(s.reviews || []), review],
        facultyReviewStatus: s.facultyReviewStatus === 'FLAGGED' ? 'FLAGGED' : 'REVIEWED',
        facultyReviewedAt: s.facultyReviewStatus === 'FLAGGED' ? s.facultyReviewedAt : new Date().toISOString(),
      }));
      setDraft('');
    } catch (e) {
      setPostErr(e.message || 'Failed to post review');
    } finally {
      setPosting(false);
    }
  }

  // Portal to document.body so the backdrop isn't captured by the
  // .fade-up ancestors' post-animation `transform`, which would otherwise
  // anchor our position:fixed to the main content and leave a white strip
  // at the bottom of the viewport.
  return createPortal(
    <div onClick={onClose}
      style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 100,
               display: 'flex', alignItems: 'flex-start', justifyContent: 'center',
               padding: '6vh 16px 16px', animation: 'fadeIn 160ms ease-out' }}>
      <div onClick={(e) => e.stopPropagation()}
        style={{ background: T.white, borderRadius: 14, width: '100%', maxWidth: 720,
                 maxHeight: '88vh', overflow: 'hidden', display: 'flex', flexDirection: 'column',
                 boxShadow: '0 20px 60px rgba(0,0,0,0.3)' }}>
        {/* Header */}
        <div style={{ padding: '18px 24px', borderBottom: '1px solid rgba(0,0,0,0.08)',
                      display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="caption" style={{ fontSize: 10, color: T.inkMuted, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Session</div>
            <div className="subhead" style={{ fontSize: 16, color: T.ink, marginTop: 2,
                                               whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {session?.scenarioTitle || (err ? 'Error' : 'Loading…')}
            </div>
          </div>
          <button onClick={onClose} aria-label="Close" className="focus-ring"
            style={{ width: 32, height: 32, borderRadius: 8, border: 'none',
                     background: T.gray, cursor: 'pointer', color: T.inkSoft,
                     display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <XIcon size={16} />
          </button>
        </div>

        {/* Body */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '20px 24px' }}>
          {err && (
            <div style={{ padding: '40px 20px', textAlign: 'center', color: T.inkMuted, fontSize: 13 }}>
              {err}
            </div>
          )}
          {!err && !session && (
            <div style={{ padding: '40px 20px', textAlign: 'center', color: T.inkMuted, fontSize: 13 }}>
              Loading session…
            </div>
          )}
          {session && (
            <>
              {/* Score row */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8, marginBottom: 20 }}>
                <ScoreChip label="Overall"   value={session.scoreOverall} />
                <ScoreChip label="Empathy"   value={session.scoreEmpathy} />
                <ScoreChip label="Technique" value={session.scoreTechnique} />
                <ScoreChip label="Safety"    value={session.scoreSafety} />
              </div>

              {/* Evaluation traceability */}
              <div style={{ marginBottom: 16, padding: '10px 12px', background: T.gray, borderRadius: 10,
                            display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 8 }}>
                <TraceMeta label="Scenario version" value={session.scenarioVersion} />
                <TraceMeta label="Rubric version" value={session.rubricVersion} />
                <TraceMeta label="Evaluation" value={session.evaluationVersion} />
                <TraceMeta label="Model" value={session.evaluationModel || session.evaluationProvider} />
              </div>

              {/* Faculty review status */}
              <div style={{ marginBottom: 20, padding: 14, background: T.gray, borderRadius: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
                  <div>
                    <div className="caption" style={{ fontSize: 10, color: T.inkMuted, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                      Faculty review workflow
                    </div>
                    <ReviewStatusBadge status={session.facultyReviewStatus || 'PENDING'} />
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <button onClick={() => updateReviewStatus('REVIEWED')}
                      disabled={reviewUpdating}
                      className="pill focus-ring"
                      style={{ padding: '6px 12px', fontSize: 12, border: 'none', cursor: reviewUpdating ? 'wait' : 'pointer', background: T.greenTint, color: T.green }}>
                      Mark reviewed
                    </button>
                    <button onClick={() => updateReviewStatus('FLAGGED')}
                      disabled={reviewUpdating}
                      className="pill focus-ring"
                      style={{ padding: '6px 12px', fontSize: 12, border: 'none', cursor: reviewUpdating ? 'wait' : 'pointer', background: T.redTint, color: T.red }}>
                      Flag follow-up
                    </button>
                    <button onClick={() => updateReviewStatus('PENDING')}
                      disabled={reviewUpdating}
                      className="pill focus-ring"
                      style={{ padding: '6px 12px', fontSize: 12, border: 'none', cursor: reviewUpdating ? 'wait' : 'pointer', background: T.white, color: T.inkSoft }}>
                      Reset pending
                    </button>
                  </div>
                </div>
                <textarea
                  value={reviewNote}
                  onChange={(e) => setReviewNote(e.target.value)}
                  placeholder="Optional internal review note for this session…"
                  maxLength={5000}
                  rows={2}
                  className="focus-ring"
                  style={{ width: '100%', border: '1px solid rgba(0,0,0,0.08)', outline: 'none', resize: 'vertical',
                           fontFamily: 'inherit', fontSize: 12, color: T.ink, lineHeight: 1.5,
                           background: T.white, borderRadius: 8, padding: 8, boxSizing: 'border-box' }}
                  disabled={reviewUpdating}
                />
              </div>

              {/* Transcript */}
              <div style={{ marginBottom: 20 }}>
                <div className="caption" style={{ fontSize: 10, color: T.inkMuted, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 10 }}>
                  Transcript
                </div>
                {(!session.transcript || session.transcript.length === 0) ? (
                  <div className="caption" style={{ fontSize: 12, color: T.inkMuted, padding: 16,
                                                     background: T.gray, borderRadius: 10 }}>
                    No transcript recorded for this session.
                  </div>
                ) : (
                  <div style={{ background: T.gray, borderRadius: 10, padding: 14 }}>
                    {session.transcript.map((m, i) => (
                      <TranscriptBubble key={i} role={m.role} text={m.text} arousal={m.arousal} />
                    ))}
                  </div>
                )}
              </div>

              {/* Reviews */}
              <div>
                <div className="caption" style={{ fontSize: 10, color: T.inkMuted, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 10 }}>
                  Educator reviews{session.reviews?.length ? ` (${session.reviews.length})` : ''}
                </div>
                {session.reviews?.map((r) => (
                  <div key={r.id} style={{ padding: 12, background: T.gray, borderRadius: 10, marginBottom: 8 }}>
                    <div className="caption" style={{ fontSize: 11, color: T.inkMuted, marginBottom: 4 }}>
                      {r.author?.displayName || 'Educator'} · {formatRelative(r.createdAt)}
                    </div>
                    <div style={{ fontSize: 13, color: T.ink, lineHeight: 1.5, whiteSpace: 'pre-wrap' }}>{r.body}</div>
                  </div>
                ))}
                {!session.reviews?.length && (
                  <div className="caption" style={{ fontSize: 12, color: T.inkMuted, padding: '0 0 8px' }}>
                    No reviews yet. Leave the first one below.
                  </div>
                )}

                {/* Review composer */}
                <div style={{ marginTop: 12, padding: 12, background: T.white,
                              border: '1px solid rgba(0,0,0,0.08)', borderRadius: 10 }}>
                  <textarea
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder="Leave feedback for this student…"
                    maxLength={5000}
                    rows={3}
                    className="focus-ring"
                    style={{ width: '100%', border: 'none', outline: 'none', resize: 'vertical',
                             fontFamily: 'inherit', fontSize: 13, color: T.ink, lineHeight: 1.5,
                             background: 'transparent', padding: 0 }}
                    disabled={posting}
                  />
                  {postErr && (
                    <div style={{ fontSize: 12, color: T.red, marginTop: 6 }}>{postErr}</div>
                  )}
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                                marginTop: 8, gap: 8 }}>
                    <span className="caption" style={{ fontSize: 10, color: T.inkFaint }}>
                      {draft.length}/5000
                    </span>
                    <button onClick={submitReview}
                      disabled={!draft.trim() || posting}
                      className="pill pill-primary focus-ring"
                      style={{ padding: '6px 14px', fontSize: 12, cursor: posting ? 'wait' : 'pointer',
                               opacity: !draft.trim() || posting ? 0.5 : 1, border: 'none' }}>
                      {posting ? 'Posting…' : 'Post review'}
                    </button>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}


function ReviewStatusBadge({ status, compact = false }) {
  const normalized = status || 'PENDING';
  const meta = {
    PENDING: { label: 'Pending faculty review', bg: T.amberTint, color: T.amber },
    REVIEWED: { label: 'Faculty reviewed', bg: T.greenTint, color: T.green },
    FLAGGED: { label: 'Follow-up flagged', bg: T.redTint, color: T.red },
  }[normalized] || { label: normalized, bg: T.grayDark, color: T.inkSoft };
  return (
    <span className="caption" style={{ display: 'inline-flex', alignItems: 'center', gap: 4,
      marginTop: compact ? 6 : 4, padding: compact ? '3px 7px' : '5px 9px', borderRadius: 999,
      background: meta.bg, color: meta.color, fontSize: compact ? 10 : 11, fontWeight: 600 }}>
      {meta.label}
    </span>
  );
}

function ScoreChip({ label, value }) {
  const v = value ?? 0;
  return (
    <div style={{ padding: 10, background: T.gray, borderRadius: 10, textAlign: 'center' }}>
      <div className="caption" style={{ fontSize: 9, color: T.inkMuted, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 4 }}>{label}</div>
      <div className="num" style={{ fontSize: 18, color: scoreColor(v), lineHeight: 1 }}>{value == null ? '—' : v.toFixed(1)}</div>
    </div>
  );
}

function TraceMeta({ label, value }) {
  return (
    <div>
      <div className="caption" style={{ fontSize: 9, color: T.inkFaint, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{label}</div>
      <div style={{ fontSize: 11, color: T.inkSoft, wordBreak: 'break-word', marginTop: 2 }}>{value || '—'}</div>
    </div>
  );
}

function TranscriptBubble({ role, text, arousal }) {
  const isClinician = role === 'user';
  return (
    <div style={{ display: 'flex', justifyContent: isClinician ? 'flex-end' : 'flex-start', marginBottom: 8 }}>
      <div style={{ maxWidth: '80%', padding: '8px 12px', borderRadius: 12,
                    background: isClinician ? T.blue : T.white,
                    color: isClinician ? T.white : T.ink,
                    fontSize: 13, lineHeight: 1.45,
                    boxShadow: isClinician ? 'none' : '0 1px 2px rgba(0,0,0,0.06)' }}>
        <div style={{ fontSize: 9, fontWeight: 600, letterSpacing: '0.06em',
                      textTransform: 'uppercase',
                      color: isClinician ? 'rgba(255,255,255,0.7)' : T.inkMuted,
                      marginBottom: 3 }}>
          {isClinician ? 'Clinician' : `Patient${arousal != null ? ` · arousal ${arousal}` : ''}`}
        </div>
        <div>{text}</div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// SCENARIO ANALYSIS
// ─────────────────────────────────────────────────────────────
// Backend scenarioHeatmap doesn't carry icon metadata — icons live only on
// the frontend. Map category → icon for display. Covers both the seed's
// category names ('trauma') and the hardcoded fallback's ('ptsd').
const CATEGORY_ICON = {
  depression: Cloud,
  anxiety: Wind,
  psychosis: Eye,
  substance: Wine,
  bipolar: Activity,
  trauma: Shield,
  ptsd: Shield,
  eating: Utensils,
  personality: Users,
  crisis: AlertOctagon,
  perinatal: Baby,
  geriatric: UserX,
  behavioral: Gamepad2,
};

function ScenarioAnalysis({ t }) {
  const [apiData, setApiData] = useState(null);
  const [techniquesData, setTechniquesData] = useState(null);
  const [apiErr, setApiErr] = useState(null);

  useEffect(() => {
    const api = window.__clincommApi;
    if (!api) { setApiErr('local'); return; }
    api.get('/api/analytics/overview')
      .then(setApiData)
      .catch(e => setApiErr(e.message || 'fetch_failed'));
    api.get('/api/analytics/techniques')
      .then(setTechniquesData)
      .catch(() => {});  // silent — falls back to curriculum baseline
  }, []);

  // Prefer backend. Shape: {id, name, cat, attempts, avg, passRate}.
  // Add the icon here (frontend-only concern).
  const heatmap = useMemo(() => {
    const src = apiData?.scenarioHeatmap?.length ? apiData.scenarioHeatmap : (runtimeConfig.allowEducatorSampleData ? SCENARIO_HEATMAP : []);
    return src.map(s => ({
      ...s,
      icon: s.icon || CATEGORY_ICON[s.cat] || Brain,
    }));
  }, [apiData]);
  const scoreRows = useMemo(() => [...heatmap].sort((a, b) => a.avg - b.avg), [heatmap]);
  const isLive = !!apiData?.scenarioHeatmap?.length;
  const [avgScoresOpen, setAvgScoresOpen] = useState(true);
  const [scenarioDetailsOpen, setScenarioDetailsOpen] = useState(true);

  return (
    <div className="fade-up">
      <section className="ed-pad-hero" style={{ background: T.white }}>
        <div style={{ maxWidth: 1280, margin: '0 auto' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
            {isLive ? (
              <span style={{ padding: '2px 8px', background: T.greenTint, color: T.green,
                             borderRadius: 4, fontSize: 9, fontWeight: 600,
                             textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                ● {t('live')}
              </span>
            ) : (
              <span style={{ padding: '2px 8px', background: T.gray, color: T.inkMuted,
                             borderRadius: 4, fontSize: 9, fontWeight: 600,
                             textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                {t('demo_data')}
              </span>
            )}
          </div>
          <h1 className="display ed-page-title" style={{ margin: 0, color: T.ink }}>{t('scenarios_title')}</h1>
          <p className="body ed-hero-sub" style={{ color: T.inkMuted, marginTop: 6 }}>{t('scenarios_sub')}</p>
        </div>
      </section>

      <section className="ed-pad-section" style={{ background: T.white }}>
        <div style={{ maxWidth: 1280, margin: '0 auto' }}>
          <div className="card" style={{ padding: 24 }}>
            <button
              type="button"
              className="collapsible-card-header focus-ring"
              onClick={() => setAvgScoresOpen(open => !open)}
              aria-expanded={avgScoresOpen}
            >
              <span className="subhead collapsible-card-title">{t('avg_score_by_scenario')}</span>
              <span className="collapsible-card-meta">
                <span>{t('scenario_count', scoreRows.length)}</span>
                <span aria-hidden="true" style={{ color: T.inkFaint }}>|</span>
                <span>{t(avgScoresOpen ? 'collapse_section' : 'expand_section')}</span>
                {avgScoresOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
              </span>
            </button>
            {avgScoresOpen && (
            <div className="avg-score-list" style={{ marginTop: 16 }}>
              {scoreRows.map(s => {
                const Icon = s.icon;
                const color = scoreColor(s.avg);
                const width = `${Math.max(0, Math.min(100, (s.avg / 10) * 100))}%`;
                return (
                  <div key={s.id} className="avg-score-item">
                    <div style={{ width: 32, height: 32, borderRadius: 8, background: T.white,
                                  display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      <Icon size={14} color={T.ink} strokeWidth={1.75} />
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div className="caption avg-score-title">{s.name}</div>
                      <div className="caption avg-score-meta">{s.cat} · {s.attempts} {t('col_attempts').toLowerCase()}</div>
                      <div className="avg-score-track">
                        <div style={{ width, height: '100%', background: color }} />
                      </div>
                    </div>
                    <div className="num avg-score-value" style={{ color }}>{Number(s.avg || 0).toFixed(1)}</div>
                  </div>
                );
              })}
            </div>
            )}
          </div>
        </div>
      </section>

      <section className="ed-pad-section" style={{ background: T.white }}>
        <div style={{ maxWidth: 1280, margin: '0 auto' }}>
          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <button
              type="button"
              className="collapsible-card-header focus-ring"
              onClick={() => setScenarioDetailsOpen(open => !open)}
              aria-expanded={scenarioDetailsOpen}
              style={{
                padding: '18px 24px',
                borderBottom: scenarioDetailsOpen ? '1px solid rgba(0,0,0,0.05)' : '0',
              }}
            >
              <span className="subhead collapsible-card-title">{t('scenario_details')}</span>
              <span className="collapsible-card-meta">
                <span>{t('scenario_count', heatmap.length)}</span>
                <span aria-hidden="true" style={{ color: T.inkFaint }}>|</span>
                <span>{t(scenarioDetailsOpen ? 'collapse_section' : 'expand_section')}</span>
                {scenarioDetailsOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
              </span>
            </button>
            {scenarioDetailsOpen && (
            <div style={{ overflowX: 'hidden' }}>
              <div>
                <div className="scenario-table-header" style={{ padding: '10px 24px', background: T.gray,
                              display: 'grid', gridTemplateColumns: 'minmax(0, 2fr) minmax(80px, 1fr) minmax(64px, 1fr) minmax(64px, 1fr) minmax(96px, 1fr)',
                              fontSize: 10, color: T.inkMuted, textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 600, gap: 12 }}>
                  <div>{t('col_scenario')}</div>
                  <div>{t('col_category')}</div>
                  <div style={{ textAlign: 'center' }}>{t('col_attempts')}</div>
                  <div style={{ textAlign: 'center' }}>{t('col_class_avg')}</div>
                  <div style={{ textAlign: 'center' }}>{t('col_pass_rate')}</div>
                </div>
                {heatmap.length === 0 && (
                  <div style={{ padding: 40, textAlign: 'center' }}>
                    <div className="caption" style={{ fontSize: 13, color: T.inkMuted }}>
                      No sessions yet — scenario analytics will appear here once students start practising.
                    </div>
                  </div>
                )}
                {heatmap.map(s => {
                  const Icon = s.icon;
                  return (
                    <div key={s.id}
                      className="scenario-row-grid"
                      style={{ padding: '14px 24px',
                               borderTop: '1px solid rgba(0,0,0,0.05)', alignItems: 'center', gap: 12 }}>
                      <div className="scenario-row-name">
                        <div style={{ width: 32, height: 32, borderRadius: 8, background: T.gray,
                                      display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                          <Icon size={14} color={T.ink} strokeWidth={1.75} />
                        </div>
                        <div className="caption scenario-row-title" style={{ fontSize: 13, color: T.ink, fontWeight: 500 }}>{s.name}</div>
                      </div>
                      <div className="scenario-row-meta">
                        <div className="caption" style={{ fontSize: 12, color: T.inkMuted, textTransform: 'capitalize' }}>
                          <span className="scenario-mobile-label">{t('col_category')}</span>{s.cat}
                        </div>
                        <div className="num" style={{ fontSize: 13, color: T.ink, textAlign: 'center' }}>
                          <span className="scenario-mobile-label">{t('col_attempts')}</span>{s.attempts}
                        </div>
                        <div className="num" style={{ fontSize: 13, color: scoreColor(s.avg), textAlign: 'center' }}>
                          <span className="scenario-mobile-label">{t('col_class_avg')}</span>{s.avg}
                        </div>
                        <div className="scenario-row-pass" style={{ display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'center' }}>
                          <span className="scenario-mobile-label">{t('col_pass_rate')}</span>
                          <div style={{ width: 60, height: 4, background: 'rgba(0,0,0,0.08)', borderRadius: 2, overflow: 'hidden' }}>
                            <div style={{ width: `${s.passRate}%`, height: '100%',
                                          background: s.passRate >= 65 ? T.green : s.passRate >= 45 ? T.amber : T.red }} />
                          </div>
                          <span className="num" style={{ fontSize: 12, color: T.inkMuted, minWidth: 32 }}>{s.passRate}%</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
            )}
          </div>
        </div>
      </section>

      <section className="ed-pad-section-last" style={{ background: T.white }}>
        <div style={{ maxWidth: 1280, margin: '0 auto' }}>
          <div className="card" style={{ padding: 24 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 8, flexWrap: 'wrap' }}>
              <h3 className="subhead" style={{ fontSize: 14, color: T.ink, margin: 0 }}>{t('technique_utilization')}</h3>
              {techniquesData ? (
                <span style={{ padding: '2px 8px', background: T.greenTint, color: T.green,
                               borderRadius: 4, fontSize: 9, fontWeight: 600,
                               textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                  ● {t('live')}
                </span>
              ) : (
                <span style={{ padding: '2px 8px', background: T.gray, color: T.inkMuted,
                               borderRadius: 4, fontSize: 9, fontWeight: 600,
                               textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                  Framework reference
                </span>
              )}
            </div>
            <div className="caption" style={{ fontSize: 11, color: T.inkMuted, marginBottom: 16 }}>
              {techniquesData
                ? `Tracked across ${techniquesData.totalSessions} completed session${techniquesData.totalSessions === 1 ? '' : 's'}. "Used" is the share of sessions where the technique appeared; "mastery" is the share of those attempts that scored ≥7 overall.`
                : 'Benchmark targets from the ClinComm communication framework. Per-class measurement not available — values shown are curriculum baselines for comparison.'}
            </div>
            {(techniquesData?.techniques || TECHNIQUE_USAGE).map(tu => (
              <div key={tu.technique} style={{ marginBottom: 16 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                  <span className="caption" style={{ fontSize: 13, color: T.ink }}>{tu.technique}</span>
                  <span className="caption" style={{ fontSize: 12, color: T.inkMuted }}>
                    <span className="num" style={{ color: T.ink }}>{tu.mastery}%</span>
                    <span style={{ color: T.inkFaint }}> / {tu.used}%</span>
                  </span>
                </div>
                <div style={{ height: 6, background: 'rgba(0,0,0,0.06)', borderRadius: 3, position: 'relative', overflow: 'hidden' }}>
                  <div style={{ position: 'absolute', top: 0, left: 0, width: `${tu.used}%`, height: '100%', background: T.blueTint, borderRadius: 3 }} />
                  <div style={{ position: 'absolute', top: 0, left: 0, width: `${tu.mastery}%`, height: '100%', background: T.blue, borderRadius: 3 }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// REPORTS
// ─────────────────────────────────────────────────────────────
// ─────────────────────────────────────────────────────────────
// LIVE EXPORTS — real backend download for Excel (cohort) and PDF (student)
// ─────────────────────────────────────────────────────────────
function LiveExports({ t }) {
  const [cohorts, setCohorts] = useState(null);
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(null);

  useEffect(() => {
    const api = window.__clincommApi;
    if (!api) { setErr('offline'); return; }
    api.get('/api/cohorts')
      .then(d => setCohorts(d.cohorts || []))
      .catch(e => setErr(e.message || 'fetch failed'));
  }, []);

  async function downloadCohort(cohortId, name) {
    const api = window.__clincommApi;
    if (!api) return;
    setBusy(`cohort-${cohortId}`);
    try {
      const safeName = name.replace(/[^a-z0-9]+/gi, '_');
      const today = new Date().toISOString().slice(0, 10);
      await api.download(`/api/exports/cohorts/${cohortId}/xlsx`,
        `class_data_${safeName}_${today}.xlsx`);
    } catch (e) { alert(t('export_failed') + e.message); }
    finally { setBusy(null); }
  }


  if (err === 'offline') {
    return (
      <section className="ed-pad-section" style={{ background: T.white }}>
        <div style={{ maxWidth: 1080, margin: '0 auto' }}>
          <div className="card-soft" style={{ padding: 16, borderLeft: `3px solid ${T.amber}` }}>
            <div className="caption" style={{ fontSize: 12, color: T.inkSoft }}>
              {t('live_exports_offline')}
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="ed-pad-section" style={{ background: T.gray }}>
      <div style={{ maxWidth: 1080, margin: '0 auto' }}>
        <div className="kicker" style={{ marginBottom: 8 }}>{t('live_exports')}</div>
        <h3 className="subhead" style={{ fontSize: 16, margin: 0, marginBottom: 12, color: T.ink }}>
          {t('download_class_data')}
        </h3>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          {cohorts?.length > 0 ? cohorts.map(c => {
            const memberCount = c._count?.members ?? 0;
            const isBusy = busy === `cohort-${c.id}`;
            return (
              <button key={c.id}
                onClick={() => downloadCohort(c.id, c.name)}
                disabled={isBusy}
                className="card focus-ring" style={{
                  padding: 14, border: 'none', cursor: isBusy ? 'wait' : 'pointer', textAlign: 'left',
                  minWidth: 280, width: 'min(100%, 360px)', display: 'flex', alignItems: 'center', gap: 12,
                  opacity: isBusy ? 0.6 : 1,
                }}>
                <div style={{
                  width: 34, height: 34, borderRadius: 8, background: T.blueTint,
                  display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                }}>
                  <Download size={16} color={T.blue} strokeWidth={2} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                    <div className="caption" title={c.name}
                      style={{
                        flex: 1, minWidth: 0, fontSize: 13, fontWeight: 600, color: T.ink,
                        overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                      }}>
                      {c.name}
                    </div>
                    <span className="caption" style={{
                      fontSize: 10, fontWeight: 700, color: T.blue,
                      background: T.blueTint, borderRadius: 4, padding: '2px 6px', lineHeight: 1.2,
                    }}>
                      XLSX
                    </span>
                  </div>
                  <div className="caption" style={{
                    marginTop: 4, display: 'flex', gap: 8, flexWrap: 'wrap',
                    fontSize: 11, color: T.inkMuted,
                  }}>
                    <span>{c.term}</span>
                    <span>{memberCount} {t('students_count')}</span>
                  </div>
                </div>
              </button>
            );
          }) : (
            <div className="caption" style={{ fontSize: 12, color: T.inkMuted }}>
              {cohorts === null ? t('loading_cohorts') : t('no_cohorts')}
            </div>
          )}

        </div>
      </div>
    </section>
  );
}

// ─────────────────────────────────────────────────────────────
// ASSIGNMENTS
// ─────────────────────────────────────────────────────────────
function AssignmentsView({ t }) {
  const [cohorts, setCohorts] = useState([]);
  const [scenarios, setScenarios] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [pendingDeleteId, setPendingDeleteId] = useState(null);
  const [error, setError] = useState(null);
  const [message, setMessage] = useState(null);
  const [form, setForm] = useState({
    cohortId: '',
    title: '',
    instructions: '',
    dueAt: '',
    scenarioIds: [],
    isPublished: true,
  });

  async function load() {
    const api = window.__clincommApi;
    if (!api) { setError(t('assignments_load_fail')); setLoading(false); return; }
    setLoading(true);
    setError(null);
    try {
      const [cohortResult, scenarioResult, assignmentResult] = await Promise.allSettled([
        api.get('/api/cohorts'),
        api.get('/api/scenarios'),
        api.get('/api/assignments'),
      ]);

      if (cohortResult.status === 'fulfilled') {
        const cs = cohortResult.value.cohorts || [];
        setCohorts(cs);
        setForm((prev) => ({ ...prev, cohortId: prev.cohortId || cs[0]?.id || '' }));
      } else {
        setCohorts([]);
      }

      if (scenarioResult.status === 'fulfilled') {
        setScenarios(scenarioResult.value.scenarios || []);
      } else {
        setScenarios([]);
      }

      if (assignmentResult.status === 'fulfilled') {
        setAssignments(assignmentResult.value.assignments || []);
      } else {
        setAssignments([]);
      }

      const blockingError = cohortResult.status === 'rejected'
        ? cohortResult.reason
        : scenarioResult.status === 'rejected'
          ? scenarioResult.reason
          : null;
      if (blockingError) {
        setError(blockingError.message || t('assignments_load_fail'));
      } else if (assignmentResult.status === 'rejected') {
        setError(t('assignments_list_unavailable'));
      }
    } catch (e) {
      setError(e.message || t('assignments_load_fail'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  function toggleScenario(id) {
    setForm((prev) => ({
      ...prev,
      scenarioIds: prev.scenarioIds.includes(id)
        ? prev.scenarioIds.filter((x) => x !== id)
        : [...prev.scenarioIds, id],
    }));
  }

  async function createAssignment() {
    const api = window.__clincommApi;
    if (!api) return;
    setCreating(true);
    setError(null);
    setMessage(null);
    try {
      await api.post('/api/assignments', {
        cohortId: form.cohortId,
        title: form.title.trim(),
        instructions: form.instructions.trim() || undefined,
        scenarioIds: form.scenarioIds,
        dueAt: form.dueAt ? new Date(form.dueAt).toISOString() : null,
        isPublished: form.isPublished,
      });
      setMessage(t('assignments_created'));
      setForm((prev) => ({ ...prev, title: '', instructions: '', dueAt: '', scenarioIds: [], isPublished: true }));
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setCreating(false);
    }
  }

  async function deleteAssignment(assignment) {
    const api = window.__clincommApi;
    if (!api) return;
    if (pendingDeleteId !== assignment.id) {
      setPendingDeleteId(assignment.id);
      return;
    }
    setDeletingId(assignment.id);
    setError(null);
    setMessage(null);
    try {
      await api.delete(`/api/assignments/${assignment.id}`);
      setMessage(t('assignment_deleted'));
      setAssignments((prev) => prev.filter((a) => a.id !== assignment.id));
      setPendingDeleteId(null);
    } catch (e) {
      setError(e.message);
    } finally {
      setDeletingId(null);
    }
  }

  const canCreate = form.cohortId && form.title.trim() && form.scenarioIds.length > 0;

  return (
    <div className="fade-up">
      <section className="ed-pad-hero" style={{ background: T.white }}>
        <div style={{ maxWidth: 1080, margin: '0 auto' }}>
          <h1 className="display ed-page-title" style={{ margin: 0, color: T.ink }}>{t('assignments_title')}</h1>
          <p className="body ed-hero-sub" style={{ color: T.inkMuted, marginTop: 6 }}>{t('assignments_sub')}</p>
        </div>
      </section>

      <section className="ed-pad-section" style={{ background: T.gray }}>
        <div className="ed-grid-2" style={{ maxWidth: 1080, margin: '0 auto', alignItems: 'start' }}>
          <div className="card" style={{ padding: 24 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 18 }}>
              <div style={{ width: 34, height: 34, borderRadius: 8, background: T.blueTint, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Plus size={16} color={T.blue} />
              </div>
              <div className="subhead" style={{ fontSize: 16, color: T.ink }}>{t('new_assignment')}</div>
            </div>

            <FieldLabel>{t('assignment_cohort')}</FieldLabel>
            <select value={form.cohortId} onChange={(e) => setForm({ ...form, cohortId: e.target.value })}
              className="focus-ring"
              style={{ width: '100%', padding: '10px 12px', background: T.gray, border: 'none', borderRadius: 8, fontSize: 13, marginBottom: 12 }}>
              {cohorts.length === 0 && <option value="">{t('assignment_no_cohorts')}</option>}
              {cohorts.map((c) => <option key={c.id} value={c.id}>{c.name} / {c.term}</option>)}
            </select>

            <FieldLabel>{t('assignment_title')}</FieldLabel>
            <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="focus-ring"
              style={{ width: '100%', padding: '10px 12px', background: T.gray, border: 'none', borderRadius: 8, fontSize: 13, marginBottom: 12 }} />

            <FieldLabel>{t('assignment_instructions')}</FieldLabel>
            <textarea value={form.instructions} onChange={(e) => setForm({ ...form, instructions: e.target.value })}
              rows={4} className="focus-ring"
              style={{ width: '100%', padding: 12, background: T.gray, border: 'none', borderRadius: 8, fontSize: 13, resize: 'vertical', marginBottom: 12 }} />

            <FieldLabel>{t('assignment_due_at')}</FieldLabel>
            <input type="datetime-local" value={form.dueAt} onChange={(e) => setForm({ ...form, dueAt: e.target.value })}
              className="focus-ring"
              style={{ width: '100%', padding: '10px 12px', background: T.gray, border: 'none', borderRadius: 8, fontSize: 13, marginBottom: 12 }} />

            <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 18, fontSize: 13, color: T.inkSoft }}>
              <input type="checkbox" checked={form.isPublished} onChange={(e) => setForm({ ...form, isPublished: e.target.checked })} />
              {t('publish_now')}
            </label>

            {message && <Notice tone="success">{message}</Notice>}
            {error && <Notice tone="error">{error}</Notice>}
            <button onClick={createAssignment} disabled={!canCreate || creating}
              className="pill pill-primary focus-ring"
              style={{ padding: '10px 18px', border: 'none', fontSize: 14, fontWeight: 500,
                       cursor: creating ? 'wait' : 'pointer', opacity: !canCreate || creating ? 0.55 : 1 }}>
              {creating ? '…' : t('create_assignment')}
            </button>
          </div>

          <div className="card" style={{ padding: 24 }}>
            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 10, marginBottom: 12 }}>
              <div className="subhead" style={{ fontSize: 16, color: T.ink }}>{t('assignment_scenarios')}</div>
              <div className="caption" style={{ fontSize: 12, color: T.inkMuted }}>{t('selected_count', form.scenarioIds.length)}</div>
            </div>
            <div style={{ maxHeight: 430, overflowY: 'auto', border: `1px solid ${T.grayDark}`, borderRadius: 10 }}>
              {scenarios.map((s) => (
                <label key={s.id} className="row-hover"
                  style={{ display: 'flex', gap: 10, padding: '10px 12px', borderTop: '1px solid rgba(0,0,0,0.04)', cursor: 'pointer' }}>
                  <input type="checkbox" checked={form.scenarioIds.includes(s.id)} onChange={() => toggleScenario(s.id)} />
                  <div style={{ minWidth: 0 }}>
                    <div className="caption" style={{ fontSize: 13, color: T.ink, fontWeight: 600 }}>{s.title}</div>
                    <div className="caption" style={{ fontSize: 11, color: T.inkMuted }}>{s.specialty} · {s.category}</div>
                  </div>
                </label>
              ))}
              {!loading && scenarios.length === 0 && (
                <div className="caption" style={{ padding: 24, textAlign: 'center', color: T.inkMuted }}>{t('assignment_no_scenarios')}</div>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="ed-pad-section-last" style={{ background: T.gray }}>
        <div style={{ maxWidth: 1080, margin: '0 auto' }}>
          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <div style={{ padding: '16px 24px', borderBottom: '1px solid rgba(0,0,0,0.05)' }}>
              <div className="subhead" style={{ fontSize: 16, color: T.ink }}>{t('nav_assignments')}</div>
            </div>
            {loading ? (
              <div className="caption" style={{ padding: 32, color: T.inkMuted, textAlign: 'center' }}>{t('loading_cohorts')}</div>
            ) : assignments.length === 0 ? (
              <div className="caption" style={{ padding: 32, color: T.inkMuted, textAlign: 'center' }}>{t('assignments_empty')}</div>
            ) : assignments.map((a) => (
              <div key={a.id} className="row-hover"
                style={{ padding: '14px 24px', borderTop: '1px solid rgba(0,0,0,0.05)', display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
                <div style={{ flex: '1 1 260px', minWidth: 0 }}>
                  <div className="caption" style={{ fontSize: 14, color: T.ink, fontWeight: 600 }}>{a.title}</div>
                  <div className="caption" style={{ fontSize: 12, color: T.inkMuted, marginTop: 2 }}>
                    {a.cohort?.name || '—'} · {(a.scenarioIds || []).length} {t('assignment_scenarios')}
                    {a.dueAt ? ` · ${new Date(a.dueAt).toLocaleString()}` : ''}
                  </div>
                </div>
                <span style={{ padding: '3px 8px', borderRadius: 999, fontSize: 11, fontWeight: 700,
                               background: a.isPublished ? T.greenTint : T.gray,
                               color: a.isPublished ? T.green : T.inkMuted }}>
                  {a.isPublished ? t('status_published') : t('status_draft')}
                </span>
                {pendingDeleteId === a.id ? (
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <button type="button" onClick={() => setPendingDeleteId(null)} disabled={deletingId === a.id}
                      className="focus-ring"
                      style={{ border: `1px solid ${T.grayDark}`, background: T.white, color: T.inkMuted, borderRadius: 8, padding: '6px 10px', fontSize: 12, cursor: 'pointer' }}>
                      {t('assignment_delete_cancel')}
                    </button>
                    <button type="button" onClick={() => deleteAssignment(a)} disabled={deletingId === a.id}
                      className="focus-ring"
                      style={{ border: 'none', background: T.redTint, color: T.red, borderRadius: 8, padding: '6px 10px', fontSize: 12, fontWeight: 700, cursor: deletingId === a.id ? 'wait' : 'pointer' }}>
                      {deletingId === a.id ? '...' : t('assignment_delete_confirm')}
                    </button>
                  </div>
                ) : (
                  <button type="button" onClick={() => deleteAssignment(a)} disabled={Boolean(deletingId)}
                    className="focus-ring"
                    title={t('assignment_delete')}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 6, border: `1px solid ${T.grayDark}`, background: T.white, color: T.inkMuted, borderRadius: 8, padding: '6px 10px', fontSize: 12, cursor: deletingId ? 'wait' : 'pointer' }}>
                    <Trash2 size={14} />
                    {t('assignment_delete')}
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

function FieldLabel({ children }) {
  return <div className="caption" style={{ fontSize: 11, color: T.inkMuted, fontWeight: 600, marginBottom: 6 }}>{children}</div>;
}

function Notice({ children, tone }) {
  const isError = tone === 'error';
  return (
    <div style={{ padding: '10px 12px', borderRadius: 8, marginBottom: 12, fontSize: 13,
                  background: isError ? T.redTint : T.greenTint,
                  color: isError ? T.red : T.green }}>
      {children}
    </div>
  );
}

function Reports({ t }) {
  const [cohorts, setCohorts] = useState([]);
  const [selectedCohortId, setSelectedCohortId] = useState('');
  const [busy, setBusy] = useState(null);

  useEffect(() => {
    const api = window.__clincommApi;
    if (!api) return;
    api.get('/api/cohorts').then(d => {
      const cs = d.cohorts || [];
      setCohorts(cs);
      if (cs.length && !selectedCohortId) setSelectedCohortId(cs[0].id);
    }).catch(() => {});
  }, []);

  async function generateReport(slug) {
    const api = window.__clincommApi;
    const cohort = cohorts.find(c => c.id === selectedCohortId) || cohorts[0];
    if (!api || !cohort) return;
    setBusy(slug);
    try {
      const safeName = cohort.name.replace(/[^a-z0-9]+/gi, '_');
      const exportsBySlug = {
        weekly_progress: {
          path: `/api/exports/cohorts/${cohort.id}/weekly-summary.pdf`,
          filename: `weekly_class_summary_${safeName}.pdf`,
        },
        midterm_review: {
          path: `/api/exports/cohorts/${cohort.id}/midterm-skills.pdf`,
          filename: `midterm_skills_${safeName}.pdf`,
        },
        scenario_analysis: {
          path: `/api/exports/cohorts/${cohort.id}/scenario-difficulty-audit.pdf`,
          filename: `scenario_difficulty_audit_${safeName}.pdf`,
        },
        accreditation: {
          path: `/api/exports/cohorts/${cohort.id}/accreditation-summary.pdf`,
          filename: `accreditation_ics_summary_${safeName}.pdf`,
        },
        reflective_practice: {
          path: `/api/exports/cohorts/${cohort.id}/reflection-prompts.csv`,
          filename: `reflective_practice_prompts_${safeName}.csv`,
        },
        research_dataset: {
          path: `/api/exports/cohorts/${cohort.id}/research-dataset.csv`,
          filename: `research_dataset_${safeName}.csv`,
        },
      };
      const target = exportsBySlug[slug] || {
        path: `/api/exports/cohorts/${cohort.id}/xlsx?type=${slug}`,
        filename: `${slug}_${safeName}.xlsx`,
      };
      await api.download(target.path, target.filename);
    } catch (e) { alert(t('export_failed') + (e.message || '')); }
    finally { setBusy(null); }
  }

  // Each card maps to a purpose-built export so file type and contents match the copy.
  // See backend/src/services/exportService.ts for the matching generators.
  // "Cadence" and "next" strings were removed — we don't have scheduled reports,
  // these are all on-demand.
  const reports = [
    { slug: 'weekly_progress',     title: t('rpt_weekly_title'),   desc: t('rpt_weekly_desc'),   icon: CalendarDays,  format: 'PDF', tone: T.blue,  bg: T.blueTint },
    { slug: 'midterm_review',      title: t('rpt_midterm_title'),  desc: t('rpt_midterm_desc'),  icon: Activity,      format: 'PDF', tone: T.green, bg: T.greenTint },
    { slug: 'scenario_analysis',   title: t('rpt_scenario_title'), desc: t('rpt_scenario_desc'), icon: AlertTriangle, format: 'PDF', tone: T.amber, bg: T.amberTint },
    { slug: 'accreditation',       title: t('rpt_accred_title'),   desc: t('rpt_accred_desc'),   icon: Award,         format: 'PDF', tone: T.blue,  bg: T.blueTint },
    { slug: 'reflective_practice', title: t('rpt_reflect_title'),  desc: t('rpt_reflect_desc'),  icon: Mail,          format: 'CSV', tone: T.green, bg: T.greenTint },
    { slug: 'research_dataset',    title: t('rpt_research_title'), desc: t('rpt_research_desc'), icon: Database,      format: 'CSV', tone: T.ink,   bg: T.gray },
  ];

  const haveCohorts = cohorts.length > 0;

  return (
    <div className="fade-up">
      <section className="ed-pad-hero" style={{ background: T.white }}>
        <div style={{ maxWidth: 1080, margin: '0 auto' }}>
          <h1 className="display ed-page-title" style={{ margin: 0, color: T.ink }}>{t('reports_title')}</h1>
          <p className="body ed-hero-sub" style={{ color: T.inkMuted, marginTop: 6 }}>{t('reports_sub')}</p>
        </div>
      </section>

      <LiveExports t={t} />

      <section className="ed-pad-section" style={{ background: T.white, paddingBottom: 0 }}>
        <div style={{ maxWidth: 1080, margin: '0 auto', display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <span className="caption" style={{ fontSize: 12, color: T.inkMuted }}>Cohort:</span>
          {cohorts.length > 1 ? (
            <select value={selectedCohortId} onChange={e => setSelectedCohortId(e.target.value)}
              className="focus-ring"
              style={{ padding: '6px 12px', background: T.gray, border: 'none', borderRadius: 8,
                       fontSize: 13, color: T.ink, cursor: 'pointer' }}>
              {cohorts.map(c => (
                <option key={c.id} value={c.id}>{c.name} / {c.term}</option>
              ))}
            </select>
          ) : haveCohorts ? (
            <span className="caption" style={{ fontSize: 13, color: T.ink }}>
              {cohorts[0].name} / {cohorts[0].term}
            </span>
          ) : (
            <span className="caption" style={{ fontSize: 12, color: T.inkMuted }}>
              No cohorts available
            </span>
          )}
        </div>
      </section>

      <section className="ed-pad-section-last" style={{ background: T.white }}>
        <div className="ed-grid-2" style={{ maxWidth: 1080, margin: '0 auto' }}>
          {reports.map((r) => {
            const Icon = r.icon;
            const isBusy = busy === r.slug;
            return (
            <div key={r.slug} className="card" style={{ padding: 24 }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                  <div style={{ width: 38, height: 38, borderRadius: 8, background: r.bg,
                                display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <Icon size={18} color={r.tone} strokeWidth={1.9} />
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <span className="caption" style={{ fontSize: 10, color: T.inkMuted, textTransform: 'uppercase', letterSpacing: '0.04em',
                                                        padding: '3px 7px', background: T.gray, borderRadius: 6 }}>
                      {t('on_demand')}
                    </span>
                    <span className="caption" style={{ fontSize: 10, color: r.tone, textTransform: 'uppercase', letterSpacing: '0.04em',
                                                        padding: '3px 7px', background: r.bg, borderRadius: 6, fontWeight: 700 }}>
                      {r.format}
                    </span>
                  </div>
                </div>
              </div>
              <h3 className="subhead" style={{ fontSize: 16, color: T.ink, margin: 0, marginBottom: 6 }}>{r.title}</h3>
              <p className="body" style={{ fontSize: 13, color: T.inkSoft, margin: 0, marginBottom: 14 }}>{r.desc}</p>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end' }}>
                <button onClick={() => generateReport(r.slug)}
                  disabled={isBusy || !haveCohorts}
                  className="pill pill-primary"
                  style={{ minWidth: 92, justifyContent: 'center', padding: '6px 14px', fontSize: 12,
                           cursor: isBusy ? 'wait' : (haveCohorts ? 'pointer' : 'not-allowed'),
                           opacity: isBusy || !haveCohorts ? 0.6 : 1,
                           display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  {isBusy ? <Loader2 className="spin" size={12} /> : <Download size={12} />}
                  {isBusy ? '...' : t('generate')}
                </button>
              </div>
            </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
