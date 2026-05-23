// ─────────────────────────────────────────────────────────────
// ClinComm — Admin Console
// ─────────────────────────────────────────────────────────────
// Audience: institution admin (e.g. medical school IT / program coordinator)
// Features: user management (bulk CSV import), LTI platform registration, audit log
// ─────────────────────────────────────────────────────────────

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  Home, Users, Link2, Shield, Menu, X as XIcon, Search, Plus, Upload,
  Download, Trash2, Copy, CheckCircle2, AlertTriangle, ArrowLeft,
  User as UserIcon, LogOut, Key, Server, Calendar, Brain, DollarSign, RefreshCw,
  Languages, Activity, GraduationCap, UserPlus, BookOpen,
} from 'lucide-react';
import { api, tokens } from './lib/apiClient.js';
import { useAuth } from './lib/AuthContext.jsx';

// ─────────── Tokens ───────────
const T = {
  white: '#fff', ink: '#1d1d1f', inkSoft: 'rgba(0,0,0,0.72)',
  inkMuted: 'rgba(0,0,0,0.56)', inkFaint: 'rgba(0,0,0,0.32)',
  gray: '#f5f5f7', grayDark: '#ededf0',
  blue: '#0071e3', blueLink: '#0066cc', blueTint: 'rgba(0,113,227,0.08)',
  green: '#2f7a3d', greenTint: 'rgba(47,122,61,0.10)',
  amber: '#b8730e', amberTint: 'rgba(184,115,14,0.10)',
  red: '#c62828', redTint: 'rgba(198,40,40,0.10)',
  cardShadow: '0 1px 2px rgba(0,0,0,0.04), 0 0 0 1px rgba(0,0,0,0.04)',
};
const FONT_STACK = `-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Helvetica Neue", Arial, sans-serif`;

// ─────────── i18n ───────────
const STRINGS = {
  // Sidebar
  admin_console: { en: 'Admin Console', zh: '管理主控台' },
  nav_overview: { en: 'Overview', zh: '總覽' },
  nav_users: { en: 'Users', zh: '使用者' },
  nav_cohorts: { en: 'Cohorts', zh: '班群' },
  nav_lti: { en: 'LTI Platforms', zh: 'LTI 平台' },
  nav_llm: { en: 'AI Provider', zh: 'AI 供應商' },
  nav_rag: { en: 'RAG Library', zh: '文獻庫' },
  nav_issue_reports: { en: 'Issue Reports', zh: '問題回報' },
  nav_audit: { en: 'Audit Log', zh: '稽核日誌' },
  nav_privacy: { en: 'Data Requests', zh: '資料請求' },
  sign_out: { en: 'Sign out', zh: '登出' },
  open_menu: { en: 'Open menu', zh: '開啟選單' },

  // Overview
  admin_overview_kicker: { en: 'ADMINISTRATIVE OVERVIEW', zh: '管理總覽' },
  kpi_users: { en: 'Users', zh: '使用者' },
  kpi_cohorts: { en: 'Cohorts', zh: '班群' },
  kpi_lti_platforms: { en: 'LTI platforms', zh: 'LTI 平台' },
  quick_actions: { en: 'Quick actions', zh: '快捷操作' },
  qa_enroll: { en: 'To enroll a new class', zh: '建立新班級' },
  qa_enroll_nav: { en: 'Users', zh: '使用者' },
  qa_enroll_action: { en: 'Import CSV', zh: '匯入 CSV' },
  qa_integrate: { en: 'To integrate with Canvas / Moodle', zh: '整合 Canvas / Moodle' },
  qa_integrate_nav: { en: 'LTI Platforms', zh: 'LTI 平台' },
  qa_integrate_action: { en: 'Register', zh: '註冊' },
  qa_review: { en: 'To review who accessed what', zh: '查閱存取記錄' },
  qa_review_nav: { en: 'Audit Log', zh: '稽核日誌' },
  loading: { en: 'Loading…', zh: '載入中…' },

  // Users view
  users_title: { en: 'Users.', zh: '使用者。' },
  import_csv: { en: 'Import CSV', zh: '匯入 CSV' },
  new_user: { en: 'New user', zh: '新增使用者' },
  search_users: { en: 'Search by name, email, student #…', zh: '依姓名、電子郵件、學號搜尋…' },
  all_roles: { en: 'All roles', zh: '所有角色' },
  role_student: { en: 'Student', zh: '學生' },
  role_educator: { en: 'Educator', zh: '教師' },
  role_admin: { en: 'Admin', zh: '管理員' },
  th_name: { en: 'Name', zh: '姓名' },
  th_email: { en: 'Email', zh: '電子郵件' },
  th_role: { en: 'Role', zh: '角色' },
  th_status: { en: 'Status', zh: '狀態' },
  th_student_num: { en: 'Student #', zh: '學號' },
  th_sessions: { en: 'Sessions', zh: '練習次數' },
  th_lti: { en: 'LTI', zh: 'LTI' },
  no_users_match: { en: 'No users match.', zh: '沒有符合條件的使用者。' },
  user_active: { en: 'Active', zh: '啟用中' },
  user_inactive: { en: 'Inactive', zh: '已停用' },
  deactivate_user: { en: 'Deactivate', zh: '停用' },
  reactivate_user: { en: 'Reactivate', zh: '啟用' },
  deactivate_user_confirm: { en: (name) => `Deactivate ${name}? They will not be able to sign in, but their records will remain.`, zh: (name) => `確定停用 ${name}？此使用者將無法登入，但既有紀錄會保留。` },
  reactivate_user_confirm: { en: (name) => `Reactivate ${name}?`, zh: (name) => `確定重新啟用 ${name}？` },
  user_deactivated: { en: (name) => `Deactivated ${name}.`, zh: (name) => `已停用 ${name}。` },
  user_reactivated: { en: (name) => `Reactivated ${name}.`, zh: (name) => `已啟用 ${name}。` },
  user_actions: { en: 'Actions', zh: '操作' },
  manage_user: { en: 'Manage', zh: '管理' },
  edit_user: { en: 'Edit', zh: '編輯' },
  edit_user_title: { en: 'Edit user', zh: '編輯使用者' },
  delete_user: { en: 'Delete', zh: '刪除' },
  delete_user_confirm: { en: (name) => `Permanently delete ${name}? This is only allowed for inactive accounts without practice or course records.`, zh: (name) => `確定永久刪除 ${name}？只有已停用且沒有練習或課程紀錄的帳號可以刪除。` },
  user_deleted: { en: (name) => `Deleted ${name}.`, zh: (name) => `已刪除 ${name}。` },
  user_delete_requires_inactive: { en: 'Deactivate this account before deleting it.', zh: '請先停用這個帳號，才能刪除。' },
  user_delete_has_records: { en: 'This account already has records, so it can only be deactivated.', zh: '這個帳號已有紀錄，為了保留追蹤資料只能停用，不能刪除。' },
  phone_number_opt: { en: 'Mobile phone (optional)', zh: '手機（選填）' },
  new_password_opt: { en: 'New password (optional)', zh: '新密碼（選填）' },
  user_updated: { en: 'User updated.', zh: '使用者資料已更新。' },
  email_conflict: { en: 'This email is already used by another account.', zh: '這個電子郵件已被其他帳號使用。' },
  student_number_conflict: { en: 'This student number is already used by another account.', zh: '這個學號已被其他帳號使用。' },

  // Cohorts view
  cohorts_title: { en: 'Cohorts.', zh: '班群。' },
  new_cohort: { en: 'New cohort', zh: '新增班群' },
  cohort_name: { en: 'Cohort name', zh: '班群名稱' },
  cohort_term: { en: 'Term', zh: '學期' },
  cohort_educator: { en: 'Educator', zh: '負責教師' },
  cohort_members: { en: 'Members', zh: '成員' },
  cohort_assignments: { en: 'Assignments', zh: '作業' },
  no_cohorts_match: { en: 'No cohorts yet.', zh: '尚未建立班群。' },
  create_cohort: { en: 'Create cohort', zh: '建立班群' },
  cohort_detail: { en: 'Cohort detail', zh: '班群詳情' },
  add_members: { en: 'Add members', zh: '加入成員' },
  add_members_hint: { en: 'Paste student emails or student numbers, separated by commas, spaces, or new lines.', zh: '貼上學生 email 或學號，可用逗號、空格或換行分隔。' },
  identifiers: { en: 'Emails or student numbers', zh: 'Email 或學號' },
  add_to_cohort: { en: 'Add to cohort', zh: '加入班群' },
  no_members_yet: { en: 'No members yet.', zh: '尚無成員。' },
  added_members: { en: (n) => `Added ${n} member(s).`, zh: (n) => `已加入 ${n} 位成員。` },
  remove_member: { en: 'Remove', zh: '移除' },
  remove_member_confirm: { en: (name) => `Remove ${name} from this cohort? Their account and past sessions will remain.`, zh: (name) => `確定將 ${name} 從此班群移除？帳號與既有練習紀錄會保留。` },
  member_removed: { en: (name) => `Removed ${name}.`, zh: (name) => `已移除 ${name}。` },
  assign_to_me: { en: 'Assign to me', zh: '指派給自己' },
  identifiers_required: { en: 'Enter at least one email or student number.', zh: '請至少輸入一個 email 或學號。' },
  th_average: { en: 'Avg', zh: '平均' },
  change_educator: { en: 'Change educator', zh: '更換教師' },
  save_educator: { en: 'Save educator', zh: '儲存教師' },
  educator_updated: { en: 'Educator updated.', zh: '已更換負責教師。' },

  // New user modal
  new_user_title: { en: 'New user', zh: '新增使用者' },
  full_name: { en: 'Full name', zh: '姓名' },
  email: { en: 'Email', zh: '電子郵件' },
  student_number_opt: { en: 'Student number (optional)', zh: '學號（選填）' },
  role: { en: 'Role', zh: '角色' },
  initial_password: { en: 'Initial password (optional; SSO-only if blank)', zh: '初始密碼（選填；留空則僅限 SSO 登入）' },
  create_user: { en: 'Create user', zh: '建立使用者' },

  // Import CSV modal
  bulk_import_title: { en: 'Bulk user import (CSV)', zh: '批量匯入使用者（CSV）' },
  csv_header_hint: { en: 'Header row:', zh: '標題列：' },
  default_password_label: { en: 'Default password (applied when password column is empty)', zh: '預設密碼（密碼欄為空時套用）' },
  import_attempted: { en: (a, c, e) => `Attempted ${a}, created ${c}, errors ${e}`, zh: (a, c, e) => `嘗試 ${a} 筆，成功 ${c} 筆，錯誤 ${e} 筆` },
  error_details: { en: 'Error details', zh: '錯誤詳情' },
  done: { en: 'Done', zh: '完成' },
  import_btn: { en: 'Import', zh: '匯入' },

  // LTI view
  lti_title: { en: 'LTI Platforms.', zh: 'LTI 平台。' },
  lti_subtitle: { en: 'Register LMS platforms (Canvas, Moodle, Blackboard) to enable SSO + gradebook sync.', zh: '註冊 LMS 平台（Canvas、Moodle、Blackboard）以啟用 SSO 及成績同步。' },
  register_platform: { en: 'Register platform', zh: '註冊平台' },
  no_platforms_yet: { en: 'No platforms registered yet', zh: '尚未註冊任何平台' },
  no_platforms_hint: { en: 'Register a Canvas / Moodle / Blackboard platform to enable single-sign-on.', zh: '註冊 Canvas / Moodle / Blackboard 平台以啟用單一登入。' },
  deployment_count: { en: (n) => `${n} deployment(s)`, zh: (n) => `${n} 個部署` },
  view_config: { en: 'View config', zh: '檢視設定' },
  remove_lti_confirm: { en: 'Remove this LTI platform? Users linked via it will lose SSO access.', zh: '確定移除此 LTI 平台？透過此平台連結的使用者將失去 SSO 存取權限。' },

  // Register platform modal
  register_lti_title: { en: 'Register LTI platform', zh: '註冊 LTI 平台' },
  register_lti_hint: { en: 'Your LMS admin registers ClinComm as an external LTI 1.3 tool and sends you these values. See the integration manual for step-by-step Canvas / Moodle / Blackboard instructions.', zh: '請 LMS 管理員把 ClinComm 註冊為外部 LTI 1.3 工具，會得到以下資訊。Canvas / Moodle / Blackboard 逐步流程請參考整合手冊。' },

  // Section headers for the register form and detail panels
  lti_section_identity:     { en: 'Platform identity',      zh: '平台身份' },
  lti_section_identity_sub: { en: 'Which LMS, and which app instance.', zh: '哪一個 LMS、哪一個應用程式實例。' },
  lti_section_endpoints:    { en: 'OIDC endpoints',         zh: 'OIDC 端點' },
  lti_section_endpoints_sub:{ en: 'Where ClinComm talks to the LMS for login, tokens, and key verification.', zh: 'ClinComm 向 LMS 取得登入、權杖、金鑰驗證的端點。' },
  lti_section_deployment:   { en: 'Deployment',             zh: '部署' },
  lti_section_deployment_sub:{ en: 'Which course or deployment this registration covers.', zh: '這組憑證對應的課程或部署。' },
  lti_section_tool_kid:     { en: 'Tool key ID',            zh: '工具金鑰 ID' },
  tool_public_key_hint:     { en: 'Paste this into your LMS if it asks for the tool public key instead of a JWKS URL.', zh: '若 LMS 要求「工具公鑰」而不是 JWKS URL，請把以下內容貼過去。' },
  lti_issuer: { en: 'Issuer (Platform ID)', zh: '簽發者（平台 ID）' },
  lti_client_id: { en: 'Client ID', zh: '用戶端 ID' },
  lti_auth_endpoint: { en: 'Authorization endpoint', zh: '授權端點' },
  lti_token_endpoint: { en: 'Token endpoint', zh: '權杖端點' },
  lti_jwks_endpoint: { en: 'JWKS endpoint', zh: 'JWKS 端點' },
  lti_deployment_ids: { en: 'Deployment IDs (comma-separated)', zh: '部署 ID（以逗號分隔）' },
  register_generate: { en: 'Register & generate keys', zh: '註冊並產生金鑰' },

  // Platform registered modal
  platform_registered: { en: 'Platform registered', zh: '平台已註冊' },
  register_tool_urls: { en: 'Register these tool URLs in your LMS:', zh: '請在您的 LMS 中註冊以下工具 URL：' },
  tool_public_key: { en: "Tool public key (for LMS that can't fetch JWKS):", zh: '工具公鑰（適用於無法取得 JWKS 的 LMS）：' },

  // Platform detail modal
  platform_config_title: { en: 'Platform configuration', zh: '平台設定' },
  lti_issuer_label: { en: 'Issuer', zh: '簽發者' },
  lti_auth_ep: { en: 'Auth endpoint', zh: '授權端點' },
  lti_token_ep: { en: 'Token endpoint', zh: '權杖端點' },
  lti_jwks_ep: { en: 'JWKS endpoint', zh: 'JWKS 端點' },
  lti_tool_kid: { en: 'Tool KID', zh: '工具 KID' },
  deployment_ids_label: { en: 'Deployment IDs:', zh: '部署 ID：' },
  none_parens: { en: '(none)', zh: '（無）' },
  close: { en: 'Close', zh: '關閉' },
  copied: { en: 'Copied!', zh: '已複製！' },
  copy: { en: 'Copy', zh: '複製' },

  // LLM config
  llm_kicker: { en: 'AI PROVIDER', zh: 'AI 供應商' },
  llm_title: { en: 'Bring your own key.', zh: '自備金鑰。' },
  llm_subtitle: { en: "ClinComm uses your institution's AI provider and API key. The key is encrypted at rest (AES-256-GCM) and never leaves this server.", zh: 'ClinComm 使用貴機構的 AI 供應商及 API 金鑰。金鑰以 AES-256-GCM 靜態加密，且不會離開此伺服器。' },
  this_month_spend: { en: "This month's spend", zh: '本月花費' },
  no_cap: { en: 'no cap', zh: '無上限' },
  reset: { en: 'Reset', zh: '重設' },
  pct_used: { en: (p) => `${p}% used · resets on the 1st of next month`, zh: (p) => `已使用 ${p}% · 每月 1 日重設` },
  provider_label: { en: 'Provider', zh: '供應商' },
  api_key_label: { en: 'API key', zh: 'API 金鑰' },
  clear: { en: 'Clear', zh: '清除' },
  no_key_warning: { en: "No key configured — students can't use AI features.", zh: '尚未設定金鑰——學生無法使用 AI 功能。' },
  paste_new_key: { en: (label, hint) => `Paste new ${label} key (${hint})`, zh: (label, hint) => `貼上新的 ${label} 金鑰（${hint}）` },
  get_key: { en: (label) => `Get a ${label} key →`, zh: (label) => `取得 ${label} 金鑰 →` },
  dont_have_one: { en: "Don't have one?", zh: '還沒有金鑰？' },
  budget_model: { en: 'Budget & model', zh: '預算與模型' },
  monthly_budget: { en: 'Monthly budget (USD)', zh: '每月預算（美元）' },
  budget_placeholder: { en: 'Leave blank for no cap', zh: '留空表示無上限' },
  budget_hint: { en: "Students get a 429 error when this month's usage exceeds this.", zh: '當本月用量超過此上限時，學生會收到 429 錯誤。' },
  default_model: { en: 'Default model (optional)', zh: '預設模型（選填）' },
  model_blank_hint: { en: 'Blank = provider default.', zh: '留空 = 供應商預設值。' },
  model_select_hint: { en: 'Choose from the list to avoid model-name typos.', zh: '從清單選擇，避免模型名稱打錯。' },
  model_provider_default: { en: 'Provider default', zh: '供應商預設' },
  model_current_custom: { en: (model) => `${model} (current custom)`, zh: (model) => `${model}（目前自訂）` },
  fallback_provider_label: { en: 'Backup provider', zh: '備用 AI 供應商' },
  fallback_subtitle: { en: 'Used only when the primary provider has a transient 500, timeout, overload, or network failure.', zh: '只在主要供應商暫時 500、逾時、過載或網路失敗時啟用。' },
  fallback_api_key_label: { en: 'Backup API key', zh: '備用 API key' },
  fallback_model: { en: 'Backup model', zh: '備用模型' },
  no_fallback_warning: { en: 'No backup key configured. Primary provider failures will still interrupt students.', zh: '尚未設定備用 key；主要供應商故障時仍可能中斷學生。' },
  clear_fallback_key_confirm: { en: 'Clear the backup AI provider and API key?', zh: '清除備用 AI 供應商與 API key？' },
  primary_diagnostics: { en: 'Test primary', zh: '測試主要' },
  fallback_diagnostics: { en: 'Test backup', zh: '測試備用' },
  reload: { en: 'Reload', zh: '重新載入' },
  save: { en: 'Save', zh: '儲存' },
  saving: { en: 'Validating & saving…', zh: '驗證並儲存中…' },
  saved: { en: 'Saved.', zh: '已儲存。' },
  clear_key_confirm: { en: "Clear the current API key? Students will be unable to use AI features until a new key is set.", zh: '確定清除目前的 API 金鑰？在設定新金鑰之前，學生將無法使用 AI 功能。' },
  reset_usage_confirm: { en: "Reset this month's usage counter to $0? Use this only to correct billing cycle mismatches.", zh: '將本月用量歸零？僅在修正帳單週期不一致時使用。' },
  llm_diagnostics: { en: 'AI service diagnostics', zh: 'AI 服務診斷' },
  llm_diagnostics_sub: { en: 'Runs a tiny live request through the configured provider and reports the exact failure reason for administrators.', zh: '用目前設定送出一個極小的即時請求，協助管理員判斷失敗原因。' },
  run_diagnostics: { en: 'Run diagnostics', zh: '執行診斷' },
  diagnostic_ok: { en: 'AI provider responded successfully.', zh: 'AI 供應商回應正常。' },
  diagnostic_failed: { en: 'AI provider check failed.', zh: 'AI 供應商檢查失敗。' },
  diagnostic_auth_failed: { en: 'Login session expired.', zh: '登入狀態已過期。' },
  diagnostic_code: { en: 'Code', zh: '代碼' },
  diagnostic_provider: { en: 'Provider', zh: '供應商' },
  diagnostic_model: { en: 'Model', zh: '模型' },
  diagnostic_status: { en: 'Upstream status', zh: '上游狀態' },
  diagnostic_retryable: { en: 'Retryable', zh: '可重試' },
  diagnostic_detail: { en: 'Provider detail', zh: '供應商細節' },
  llm_health_title: { en: 'AI health events', zh: 'AI 健康事件' },
  llm_health_sub: { en: 'Recent conversation, scoring, diagnostic, and backup-provider events for troubleshooting.', zh: '最近的對話、評分、診斷與備用供應商事件，方便排查問題。' },
  llm_health_summary: { en: 'Last 24 hours', zh: '最近 24 小時' },
  llm_health_failures: { en: 'Failures', zh: '失敗' },
  llm_health_fallbacks: { en: 'Fallbacks used', zh: '備用啟用' },
  llm_health_no_events: { en: 'No recent AI errors or fallback events.', zh: '目前沒有最近的 AI 錯誤或備用啟用事件。' },
  llm_health_flow_conversation: { en: 'Conversation', zh: '對話' },
  llm_health_flow_evaluation: { en: 'Scoring', zh: '評分' },
  llm_health_flow_diagnostics: { en: 'Diagnostics', zh: '診斷' },
  llm_health_failure: { en: 'Failure', zh: '失敗' },
  llm_health_fallback: { en: 'Fallback used', zh: '備用啟用' },
  llm_health_code: { en: 'Code', zh: '代碼' },
  llm_health_provider: { en: 'Provider', zh: '供應商' },
  llm_health_model: { en: 'Model', zh: '模型' },
  llm_health_student: { en: 'User', zh: '使用者' },

  // RAG library
  rag_title: { en: 'RAG library.', zh: '文獻庫。' },
  rag_subtitle: { en: 'Upload approved clinical communication references. Only approved sources are used by AI replies and evaluations.', zh: '上傳已審核的臨床溝通文獻；只有已核准的來源會被 AI 回覆與評分參考。' },
  rag_upload_pdf: { en: 'Upload PDF', zh: '上傳 PDF' },
  rag_upload_title: { en: 'Upload RAG PDFs', zh: '上傳 RAG PDF' },
  rag_upload_hint: { en: 'Use this for teacher-approved literature. The PDF text will be extracted, chunked, and stored inside this school tenant.', zh: '請上傳教師已確認可用的文獻。系統會抽取 PDF 文字、切段，並存到本校租戶。' },
  rag_files: { en: 'PDF files', zh: 'PDF 檔案' },
  rag_selected_files: { en: 'Selected files', zh: '已選檔案' },
  rag_original_filename: { en: 'Original file name', zh: '原始檔名' },
  rag_saved_title: { en: 'Saved literature title', zh: '儲存文獻標題' },
  rag_file_size: { en: 'Size', zh: '大小' },
  rag_file_name_hint: { en: 'Check titles before upload. These are the names shown later in citations and the library table.', zh: '上傳前請確認標題；之後文獻庫與 AI 引用會顯示這個名稱。' },
  rag_invalid_pdf: { en: 'Only PDF files can be uploaded.', zh: '只能上傳 PDF 檔案。' },
  rag_auto_approve: { en: 'Enable for AI immediately after upload', zh: '上傳後立即啟用給 AI 使用' },
  rag_specialty: { en: 'Specialty', zh: '科別' },
  rag_category: { en: 'Category', zh: '分類' },
  rag_tags: { en: 'Tags', zh: '標籤' },
  rag_no_sources: { en: 'No RAG sources yet.', zh: '尚未上傳文獻。' },
  rag_status_all: { en: 'All statuses', zh: '所有狀態' },
  rag_status_draft: { en: 'Draft', zh: '草稿' },
  rag_status_in_review: { en: 'In review', zh: '審核中' },
  rag_status_approved: { en: 'Approved', zh: '已核准' },
  rag_status_deprecated: { en: 'Deprecated', zh: '已停用' },
  rag_source: { en: 'Source', zh: '來源' },
  rag_chunks: { en: 'Chunks', zh: '段落' },
  rag_approve: { en: 'Approve', zh: '核准' },
  rag_deprecate: { en: 'Disable', zh: '停用' },
  rag_delete_confirm: { en: (name) => `Delete ${name}? Only draft or disabled sources can be deleted.`, zh: (name) => `確定刪除 ${name}？只有草稿或已停用的來源可以刪除。` },
  rag_loaded_error: { en: 'Could not load RAG sources.', zh: '無法載入文獻庫。' },
  rag_upload_error: { en: 'Could not upload PDF.', zh: '無法上傳 PDF。' },
  rag_uploaded: { en: (n) => `Uploaded ${n} PDF(s).`, zh: (n) => `已上傳 ${n} 份 PDF。` },

  // Pilot readiness
  readiness_title: { en: 'Pilot readiness checklist', zh: '試用準備檢查表' },
  readiness_subtitle: { en: 'Use this before inviting a school cohort. It checks real tenant setup, not demo data.', zh: '邀請學校班級前使用；檢查真實租戶設定，而非展示資料。' },
  readiness_ready: { en: 'No blocking issues', zh: '沒有阻擋問題' },
  readiness_not_ready: { en: 'Blocking setup needed', zh: '仍有必要設定' },
  readiness_pass: { en: 'Pass', zh: '通過' },
  readiness_warn: { en: 'Warn', zh: '提醒' },
  readiness_fail: { en: 'Fail', zh: '需修正' },
  readiness_counts: { en: 'Pilot counts', zh: '試用統計' },
  readiness_recent: { en: 'Recent sessions', zh: '近期練習' },
  readiness_review: { en: 'Review queue', zh: '待審核' },
  readiness_audit: { en: 'Audit events', zh: '稽核事件' },
  readiness_scenarios: { en: 'Scenarios', zh: '情境' },
  readiness_error: { en: 'Could not load readiness checklist.', zh: '無法載入試用準備檢查表。' },

  // Privacy requests
  privacy_title: { en: 'Student data requests.', zh: '學生資料請求。' },
  privacy_subtitle: { en: 'Track student export/delete requests. Fulfillment is audited and scoped to this institution.', zh: '追蹤學生資料匯出或刪除請求；處理過程會留下稽核紀錄，且只限本機構範圍。' },
  privacy_all_statuses: { en: 'All statuses', zh: '所有狀態' },
  privacy_request_count: { en: (n) => `${n} request(s)`, zh: (n) => `${n} 筆請求` },
  privacy_created: { en: 'Created', zh: '建立時間' },
  privacy_type: { en: 'Type', zh: '類型' },
  privacy_requester: { en: 'Requester', zh: '申請者' },
  privacy_message: { en: 'Message', zh: '訊息' },
  privacy_no_requests: { en: 'No data requests.', zh: '目前沒有資料請求。' },
  privacy_status_requested: { en: 'Requested', zh: '已申請' },
  privacy_status_in_review: { en: 'In review', zh: '審核中' },
  privacy_status_completed: { en: 'Completed', zh: '已完成' },
  privacy_status_rejected: { en: 'Rejected', zh: '已拒絕' },
  privacy_status_cancelled: { en: 'Cancelled', zh: '已取消' },
  privacy_type_export: { en: 'Export', zh: '匯出' },
  privacy_type_delete: { en: 'Delete', zh: '刪除' },
  privacy_action_review: { en: 'Review', zh: '審核' },
  privacy_action_download: { en: 'Download', zh: '下載' },
  privacy_action_fulfill_delete: { en: 'Fulfill delete', zh: '執行刪除' },
  privacy_action_reject: { en: 'Reject', zh: '拒絕' },
  privacy_action_cancel: { en: 'Cancel', zh: '取消' },
  privacy_delete_confirm: { en: (name) => `Delete ClinComm practice records for ${name}? This keeps the account and audit logs but removes sessions and assignment completions.`, zh: (name) => `確定刪除 ${name} 的 ClinComm 練習紀錄？帳號與稽核紀錄會保留，但練習場次與作業完成紀錄會被移除。` },
  privacy_load_error: { en: 'Could not load data requests.', zh: '無法載入資料請求。' },
  privacy_update_error: { en: 'Could not update request.', zh: '無法更新請求狀態。' },
  privacy_fulfill_delete_error: { en: 'Could not fulfill delete request.', zh: '無法執行刪除請求。' },

  // Issue reports
  issues_title: { en: 'Issue reports.', zh: '問題回報。' },
  issues_subtitle: { en: 'Student reports from completed practice records. Use these during pilots to identify scenarios, AI replies, scoring, or translations that need revision.', zh: '學生從已完成練習紀錄送出的回報。試用期間可用來找出需要修正的情境、AI 回覆、評分或翻譯。' },
  issues_all_statuses: { en: 'All statuses', zh: '所有狀態' },
  issue_status_open: { en: 'Open', zh: '未處理' },
  issue_status_reviewed: { en: 'Reviewed', zh: '已查看' },
  issue_status_resolved: { en: 'Resolved', zh: '已處理' },
  issues_no_reports: { en: 'No issue reports.', zh: '目前沒有問題回報。' },
  issue_reporter: { en: 'Reporter', zh: '回報者' },
  issue_scenario: { en: 'Scenario', zh: '情境' },
  issue_category: { en: 'Type', zh: '類型' },
  issue_message: { en: 'Message', zh: '內容' },
  issue_admin_note: { en: 'Admin note', zh: '管理員備註' },
  issue_mark_reviewed: { en: 'Mark reviewed', zh: '標記已查看' },
  issue_mark_resolved: { en: 'Mark resolved', zh: '標記已處理' },
  issue_delete: { en: 'Delete', zh: '刪除' },
  issue_delete_confirm: { en: (name) => `Delete this issue report for ${name}?`, zh: (name) => `確定刪除 ${name} 的這筆問題回報？` },
  issue_cat_scenario: { en: 'Scenario content', zh: '情境內容' },
  issue_cat_case_sheet: { en: 'Case sheet', zh: '病歷表' },
  issue_cat_ai_reply: { en: 'Patient reply', zh: '病人回覆' },
  issue_cat_evaluation: { en: 'AI scoring', zh: 'AI 評分' },
  issue_cat_technical: { en: 'Technical issue', zh: '技術問題' },
  issue_cat_content: { en: 'Translation/text', zh: '翻譯或文字' },
  issue_cat_other: { en: 'Other', zh: '其他' },
  issues_load_error: { en: 'Could not load issue reports.', zh: '無法載入問題回報。' },
  issues_update_error: { en: 'Could not update issue report.', zh: '無法更新問題回報。' },
  issues_delete_error: { en: 'Could not delete issue report.', zh: '無法刪除問題回報。' },

  // Audit view
  audit_title: { en: 'Audit log.', zh: '稽核日誌。' },
  audit_subtitle: { en: 'Every sensitive read/write is recorded here, per institution.', zh: '每一筆敏感的讀取/寫入操作都記錄於此，依機構分類。' },
  all_actions: { en: 'All actions', zh: '所有操作' },
  th_when: { en: 'When', zh: '時間' },
  th_actor: { en: 'Actor', zh: '操作者' },
  th_action: { en: 'Action', zh: '操作' },
  th_target: { en: 'Target', zh: '目標' },
  th_ip: { en: 'IP', zh: 'IP' },
  no_audit_entries: { en: 'No matching audit entries.', zh: '沒有符合條件的稽核記錄。' },
  audit_actor_id: { en: 'Actor ID', zh: '操作者 ID' },
  audit_target_type: { en: 'Target type', zh: '目標類型' },
  audit_target_id: { en: 'Target ID', zh: '目標 ID' },
  audit_since: { en: 'Since', zh: '起始日期' },
  audit_until: { en: 'Until', zh: '結束日期' },
  audit_limit: { en: 'Limit', zh: '筆數上限' },
  audit_export_csv: { en: 'Export CSV', zh: '匯出 CSV' },
  audit_clear_filters: { en: 'Clear filters', zh: '清除篩選' },
  audit_metadata: { en: 'Metadata', zh: '附加資料' },
  audit_export_note: { en: 'CSV export is recorded in the audit log.', zh: 'CSV 匯出會被寫入稽核日誌。' },

  // LTI platform card
  client_label: { en: 'Client:', zh: '用戶端：' },
  remove_tooltip: { en: 'Remove', zh: '移除' },

  // Shared
  cancel: { en: 'Cancel', zh: '取消' },
  working: { en: 'Working…', zh: '處理中…' },
};
function makeT(locale) { return (key, ...args) => { const entry = STRINGS[key]; if (!entry) return key; const val = entry[locale] ?? entry.en; return typeof val === 'function' ? val(...args) : val; }; }

// ─────────── Responsive hook ───────────
function useBreakpoint() {
  const get = () => {
    if (typeof window === 'undefined') return { isDesktop: true };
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
// App shell
// ─────────────────────────────────────────────────────────────
export default function Admin() {
  const { user, logout } = useAuth();
  const [view, setView] = useState('overview');
  const [institution, setInstitution] = useState(null);
  const [locale, setLocale] = useState('zh');
  const t = useMemo(() => makeT(locale), [locale]);
  const bp = useBreakpoint();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  useEffect(() => { setSidebarOpen(bp.isDesktop); }, [bp.isDesktop]);

  useEffect(() => {
    api.get('/api/admin/institution').then((d) => setInstitution(d.institution)).catch(() => {});
  }, []);

  return (
    <div style={{ background: T.white, color: T.ink, minHeight: '100vh', fontFamily: FONT_STACK, WebkitFontSmoothing: 'antialiased' }}>
      <style>{`
        * { box-sizing: border-box; }
        button, input, textarea, select { font-family: inherit; }
        ::-webkit-scrollbar { width: 8px; height: 8px; }
        ::-webkit-scrollbar-thumb { background: rgba(0,0,0,0.15); border-radius: 4px; }
        .display { letter-spacing: -0.022em; font-weight: 600; line-height: 1.07; }
        .title { letter-spacing: -0.018em; font-weight: 600; }
        .subhead { letter-spacing: -0.015em; font-weight: 500; }
        .body { letter-spacing: -0.011em; font-weight: 400; }
        .caption { letter-spacing: -0.008em; }
        .num { font-feature-settings: "tnum"; letter-spacing: -0.022em; font-weight: 600; }
        .kicker { font-size: 10px; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; color: ${T.blue}; }
        @keyframes fadeUp { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
        @keyframes slideInLeft { from { transform: translateX(-100%); } to { transform: translateX(0); } }
        .fade-up { animation: fadeUp 0.35s cubic-bezier(0.16,1,0.3,1) both; }
        .card { background: ${T.white}; border-radius: 12px; box-shadow: ${T.cardShadow}; }
        .card-soft { background: ${T.gray}; border-radius: 12px; }
        .pill { border-radius: 980px; transition: all 150ms; cursor: pointer; }
        .pill-primary { background: ${T.blue}; color: #fff; border: none; }
        .pill-primary:hover { background: #0077ed; }
        .pill-outline { background: transparent; color: ${T.blueLink}; border: 1px solid ${T.blueLink}; }
        .pill-outline:hover { background: rgba(0,102,204,0.04); }
        .row-hover:hover { background: rgba(0,0,0,0.02); }
        .focus-ring:focus-visible { outline: 2px solid ${T.blue}; outline-offset: 2px; }
        .sidebar-hamburger { display: inline-flex; }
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
            <Menu size={18} color={T.ink} />
          </button>
        )}
        {sidebarOpen && !bp.isDesktop && (
          <div onClick={() => setSidebarOpen(false)}
            style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)',
                     zIndex: 80, animation: 'fadeIn 200ms ease-out' }} />
        )}
        {sidebarOpen && (
          <Sidebar view={view} setView={(v) => { setView(v); if (!bp.isDesktop) setSidebarOpen(false); }}
                   user={user} institution={institution} onClose={() => setSidebarOpen(false)}
                   isDesktop={bp.isDesktop} onLogout={logout} t={t} locale={locale} setLocale={setLocale} />
        )}
        <main style={{ flex: 1, minWidth: 0, height: '100vh', overflowY: 'auto' }}>
          {view === 'overview' ? <Overview institution={institution} t={t} locale={locale} />
            : view === 'users' ? <UsersView t={t} />
            : view === 'cohorts' ? <CohortsView t={t} />
            : view === 'lti' ? <LtiView t={t} />
            : view === 'llm' ? <LlmConfigView t={t} />
            : view === 'rag' ? <RagSourcesView t={t} />
            : view === 'privacy' ? <PrivacyRequestsView t={t} />
            : view === 'issues' ? <IssueReportsView t={t} />
            : view === 'audit' ? <AuditView t={t} />
            : null}
        </main>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Sidebar
// ─────────────────────────────────────────────────────────────
function Sidebar({ view, setView, user, institution, onClose, isDesktop, onLogout, t, locale, setLocale }) {
  const items = [
    { id: 'overview', icon: Home, label: t('nav_overview') },
    { id: 'users', icon: Users, label: t('nav_users') },
    { id: 'cohorts', icon: GraduationCap, label: t('nav_cohorts') },
    { id: 'lti', icon: Link2, label: t('nav_lti') },
    { id: 'llm', icon: Brain, label: t('nav_llm') },
    { id: 'rag', icon: BookOpen, label: t('nav_rag') },
    { id: 'privacy', icon: Shield, label: t('nav_privacy') },
    { id: 'issues', icon: AlertTriangle, label: t('nav_issue_reports') },
    { id: 'audit', icon: Activity, label: t('nav_audit') },
  ];
  const asDrawer = !isDesktop;
  const style = asDrawer
    ? { position: 'fixed', top: 0, left: 0, bottom: 0, width: 280, zIndex: 85,
        background: T.gray, display: 'flex', flexDirection: 'column',
        boxShadow: '0 8px 32px rgba(0,0,0,0.18)',
        animation: 'slideInLeft 220ms cubic-bezier(0.16,1,0.3,1) both' }
    : { width: 248, background: T.gray, borderRight: '1px solid rgba(0,0,0,0.06)',
        display: 'flex', flexDirection: 'column', flexShrink: 0 };

  return (
    <aside style={style}>
      <div style={{ padding: '18px 20px 14px', display: 'flex', alignItems: 'center', gap: 10 }}>
        <div style={{ width: 30, height: 30, borderRadius: 8, background: T.ink,
                      display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
          <div style={{ width: 14, height: 14, borderRadius: '50%', background: T.blue }} />
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="subhead" style={{ fontSize: 15, color: T.ink }}>ClinComm</div>
          <div className="caption" style={{ fontSize: 10, color: T.inkMuted, letterSpacing: '0.04em', textTransform: 'uppercase' }}>
            {t('admin_console')}
          </div>
        </div>
        {onClose && (
          <button onClick={onClose} className="focus-ring"
            aria-label="Collapse menu"
            style={{ width: 30, height: 30, borderRadius: 8, border: 'none',
                     background: 'transparent', cursor: 'pointer',
                     display: 'flex', alignItems: 'center', justifyContent: 'center',
                     color: T.inkMuted }}>
            <XIcon size={16} />
          </button>
        )}
      </div>

      {institution && (
        <div style={{ padding: '0 20px 14px' }}>
          <div className="caption" style={{ fontSize: 11, fontWeight: 600, color: T.ink }}>{institution.name}</div>
          <div className="caption" style={{ fontSize: 11, color: T.inkMuted }}>{institution.department || institution.shortCode}</div>
        </div>
      )}

      <nav style={{ padding: '4px 12px', flex: 1 }}>
        {items.map((item) => {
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

      <div style={{ padding: 16, borderTop: '1px solid rgba(0,0,0,0.06)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
          <div style={{ width: 32, height: 32, borderRadius: '50%', background: T.blue,
                        color: T.white, display: 'flex', alignItems: 'center', justifyContent: 'center',
                        fontSize: 12, fontWeight: 500 }}>
            {user?.displayName?.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase() || '?'}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="caption" style={{ fontSize: 12, fontWeight: 500, color: T.ink, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {user?.displayName}
            </div>
            <div className="caption" style={{ fontSize: 10, color: T.inkMuted }}>{user?.role}</div>
          </div>
        </div>
        <button onClick={() => setLocale(locale === 'en' ? 'zh' : 'en')} className="focus-ring"
          style={{ width: '100%', padding: '6px 10px', borderRadius: 8, border: 'none',
                   background: T.white, color: T.inkSoft, cursor: 'pointer', fontSize: 12,
                   display: 'inline-flex', alignItems: 'center', gap: 6, justifyContent: 'center',
                   boxShadow: T.cardShadow, marginBottom: 8 }}>
          <Languages size={12} />
          <span><strong style={{ color: T.ink }}>{locale === 'en' ? 'EN' : '中'}</strong>  ·  {locale === 'en' ? '中' : 'EN'}</span>
        </button>

        <button onClick={onLogout}
          style={{ width: '100%', padding: '8px 12px', borderRadius: 8, border: 'none',
                   background: T.white, color: T.inkSoft, cursor: 'pointer',
                   display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'center',
                   fontSize: 12, boxShadow: T.cardShadow }}>
          <LogOut size={12} /> {t('sign_out')}
        </button>
      </div>
    </aside>
  );
}

// ─────────────────────────────────────────────────────────────
// Overview page
// ─────────────────────────────────────────────────────────────
function Overview({ institution, t, locale }) {
  const [readiness, setReadiness] = useState(null);
  const [readinessError, setReadinessError] = useState(null);
  const [readinessLoading, setReadinessLoading] = useState(true);

  const loadReadiness = useCallback(async () => {
    setReadinessLoading(true);
    setReadinessError(null);
    try {
      const data = await api.get('/api/admin/readiness');
      setReadiness(data);
    } catch (e) {
      setReadinessError(e.message || t('readiness_error'));
    } finally {
      setReadinessLoading(false);
    }
  }, [t]);

  useEffect(() => { loadReadiness(); }, [loadReadiness]);

  if (!institution) return <LoadingState t={t} />;
  return (
    <div className="fade-up" style={{ padding: '40px 32px' }}>
      <div style={{ maxWidth: 1080, margin: '0 auto' }}>
        <div className="kicker" style={{ marginBottom: 8 }}>{t('admin_overview_kicker')}</div>
        <h1 className="display" style={{ fontSize: 36, margin: 0, color: T.ink }}>{institution.name}.</h1>
        <p className="body" style={{ fontSize: 15, color: T.inkMuted, marginTop: 6 }}>
          {institution.department} · {institution.country || '—'}
        </p>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12, marginTop: 28 }}>
          <Kpi label={t('kpi_users')} value={institution._count?.users ?? '—'} />
          <Kpi label={t('kpi_cohorts')} value={institution._count?.cohorts ?? '—'} />
          <Kpi label={t('kpi_lti_platforms')} value={institution._count?.ltiPlatforms ?? '—'} />
        </div>

        <ReadinessCard readiness={readiness} loading={readinessLoading} error={readinessError}
          onReload={loadReadiness} t={t} locale={locale} />

        <div style={{ marginTop: 32, padding: 24, background: T.gray, borderRadius: 12 }}>
          <div className="subhead" style={{ fontSize: 14, color: T.ink, marginBottom: 10 }}>{t('quick_actions')}</div>
          <ul style={{ margin: 0, paddingLeft: 20, color: T.inkSoft, fontSize: 14, lineHeight: 1.8 }}>
            <li>{t('qa_enroll')} → <strong>{t('qa_enroll_nav')}</strong> → {t('qa_enroll_action')}</li>
            <li>{t('qa_integrate')} → <strong>{t('qa_integrate_nav')}</strong> → {t('qa_integrate_action')}</li>
            <li>{t('qa_review')} → <strong>{t('qa_review_nav')}</strong></li>
          </ul>
        </div>
      </div>
    </div>
  );
}


const READINESS_ZH_LABELS = {
  'server-evaluation': '後端簽章評分',
  'ai-provider': '學校 AI 服務',
  'active-admin': '啟用中的管理員帳號',
  'educator-account': '教師帳號',
  'student-roster': '學生名冊',
  'cohort-setup': '班群設定',
  lti: 'LTI 平台',
  'scenario-catalog': '情境與評分規準目錄',
  'privacy-requests': '學生資料請求流程',
  retention: '資料保存政策',
  migrations: '資料庫遷移',
  'shared-rate-limit-store': '共享流量限制儲存',
  'node-env': '執行模式',
};

function firstNumber(text, fallback = 0) {
  const match = String(text || '').match(/\d+/);
  return match ? Number(match[0]) : fallback;
}

function aiReadinessDetailZh(detail) {
  const text = String(detail || '');
  const provider = text.match(/^(.+?) configured/)?.[1]?.trim();
  const model = text.match(/model\s+([^·繚]+)/)?.[1]?.trim();
  const budget = text.match(/(\$[\d,.]+\s*\/\s*\$[\d,.]+)/)?.[1]?.trim();
  const parts = [
    provider ? `${provider} 已設定` : 'AI 服務已設定',
    model ? `模型 ${model}` : null,
    budget ? `本月用量 ${budget}` : text.includes('no monthly cap') ? '未設定每月上限' : null,
  ].filter(Boolean);
  return `${parts.join(' · ')}。`;
}

function readinessDetailZh(check, readiness) {
  const detail = check.detail || '';
  const counts = readiness?.counts || {};
  switch (check.id) {
    case 'server-evaluation':
      return check.status === 'pass'
        ? '練習分數需要後端核發的評分權杖。'
        : '練習分數目前可在沒有後端評分權杖時被接受。';
    case 'ai-provider':
      return check.status === 'fail' ? '尚未設定學校 AI provider 或 API key。' : aiReadinessDetailZh(detail);
    case 'active-admin':
      return `${counts.admins ?? firstNumber(detail)} 個啟用中的管理員帳號。`;
    case 'educator-account':
      return `${counts.educators ?? firstNumber(detail)} 個啟用中的教師帳號。`;
    case 'student-roster':
      return `${counts.students ?? firstNumber(detail)} 個啟用中的學生帳號。`;
    case 'cohort-setup':
      return `${counts.cohorts ?? firstNumber(detail)} 個啟用中的班群。`;
    case 'lti':
      return `${counts.ltiPlatforms ?? firstNumber(detail)} 筆 LTI 平台註冊。`;
    case 'scenario-catalog': {
      const match = detail.match(/(\d+)\s+scenario.*catalog\s+([^·繚]+)\s*[·繚]\s*rubric\s+(.+?)\./);
      const scenarioCount = match?.[1] || counts.scenarios || firstNumber(detail);
      const catalog = match?.[2]?.trim();
      const rubric = match?.[3]?.trim();
      return catalog && rubric
        ? `${scenarioCount} 個情境 · 目錄 ${catalog} · 評分規準 ${rubric}。`
        : `${scenarioCount} 個情境已載入。`;
    }
    case 'privacy-requests':
      return firstNumber(detail) > 0
        ? `${firstNumber(detail)} 筆開啟中的匯出/刪除申請。`
        : '匯出/刪除申請流程已啟用。';
    case 'retention': {
      const sessions = detail.match(/Sessions:\s*(\d+)/)?.[1] || '?';
      const exportsDays = detail.match(/exports:\s*(\d+)/)?.[1] || '?';
      const dryRun = /default:\s*on/.test(detail) ? '開啟' : '關閉';
      return `練習紀錄：${sessions} 天 · 匯出檔：${exportsDays} 天 · 清除 dry-run 預設：${dryRun}。`;
    }
    case 'migrations':
      return detail.startsWith('Could not')
        ? '無法讀取 _prisma_migrations。'
        : `找到 ${firstNumber(detail)} 筆 migration 紀錄。`;
    case 'shared-rate-limit-store': {
      if (detail.includes('in-process')) return '目前只使用單一服務內的流量限制。';
      const kind = detail.match(/Using\s+(.+?)\s+shared store/)?.[1] || 'Redis';
      const error = detail.match(/unhealthy:\s*(.+)$/)?.[1];
      return error ? `使用 ${kind} 共享儲存 · 連線異常：${error}` : `使用 ${kind} 共享儲存 · 連線正常。`;
    }
    case 'node-env':
      return detail.replace('NODE_ENV=', 'NODE_ENV=');
    default:
      return detail;
  }
}

function readinessActionZh(check) {
  const action = check.action || '';
  switch (check.id) {
    case 'server-evaluation':
      return '正式試用前請設定 EVALUATION_REQUIRE_SIGNED=true。';
    case 'ai-provider':
      return check.status === 'warn' ? '學生開始前請提高或重設每月預算。' : '請到 AI Provider 設定學校 API key。';
    case 'active-admin':
      return '請至少建立一個機構管理員帳號。';
    case 'educator-account':
      return '匯入學生前，先建立授課教師帳號。';
    case 'student-roster':
      return '上線前先匯入一小批試用學生名冊。';
    case 'cohort-setup':
      return '請至少建立一個班群並指派學生。';
    case 'lti':
      return '如果試用會從 Canvas/Moodle/Blackboard 啟動，請先註冊 LMS。';
    case 'scenario-catalog':
      return '指派練習前，請先建立正式情境目錄。';
    case 'privacy-requests':
      return '試用檢查點前請處理開啟中的資料請求。';
    case 'retention':
      return '試用設定期間建議預設使用 dry-run。';
    case 'migrations':
      return '邀請班群前請執行 prisma migrate deploy。';
    case 'shared-rate-limit-store':
      return action.startsWith('Fix Redis')
        ? '多實例試用前請修正 Redis 連線。'
        : '設定 REDIS_URL，可在多實例或高流量試用時共用流量限制。';
    case 'node-env':
      return '面向學校的試用環境請使用 NODE_ENV=production。';
    default:
      return action;
  }
}

function localizeReadinessCheck(check, readiness, locale) {
  if (locale !== 'zh') return check;
  return {
    ...check,
    label: READINESS_ZH_LABELS[check.id] || check.label,
    detail: readinessDetailZh(check, readiness),
    action: check.action ? readinessActionZh(check) : undefined,
  };
}

function ReadinessCard({ readiness, loading, error, onReload, t, locale }) {
  const summary = readiness?.summary;
  const counts = readiness?.counts || {};
  const blocking = summary?.fail > 0;
  const checks = (readiness?.checks || []).map((c) => localizeReadinessCheck(c, readiness, locale));
  const topIssues = checks.filter(c => c.status === 'fail' || c.status === 'warn').slice(0, 4);

  return (
    <div className="card" style={{ marginTop: 28, padding: 24 }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16, marginBottom: 18 }}>
        <div>
          <div className="subhead" style={{ fontSize: 16, color: T.ink, marginBottom: 4, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Activity size={16} color={blocking ? T.red : T.green} />
            {t('readiness_title')}
          </div>
          <div className="body" style={{ fontSize: 13, color: T.inkMuted, lineHeight: 1.45 }}>
            {t('readiness_subtitle')}
          </div>
        </div>
        <button onClick={onReload} disabled={loading}
          style={{ padding: '7px 12px', borderRadius: 980, border: 'none', background: T.gray,
                   color: T.inkSoft, fontSize: 12, cursor: loading ? 'wait' : 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <RefreshCw size={12} /> {t('reload')}
        </button>
      </div>

      {loading ? (
        <div style={{ padding: 20, color: T.inkMuted, fontSize: 13 }}>{t('loading')}</div>
      ) : error ? (
        <ErrorBar message={error || t('readiness_error')} />
      ) : (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10, marginBottom: 18 }}>
            <ReadinessStat label={blocking ? t('readiness_not_ready') : t('readiness_ready')} value={`${summary?.pass ?? 0}/${checks.length}`} tone={blocking ? 'fail' : 'pass'} />
            <ReadinessStat label={t('readiness_warn')} value={summary?.warn ?? 0} tone={(summary?.warn ?? 0) > 0 ? 'warn' : 'pass'} />
            <ReadinessStat label={t('readiness_recent')} value={counts.recentSessions ?? 0} tone="neutral" />
            <ReadinessStat label={t('readiness_review')} value={`${counts.flaggedReview ?? 0} / ${counts.pendingReview ?? 0}`} tone={(counts.flaggedReview ?? 0) > 0 ? 'warn' : 'neutral'} />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1.1fr 1fr', gap: 14 }}>
            <div style={{ background: T.gray, borderRadius: 10, padding: 14 }}>
              <div className="caption" style={{ fontSize: 10, color: T.inkMuted, textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: 8 }}>
                {t('readiness_counts')}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, fontSize: 12, color: T.inkSoft }}>
                <MiniCount label={t('role_student')} value={counts.students} />
                <MiniCount label={t('role_educator')} value={counts.educators} />
                <MiniCount label={t('role_admin')} value={counts.admins} />
                <MiniCount label={t('kpi_cohorts')} value={counts.cohorts} />
                <MiniCount label={t('kpi_lti_platforms')} value={counts.ltiPlatforms} />
                <MiniCount label={t('readiness_audit')} value={counts.recentAudits} />
                <MiniCount label={t('nav_privacy')} value={counts.openDataRequests} />
                <MiniCount label={t('readiness_scenarios')} value={counts.scenarios} />
              </div>
            </div>

            <div style={{ background: T.gray, borderRadius: 10, padding: 14 }}>
              <div className="caption" style={{ fontSize: 10, color: T.inkMuted, textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: 8 }}>
                {topIssues.length ? t('readiness_warn') : t('readiness_pass')}
              </div>
              {topIssues.length === 0 ? (
                <div style={{ color: T.green, fontSize: 13, lineHeight: 1.5 }}>✓ {t('readiness_ready')}</div>
              ) : topIssues.map((c) => (
                <div key={c.id} style={{ marginBottom: 10 }}>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginBottom: 2 }}>
                    <StatusDot status={c.status} />
                    <strong style={{ fontSize: 12, color: T.ink }}>{c.label}</strong>
                  </div>
                  <div style={{ fontSize: 11.5, color: T.inkMuted, lineHeight: 1.4 }}>{c.action || c.detail}</div>
                </div>
              ))}
            </div>
          </div>

          <details style={{ marginTop: 14 }}>
            <summary style={{ cursor: 'pointer', color: T.blueLink, fontSize: 12 }}>{t('view_config')}</summary>
            <div style={{ marginTop: 10, display: 'grid', gap: 8 }}>
              {checks.map((c) => (
                <div key={c.id} style={{ display: 'grid', gridTemplateColumns: '120px 1fr', gap: 10,
                                         padding: 10, background: T.gray, borderRadius: 8 }}>
                  <div><ReadinessBadge status={c.status} t={t} /></div>
                  <div>
                    <div style={{ fontSize: 12, color: T.ink, fontWeight: 600 }}>{c.label}</div>
                    <div style={{ fontSize: 11.5, color: T.inkMuted, lineHeight: 1.4 }}>{c.detail}</div>
                    {c.action && <div style={{ fontSize: 11.5, color: c.status === 'fail' ? T.red : T.amber, marginTop: 2 }}>{c.action}</div>}
                  </div>
                </div>
              ))}
            </div>
          </details>
        </>
      )}
    </div>
  );
}

function ReadinessStat({ label, value, tone }) {
  const color = tone === 'fail' ? T.red : tone === 'warn' ? T.amber : tone === 'pass' ? T.green : T.ink;
  const bg = tone === 'fail' ? T.redTint : tone === 'warn' ? T.amberTint : tone === 'pass' ? T.greenTint : T.gray;
  return (
    <div style={{ background: bg, borderRadius: 10, padding: 14 }}>
      <div className="caption" style={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: '0.04em', color: T.inkMuted, marginBottom: 4 }}>{label}</div>
      <div className="num" style={{ fontSize: 24, color, lineHeight: 1 }}>{value}</div>
    </div>
  );
}
function MiniCount({ label, value }) {
  return <div><strong style={{ color: T.ink }}>{value ?? 0}</strong><br /><span style={{ color: T.inkMuted }}>{label}</span></div>;
}
function StatusDot({ status }) {
  const color = status === 'fail' ? T.red : status === 'warn' ? T.amber : T.green;
  return <span style={{ width: 8, height: 8, borderRadius: '50%', background: color, display: 'inline-block', flexShrink: 0 }} />;
}
function ReadinessBadge({ status, t }) {
  const color = status === 'fail' ? T.red : status === 'warn' ? T.amber : T.green;
  const bg = status === 'fail' ? T.redTint : status === 'warn' ? T.amberTint : T.greenTint;
  const label = status === 'fail' ? t('readiness_fail') : status === 'warn' ? t('readiness_warn') : t('readiness_pass');
  return <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '3px 8px', borderRadius: 999, background: bg, color, fontSize: 10, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}><StatusDot status={status} />{label}</span>;
}

function Kpi({ label, value }) {
  return (
    <div className="card-soft" style={{ padding: 20 }}>
      <div className="caption" style={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: '0.04em', color: T.inkMuted, marginBottom: 6 }}>
        {label}
      </div>
      <div className="num" style={{ fontSize: 30, color: T.ink, lineHeight: 1 }}>{value}</div>
    </div>
  );
}

function LoadingState({ t }) {
  return (
    <div style={{ padding: 60, textAlign: 'center', color: T.inkMuted, fontSize: 13 }}>{t ? t('loading') : 'Loading…'}</div>
  );
}

// ─────────────────────────────────────────────────────────────
// Privacy data requests — export/delete workflow
// ─────────────────────────────────────────────────────────────
function PrivacyRequestsView({ t }) {
  const [requests, setRequests] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (statusFilter) params.set('status', statusFilter);
      const data = await api.get(`/api/privacy/requests?${params.toString()}`);
      setRequests(data.requests || []);
    } catch (e) {
      setError(e.message || t('privacy_load_error'));
    } finally {
      setLoading(false);
    }
  }, [statusFilter, t]);

  useEffect(() => { load(); }, [load]);

  const updateStatus = async (id, status) => {
    setBusyId(id);
    try {
      await api.patch(`/api/privacy/requests/${id}/status`, { status });
      await load();
    } catch (e) {
      setError(e.message || t('privacy_update_error'));
    } finally {
      setBusyId('');
    }
  };

  const fulfillDelete = async (request) => {
    const ok = window.confirm(t('privacy_delete_confirm', request.targetUser?.displayName || request.targetUser?.email || request.id));
    if (!ok) return;
    setBusyId(request.id);
    try {
      await api.post(`/api/privacy/requests/${request.id}/fulfill-delete`, { confirm: 'DELETE_PRACTICE_DATA' });
      await load();
    } catch (e) {
      setError(e.message || t('privacy_fulfill_delete_error'));
    } finally {
      setBusyId('');
    }
  };

  return (
    <div className="fade-up" style={{ padding: '32px 32px 48px' }}>
      <div style={{ maxWidth: 1280, margin: '0 auto' }}>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, marginBottom: 20, flexWrap: 'wrap' }}>
          <div>
            <div className="kicker" style={{ marginBottom: 8 }}>{t('nav_privacy')}</div>
            <h1 className="display" style={{ fontSize: 32, margin: 0 }}>{t('privacy_title')}</h1>
            <p className="body" style={{ fontSize: 14, color: T.inkMuted, marginTop: 8, maxWidth: 680 }}>
              {t('privacy_subtitle')}
            </p>
          </div>
          <button onClick={load} disabled={loading} className="pill pill-outline" style={{ padding: '8px 14px', fontSize: 13, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <RefreshCw size={13} /> {t('reload')}
          </button>
        </div>

        <div style={{ display: 'flex', gap: 10, marginBottom: 14, flexWrap: 'wrap' }}>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}
            style={{ padding: '9px 14px', background: T.gray, border: 'none', borderRadius: 10, fontSize: 13, color: T.ink }}>
            <option value="">{t('privacy_all_statuses')}</option>
            <option value="REQUESTED">{t('privacy_status_requested')}</option>
            <option value="IN_REVIEW">{t('privacy_status_in_review')}</option>
            <option value="COMPLETED">{t('privacy_status_completed')}</option>
            <option value="REJECTED">{t('privacy_status_rejected')}</option>
            <option value="CANCELLED">{t('privacy_status_cancelled')}</option>
          </select>
          <div style={{ alignSelf: 'center', fontSize: 12, color: T.inkMuted }}>
            {t('privacy_request_count', requests.length)}
          </div>
        </div>

        {error && <ErrorBar message={error} />}

        <div className="card" style={{ padding: 0, overflow: 'hidden', marginTop: 12 }}>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 900 }}>
              <thead>
                <tr style={{ background: T.gray }}>
                  <Th>{t('privacy_created')}</Th><Th>{t('privacy_type')}</Th><Th>{t('th_status')}</Th><Th>{t('role_student')}</Th><Th>{t('privacy_requester')}</Th><Th>{t('privacy_message')}</Th><Th>{t('user_actions')}</Th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={7} style={{ padding: 40, textAlign: 'center', color: T.inkMuted, fontSize: 13 }}>{t('loading')}</td></tr>
                ) : requests.length === 0 ? (
                  <tr><td colSpan={7} style={{ padding: 40, textAlign: 'center', color: T.inkMuted, fontSize: 13 }}>{t('privacy_no_requests')}</td></tr>
                ) : requests.map((r) => (
                  <tr key={r.id} className="row-hover" style={{ borderTop: '1px solid rgba(0,0,0,0.05)' }}>
                    <Td color={T.inkMuted}>{r.createdAt ? new Date(r.createdAt).toLocaleString() : '—'}</Td>
                    <Td><PrivacyTypeBadge type={r.type} t={t} /></Td>
                    <Td><PrivacyStatusBadge status={r.status} t={t} /></Td>
                    <Td><strong>{r.targetUser?.displayName || '—'}</strong><br /><span style={{ color: T.inkMuted }}>{r.targetUser?.email}</span></Td>
                    <Td>{r.requester?.displayName || '—'}<br /><span style={{ color: T.inkMuted }}>{privacyRoleLabel(r.requester?.role, t)}</span></Td>
                    <Td color={T.inkMuted}>{r.message || r.adminNote || '—'}</Td>
                    <Td>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {r.status === 'REQUESTED' && <MiniAction disabled={busyId === r.id} onClick={() => updateStatus(r.id, 'IN_REVIEW')}>{t('privacy_action_review')}</MiniAction>}
                        {r.type === 'EXPORT' && <MiniAction disabled={busyId === r.id} onClick={() => api.download(`/api/privacy/requests/${r.id}/export.json`, `clincomm-data-${r.targetUser?.id || r.id}.json`)}>{t('privacy_action_download')}</MiniAction>}
                        {r.type === 'DELETE' && r.status !== 'COMPLETED' && <MiniAction danger disabled={busyId === r.id} onClick={() => fulfillDelete(r)}>{t('privacy_action_fulfill_delete')}</MiniAction>}
                        {r.status !== 'COMPLETED' && <MiniAction disabled={busyId === r.id} onClick={() => updateStatus(r.id, 'REJECTED')}>{t('privacy_action_reject')}</MiniAction>}
                        {r.status !== 'COMPLETED' && <MiniAction disabled={busyId === r.id} onClick={() => updateStatus(r.id, 'CANCELLED')}>{t('privacy_action_cancel')}</MiniAction>}
                      </div>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

function privacyRoleLabel(role, t) {
  if (role === 'ADMIN') return t('role_admin');
  if (role === 'EDUCATOR') return t('role_educator');
  if (role === 'STUDENT') return t('role_student');
  return role || '—';
}

function privacyStatusLabel(status, t) {
  if (status === 'REQUESTED') return t('privacy_status_requested');
  if (status === 'IN_REVIEW') return t('privacy_status_in_review');
  if (status === 'COMPLETED') return t('privacy_status_completed');
  if (status === 'REJECTED') return t('privacy_status_rejected');
  if (status === 'CANCELLED') return t('privacy_status_cancelled');
  return status;
}

function PrivacyTypeBadge({ type, t }) {
  const isDelete = type === 'DELETE';
  const label = isDelete ? t('privacy_type_delete') : t('privacy_type_export');
  return <span style={{ padding: '3px 8px', borderRadius: 999, background: isDelete ? T.redTint : T.blueTint, color: isDelete ? T.red : T.blue, fontSize: 10, fontWeight: 700 }}>{label}</span>;
}
function PrivacyStatusBadge({ status, t }) {
  const tone = status === 'COMPLETED' ? 'pass' : status === 'REQUESTED' || status === 'IN_REVIEW' ? 'warn' : 'neutral';
  const color = tone === 'pass' ? T.green : tone === 'warn' ? T.amber : T.inkMuted;
  const bg = tone === 'pass' ? T.greenTint : tone === 'warn' ? T.amberTint : T.gray;
  return <span style={{ padding: '3px 8px', borderRadius: 999, background: bg, color, fontSize: 10, fontWeight: 700 }}>{privacyStatusLabel(status, t)}</span>;
}
function MiniAction({ children, onClick, disabled, danger }) {
  return <button onClick={onClick} disabled={disabled} style={{ padding: '5px 9px', borderRadius: 999, border: 'none', background: danger ? T.redTint : T.gray, color: danger ? T.red : T.blueLink, fontSize: 11, fontWeight: 600, cursor: disabled ? 'wait' : 'pointer' }}>{children}</button>;
}

function ragStatusLabel(status, t) {
  if (status === 'DRAFT') return t('rag_status_draft');
  if (status === 'IN_REVIEW') return t('rag_status_in_review');
  if (status === 'APPROVED') return t('rag_status_approved');
  if (status === 'DEPRECATED') return t('rag_status_deprecated');
  return status;
}
function RagStatusBadge({ status, t }) {
  const tone = status === 'APPROVED' ? 'pass' : status === 'DEPRECATED' ? 'neutral' : 'warn';
  const color = tone === 'pass' ? T.green : tone === 'warn' ? T.amber : T.inkMuted;
  const bg = tone === 'pass' ? T.greenTint : tone === 'warn' ? T.amberTint : T.gray;
  return <span style={{ padding: '3px 8px', borderRadius: 999, background: bg, color, fontSize: 10, fontWeight: 700 }}>{ragStatusLabel(status, t)}</span>;
}

const RAG_SPECIALTY_OPTIONS = [
  ['psychiatry', '精神科 / Psychiatry'],
  ['emergency', '急診醫學 / Emergency'],
  ['internal', '內科 / Internal Medicine'],
  ['surgery', '外科 / Surgery'],
  ['obgyn', '婦產科 / OB-GYN'],
  ['pediatrics', '兒科 / Pediatrics'],
  ['family', '家庭醫學 / Family Medicine'],
  ['neurology', '神經科 / Neurology'],
  ['palliative', '安寧緩和 / Palliative Care'],
  ['critical', '重症醫學 / Critical Care'],
];

const RAG_CATEGORY_OPTIONS = {
  psychiatry: [
    ['general', '一般精神科 / General'],
    ['depression', '憂鬱 / Depression'],
    ['anxiety', '焦慮 / Anxiety'],
    ['psychosis', '思覺失調 / Psychosis'],
    ['substance', '物質使用 / Substance Use'],
    ['bipolar', '躁鬱 / Bipolar'],
    ['ptsd', '創傷 / PTSD'],
    ['eating', '飲食疾患 / Eating'],
    ['personality', '人格疾患 / Personality'],
    ['crisis', '危機與自殺風險 / Crisis'],
    ['perinatal', '周產期 / Perinatal'],
    ['geriatric', '老年精神 / Geriatric'],
    ['behavioral', '行為成癮 / Behavioral Addiction'],
  ],
  emergency: [
    ['general', '一般急診 / General'],
    ['cardiac', '胸痛心臟 / Cardiac'],
    ['trauma', '創傷 / Trauma'],
    ['bad_news', '壞消息告知 / Bad News'],
    ['intox_er', '酒精或藥物中毒 / Intoxication'],
    ['stroke', '中風 / Stroke'],
    ['respiratory', '呼吸 / Respiratory'],
    ['overdose', '過量用藥 / Overdose'],
    ['assault', '性侵照護 / Assault Care'],
    ['pain', '疼痛 / Pain'],
    ['obstetric_er', '產科急症 / Obstetric ER'],
    ['geriatric_er', '老年急症 / Geriatric ER'],
    ['sepsis', '敗血症 / Sepsis'],
  ],
  internal: [
    ['general', '一般內科 / General'],
    ['chronic_mgmt', '慢性病管理 / Chronic Management'],
    ['respiratory', '呼吸 / Respiratory'],
    ['med_safety', '用藥安全 / Medication Safety'],
    ['renal', '腎臟 / Renal'],
    ['liver', '肝膽 / Liver'],
    ['infectious', '感染 / Infectious'],
    ['diagnostic', '診斷溝通 / Diagnostic'],
    ['sensitive', '敏感議題 / Sensitive'],
  ],
  surgery: [
    ['general', '一般外科 / General'],
    ['consent', '知情同意 / Consent'],
    ['bad_news', '壞消息告知 / Bad News'],
    ['preop', '術前 / Pre-op'],
    ['postop', '術後 / Post-op'],
    ['acute_abdomen', '急腹症 / Acute Abdomen'],
    ['vascular', '血管 / Vascular'],
    ['surg_trauma', '外科創傷 / Surgical Trauma'],
    ['discharge', '出院 / Discharge'],
  ],
  obgyn: [
    ['general', '一般婦產科 / General'],
    ['prenatal', '產前 / Prenatal'],
    ['labor', '生產 / Labor'],
    ['postpartum', '產後 / Postpartum'],
    ['preg_loss', '流產與失落 / Pregnancy Loss'],
    ['fertility', '生育 / Fertility'],
    ['contraception', '避孕 / Contraception'],
    ['gynecology', '婦科 / Gynecology'],
    ['menopause', '更年期 / Menopause'],
  ],
  pediatrics: [
    ['general', '一般兒科 / General'],
    ['peds_counsel', '兒科衛教 / Counseling'],
    ['peds_acute', '兒科急症 / Acute'],
    ['neonatal', '新生兒 / Neonatal'],
    ['development', '發展 / Development'],
    ['adolescent', '青少年 / Adolescent'],
    ['peds_chronic', '兒科慢性病 / Chronic'],
    ['peds_safety', '兒童安全 / Safety'],
  ],
  family: [
    ['general', '一般家醫 / General'],
    ['preventive', '預防醫學 / Preventive'],
    ['chronic_mgmt', '慢性病管理 / Chronic Management'],
    ['care_access', '照護可近性 / Care Access'],
    ['caregiver', '照顧者 / Caregiver'],
    ['sensitive', '敏感議題 / Sensitive'],
  ],
  neurology: [
    ['general', '一般神經科 / General'],
    ['stroke', '中風 / Stroke'],
    ['seizure', '癲癇 / Seizure'],
    ['headache', '頭痛 / Headache'],
    ['movement', '動作障礙 / Movement'],
    ['cognitive', '認知 / Cognitive'],
    ['neuro_rehab', '神經復健 / Neuro Rehab'],
    ['neuromuscular', '神經肌肉 / Neuromuscular'],
  ],
  palliative: [
    ['general', '一般安寧 / General'],
    ['family_mtg', '家庭會議 / Family Meeting'],
    ['hospice', '安寧 / Hospice'],
    ['prognosis', '預後 / Prognosis'],
    ['advance_care', '預立照護 / Advance Care'],
    ['symptom_pall', '症狀緩和 / Symptom Care'],
    ['spiritual', '靈性照護 / Spiritual'],
    ['peds_pall', '兒科安寧 / Pediatric Palliative'],
  ],
  critical: [
    ['general', '一般重症 / General'],
    ['ventilator', '呼吸器 / Ventilator'],
    ['icu_delirium', 'ICU 譫妄 / ICU Delirium'],
    ['neurocritical', '神經重症 / Neurocritical'],
    ['organ_support', '器官支持 / Organ Support'],
    ['icu_recovery', 'ICU 復原 / ICU Recovery'],
    ['family_mtg', '家庭會議 / Family Meeting'],
  ],
};

function ragCategoryOptionsFor(specialty) {
  return RAG_CATEGORY_OPTIONS[specialty] || [['general', '一般 / General']];
}

function deriveRagTitle(fileName) {
  return String(fileName || '')
    .replace(/\.pdf$/i, '')
    .replace(/\.pdf-/gi, '-')
    .trim() || 'Uploaded PDF';
}

function formatFileSize(bytes) {
  if (!Number.isFinite(bytes)) return '-';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function RagSourcesView({ t }) {
  const [sources, setSources] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busyId, setBusyId] = useState('');
  const [showUpload, setShowUpload] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ limit: '200' });
      if (statusFilter) params.set('status', statusFilter);
      const data = await api.get(`/api/admin/rag/sources?${params.toString()}`);
      setSources(data.sources || []);
    } catch (e) {
      setError(e.message || t('rag_loaded_error'));
    } finally {
      setLoading(false);
    }
  }, [statusFilter, t]);

  useEffect(() => { load(); }, [load]);

  const updateSource = async (source, action) => {
    setBusyId(source.id);
    setError('');
    setMessage('');
    try {
      await api.post(`/api/admin/rag/sources/${source.id}/${action}`, {});
      await load();
    } catch (e) {
      setError(e.message || t('rag_loaded_error'));
    } finally {
      setBusyId('');
    }
  };

  const deleteSource = async (source) => {
    if (!window.confirm(t('rag_delete_confirm', source.title))) return;
    setBusyId(source.id);
    setError('');
    setMessage('');
    try {
      await api.delete(`/api/admin/rag/sources/${source.id}`);
      await load();
    } catch (e) {
      setError(e.message || t('rag_loaded_error'));
    } finally {
      setBusyId('');
    }
  };

  return (
    <div className="fade-up" style={{ padding: '32px 32px 48px' }}>
      <div style={{ maxWidth: 1280, margin: '0 auto' }}>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, marginBottom: 20, flexWrap: 'wrap' }}>
          <div>
            <div className="kicker" style={{ marginBottom: 8 }}>{t('nav_rag')}</div>
            <h1 className="display" style={{ fontSize: 32, margin: 0 }}>{t('rag_title')}</h1>
            <p className="body" style={{ fontSize: 14, color: T.inkMuted, marginTop: 8, maxWidth: 760 }}>
              {t('rag_subtitle')}
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button onClick={load} disabled={loading} className="pill pill-outline" style={{ padding: '8px 14px', fontSize: 13, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <RefreshCw size={13} /> {t('reload')}
            </button>
            <button onClick={() => setShowUpload(true)} className="pill pill-primary" style={{ padding: '8px 16px', fontSize: 13, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Upload size={13} /> {t('rag_upload_pdf')}
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10, marginBottom: 14, flexWrap: 'wrap' }}>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}
            style={{ padding: '9px 14px', background: T.gray, border: 'none', borderRadius: 10, fontSize: 13, color: T.ink }}>
            <option value="">{t('rag_status_all')}</option>
            <option value="DRAFT">{t('rag_status_draft')}</option>
            <option value="IN_REVIEW">{t('rag_status_in_review')}</option>
            <option value="APPROVED">{t('rag_status_approved')}</option>
            <option value="DEPRECATED">{t('rag_status_deprecated')}</option>
          </select>
          <div style={{ alignSelf: 'center', fontSize: 12, color: T.inkMuted }}>
            {sources.length} {t('nav_rag')}
          </div>
        </div>

        {message && <div style={{ background: T.greenTint, color: T.green, padding: '10px 14px', borderRadius: 8, fontSize: 13, marginBottom: 10 }}>{message}</div>}
        {error && <ErrorBar message={error} />}

        <div className="card" style={{ padding: 0, overflow: 'hidden', marginTop: 12 }}>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 980 }}>
              <thead>
                <tr style={{ background: T.gray }}>
                  <Th>{t('rag_source')}</Th><Th>{t('th_status')}</Th><Th>{t('rag_specialty')}</Th><Th>{t('rag_category')}</Th><Th>{t('rag_chunks')}</Th><Th>{t('privacy_created')}</Th><Th>{t('user_actions')}</Th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={7} style={{ padding: 40, textAlign: 'center', color: T.inkMuted, fontSize: 13 }}>{t('loading')}</td></tr>
                ) : sources.length === 0 ? (
                  <tr><td colSpan={7} style={{ padding: 40, textAlign: 'center', color: T.inkMuted, fontSize: 13 }}>{t('rag_no_sources')}</td></tr>
                ) : sources.map((source) => (
                  <tr key={source.id} className="row-hover" style={{ borderTop: '1px solid rgba(0,0,0,0.05)', verticalAlign: 'top' }}>
                    <Td><strong>{source.title}</strong><br /><span style={{ color: T.inkMuted }}>{source.sourceType || 'pdf'}{source.authors ? ` · ${source.authors}` : ''}</span></Td>
                    <Td><RagStatusBadge status={source.status} t={t} /></Td>
                    <Td color={T.inkMuted}>{source.specialty || 'general'}</Td>
                    <Td color={T.inkMuted}>{source.category || 'general'}</Td>
                    <Td>{source._count?.chunks ?? 0}</Td>
                    <Td color={T.inkMuted}>{source.createdAt ? new Date(source.createdAt).toLocaleDateString() : '-'}</Td>
                    <Td>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {source.status !== 'APPROVED' && <MiniAction disabled={busyId === source.id} onClick={() => updateSource(source, 'approve')}>{t('rag_approve')}</MiniAction>}
                        {source.status !== 'DEPRECATED' && <MiniAction disabled={busyId === source.id} onClick={() => updateSource(source, 'deprecate')}>{t('rag_deprecate')}</MiniAction>}
                        {['DRAFT', 'DEPRECATED'].includes(source.status) && <MiniAction danger disabled={busyId === source.id} onClick={() => deleteSource(source)}>{t('delete_user')}</MiniAction>}
                      </div>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
      {showUpload && <RagUploadModal t={t} onClose={() => setShowUpload(false)} onUploaded={(count) => { setShowUpload(false); setMessage(t('rag_uploaded', count)); load(); }} />}
    </div>
  );
}

async function uploadRagPdf(fileRow, form) {
  const file = fileRow.file;
  const params = new URLSearchParams({
    filename: file.name,
    title: fileRow.title.trim() || deriveRagTitle(file.name),
    specialty: form.specialty.trim() || 'psychiatry',
    category: form.category.trim() || 'general',
    tags: form.tags.trim() || 'psychiatry,pdf',
    approve: form.approve ? 'true' : 'false',
    maxChunks: '500',
  });
  const url = `${api.baseUrl()}/api/admin/rag/sources/pdf?${params.toString()}`;
  const run = () => fetch(url, {
    method: 'POST',
    credentials: 'include',
    headers: { ...api.authHeader(), 'Content-Type': 'application/pdf' },
    body: file,
  });
  let res = await run();
  if (res.status === 401) {
    await api.refreshAuth();
    res = await run();
  }
  const text = await res.text();
  let data = {};
  if (text) {
    try { data = JSON.parse(text); } catch { data = { text }; }
  }
  if (!res.ok) {
    throw new Error(data?.error?.message || `POST /api/admin/rag/sources/pdf failed: ${res.status}`);
  }
  return data;
}

function RagUploadModal({ t, onClose, onUploaded }) {
  const [fileRows, setFileRows] = useState([]);
  const [form, setForm] = useState({ specialty: 'psychiatry', category: 'general', tags: 'psychiatry,pdf', approve: true });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const categoryOptions = ragCategoryOptionsFor(form.specialty);

  const setSpecialty = (specialty) => {
    const nextCategories = ragCategoryOptionsFor(specialty);
    const categoryStillValid = nextCategories.some(([value]) => value === form.category);
    setForm({
      ...form,
      specialty,
      category: categoryStillValid ? form.category : nextCategories[0]?.[0] || 'general',
    });
  };

  const chooseFiles = (selectedFiles) => {
    const rows = Array.from(selectedFiles || []).map((file) => ({
      id: `${file.name}-${file.size}-${file.lastModified}`,
      file,
      title: deriveRagTitle(file.name),
    }));
    setFileRows(rows);
    setError('');
  };

  const updateFileTitle = (id, title) => {
    setFileRows((rows) => rows.map((row) => row.id === id ? { ...row, title } : row));
  };

  const submit = async () => {
    if (fileRows.length === 0) {
      setError(t('rag_files'));
      return;
    }
    if (fileRows.some((row) => !row.file.name.toLowerCase().endsWith('.pdf'))) {
      setError(t('rag_invalid_pdf'));
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      for (const row of fileRows) {
        await uploadRagPdf(row, form);
      }
      onUploaded(fileRows.length);
    } catch (e) {
      setError(e.message || t('rag_upload_error'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal title={t('rag_upload_title')} onClose={onClose} wide>
      <InfoCallout>{t('rag_upload_hint')}</InfoCallout>
      <div style={{ marginBottom: 14 }}>
        <div style={{ fontSize: 11, color: T.inkMuted, fontWeight: 500, marginBottom: 6 }}>{t('rag_files')}</div>
        <input type="file" accept="application/pdf,.pdf" multiple onChange={(e) => chooseFiles(e.target.files)}
          style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: `1px solid ${T.grayDark}`, background: T.white, fontSize: 13 }} />
      </div>
      {fileRows.length > 0 && (
        <div style={{ marginBottom: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8, marginBottom: 8 }}>
            <div style={{ fontSize: 12, color: T.ink, fontWeight: 600 }}>{t('rag_selected_files')}</div>
            <div style={{ fontSize: 11, color: T.inkMuted }}>{t('rag_file_name_hint')}</div>
          </div>
          <div style={{ border: `1px solid ${T.grayDark}`, borderRadius: 10, overflow: 'hidden' }}>
            {fileRows.map((row, index) => {
              const invalid = !row.file.name.toLowerCase().endsWith('.pdf');
              return (
                <div key={row.id} style={{ padding: 12, borderTop: index ? `1px solid ${T.grayDark}` : 'none', background: invalid ? T.redTint : T.white }}>
                  <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 96px', gap: 10, alignItems: 'start' }}>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 10, color: T.inkMuted, fontWeight: 600, marginBottom: 4 }}>{t('rag_original_filename')}</div>
                      <div style={{ fontSize: 12, color: invalid ? T.red : T.inkSoft, overflowWrap: 'anywhere' }}>{row.file.name}</div>
                    </div>
                    <div style={{ textAlign: 'right', fontSize: 11, color: T.inkMuted }}>
                      <div style={{ fontWeight: 600, marginBottom: 4 }}>{t('rag_file_size')}</div>
                      {formatFileSize(row.file.size)}
                    </div>
                  </div>
                  <div style={{ marginTop: 10 }}>
                    <div style={{ fontSize: 10, color: T.inkMuted, fontWeight: 600, marginBottom: 4 }}>{t('rag_saved_title')}</div>
                    <input value={row.title} onChange={(e) => updateFileTitle(row.id, e.target.value)}
                      style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: `1px solid ${invalid ? T.red : T.grayDark}`, background: T.white, fontSize: 13, outline: 'none' }} />
                    {invalid && <div style={{ color: T.red, fontSize: 11, marginTop: 6 }}>{t('rag_invalid_pdf')}</div>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 10 }}>
        <SelectField label={t('rag_specialty')} value={form.specialty} onChange={setSpecialty} options={RAG_SPECIALTY_OPTIONS} />
        <SelectField label={t('rag_category')} value={form.category} onChange={(category) => setForm({ ...form, category })} options={categoryOptions} />
      </div>
      <TextField label={t('rag_tags')} value={form.tags} onChange={(tags) => setForm({ ...form, tags })} />
      <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: T.inkSoft, marginTop: 4 }}>
        <input type="checkbox" checked={form.approve} onChange={(e) => setForm({ ...form, approve: e.target.checked })} />
        {t('rag_auto_approve')}
      </label>
      {error && <ErrorBar message={error} />}
      <ModalActions onCancel={onClose} onSubmit={submit} submitting={submitting} disabled={fileRows.length === 0} submitLabel={t('import_btn')} t={t} />
    </Modal>
  );
}

function issueStatusLabel(status, t) {
  if (status === 'OPEN') return t('issue_status_open');
  if (status === 'REVIEWED') return t('issue_status_reviewed');
  if (status === 'RESOLVED') return t('issue_status_resolved');
  return status;
}
function issueCategoryLabel(category, t) {
  const key = `issue_cat_${category || 'other'}`;
  const value = t(key);
  return value === key ? (category || 'other') : value;
}
function IssueStatusBadge({ status, t }) {
  const tone = status === 'RESOLVED' ? 'pass' : status === 'REVIEWED' ? 'warn' : 'fail';
  const color = tone === 'pass' ? T.green : tone === 'warn' ? T.amber : T.red;
  const bg = tone === 'pass' ? T.greenTint : tone === 'warn' ? T.amberTint : T.redTint;
  return <span style={{ padding: '3px 8px', borderRadius: 999, background: bg, color, fontSize: 10, fontWeight: 700 }}>{issueStatusLabel(status, t)}</span>;
}

function IssueReportsView({ t }) {
  const [reports, setReports] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (statusFilter) params.set('status', statusFilter);
      const data = await api.get(`/api/admin/issue-reports?${params.toString()}`);
      setReports(data.reports || []);
    } catch (e) {
      setError(e.message || t('issues_load_error'));
    } finally {
      setLoading(false);
    }
  }, [statusFilter, t]);

  useEffect(() => { load(); }, [load]);

  const updateStatus = async (id, status) => {
    setBusyId(id);
    setError('');
    try {
      await api.patch(`/api/admin/issue-reports/${id}`, { status });
      await load();
    } catch (e) {
      setError(e.message || t('issues_update_error'));
    } finally {
      setBusyId('');
    }
  };

  const deleteReport = async (report) => {
    const label = report.reporter?.displayName || report.reporter?.email || report.id;
    if (!window.confirm(t('issue_delete_confirm', label))) return;
    setBusyId(report.id);
    setError('');
    try {
      await api.delete(`/api/admin/issue-reports/${report.id}`);
      await load();
    } catch (e) {
      setError(e.message || t('issues_delete_error'));
    } finally {
      setBusyId('');
    }
  };

  return (
    <div className="fade-up" style={{ padding: '32px 32px 48px' }}>
      <div style={{ maxWidth: 1280, margin: '0 auto' }}>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, marginBottom: 20, flexWrap: 'wrap' }}>
          <div>
            <div className="kicker" style={{ marginBottom: 8 }}>{t('nav_issue_reports')}</div>
            <h1 className="display" style={{ fontSize: 32, margin: 0 }}>{t('issues_title')}</h1>
            <p className="body" style={{ fontSize: 14, color: T.inkMuted, marginTop: 8, maxWidth: 760 }}>
              {t('issues_subtitle')}
            </p>
          </div>
          <button onClick={load} disabled={loading} className="pill pill-outline" style={{ padding: '8px 14px', fontSize: 13, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <RefreshCw size={13} /> {t('reload')}
          </button>
        </div>

        <div style={{ display: 'flex', gap: 10, marginBottom: 14, flexWrap: 'wrap' }}>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}
            style={{ padding: '9px 14px', background: T.gray, border: 'none', borderRadius: 10, fontSize: 13, color: T.ink }}>
            <option value="">{t('issues_all_statuses')}</option>
            <option value="OPEN">{t('issue_status_open')}</option>
            <option value="REVIEWED">{t('issue_status_reviewed')}</option>
            <option value="RESOLVED">{t('issue_status_resolved')}</option>
          </select>
          <div style={{ alignSelf: 'center', fontSize: 12, color: T.inkMuted }}>
            {reports.length} {t('nav_issue_reports')}
          </div>
        </div>

        {error && <ErrorBar message={error} />}

        <div className="card" style={{ padding: 0, overflow: 'hidden', marginTop: 12 }}>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 1060 }}>
              <thead>
                <tr style={{ background: T.gray }}>
                  <Th>{t('privacy_created')}</Th><Th>{t('th_status')}</Th><Th>{t('issue_reporter')}</Th><Th>{t('issue_scenario')}</Th><Th>{t('issue_category')}</Th><Th>{t('issue_message')}</Th><Th>{t('user_actions')}</Th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={7} style={{ padding: 40, textAlign: 'center', color: T.inkMuted, fontSize: 13 }}>{t('loading')}</td></tr>
                ) : reports.length === 0 ? (
                  <tr><td colSpan={7} style={{ padding: 40, textAlign: 'center', color: T.inkMuted, fontSize: 13 }}>{t('issues_no_reports')}</td></tr>
                ) : reports.map((r) => (
                  <tr key={r.id} className="row-hover" style={{ borderTop: '1px solid rgba(0,0,0,0.05)', verticalAlign: 'top' }}>
                    <Td color={T.inkMuted}>{r.createdAt ? new Date(r.createdAt).toLocaleString() : '—'}</Td>
                    <Td><IssueStatusBadge status={r.status} t={t} /></Td>
                    <Td><strong>{r.reporter?.displayName || '—'}</strong><br /><span style={{ color: T.inkMuted }}>{r.reporter?.studentNumber || r.reporter?.email}</span></Td>
                    <Td><strong>{r.session?.scenarioTitle || '—'}</strong><br /><span style={{ color: T.inkMuted }}>{r.session?.scenarioId}</span></Td>
                    <Td color={T.inkMuted}>{issueCategoryLabel(r.category, t)}</Td>
                    <Td color={T.inkSoft}><div style={{ whiteSpace: 'pre-wrap', lineHeight: 1.45, maxWidth: 360 }}>{r.body}</div></Td>
                    <Td>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {r.status === 'OPEN' && <MiniAction disabled={busyId === r.id} onClick={() => updateStatus(r.id, 'REVIEWED')}>{t('issue_mark_reviewed')}</MiniAction>}
                        {r.status !== 'RESOLVED' && <MiniAction disabled={busyId === r.id} onClick={() => updateStatus(r.id, 'RESOLVED')}>{t('issue_mark_resolved')}</MiniAction>}
                        <MiniAction danger disabled={busyId === r.id} onClick={() => deleteReport(r)}>{t('issue_delete')}</MiniAction>
                      </div>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Cohorts page — list, create, and add members
// ─────────────────────────────────────────────────────────────
function CohortsView({ t }) {
  const [cohorts, setCohorts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showNew, setShowNew] = useState(false);
  const [selected, setSelected] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.get('/api/cohorts');
      setCohorts(data.cohorts || []);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  return (
    <div className="fade-up" style={{ padding: '32px 32px 48px' }}>
      <div style={{ maxWidth: 1280, margin: '0 auto' }}>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, marginBottom: 20 }}>
          <h1 className="display" style={{ fontSize: 32, margin: 0 }}>{t('cohorts_title')}</h1>
          <button className="pill pill-primary" onClick={() => setShowNew(true)}
            style={{ padding: '8px 16px', fontSize: 13, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Plus size={13} /> {t('new_cohort')}
          </button>
        </div>

        {error && <ErrorBar message={error} />}

        <div className="card" style={{ padding: 0, overflow: 'hidden', marginTop: error ? 16 : 0 }}>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 720 }}>
              <thead>
                <tr style={{ background: T.gray }}>
                  <Th>{t('cohort_name')}</Th>
                  <Th>{t('cohort_term')}</Th>
                  <Th>{t('cohort_educator')}</Th>
                  <Th>{t('cohort_members')}</Th>
                  <Th>{t('cohort_assignments')}</Th>
                  <Th>{t('cohort_detail')}</Th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={6} style={{ padding: 40, textAlign: 'center', color: T.inkMuted, fontSize: 13 }}>{t('loading')}</td></tr>
                ) : cohorts.length === 0 ? (
                  <tr><td colSpan={6} style={{ padding: 40, textAlign: 'center', color: T.inkMuted, fontSize: 13 }}>{t('no_cohorts_match')}</td></tr>
                ) : cohorts.map((c) => (
                  <tr key={c.id} className="row-hover" onClick={() => setSelected(c)}
                    style={{ borderTop: '1px solid rgba(0,0,0,0.05)', cursor: 'pointer' }}>
                    <Td><strong style={{ color: T.ink }}>{c.name}</strong></Td>
                    <Td color={T.inkMuted}>{c.term}</Td>
                    <Td color={T.inkMuted}>{c.educator?.displayName || '—'}</Td>
                    <Td>{c._count?.members ?? 0}</Td>
                    <Td>{c._count?.assignments ?? 0}</Td>
                    <Td>
                      <MiniAction onClick={(e) => { e.stopPropagation(); setSelected(c); }}>
                        {t('cohort_detail')}
                      </MiniAction>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {showNew && <NewCohortModal onClose={() => setShowNew(false)} onCreated={() => { setShowNew(false); load(); }} t={t} />}
        {selected && <CohortDetailModal cohortId={selected.id} onClose={() => setSelected(null)} onChanged={load} t={t} />}
      </div>
    </div>
  );
}

function NewCohortModal({ onClose, onCreated, t }) {
  const [form, setForm] = useState({ name: '', term: String(new Date().getFullYear()), educatorId: '' });
  const [educators, setEducators] = useState([]);
  const [loadingEducators, setLoadingEducators] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    let alive = true;
    setLoadingEducators(true);
    api.get('/api/admin/users?role=EDUCATOR&limit=200')
      .then((data) => {
        if (alive) setEducators((data.users || []).filter((u) => u.isActive !== false));
      })
      .catch(() => {
        if (alive) setEducators([]);
      })
      .finally(() => {
        if (alive) setLoadingEducators(false);
      });
    return () => { alive = false; };
  }, []);

  async function submit() {
    setError(null);
    setSubmitting(true);
    try {
      const body = {
        name: form.name.trim(),
        term: form.term.trim(),
        ...(form.educatorId ? { educatorId: form.educatorId } : {}),
      };
      await api.post('/api/cohorts', body);
      onCreated();
    } catch (e) {
      setError(e.message);
    } finally {
      setSubmitting(false);
    }
  }

  const educatorOptions = [
    ['', loadingEducators ? t('loading') : t('assign_to_me')],
    ...educators.map((u) => [u.id, `${u.displayName}${u.email ? ` (${u.email})` : ''}`]),
  ];

  return (
    <Modal title={t('new_cohort')} onClose={onClose}>
      <TextField label={t('cohort_name')} value={form.name} onChange={(v) => setForm({ ...form, name: v })} />
      <TextField label={t('cohort_term')} value={form.term} onChange={(v) => setForm({ ...form, term: v })} />
      <SelectField label={t('cohort_educator')} value={form.educatorId} onChange={(v) => setForm({ ...form, educatorId: v })}
        options={educatorOptions} />
      {error && <ErrorBar message={error} />}
      <ModalActions onCancel={onClose} onSubmit={submit} submitting={submitting} submitLabel={t('create_cohort')}
        disabled={!form.name.trim() || !form.term.trim()} t={t} />
    </Modal>
  );
}

function CohortDetailModal({ cohortId, onClose, onChanged, t }) {
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [identifiers, setIdentifiers] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [loadError, setLoadError] = useState(null);
  const [memberError, setMemberError] = useState(null);
  const [message, setMessage] = useState(null);
  const [removingMemberId, setRemovingMemberId] = useState(null);
  const [educators, setEducators] = useState([]);
  const [loadingEducators, setLoadingEducators] = useState(true);
  const [educatorId, setEducatorId] = useState('');
  const [educatorSaving, setEducatorSaving] = useState(false);
  const [educatorError, setEducatorError] = useState(null);
  const [educatorMessage, setEducatorMessage] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await api.get(`/api/cohorts/${cohortId}`);
      setDetail(data);
      setEducatorId(data.cohort?.educator?.id || '');
    } catch (e) {
      setLoadError(e.message);
    } finally {
      setLoading(false);
    }
  }, [cohortId]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    let alive = true;
    setLoadingEducators(true);
    api.get('/api/admin/users?role=EDUCATOR&limit=200')
      .then((data) => {
        if (alive) setEducators((data.users || []).filter((u) => u.isActive !== false));
      })
      .catch(() => {
        if (alive) setEducators([]);
      })
      .finally(() => {
        if (alive) setLoadingEducators(false);
      });
    return () => { alive = false; };
  }, []);

  async function submit() {
    const values = identifiers.split(/[,\s]+/).map((s) => s.trim()).filter(Boolean);
    setMessage(null);
    setMemberError(null);
    if (!values.length) {
      setMemberError(t('identifiers_required'));
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.post(`/api/cohorts/${cohortId}/members`, { identifiers: values });
      setMessage(t('added_members', res.added || 0));
      setIdentifiers('');
      await load();
      onChanged?.();
    } catch (e) {
      setMemberError(e.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function saveEducator() {
    if (!educatorId || educatorId === detail?.cohort?.educator?.id) return;
    setEducatorError(null);
    setEducatorMessage(null);
    setEducatorSaving(true);
    try {
      await api.patch(`/api/cohorts/${cohortId}`, { educatorId });
      setEducatorMessage(t('educator_updated'));
      await load();
      onChanged?.();
    } catch (e) {
      setEducatorError(e.message);
    } finally {
      setEducatorSaving(false);
    }
  }

  async function removeMember(member) {
    const label = member.displayName || member.email || member.studentNumber || member.id;
    if (!window.confirm(t('remove_member_confirm', label))) return;
    setMemberError(null);
    setMessage(null);
    setRemovingMemberId(member.id);
    try {
      await api.delete(`/api/cohorts/${cohortId}/members/${member.id}`);
      setMessage(t('member_removed', label));
      await load();
      onChanged?.();
    } catch (e) {
      setMemberError(e.message);
    } finally {
      setRemovingMemberId(null);
    }
  }

  const cohort = detail?.cohort;
  const members = detail?.members || [];
  const assignments = cohort?.assignments || [];
  const educatorOptions = useMemo(() => {
    const options = educators.map((u) => [u.id, `${u.displayName}${u.email ? ` (${u.email})` : ''}`]);
    if (cohort?.educator?.id && !options.some(([id]) => id === cohort.educator.id)) {
      options.unshift([cohort.educator.id, cohort.educator.displayName]);
    }
    return options.length ? options : [['', loadingEducators ? t('loading') : t('cohort_educator')]];
  }, [cohort, educators, loadingEducators, t]);

  return (
    <Modal title={cohort?.name || t('cohort_detail')} onClose={onClose} wide>
      {loading && !detail ? (
        <LoadingState t={t} />
      ) : loadError && !detail ? (
        <ErrorBar message={loadError} />
      ) : (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 10, marginBottom: 18 }}>
            <MetricTile label={t('cohort_term')} value={cohort?.term || '—'} />
            <MetricTile label={t('cohort_educator')} value={cohort?.educator?.displayName || '—'} />
            <MetricTile label={t('cohort_members')} value={members.length} />
            <MetricTile label={t('cohort_assignments')} value={assignments.length} />
          </div>

          <FormSection title={t('change_educator')} first>
            <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end', flexWrap: 'wrap' }}>
              <div style={{ flex: '1 1 260px' }}>
                <SelectField label={t('cohort_educator')} value={educatorId} onChange={setEducatorId}
                  options={educatorOptions} />
              </div>
              <button className="pill pill-primary" onClick={saveEducator}
                disabled={educatorSaving || !educatorId || educatorId === cohort?.educator?.id}
                style={{ padding: '9px 16px', border: 'none', fontSize: 13, fontWeight: 500,
                         background: educatorSaving || !educatorId || educatorId === cohort?.educator?.id ? T.grayDark : T.blue,
                         color: educatorSaving || !educatorId || educatorId === cohort?.educator?.id ? T.inkMuted : T.white,
                         cursor: educatorSaving ? 'wait' : 'pointer', marginBottom: 10 }}>
                {educatorSaving ? t('working') : t('save_educator')}
              </button>
            </div>
            {educatorMessage && (
              <div style={{ background: T.greenTint, color: T.green, padding: '10px 14px', borderRadius: 8, fontSize: 13, marginTop: 2 }}>
                {educatorMessage}
              </div>
            )}
            {educatorError && <ErrorBar message={educatorError} />}
          </FormSection>

          <FormSection title={t('cohort_members')}>
            <div style={{ overflowX: 'auto', border: `1px solid ${T.grayDark}`, borderRadius: 10 }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 560 }}>
                <thead>
                  <tr style={{ background: T.gray }}>
                    <Th>{t('th_name')}</Th>
                    <Th>{t('th_email')}</Th>
                    <Th>{t('th_student_num')}</Th>
                    <Th>{t('th_sessions')}</Th>
                    <Th>{t('th_average')}</Th>
                    <Th>{t('remove_member')}</Th>
                  </tr>
                </thead>
                <tbody>
                  {members.length === 0 ? (
                    <tr><td colSpan={6} style={{ padding: 28, textAlign: 'center', color: T.inkMuted, fontSize: 13 }}>{t('no_members_yet')}</td></tr>
                  ) : members.map((m) => (
                    <tr key={m.id} style={{ borderTop: '1px solid rgba(0,0,0,0.05)' }}>
                      <Td><strong style={{ color: T.ink }}>{m.displayName}</strong></Td>
                      <Td color={T.inkMuted}>{m.email}</Td>
                      <Td color={T.inkMuted}>{m.studentNumber || '—'}</Td>
                      <Td>{m.stats?.sessions ?? 0}</Td>
                      <Td>{m.stats?.sessions ? m.stats.avg : '—'}</Td>
                      <Td>
                        <MiniAction danger disabled={removingMemberId === m.id} onClick={() => removeMember(m)}>
                          {removingMemberId === m.id ? t('working') : t('remove_member')}
                        </MiniAction>
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </FormSection>

          <FormSection title={t('add_members')}>
            <InfoCallout>{t('add_members_hint')}</InfoCallout>
            <div style={{ fontSize: 11, color: T.inkMuted, fontWeight: 500, marginBottom: 6, display: 'flex', alignItems: 'center', gap: 6 }}>
              <UserPlus size={13} /> {t('identifiers')}
            </div>
            <textarea value={identifiers} onChange={(e) => setIdentifiers(e.target.value)} rows={5}
              style={{ width: '100%', padding: 12, fontFamily: 'Consolas, monospace', fontSize: 12,
                       background: T.gray, border: 'none', borderRadius: 8, outline: 'none', resize: 'vertical' }} />
            {message && (
              <div style={{ background: T.greenTint, color: T.green, padding: '10px 14px', borderRadius: 8, fontSize: 13, marginTop: 10 }}>
                {message}
              </div>
            )}
            {memberError && <ErrorBar message={memberError} />}
            <ModalActions onSubmit={submit} submitting={submitting} submitLabel={t('add_to_cohort')}
              disabled={!identifiers.trim()} t={t} />
          </FormSection>
        </>
      )}
    </Modal>
  );
}

function MetricTile({ label, value }) {
  return (
    <div style={{ background: T.gray, borderRadius: 10, padding: '10px 12px', minWidth: 0 }}>
      <div style={{ fontSize: 10, color: T.inkMuted, textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 600, marginBottom: 4 }}>
        {label}
      </div>
      <div style={{ fontSize: 15, color: T.ink, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
        {value}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Users page — list, search, filter, create single, bulk CSV import
// ─────────────────────────────────────────────────────────────
function UsersView({ t }) {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [busyUserId, setBusyUserId] = useState(null);
  const [actionUserId, setActionUserId] = useState(null);
  const [error, setError] = useState(null);
  const [message, setMessage] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (q) params.set('q', q);
      if (roleFilter) params.set('role', roleFilter);
      const data = await api.get(`/api/admin/users?${params.toString()}`);
      setUsers(data.users || []);
    } catch (e) {
      setError(e.message);
    } finally { setLoading(false); }
  }, [q, roleFilter]);

  useEffect(() => { load(); }, [load]);

  async function setUserActive(user, isActive) {
    const label = user.displayName || user.email;
    const ok = window.confirm(t(isActive ? 'reactivate_user_confirm' : 'deactivate_user_confirm', label));
    if (!ok) return;
    setBusyUserId(user.id);
    setError(null);
    setMessage(null);
    try {
      await api.patch(`/api/admin/users/${user.id}`, { isActive });
      setMessage(t(isActive ? 'user_reactivated' : 'user_deactivated', label));
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusyUserId(null);
      setActionUserId(null);
    }
  }

  async function deleteUser(user) {
    const label = user.displayName || user.email;
    const ok = window.confirm(t('delete_user_confirm', label));
    if (!ok) return;
    setBusyUserId(user.id);
    setError(null);
    setMessage(null);
    try {
      await api.delete(`/api/admin/users/${user.id}`);
      setMessage(t('user_deleted', label));
      await load();
    } catch (e) {
      if (e.code === 'user_delete_requires_inactive') setError(t('user_delete_requires_inactive'));
      else if (e.code === 'user_delete_has_records') setError(t('user_delete_has_records'));
      else setError(e.message);
    } finally {
      setBusyUserId(null);
      setActionUserId(null);
    }
  }

  return (
    <div className="fade-up" style={{ padding: '32px 32px 48px' }}>
      <div style={{ maxWidth: 1280, margin: '0 auto' }}>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, marginBottom: 20 }}>
          <h1 className="display" style={{ fontSize: 32, margin: 0 }}>{t('users_title')}</h1>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button className="pill pill-outline" onClick={() => setShowImport(true)}
              style={{ padding: '8px 16px', fontSize: 13, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Upload size={13} /> {t('import_csv')}
            </button>
            <button className="pill pill-primary" onClick={() => setShowNew(true)}
              style={{ padding: '8px 16px', fontSize: 13, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Plus size={13} /> {t('new_user')}
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10, marginBottom: 18, flexWrap: 'wrap' }}>
          <div style={{ position: 'relative', flex: '1 1 280px', maxWidth: 360 }}>
            <Search size={14} color={T.inkMuted} style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)' }} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('search_users')}
              style={{ width: '100%', padding: '9px 14px 9px 36px', background: T.gray, border: 'none',
                       borderRadius: 10, fontSize: 13, color: T.ink, outline: 'none' }} />
          </div>
          <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}
            style={{ padding: '9px 14px', background: T.gray, border: 'none', borderRadius: 10, fontSize: 13, color: T.ink }}>
            <option value="">{t('all_roles')}</option>
            <option value="STUDENT">{t('role_student')}</option>
            <option value="EDUCATOR">{t('role_educator')}</option>
            <option value="ADMIN">{t('role_admin')}</option>
          </select>
        </div>

        {message && (
          <div style={{ background: T.greenTint, color: T.green, padding: '10px 14px', borderRadius: 8, fontSize: 13, marginBottom: 14 }}>
            {message}
          </div>
        )}
        {error && <div style={{ marginBottom: 14 }}><ErrorBar message={error} /></div>}

        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 820 }}>
              <thead>
                <tr style={{ background: T.gray }}>
                  <Th>{t('th_name')}</Th><Th>{t('th_email')}</Th><Th>{t('th_role')}</Th><Th>{t('th_status')}</Th><Th>{t('th_student_num')}</Th><Th>{t('th_sessions')}</Th><Th>{t('th_lti')}</Th><Th>{t('user_actions')}</Th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={8} style={{ padding: 40, textAlign: 'center', color: T.inkMuted, fontSize: 13 }}>{t('loading')}</td></tr>
                ) : users.length === 0 ? (
                  <tr><td colSpan={8} style={{ padding: 40, textAlign: 'center', color: T.inkMuted, fontSize: 13 }}>{t('no_users_match')}</td></tr>
                ) : users.map((u) => (
                  <tr key={u.id} className="row-hover" style={{ borderTop: '1px solid rgba(0,0,0,0.05)', opacity: u.isActive ? 1 : 0.58 }}>
                    <Td><strong style={{ color: T.ink }}>{u.displayName}</strong></Td>
                    <Td color={T.inkMuted}>
                      <div>{u.email}</div>
                      {u.phoneNumber && <div style={{ color: T.inkFaint, fontSize: 12, marginTop: 2 }}>{u.phoneNumber}</div>}
                    </Td>
                    <Td><RoleBadge role={u.role} /></Td>
                    <Td><StatusBadge active={u.isActive} t={t} /></Td>
                    <Td color={T.inkMuted}>{u.studentNumber || '—'}</Td>
                    <Td>{u._count?.sessions ?? 0}</Td>
                    <Td>{u.ltiPlatformId ? <CheckCircle2 size={14} color={T.green} /> : <span style={{ color: T.inkFaint }}>—</span>}</Td>
                    <Td>
                      {actionUserId === u.id ? (
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          <MiniAction disabled={busyUserId === u.id} onClick={() => { setEditingUser(u); setActionUserId(null); }}>
                            {t('edit_user')}
                          </MiniAction>
                          <MiniAction danger={u.isActive} disabled={busyUserId === u.id} onClick={() => setUserActive(u, !u.isActive)}>
                            {busyUserId === u.id ? t('working') : t(u.isActive ? 'deactivate_user' : 'reactivate_user')}
                          </MiniAction>
                          {!u.isActive && (
                            <MiniAction danger disabled={busyUserId === u.id} onClick={() => deleteUser(u)}>
                              {busyUserId === u.id ? t('working') : t('delete_user')}
                            </MiniAction>
                          )}
                          <MiniAction disabled={busyUserId === u.id} onClick={() => setActionUserId(null)}>
                            {t('cancel')}
                          </MiniAction>
                        </div>
                      ) : (
                        <MiniAction onClick={() => setActionUserId(u.id)}>
                          {t('manage_user')}
                        </MiniAction>
                      )}
                    </Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {showNew && <NewUserModal onClose={() => setShowNew(false)} onCreated={() => { setShowNew(false); load(); }} t={t} />}
        {editingUser && (
          <EditUserModal
            user={editingUser}
            onClose={() => setEditingUser(null)}
            onSaved={() => { setEditingUser(null); setMessage(t('user_updated')); load(); }}
            t={t}
          />
        )}
        {showImport && <ImportCsvModal onClose={() => setShowImport(false)} onDone={() => { setShowImport(false); load(); }} t={t} />}
      </div>
    </div>
  );
}

function Th({ children }) {
  return <th style={{ padding: '10px 16px', textAlign: 'left', fontSize: 10, color: T.inkMuted, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>{children}</th>;
}
function Td({ children, color }) {
  return <td style={{ padding: '12px 16px', fontSize: 13, color: color ?? T.ink }}>{children}</td>;
}
function RoleBadge({ role }) {
  const style = role === 'ADMIN' ? { bg: T.redTint, fg: T.red } :
                role === 'EDUCATOR' ? { bg: T.blueTint, fg: T.blue } :
                { bg: T.gray, fg: T.inkMuted };
  return (
    <span style={{ padding: '2px 8px', fontSize: 10, fontWeight: 500,
                   background: style.bg, color: style.fg, borderRadius: 4,
                   textTransform: 'uppercase', letterSpacing: '0.04em' }}>
      {role}
    </span>
  );
}
function StatusBadge({ active, t }) {
  return (
    <span style={{ padding: '2px 8px', fontSize: 10, fontWeight: 600,
                   background: active ? T.greenTint : T.gray,
                   color: active ? T.green : T.inkMuted,
                   borderRadius: 4, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
      {active ? t('user_active') : t('user_inactive')}
    </span>
  );
}

function NewUserModal({ onClose, onCreated, t }) {
  const [form, setForm] = useState({ email: '', displayName: '', phoneNumber: '', studentNumber: '', role: 'STUDENT', password: '' });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  async function submit() {
    setError(null); setSubmitting(true);
    try {
      await api.post('/api/admin/users', {
        email: form.email.trim().toLowerCase(),
        displayName: form.displayName.trim(),
        phoneNumber: form.phoneNumber.trim() || undefined,
        studentNumber: form.studentNumber.trim() || undefined,
        role: form.role,
        password: form.password || undefined,
      });
      onCreated();
    } catch (e) {
      if (e.code === 'email_conflict') setError(t('email_conflict'));
      else if (e.code === 'student_number_conflict') setError(t('student_number_conflict'));
      else setError(e.message);
    } finally { setSubmitting(false); }
  }
  return (
    <Modal title={t('new_user_title')} onClose={onClose}>
      <TextField label={t('full_name')} value={form.displayName} onChange={(v) => setForm({ ...form, displayName: v })} />
      <TextField label={t('email')} value={form.email} onChange={(v) => setForm({ ...form, email: v })} type="email" />
      <TextField label={t('phone_number_opt')} value={form.phoneNumber} onChange={(v) => setForm({ ...form, phoneNumber: v })} />
      <TextField label={t('student_number_opt')} value={form.studentNumber} onChange={(v) => setForm({ ...form, studentNumber: v })} />
      <SelectField label={t('role')} value={form.role} onChange={(v) => setForm({ ...form, role: v })}
        options={[['STUDENT', t('role_student')], ['EDUCATOR', t('role_educator')], ['ADMIN', t('role_admin')]]} />
      <TextField label={t('initial_password')} value={form.password} onChange={(v) => setForm({ ...form, password: v })} type="password" />
      {error && <ErrorBar message={error} />}
      <ModalActions onCancel={onClose} onSubmit={submit} submitting={submitting} submitLabel={t('create_user')}
        disabled={!form.email || !form.displayName} t={t} />
    </Modal>
  );
}

function EditUserModal({ user, onClose, onSaved, t }) {
  const [form, setForm] = useState({
    email: user.email || '',
    displayName: user.displayName || '',
    phoneNumber: user.phoneNumber || '',
    studentNumber: user.studentNumber || '',
    role: user.role || 'STUDENT',
    isActive: user.isActive !== false,
    password: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  async function submit() {
    setError(null);
    setSubmitting(true);
    try {
      await api.patch(`/api/admin/users/${user.id}`, {
        email: form.email.trim().toLowerCase(),
        displayName: form.displayName.trim(),
        phoneNumber: form.phoneNumber.trim() || null,
        studentNumber: form.studentNumber.trim() || null,
        role: form.role,
        isActive: form.isActive,
        password: form.password || undefined,
      });
      onSaved();
    } catch (e) {
      if (e.code === 'email_conflict') setError(t('email_conflict'));
      else if (e.code === 'student_number_conflict') setError(t('student_number_conflict'));
      else setError(e.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal title={t('edit_user_title')} onClose={onClose}>
      <TextField label={t('full_name')} value={form.displayName} onChange={(v) => setForm({ ...form, displayName: v })} />
      <TextField label={t('email')} value={form.email} onChange={(v) => setForm({ ...form, email: v })} type="email" />
      <TextField label={t('phone_number_opt')} value={form.phoneNumber} onChange={(v) => setForm({ ...form, phoneNumber: v })} />
      <TextField label={t('student_number_opt')} value={form.studentNumber} onChange={(v) => setForm({ ...form, studentNumber: v })} />
      <SelectField label={t('role')} value={form.role} onChange={(v) => setForm({ ...form, role: v })}
        options={[['STUDENT', t('role_student')], ['EDUCATOR', t('role_educator')], ['ADMIN', t('role_admin')]]} />
      <SelectField label={t('th_status')} value={form.isActive ? 'active' : 'inactive'} onChange={(v) => setForm({ ...form, isActive: v === 'active' })}
        options={[['active', t('user_active')], ['inactive', t('user_inactive')]]} />
      <TextField label={t('new_password_opt')} value={form.password} onChange={(v) => setForm({ ...form, password: v })} type="password" />
      {error && <ErrorBar message={error} />}
      <ModalActions onCancel={onClose} onSubmit={submit} submitting={submitting} submitLabel={t('save')}
        disabled={!form.email.trim() || !form.displayName.trim()} t={t} />
    </Modal>
  );
}

function ImportCsvModal({ onClose, onDone, t }) {
  const [csv, setCsv] = useState(
    'email,displayName,phoneNumber,studentNumber,role,password\nstudent001@school.edu,Student One,,M3-001,STUDENT,\n'
  );
  const [defaultPw, setDefaultPw] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  async function submit() {
    setError(null); setSubmitting(true);
    try {
      const res = await api.post('/api/admin/users/import', { csv, defaultPassword: defaultPw || undefined });
      setResult(res);
    } catch (e) { setError(e.message); } finally { setSubmitting(false); }
  }

  return (
    <Modal title={t('bulk_import_title')} onClose={onClose} wide>
      <p style={{ fontSize: 13, color: T.inkMuted, margin: '0 0 10px' }}>
        {t('csv_header_hint')} <code style={{ background: T.gray, padding: '1px 5px', borderRadius: 4 }}>email,displayName,phoneNumber,studentNumber,role,password</code>
      </p>
      <textarea value={csv} onChange={(e) => setCsv(e.target.value)} rows={10}
        style={{ width: '100%', padding: 12, fontFamily: 'Consolas, monospace', fontSize: 12,
                 background: T.gray, border: 'none', borderRadius: 8, outline: 'none', marginBottom: 10 }} />
      <TextField label={t('default_password_label')}
        value={defaultPw} onChange={setDefaultPw} />
      {error && <ErrorBar message={error} />}
      {result && (
        <div style={{ padding: 12, background: T.greenTint, color: T.green, borderRadius: 8, fontSize: 13, marginTop: 10 }}>
          ✓ {t('import_attempted', result.attempted, result.created, result.errors?.length || 0)}
          {result.errors?.length > 0 && (
            <details style={{ marginTop: 8 }}>
              <summary style={{ cursor: 'pointer' }}>{t('error_details')}</summary>
              <ul style={{ marginTop: 6 }}>{result.errors.map((e, i) => <li key={i} style={{ fontSize: 12 }}>{e.email}: {e.reason}</li>)}</ul>
            </details>
          )}
        </div>
      )}
      <ModalActions onCancel={onClose} onSubmit={result ? onDone : submit}
        submitting={submitting} submitLabel={result ? t('done') : t('import_btn')} t={t} />
    </Modal>
  );
}

// ─────────────────────────────────────────────────────────────
// LTI Platforms page
// ─────────────────────────────────────────────────────────────
function LtiView({ t }) {
  const [platforms, setPlatforms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showNew, setShowNew] = useState(false);
  const [selectedPlatform, setSelectedPlatform] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const d = await api.get('/api/admin/lti-platforms');
      setPlatforms(d.platforms || []);
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function remove(id) {
    if (!window.confirm(t('remove_lti_confirm'))) return;
    await api.delete(`/api/admin/lti-platforms/${id}`);
    load();
  }

  return (
    <div className="fade-up" style={{ padding: '32px 32px 48px' }}>
      <div style={{ maxWidth: 1080, margin: '0 auto' }}>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, marginBottom: 20 }}>
          <div>
            <h1 className="display" style={{ fontSize: 32, margin: 0 }}>{t('lti_title')}</h1>
            <p className="body" style={{ fontSize: 14, color: T.inkMuted, marginTop: 4 }}>{t('lti_subtitle')}</p>
          </div>
          <button className="pill pill-primary" onClick={() => setShowNew(true)}
            style={{ padding: '8px 16px', fontSize: 13, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Plus size={13} /> {t('register_platform')}
          </button>
        </div>

        {loading ? <LoadingState t={t} /> : platforms.length === 0 ? (
          <div className="card" style={{ padding: '56px 32px', textAlign: 'center' }}>
            <div style={{ width: 56, height: 56, borderRadius: 16, background: T.blueTint,
                          display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                          marginBottom: 16 }}>
              <Link2 size={24} color={T.blue} strokeWidth={1.75} />
            </div>
            <div className="subhead" style={{ fontSize: 16, color: T.ink, marginBottom: 6 }}>{t('no_platforms_yet')}</div>
            <div className="caption" style={{ fontSize: 13, color: T.inkMuted, maxWidth: 420, margin: '0 auto', lineHeight: 1.55 }}>{t('no_platforms_hint')}</div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {platforms.map((p) => (
              <div key={p.id} className="card"
                onClick={() => setSelectedPlatform(p)}
                style={{ padding: 18, display: 'flex', alignItems: 'center', gap: 14,
                         cursor: 'pointer', transition: 'background 150ms' }}
                onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(0,113,227,0.02)'}
                onMouseLeave={(e) => e.currentTarget.style.background = T.white}>
                <div style={{ width: 42, height: 42, borderRadius: 10, background: T.blueTint,
                              display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <Server size={18} color={T.blue} strokeWidth={1.75} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="subhead" style={{ fontSize: 14, color: T.ink,
                                                     overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {p.issuer}
                  </div>
                  <div className="caption" style={{ fontSize: 11, color: T.inkMuted, marginTop: 3,
                                                     display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                    <span>{t('client_label')} <code style={{ color: T.inkSoft }}>{p.clientId}</code></span>
                    <span>·</span>
                    <span>{t('deployment_count', p.deploymentIds?.length || 0)}</span>
                  </div>
                </div>
                <button onClick={(e) => { e.stopPropagation(); setSelectedPlatform(p); }} className="pill pill-outline"
                  style={{ padding: '6px 12px', fontSize: 12 }}>{t('view_config')}</button>
                <button onClick={(e) => { e.stopPropagation(); remove(p.id); }} title={t('remove_tooltip')}
                  style={{ padding: 8, background: 'transparent', border: 'none', cursor: 'pointer',
                           color: T.inkMuted, borderRadius: 8, display: 'flex' }}
                  onMouseEnter={(e) => e.currentTarget.style.color = T.red}
                  onMouseLeave={(e) => e.currentTarget.style.color = T.inkMuted}>
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        )}

        {showNew && <RegisterPlatformModal onClose={() => setShowNew(false)} onCreated={(p) => { setShowNew(false); load(); setSelectedPlatform(p); }} t={t} />}
        {selectedPlatform && <PlatformDetailModal platform={selectedPlatform} onClose={() => setSelectedPlatform(null)} t={t} />}
      </div>
    </div>
  );
}

function RegisterPlatformModal({ onClose, onCreated, t }) {
  const [form, setForm] = useState({
    issuer: '', clientId: '', authEndpoint: '', tokenEndpoint: '', jwksEndpoint: '',
    deploymentIds: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [created, setCreated] = useState(null);

  async function submit() {
    setError(null); setSubmitting(true);
    try {
      const body = {
        issuer: form.issuer.trim(),
        clientId: form.clientId.trim(),
        authEndpoint: form.authEndpoint.trim(),
        tokenEndpoint: form.tokenEndpoint.trim(),
        jwksEndpoint: form.jwksEndpoint.trim(),
        deploymentIds: form.deploymentIds.split(',').map((s) => s.trim()).filter(Boolean),
      };
      const res = await api.post('/api/admin/lti-platforms', body);
      setCreated(res);
    } catch (e) { setError(e.message); } finally { setSubmitting(false); }
  }

  if (created) {
    return (
      <Modal title={t('platform_registered')} onClose={() => onCreated(created.platform)} wide>
        <InfoCallout>{t('register_tool_urls')}</InfoCallout>
        <FormSection title={t('lti_section_identity')} first>
          {Object.entries(created.toolConfig).map(([k, v]) => (
            <CopyRow key={k} label={k} value={Array.isArray(v) ? v.join(', ') : v} t={t} />
          ))}
        </FormSection>
        <FormSection title={t('tool_public_key').replace(/:.*$/, '')} subtitle={t('tool_public_key_hint')}>
          <textarea value={created.platform.toolPublicKey} readOnly rows={6}
            style={{ width: '100%', padding: 10, fontFamily: 'Consolas, monospace', fontSize: 10,
                     background: T.gray, border: `1px solid ${T.grayDark}`, borderRadius: 8, outline: 'none',
                     resize: 'vertical' }} />
        </FormSection>
        <ModalActions onCancel={() => onCreated(created.platform)} submitLabel={t('done')}
          onSubmit={() => onCreated(created.platform)} submitting={false} t={t} />
      </Modal>
    );
  }

  return (
    <Modal title={t('register_lti_title')} onClose={onClose} wide>
      <InfoCallout>{t('register_lti_hint')}</InfoCallout>

      <FormSection title={t('lti_section_identity')} subtitle={t('lti_section_identity_sub')} first>
        <TextField label={t('lti_issuer')} value={form.issuer} onChange={(v) => setForm({ ...form, issuer: v })}
          placeholder="https://canvas.instructure.com" />
        <TextField label={t('lti_client_id')} value={form.clientId} onChange={(v) => setForm({ ...form, clientId: v })}
          placeholder="160000000000123" />
      </FormSection>

      <FormSection title={t('lti_section_endpoints')} subtitle={t('lti_section_endpoints_sub')}>
        <TextField label={t('lti_auth_endpoint')} value={form.authEndpoint} onChange={(v) => setForm({ ...form, authEndpoint: v })}
          placeholder="https://canvas.instructure.com/api/lti/authorize_redirect" />
        <TextField label={t('lti_token_endpoint')} value={form.tokenEndpoint} onChange={(v) => setForm({ ...form, tokenEndpoint: v })}
          placeholder="https://canvas.instructure.com/login/oauth2/token" />
        <TextField label={t('lti_jwks_endpoint')} value={form.jwksEndpoint} onChange={(v) => setForm({ ...form, jwksEndpoint: v })}
          placeholder="https://canvas.instructure.com/api/lti/security/jwks" />
      </FormSection>

      <FormSection title={t('lti_section_deployment')} subtitle={t('lti_section_deployment_sub')}>
        <TextField label={t('lti_deployment_ids')} value={form.deploymentIds} onChange={(v) => setForm({ ...form, deploymentIds: v })}
          placeholder="1:abc123def456" />
      </FormSection>

      {error && <ErrorBar message={error} />}
      <ModalActions onCancel={onClose} onSubmit={submit} submitting={submitting} submitLabel={t('register_generate')}
        disabled={!form.issuer || !form.clientId || !form.authEndpoint} t={t} />
    </Modal>
  );
}

function PlatformDetailModal({ platform, onClose, t }) {
  return (
    <Modal title={t('platform_config_title')} onClose={onClose} wide>
      <FormSection title={t('lti_section_identity')} first>
        <CopyRow label={t('lti_issuer_label')} value={platform.issuer} t={t} />
        <CopyRow label={t('lti_client_id')} value={platform.clientId} t={t} />
      </FormSection>

      <FormSection title={t('lti_section_endpoints')}>
        <CopyRow label={t('lti_auth_ep')} value={platform.authEndpoint} t={t} />
        <CopyRow label={t('lti_token_ep')} value={platform.tokenEndpoint} t={t} />
        <CopyRow label={t('lti_jwks_ep')} value={platform.jwksEndpoint} t={t} />
      </FormSection>

      <FormSection title={t('lti_section_tool_kid')}>
        <CopyRow label={t('lti_tool_kid')} value={platform.toolKid} t={t} />
      </FormSection>

      <FormSection title={t('lti_section_deployment')}>
        <div style={{ padding: '10px 12px', background: T.gray, borderRadius: 8, fontSize: 12,
                      fontFamily: 'Consolas, monospace', color: T.ink,
                      border: `1px solid ${T.grayDark}` }}>
          {platform.deploymentIds?.length ? platform.deploymentIds.join(', ') : <span style={{ color: T.inkMuted }}>{t('none_parens')}</span>}
        </div>
      </FormSection>

      <ModalActions onCancel={onClose} submitLabel={t('close')} onSubmit={onClose} t={t} />
    </Modal>
  );
}

function CopyRow({ label, value, t }) {
  const [copied, setCopied] = useState(false);
  return (
    <div style={{ marginBottom: 10 }}>
      <div style={{ fontSize: 10, color: T.inkMuted, textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: 4, fontWeight: 600 }}>{label}</div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <code style={{ flex: 1, padding: '8px 10px', background: T.gray, borderRadius: 6, fontSize: 12,
                       wordBreak: 'break-all', fontFamily: 'Consolas, monospace' }}>{value}</code>
        <button onClick={() => { navigator.clipboard.writeText(value); setCopied(true); setTimeout(() => setCopied(false), 1200); }}
          style={{ padding: 8, background: 'transparent', border: 'none', cursor: 'pointer',
                   color: copied ? T.green : T.inkMuted, borderRadius: 6 }}
          title={copied ? (t ? t('copied') : 'Copied!') : (t ? t('copy') : 'Copy')}>
          {copied ? <CheckCircle2 size={14} /> : <Copy size={14} />}
        </button>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Audit log page
// ─────────────────────────────────────────────────────────────
// ─────────────────────────────────────────────────────────────
// AI Provider config — per-institution API key + budget
// ─────────────────────────────────────────────────────────────
const MODEL_OPTIONS = {
  anthropic: [
    { value: 'claude-sonnet-4-6', label: 'Claude Sonnet 4.6' },
    { value: 'claude-sonnet-4-20250514', label: 'Claude Sonnet 4' },
    { value: 'claude-3-7-sonnet-20250219', label: 'Claude 3.7 Sonnet' },
    { value: 'claude-haiku-4-5-20251001', label: 'Claude Haiku 4.5' },
    { value: 'claude-3-5-haiku-20241022', label: 'Claude 3.5 Haiku' },
  ],
  openai: [
    { value: 'gpt-5.5', label: 'GPT-5.5' },
    { value: 'gpt-5.4', label: 'GPT-5.4' },
    { value: 'gpt-5.4-mini', label: 'GPT-5.4 mini' },
    { value: 'gpt-5.4-nano', label: 'GPT-5.4 nano' },
    { value: 'gpt-5.1', label: 'GPT-5.1' },
    { value: 'gpt-5-mini', label: 'GPT-5 mini' },
    { value: 'gpt-4o', label: 'GPT-4o' },
    { value: 'gpt-4o-mini', label: 'GPT-4o mini' },
  ],
  google: [
    { value: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro' },
    { value: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash' },
    { value: 'gemini-2.0-pro', label: 'Gemini 2.0 Pro' },
    { value: 'gemini-2.0-flash', label: 'Gemini 2.0 Flash' },
  ],
};

function modelOptionsFor(provider, currentValue, t) {
  const options = [{ value: '', label: t('model_provider_default') }, ...(MODEL_OPTIONS[provider] || [])];
  if (currentValue && !options.some(option => option.value === currentValue)) {
    options.push({ value: currentValue, label: t('model_current_custom', currentValue) });
  }
  return options;
}

function LlmConfigView({ t }) {
  const [cfg, setCfg] = useState(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState(null);
  const [saving, setSaving] = useState(false);
  const [ok, setOk] = useState(null);
  const [diagnosing, setDiagnosing] = useState(false);
  const [diagnostic, setDiagnostic] = useState(null);
  const [health, setHealth] = useState({ events: [], summary: null });
  const [healthLoading, setHealthLoading] = useState(true);
  const [healthErr, setHealthErr] = useState(null);

  // Editable local state
  const [provider, setProvider] = useState('anthropic');
  const [apiKey, setApiKey] = useState('');
  const [defaultModel, setDefaultModel] = useState('');
  const [fallbackProvider, setFallbackProvider] = useState('openai');
  const [fallbackApiKey, setFallbackApiKey] = useState('');
  const [fallbackModel, setFallbackModel] = useState('gpt-5.4-mini');
  const [budget, setBudget] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const d = await api.get('/api/admin/llm-config');
      setCfg(d);
      if (d.provider) setProvider(d.provider);
      setDefaultModel(d.defaultModel || '');
      if (d.fallbackProvider) setFallbackProvider(d.fallbackProvider);
      setFallbackModel(d.fallbackModel || 'gpt-5.4-mini');
      setBudget(d.monthlyBudgetUsd != null ? String(d.monthlyBudgetUsd) : '');
    } catch (e) { setErr(e.message); }
    finally { setLoading(false); }
  }, []);
  const loadHealth = useCallback(async () => {
    setHealthLoading(true);
    setHealthErr(null);
    try {
      const d = await api.get('/api/admin/llm-health?limit=20');
      setHealth(d);
    } catch (e) {
      setHealthErr(e.message);
    } finally {
      setHealthLoading(false);
    }
  }, []);
  useEffect(() => { load(); loadHealth(); }, [load, loadHealth]);

  async function save() {
    setErr(null); setOk(null); setSaving(true);
    try {
      const body = {
        provider,
        defaultModel: defaultModel.trim() || null,
        fallbackProvider,
        fallbackModel: fallbackModel.trim() || null,
        monthlyBudgetUsd: budget === '' ? null : parseFloat(budget),
      };
      if (apiKey.trim()) body.apiKey = apiKey.trim();
      if (fallbackApiKey.trim()) body.fallbackApiKey = fallbackApiKey.trim();
      await api.patch('/api/admin/llm-config', body);
      setApiKey('');
      setFallbackApiKey('');
      setOk(t('saved'));
      setTimeout(() => setOk(null), 2500);
      await load();
      await loadHealth();
    } catch (e) { setErr(e.message); }
    finally { setSaving(false); }
  }

  async function clearKey() {
    if (!window.confirm(t('clear_key_confirm'))) return;
    setSaving(true); setErr(null);
    try {
      await api.patch('/api/admin/llm-config', { clearKey: true });
      await load();
      await loadHealth();
    } catch (e) { setErr(e.message); }
    finally { setSaving(false); }
  }

  async function clearFallbackKey() {
    if (!window.confirm(t('clear_fallback_key_confirm'))) return;
    setSaving(true); setErr(null);
    try {
      await api.patch('/api/admin/llm-config', { clearFallbackKey: true });
      await load();
      await loadHealth();
    } catch (e) { setErr(e.message); }
    finally { setSaving(false); }
  }

  async function resetUsage() {
    if (!window.confirm(t('reset_usage_confirm'))) return;
    setSaving(true); setErr(null);
    try {
      await api.post('/api/admin/llm-config/reset-usage', {});
      await load();
      await loadHealth();
    } catch (e) { setErr(e.message); }
    finally { setSaving(false); }
  }

  async function runDiagnostics(target = 'primary') {
    setDiagnosing(true);
    setErr(null);
    setDiagnostic(null);
    try {
      const result = await api.post('/api/admin/llm-config/diagnostics', { target });
      setDiagnostic(result);
    } catch (e) {
      const authExpired = ['bad_token', 'no_token', 'bad_token_type'].includes(e.code);
      setDiagnostic({
        ok: false,
        code: e.code || 'diagnostic_failed',
        message: authExpired ? t('diagnostic_auth_failed') : e.message,
        detail: e.data?.error?.detail,
        provider: e.data?.error?.provider,
        upstreamStatus: e.data?.error?.upstreamStatus || e.status,
        retryable: e.data?.error?.retryable,
      });
    } finally {
      loadHealth();
      setDiagnosing(false);
    }
  }

  const PROVIDERS = [
    { id: 'anthropic', label: 'Anthropic', sub: 'Claude',
      keyHint: 'sk-ant-api03-…', signup: 'https://console.anthropic.com/settings/keys' },
    { id: 'openai', label: 'OpenAI', sub: 'GPT',
      keyHint: 'sk-…', signup: 'https://platform.openai.com/api-keys' },
    { id: 'google', label: 'Google', sub: 'Gemini',
      keyHint: 'AIza…', signup: 'https://aistudio.google.com/apikey' },
  ];
  const selected = PROVIDERS.find(p => p.id === provider);
  const selectedFallback = PROVIDERS.find(p => p.id === fallbackProvider);
  const primaryModelOptions = modelOptionsFor(provider, defaultModel, t);
  const fallbackModelOptions = modelOptionsFor(fallbackProvider, fallbackModel, t);
  const diagnosticModelValue = diagnostic?.model
    || (diagnostic?.target === 'fallback' ? fallbackModel : defaultModel)
    || t('model_provider_default');

  if (loading) return <LoadingState t={t} />;

  const pct = cfg?.usagePercent ?? 0;
  const barColor = pct >= 90 ? T.red : pct >= 70 ? T.amber : T.blue;

  return (
    <div className="fade-up" style={{ padding: '32px 32px 48px' }}>
      <div style={{ maxWidth: 880, margin: '0 auto' }}>
        <div className="kicker" style={{ marginBottom: 8 }}>{t('llm_kicker')}</div>
        <h1 className="display" style={{ fontSize: 32, margin: 0, marginBottom: 4 }}>{t('llm_title')}</h1>
        <p className="body" style={{ fontSize: 14, color: T.inkMuted, marginBottom: 28, lineHeight: 1.5 }}>
          {t('llm_subtitle')}
        </p>

        {/* Usage meter */}
        {cfg?.keyConfigured && (
          <div className="card" style={{ padding: 22, marginBottom: 20 }}>
            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 10 }}>
              <div>
                <div className="caption" style={{ fontSize: 10, color: T.inkMuted, textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: 4 }}>
                  {t('this_month_spend')}
                </div>
                <div className="num" style={{ fontSize: 28, color: T.ink, lineHeight: 1 }}>
                  ${(cfg.monthlyUsageUsd ?? 0).toFixed(2)}
                  <span className="caption" style={{ fontSize: 13, color: T.inkMuted, fontWeight: 400, marginLeft: 6 }}>
                    / {cfg.monthlyBudgetUsd != null ? `$${cfg.monthlyBudgetUsd.toFixed(2)}` : t('no_cap')}
                  </span>
                </div>
              </div>
              <button onClick={resetUsage} disabled={saving}
                style={{ padding: '6px 12px', borderRadius: 8, border: 'none',
                         background: T.gray, color: T.inkSoft, fontSize: 11, cursor: 'pointer',
                         display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <RefreshCw size={11} /> {t('reset')}
              </button>
            </div>
            {cfg.monthlyBudgetUsd != null && (
              <>
                <div style={{ height: 6, background: 'rgba(0,0,0,0.06)', borderRadius: 3, overflow: 'hidden', marginBottom: 6 }}>
                  <div style={{ width: `${Math.min(100, pct)}%`, height: '100%',
                                background: barColor, transition: 'width 300ms' }} />
                </div>
                <div className="caption" style={{ fontSize: 11, color: T.inkMuted }}>
                  {t('pct_used', pct)}
                </div>
              </>
            )}
          </div>
        )}

        {/* Provider selector */}
        <div className="card" style={{ padding: 24, marginBottom: 20 }}>
          <div className="subhead" style={{ fontSize: 14, color: T.ink, marginBottom: 14 }}>{t('provider_label')}</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 10, marginBottom: 20 }}>
            {PROVIDERS.map(p => {
              const active = provider === p.id;
              return (
                <button key={p.id} onClick={() => { setProvider(p.id); setDefaultModel(''); }}
                  style={{ padding: 14, borderRadius: 10, border: active ? `2px solid ${T.blue}` : '1px solid rgba(0,0,0,0.08)',
                           background: active ? T.blueTint : T.white, cursor: 'pointer', textAlign: 'left',
                           transition: 'all 150ms' }}>
                  <div className="subhead" style={{ fontSize: 14, color: T.ink, marginBottom: 2 }}>{p.label}</div>
                  <div className="caption" style={{ fontSize: 11, color: T.inkMuted }}>{p.sub}</div>
                </button>
              );
            })}
          </div>

          <div className="subhead" style={{ fontSize: 14, color: T.ink, marginBottom: 8 }}>{t('api_key_label')}</div>
          {cfg?.keyConfigured ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
              <div style={{ padding: '8px 12px', background: T.gray, borderRadius: 8, fontSize: 13,
                            fontFamily: 'Consolas, monospace', color: T.inkSoft, flex: 1 }}>
                <CheckCircle2 size={12} color={T.green} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                {cfg.keyMasked || '••••'}
              </div>
              <button onClick={clearKey} disabled={saving}
                style={{ padding: '8px 12px', borderRadius: 8, border: 'none',
                         background: T.redTint, color: T.red, fontSize: 12, cursor: 'pointer' }}>
                {t('clear')}
              </button>
            </div>
          ) : (
            <div style={{ padding: 12, background: T.amberTint, borderRadius: 8, marginBottom: 10,
                          fontSize: 12, color: T.amber }}>
              <AlertTriangle size={12} style={{ verticalAlign: 'middle', marginRight: 6 }} />
              {t('no_key_warning')}
            </div>
          )}

          <input type="password" value={apiKey} onChange={e => setApiKey(e.target.value)}
            placeholder={t('paste_new_key', selected?.label, selected?.keyHint)}
            style={{ width: '100%', padding: '11px 14px', borderRadius: 8,
                     border: `1px solid ${T.grayDark}`, background: T.gray,
                     fontSize: 13, fontFamily: 'Consolas, monospace', outline: 'none', color: T.ink,
                     marginBottom: 6 }} />
          <div className="caption" style={{ fontSize: 11, color: T.inkMuted }}>
            {t('dont_have_one')} <a href={selected?.signup} target="_blank" rel="noreferrer"
              style={{ color: T.blueLink, textDecoration: 'none' }}>
              {t('get_key', selected?.label)}
            </a>
          </div>
        </div>

        {/* Backup provider */}
        <div className="card" style={{ padding: 24, marginBottom: 20 }}>
          <div style={{ marginBottom: 14 }}>
            <div className="subhead" style={{ fontSize: 14, color: T.ink, marginBottom: 4 }}>{t('fallback_provider_label')}</div>
            <div className="caption" style={{ fontSize: 12, color: T.inkMuted, lineHeight: 1.45 }}>{t('fallback_subtitle')}</div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 10, marginBottom: 20 }}>
            {PROVIDERS.map(p => {
              const active = fallbackProvider === p.id;
              return (
                <button key={p.id} onClick={() => { setFallbackProvider(p.id); setFallbackModel(''); }}
                  style={{ padding: 14, borderRadius: 10, border: active ? `2px solid ${T.blue}` : '1px solid rgba(0,0,0,0.08)',
                           background: active ? T.blueTint : T.white, cursor: 'pointer', textAlign: 'left',
                           transition: 'all 150ms' }}>
                  <div className="subhead" style={{ fontSize: 14, color: T.ink, marginBottom: 2 }}>{p.label}</div>
                  <div className="caption" style={{ fontSize: 11, color: T.inkMuted }}>{p.sub}</div>
                </button>
              );
            })}
          </div>

          {cfg?.fallbackKeyConfigured ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
              <div style={{ padding: '8px 12px', background: T.gray, borderRadius: 8, fontSize: 13,
                            fontFamily: 'Consolas, monospace', color: T.inkSoft, flex: 1 }}>
                <CheckCircle2 size={12} color={T.green} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                {cfg.fallbackKeyMasked || '••••'}
              </div>
              <button onClick={clearFallbackKey} disabled={saving}
                style={{ padding: '8px 12px', borderRadius: 8, border: 'none',
                         background: T.redTint, color: T.red, fontSize: 12, cursor: 'pointer' }}>
                {t('clear')}
              </button>
            </div>
          ) : (
            <div style={{ padding: 12, background: T.amberTint, borderRadius: 8, marginBottom: 10,
                          fontSize: 12, color: T.amber }}>
              <AlertTriangle size={12} style={{ verticalAlign: 'middle', marginRight: 6 }} />
              {t('no_fallback_warning')}
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }}>
            <div>
              <div style={{ fontSize: 11, color: T.inkMuted, fontWeight: 500, marginBottom: 4 }}>
                {t('fallback_api_key_label')}
              </div>
              <input type="password" value={fallbackApiKey} onChange={e => setFallbackApiKey(e.target.value)}
                placeholder={t('paste_new_key', selectedFallback?.label, selectedFallback?.keyHint)}
                style={{ width: '100%', padding: '10px 14px', borderRadius: 8,
                         border: `1px solid ${T.grayDark}`, background: T.gray,
                         fontSize: 13, fontFamily: 'Consolas, monospace', outline: 'none', color: T.ink }} />
            </div>
            <div>
              <div style={{ fontSize: 11, color: T.inkMuted, fontWeight: 500, marginBottom: 4 }}>
                {t('fallback_model')}
              </div>
              <select value={fallbackModel} onChange={e => setFallbackModel(e.target.value)}
                style={{ width: '100%', padding: '10px 14px', borderRadius: 8,
                         border: `1px solid ${T.grayDark}`, background: T.gray, fontSize: 13,
                         fontFamily: 'Consolas, monospace', outline: 'none', color: T.ink }}>
                {fallbackModelOptions.map(option => (
                  <option key={option.value || 'default'} value={option.value}>{option.label}</option>
                ))}
              </select>
              <div className="caption" style={{ fontSize: 10, color: T.inkMuted, marginTop: 4 }}>
                {t('model_blank_hint')} {t('model_select_hint')}
              </div>
            </div>
          </div>
        </div>

        {/* Budget + default model */}
        <div className="card" style={{ padding: 24, marginBottom: 20 }}>
          <div className="subhead" style={{ fontSize: 14, color: T.ink, marginBottom: 14 }}>{t('budget_model')}</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
            <div>
              <div style={{ fontSize: 11, color: T.inkMuted, fontWeight: 500, marginBottom: 4 }}>
                {t('monthly_budget')}
              </div>
              <div style={{ position: 'relative' }}>
                <DollarSign size={14} color={T.inkMuted}
                  style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }} />
                <input type="number" step="10" min="0" value={budget}
                  onChange={e => setBudget(e.target.value)} placeholder={t('budget_placeholder')}
                  style={{ width: '100%', padding: '10px 14px 10px 32px', borderRadius: 8,
                           border: `1px solid ${T.grayDark}`, background: T.gray, fontSize: 13,
                           outline: 'none', color: T.ink, fontFamily: FONT_STACK }} />
              </div>
              <div className="caption" style={{ fontSize: 10, color: T.inkMuted, marginTop: 4 }}>
                {t('budget_hint')}
              </div>
            </div>
            <div>
              <div style={{ fontSize: 11, color: T.inkMuted, fontWeight: 500, marginBottom: 4 }}>
                {t('default_model')}
              </div>
              <select value={defaultModel} onChange={e => setDefaultModel(e.target.value)}
                style={{ width: '100%', padding: '10px 14px', borderRadius: 8,
                         border: `1px solid ${T.grayDark}`, background: T.gray, fontSize: 13,
                         fontFamily: 'Consolas, monospace', outline: 'none', color: T.ink }}>
                {primaryModelOptions.map(option => (
                  <option key={option.value || 'default'} value={option.value}>{option.label}</option>
                ))}
              </select>
              <div className="caption" style={{ fontSize: 10, color: T.inkMuted, marginTop: 4 }}>
                {t('model_blank_hint')} {t('model_select_hint')}
              </div>
            </div>
          </div>
        </div>

        <div className="card" style={{ padding: 24, marginBottom: 20 }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 14, marginBottom: diagnostic ? 14 : 0 }}>
            <div>
              <div className="subhead" style={{ fontSize: 14, color: T.ink, marginBottom: 4 }}>{t('llm_diagnostics')}</div>
              <div className="caption" style={{ fontSize: 12, color: T.inkMuted, lineHeight: 1.45 }}>{t('llm_diagnostics_sub')}</div>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
              <button onClick={() => runDiagnostics('primary')} disabled={diagnosing || saving}
                style={{ padding: '8px 14px', borderRadius: 980, border: 'none',
                         background: diagnosing ? T.grayDark : T.gray, color: T.inkSoft,
                         fontSize: 12, fontWeight: 600, cursor: diagnosing ? 'wait' : 'pointer',
                         display: 'inline-flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                <Activity size={12} /> {diagnosing ? t('working') : t('primary_diagnostics')}
              </button>
              <button onClick={() => runDiagnostics('fallback')} disabled={diagnosing || saving}
                style={{ padding: '8px 14px', borderRadius: 980, border: 'none',
                         background: diagnosing ? T.grayDark : T.gray, color: T.inkSoft,
                         fontSize: 12, fontWeight: 600, cursor: diagnosing ? 'wait' : 'pointer',
                         display: 'inline-flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                <Activity size={12} /> {diagnosing ? t('working') : t('fallback_diagnostics')}
              </button>
            </div>
          </div>

          {diagnostic && (
            <div style={{ padding: 14, borderRadius: 10,
                          background: diagnostic.ok ? T.greenTint : T.redTint,
                          color: diagnostic.ok ? T.green : T.red,
                          fontSize: 12, lineHeight: 1.55 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontWeight: 700, marginBottom: 8 }}>
                {diagnostic.ok ? <CheckCircle2 size={14} /> : <AlertTriangle size={14} />}
                {diagnostic.ok ? t('diagnostic_ok') : t(['bad_token', 'no_token', 'bad_token_type'].includes(diagnostic.code) ? 'diagnostic_auth_failed' : 'diagnostic_failed')}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 8, color: T.inkSoft }}>
                <DiagnosticKV label={t('diagnostic_code')} value={diagnostic.code} />
                <DiagnosticKV label={t('diagnostic_provider')} value={diagnostic.provider || provider} />
                <DiagnosticKV label={t('diagnostic_model')} value={diagnosticModelValue} />
                <DiagnosticKV label={t('diagnostic_status')} value={diagnostic.upstreamStatus || 'OK'} />
                {diagnostic.retryable !== undefined && <DiagnosticKV label={t('diagnostic_retryable')} value={diagnostic.retryable ? 'yes' : 'no'} />}
              </div>
              {(diagnostic.message || diagnostic.detail) && (
                <div style={{ marginTop: 10, padding: 10, borderRadius: 8, background: 'rgba(255,255,255,0.62)', color: T.inkSoft, wordBreak: 'break-word' }}>
                  <div style={{ fontWeight: 700, color: T.inkMuted, fontSize: 10, textTransform: 'uppercase', marginBottom: 4 }}>{t('diagnostic_detail')}</div>
                  {diagnostic.message}
                  {diagnostic.detail && <div style={{ marginTop: 5, fontFamily: 'Consolas, monospace', fontSize: 11 }}>{diagnostic.detail}</div>}
                </div>
              )}
            </div>
          )}
        </div>

        <AiHealthPanel
          health={health}
          loading={healthLoading}
          error={healthErr}
          onReload={loadHealth}
          t={t}
        />

        {err && <ErrorBar message={err} />}
        {ok && (
          <div style={{ padding: '10px 14px', background: T.greenTint, color: T.green,
                        borderRadius: 8, fontSize: 13, marginBottom: 12 }}>
            <CheckCircle2 size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} /> {ok}
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <button onClick={load} disabled={saving}
            style={{ padding: '10px 18px', borderRadius: 980, border: 'none',
                     background: T.gray, color: T.inkSoft, fontSize: 13, cursor: 'pointer' }}>
            {t('reload')}
          </button>
          <button onClick={save} disabled={saving}
            style={{ padding: '10px 22px', borderRadius: 980, border: 'none',
                     background: saving ? T.grayDark : T.blue,
                     color: saving ? T.inkMuted : T.white,
                     fontSize: 13, fontWeight: 500, cursor: saving ? 'wait' : 'pointer' }}>
            {saving ? t('saving') : t('save')}
          </button>
        </div>
      </div>
    </div>
  );
}

function AiHealthPanel({ health, loading, error, onReload, t }) {
  const events = health?.events || [];
  const summary = health?.summary || {};
  return (
    <div className="card" style={{ padding: 24, marginBottom: 20 }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 14, marginBottom: 14 }}>
        <div>
          <div className="subhead" style={{ fontSize: 14, color: T.ink, marginBottom: 4 }}>{t('llm_health_title')}</div>
          <div className="caption" style={{ fontSize: 12, color: T.inkMuted, lineHeight: 1.45 }}>{t('llm_health_sub')}</div>
        </div>
        <button onClick={onReload} disabled={loading}
          style={{ padding: '8px 12px', borderRadius: 980, border: 'none',
                   background: loading ? T.grayDark : T.gray, color: T.inkSoft, fontSize: 12,
                   cursor: loading ? 'wait' : 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
          <RefreshCw size={12} /> {loading ? t('loading') : t('reload')}
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10, marginBottom: 14 }}>
        <div style={{ padding: 12, background: T.gray, borderRadius: 8 }}>
          <div style={{ fontSize: 10, color: T.inkMuted, textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 700 }}>{t('llm_health_summary')}</div>
          <div style={{ marginTop: 4, fontSize: 18, fontWeight: 700, color: T.ink }}>{summary.windowHours || 24}h</div>
        </div>
        <div style={{ padding: 12, background: (summary.failures24h || 0) ? T.redTint : T.gray, borderRadius: 8 }}>
          <div style={{ fontSize: 10, color: T.inkMuted, textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 700 }}>{t('llm_health_failures')}</div>
          <div style={{ marginTop: 4, fontSize: 18, fontWeight: 700, color: (summary.failures24h || 0) ? T.red : T.ink }}>{summary.failures24h || 0}</div>
        </div>
        <div style={{ padding: 12, background: (summary.fallbacks24h || 0) ? T.blueTint : T.gray, borderRadius: 8 }}>
          <div style={{ fontSize: 10, color: T.inkMuted, textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 700 }}>{t('llm_health_fallbacks')}</div>
          <div style={{ marginTop: 4, fontSize: 18, fontWeight: 700, color: (summary.fallbacks24h || 0) ? T.blue : T.ink }}>{summary.fallbacks24h || 0}</div>
        </div>
      </div>

      {error ? (
        <ErrorBar message={error} />
      ) : loading && events.length === 0 ? (
        <div style={{ color: T.inkMuted, fontSize: 13, padding: '10px 0' }}>{t('loading')}</div>
      ) : events.length === 0 ? (
        <div style={{ padding: 14, background: T.greenTint, color: T.green, borderRadius: 8, fontSize: 12 }}>
          <CheckCircle2 size={13} style={{ verticalAlign: 'middle', marginRight: 6 }} />
          {t('llm_health_no_events')}
        </div>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <tbody>
              {events.map((event) => {
                const meta = event.metadata || {};
                const isFallback = event.action?.endsWith('.fallback');
                const tone = isFallback ? { bg: T.blueTint, fg: T.blue } : { bg: T.redTint, fg: T.red };
                const flow = healthFlowLabel(event, t);
                const code = meta.code || meta.reason || (isFallback ? 'fallback' : 'unknown');
                const provider = meta.usedProvider || meta.provider || meta.primaryProvider || '';
                const model = meta.modelUsed || meta.model || meta.requestedModel || '';
                return (
                  <tr key={event.id} style={{ borderTop: `1px solid ${T.grayDark}` }}>
                    <td style={{ padding: '12px 10px 12px 0', whiteSpace: 'nowrap', verticalAlign: 'top' }}>
                      <span style={{ padding: '3px 8px', borderRadius: 5, background: tone.bg, color: tone.fg, fontSize: 10, fontWeight: 700 }}>
                        {isFallback ? t('llm_health_fallback') : t('llm_health_failure')}
                      </span>
                    </td>
                    <td style={{ padding: '12px 10px', minWidth: 130, verticalAlign: 'top' }}>
                      <div style={{ fontSize: 12, color: T.ink, fontWeight: 700 }}>{flow}</div>
                      <div style={{ fontSize: 11, color: T.inkMuted }}>{new Date(event.createdAt).toLocaleString()}</div>
                    </td>
                    <td style={{ padding: '12px 10px', verticalAlign: 'top' }}>
                      <div style={{ fontSize: 12, color: T.ink, fontFamily: 'Consolas, monospace', wordBreak: 'break-word' }}>{code}</div>
                      <div style={{ fontSize: 11, color: T.inkMuted, marginTop: 3 }}>
                        {[provider, model, meta.upstreamStatus ? `HTTP ${meta.upstreamStatus}` : '', meta.scenarioId].filter(Boolean).join(' · ')}
                      </div>
                    </td>
                    <td style={{ padding: '12px 0 12px 10px', minWidth: 130, verticalAlign: 'top' }}>
                      <div style={{ fontSize: 12, color: T.inkSoft }}>{event.actor?.displayName || event.actor?.email || '-'}</div>
                      <div style={{ fontSize: 11, color: T.inkMuted }}>{event.actor?.role || ''}</div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function healthFlowLabel(event, t) {
  const flow = event?.metadata?.flow;
  if (flow === 'evaluation') return t('llm_health_flow_evaluation');
  if (event?.action?.startsWith('admin.llm')) return t('llm_health_flow_diagnostics');
  return t('llm_health_flow_conversation');
}

function DiagnosticKV({ label, value }) {
  return (
    <div style={{ minWidth: 0 }}>
      <div style={{ fontSize: 10, color: T.inkMuted, textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 700 }}>
        {label}
      </div>
      <div style={{ fontSize: 12, color: T.ink, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
        {value == null || value === '' ? '—' : String(value)}
      </div>
    </div>
  );
}

function AuditView({ t }) {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionFilter, setActionFilter] = useState('');
  const [actorFilter, setActorFilter] = useState('');
  const [targetTypeFilter, setTargetTypeFilter] = useState('');
  const [targetIdFilter, setTargetIdFilter] = useState('');
  const [since, setSince] = useState('');
  const [until, setUntil] = useState('');
  const [limit, setLimit] = useState('100');
  const [selectedMetadata, setSelectedMetadata] = useState(null);

  const buildParams = useCallback((extra = {}) => {
    const params = new URLSearchParams();
    if (actionFilter) params.set('action', actionFilter);
    if (actorFilter.trim()) params.set('actor', actorFilter.trim());
    if (targetTypeFilter.trim()) params.set('targetType', targetTypeFilter.trim());
    if (targetIdFilter.trim()) params.set('targetId', targetIdFilter.trim());
    if (since) params.set('since', new Date(`${since}T00:00:00`).toISOString());
    if (until) params.set('until', new Date(`${until}T23:59:59`).toISOString());
    if (limit) params.set('limit', limit);
    Object.entries(extra).forEach(([key, value]) => params.set(key, value));
    return params;
  }, [actionFilter, actorFilter, targetTypeFilter, targetIdFilter, since, until, limit]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const d = await api.get(`/api/admin/audit?${buildParams().toString()}`);
      setLogs(d.logs || []);
    } finally { setLoading(false); }
  }, [buildParams]);
  useEffect(() => { load(); }, [load]);

  const clearFilters = () => {
    setActionFilter(''); setActorFilter(''); setTargetTypeFilter(''); setTargetIdFilter('');
    setSince(''); setUntil(''); setLimit('100');
  };

  const exportCsv = async () => {
    const params = buildParams({ format: 'csv' });
    await api.download(`/api/admin/audit?${params.toString()}`, `clincomm-audit-${new Date().toISOString().slice(0, 10)}.csv`);
  };

  return (
    <div className="fade-up" style={{ padding: '32px 32px 48px' }}>
      <div style={{ maxWidth: 1280, margin: '0 auto' }}>
        <h1 className="display" style={{ fontSize: 32, margin: 0, marginBottom: 4 }}>{t('audit_title')}</h1>
        <p className="body" style={{ fontSize: 14, color: T.inkMuted, marginBottom: 20 }}>
          {t('audit_subtitle')}
        </p>
        <div className="card" style={{ padding: 16, marginBottom: 14 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 10 }}>
            <select value={actionFilter} onChange={(e) => setActionFilter(e.target.value)}
              style={{ padding: '9px 12px', background: T.gray, border: 'none', borderRadius: 10, fontSize: 13 }}>
              <option value="">{t('all_actions')}</option>
              <option value="auth">auth.*</option>
              <option value="session">session.*</option>
              <option value="cohort">cohort.*</option>
              <option value="assignment">assignment.*</option>
              <option value="admin">admin.*</option>
              <option value="privacy">privacy.*</option>
              <option value="lti">lti.*</option>
              <option value="export">export.*</option>
              <option value="evaluation">evaluation.*</option>
              <option value="review">review.*</option>
            </select>
            <input value={actorFilter} onChange={(e) => setActorFilter(e.target.value)} placeholder={t('audit_actor_id')}
              style={{ padding: '9px 12px', background: T.gray, border: 'none', borderRadius: 10, fontSize: 13 }} />
            <input value={targetTypeFilter} onChange={(e) => setTargetTypeFilter(e.target.value)} placeholder={t('audit_target_type')}
              style={{ padding: '9px 12px', background: T.gray, border: 'none', borderRadius: 10, fontSize: 13 }} />
            <input value={targetIdFilter} onChange={(e) => setTargetIdFilter(e.target.value)} placeholder={t('audit_target_id')}
              style={{ padding: '9px 12px', background: T.gray, border: 'none', borderRadius: 10, fontSize: 13 }} />
            <label style={{ fontSize: 11, color: T.inkMuted }}>
              {t('audit_since')}
              <input type="date" value={since} onChange={(e) => setSince(e.target.value)}
                style={{ display: 'block', width: '100%', marginTop: 4, padding: '8px 10px', background: T.gray, border: 'none', borderRadius: 10, fontSize: 13 }} />
            </label>
            <label style={{ fontSize: 11, color: T.inkMuted }}>
              {t('audit_until')}
              <input type="date" value={until} onChange={(e) => setUntil(e.target.value)}
                style={{ display: 'block', width: '100%', marginTop: 4, padding: '8px 10px', background: T.gray, border: 'none', borderRadius: 10, fontSize: 13 }} />
            </label>
            <label style={{ fontSize: 11, color: T.inkMuted }}>
              {t('audit_limit')}
              <input type="number" min="1" max="1000" value={limit} onChange={(e) => setLimit(e.target.value)}
                style={{ display: 'block', width: '100%', marginTop: 4, padding: '8px 10px', background: T.gray, border: 'none', borderRadius: 10, fontSize: 13 }} />
            </label>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginTop: 12, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 12, color: T.inkMuted }}>{t('audit_export_note')}</span>
            <div style={{ display: 'flex', gap: 8 }}>
              <button onClick={clearFilters} style={{ padding: '9px 14px', borderRadius: 980, border: 'none', background: T.gray, color: T.inkSoft, fontSize: 13, cursor: 'pointer' }}>{t('audit_clear_filters')}</button>
              <button onClick={load} style={{ padding: '9px 14px', borderRadius: 980, border: 'none', background: T.gray, color: T.inkSoft, fontSize: 13, cursor: 'pointer' }}>{t('reload')}</button>
              <button onClick={exportCsv} style={{ padding: '9px 14px', borderRadius: 980, border: 'none', background: T.blue, color: T.white, fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
                <Download size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />{t('audit_export_csv')}
              </button>
            </div>
          </div>
        </div>
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 860 }}>
              <thead>
                <tr style={{ background: T.gray }}>
                  <Th>{t('th_when')}</Th><Th>{t('th_actor')}</Th><Th>{t('th_action')}</Th><Th>{t('th_target')}</Th><Th>{t('th_ip')}</Th><Th>{t('audit_metadata')}</Th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={6} style={{ padding: 40, textAlign: 'center', color: T.inkMuted, fontSize: 13 }}>{t('loading')}</td></tr>
                ) : logs.length === 0 ? (
                  <tr><td colSpan={6} style={{ padding: 40, textAlign: 'center', color: T.inkMuted, fontSize: 13 }}>{t('no_audit_entries')}</td></tr>
                ) : logs.map((l) => (
                  <tr key={l.id} style={{ borderTop: '1px solid rgba(0,0,0,0.05)' }}>
                    <Td color={T.inkMuted}>{new Date(l.createdAt).toLocaleString()}</Td>
                    <Td>{l.actor?.displayName ?? '—'} <span style={{ color: T.inkFaint, fontSize: 11 }}>({l.actor?.role ?? 'system'})</span></Td>
                    <Td><code style={{ fontSize: 11, background: T.gray, padding: '2px 6px', borderRadius: 4 }}>{l.action}</code></Td>
                    <Td color={T.inkMuted}>{l.targetType ? `${l.targetType}/${(l.targetId || '').slice(0, 12)}${(l.targetId || '').length > 12 ? '…' : ''}` : '—'}</Td>
                    <Td color={T.inkFaint}>{l.metadata?.ip ?? '—'}</Td>
                    <Td><button onClick={() => setSelectedMetadata(l.metadata || {})} style={{ border: 'none', background: T.gray, borderRadius: 8, padding: '5px 9px', fontSize: 12, cursor: 'pointer' }}>{t('audit_metadata')}</button></Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
      {selectedMetadata && (
        <Modal title={t('audit_metadata')} onClose={() => setSelectedMetadata(null)} wide>
          <pre style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word', background: T.gray, borderRadius: 10, padding: 12, fontSize: 12, maxHeight: '60vh', overflow: 'auto' }}>
            {JSON.stringify(selectedMetadata, null, 2)}
          </pre>
        </Modal>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Shared components
// ─────────────────────────────────────────────────────────────
function Modal({ title, onClose, children, wide }) {
  // Rendered via a React portal to document.body. Necessary because
  // this Admin console wraps each view in a `.fade-up` div with a CSS
  // animation that leaves `transform` set on the element. Any ancestor
  // with a non-none transform captures `position: fixed` descendants,
  // causing the backdrop to not cover the full viewport. The portal
  // escapes that containing block by rendering at <body> level.
  return createPortal(
    <div onClick={onClose}
      style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)',
               zIndex: 100, display: 'flex', alignItems: 'flex-start', justifyContent: 'center',
               padding: '6vh 20px 20px', animation: 'fadeIn 150ms ease-out' }}>
      <div onClick={(e) => e.stopPropagation()}
        style={{ background: T.white, borderRadius: 14,
                 maxWidth: wide ? 640 : 440, width: '100%', maxHeight: '90vh',
                 display: 'flex', flexDirection: 'column',
                 boxShadow: '0 24px 64px rgba(0,0,0,0.2)', overflow: 'hidden' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                      padding: '18px 24px', borderBottom: `1px solid ${T.grayDark}`,
                      flexShrink: 0, background: T.white }}>
          <div className="title" style={{ fontSize: 18 }}>{title}</div>
          <button onClick={onClose} aria-label="Close"
            style={{ background: 'transparent', border: 'none', cursor: 'pointer',
                     color: T.inkMuted, padding: 4, lineHeight: 0 }}>
            <XIcon size={18} />
          </button>
        </div>
        <div style={{ padding: 24, overflowY: 'auto', flex: 1 }}>
          {children}
        </div>
      </div>
    </div>,
    document.body
  );
}
function TextField({ label, value, onChange, type = 'text', placeholder }) {
  const isUrlish = /endpoint|url|issuer/i.test(label);
  return (
    <div style={{ marginBottom: 14 }}>
      <div style={{ fontSize: 11, color: T.inkMuted, fontWeight: 500, marginBottom: 6 }}>{label}</div>
      <input type={type} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder}
        style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: `1px solid ${T.grayDark}`,
                 background: T.white, fontSize: 13, outline: 'none',
                 fontFamily: isUrlish ? 'Consolas, monospace' : FONT_STACK,
                 transition: 'border-color 150ms, box-shadow 150ms' }}
        onFocus={(e) => { e.target.style.borderColor = T.blue; e.target.style.boxShadow = `0 0 0 3px ${T.blueTint}`; }}
        onBlur={(e) => { e.target.style.borderColor = T.grayDark; e.target.style.boxShadow = 'none'; }} />
    </div>
  );
}
function SelectField({ label, value, onChange, options }) {
  return (
    <div style={{ marginBottom: 10 }}>
      <div style={{ fontSize: 11, color: T.inkMuted, fontWeight: 500, marginBottom: 4 }}>{label}</div>
      <select value={value} onChange={(e) => onChange(e.target.value)}
        style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: `1px solid ${T.grayDark}`,
                 background: T.gray, fontSize: 13, outline: 'none' }}>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </div>
  );
}
// Section block for grouping related fields inside a modal. Gives each
// group a small header + optional subtitle so users can scan 6+ fields
// without feeling overwhelmed.
function FormSection({ title, subtitle, children, first }) {
  return (
    <div style={{ marginTop: first ? 0 : 22, flexShrink: 0 }}>
      <div style={{ paddingBottom: 8, marginBottom: 12, borderBottom: `1px solid ${T.grayDark}` }}>
        <div style={{ fontSize: 12, color: T.ink, fontWeight: 600 }}>
          {title}
        </div>
        {subtitle && (
          <div style={{ fontSize: 12, color: T.inkMuted, marginTop: 4, lineHeight: 1.45 }}>
            {subtitle}
          </div>
        )}
      </div>
      {children}
    </div>
  );
}

// Callout box used at the top of modals for an "info banner" feel. Softer
// than a raw paragraph, gives the hint prominence without shouting.
function InfoCallout({ children }) {
  return (
    <div style={{ padding: '12px 14px', background: T.blueTint, borderRadius: 10,
                  borderLeft: `3px solid ${T.blue}`, marginBottom: 18,
                  fontSize: 12.5, color: T.inkSoft, lineHeight: 1.55, flexShrink: 0 }}>
      {children}
    </div>
  );
}

function ErrorBar({ message }) {
  return (
    <div style={{ background: T.redTint, color: T.red, padding: '10px 14px', borderRadius: 8, fontSize: 13, marginTop: 8 }}>
      {message}
    </div>
  );
}
function ModalActions({ onCancel, onSubmit, submitting, submitLabel, disabled, t }) {
  return (
    <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 20 }}>
      {onCancel && (
        <button onClick={onCancel} style={{ padding: '8px 16px', borderRadius: 980, border: 'none',
                                            background: T.gray, color: T.inkSoft, fontSize: 13, cursor: 'pointer' }}>
          {t ? t('cancel') : 'Cancel'}
        </button>
      )}
      <button onClick={onSubmit} disabled={submitting || disabled}
        style={{ padding: '8px 18px', borderRadius: 980, border: 'none',
                 background: submitting || disabled ? T.grayDark : T.blue,
                 color: submitting || disabled ? T.inkMuted : T.white,
                 fontSize: 13, fontWeight: 500, cursor: submitting ? 'wait' : 'pointer' }}>
        {submitting ? (t ? t('working') : 'Working…') : submitLabel}
      </button>
    </div>
  );
}
