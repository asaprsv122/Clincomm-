# ClinComm review notes — 情境病例單更新

## 本次修改重點

- 病例單改為「情境驅動」：依 scenario 的 `specialty`、`category`、`id`、年齡、性別與情緒張力產生不同內容。
- 新增生命徵象 / 觀察資料：血壓、心率、呼吸、體溫、SpO₂、疼痛或意識狀態。
- 新增臨床脈絡：場域、已知問題、處置/檢查進度、家屬或決策脈絡、溝通焦點。
- 新增安全提醒：急性情境、精神科危機、兒科、重大病情告知、共同決策、敏感/保護情境會出現不同提醒。
- 新增學生任務：每個情境會用該 scenario 的 `duration` 與 `techniques` 產生任務說明。
- 保留 RAG/AI 生成：RAG 可用時會把病例單寫得更貼近情境；RAG 或 LLM 不可用時仍會顯示 deterministic fallback，不會只剩空白或泛用摘要。

## 設計原則

- 所有非 scenario 原始資料的欄位都以「模擬：」標示，避免被誤認為真實病歷。
- 不自行捏造具體 lab 數值、影像結果、藥物劑量或程序細節；這些只能來自情境本身或 RAG。
- 急診/ICU 可顯示較不穩定的生命徵象；門診、預防照護與共同決策情境多為穩定數值。
- 同一個 scenario id 會產生穩定的模擬數值，方便教學與重複練習。

## 修改檔案

- `frontend/src/App.jsx`
  - `fallbackCaseSheetFor()` 現在包含 `vitals`、`clinicalContext`、`safetyFlags`、`learnerTask`。
  - `generateCaseSheet()` schema 擴充，讓 LLM/RAG 也能輸出完整病例單。
  - `CaseSheetPanel()` UI 擴充，顯示生命徵象、臨床脈絡、學生任務與安全提醒。

## 建議後續

1. 已完成病例單生成拆檔；後續可再把更多 session UI 拆成 components/hooks。
2. 若未來要更像 OSCE，可新增「教師版病例單」與「學生版病例單」兩種視圖；教師版可含標準化病人內心狀態與觸發點，學生版只顯示就診資訊。
3. 若要更貼近臨床，可新增 category-level templates，例如胸痛、敗血症、孕期出血、兒童發燒、ICU 家屬會談等，各自定義允許出現的欄位。
4. 上線前不要把 `.env`、`.env.local`、`node_modules`、logs 或舊 build artifact 放進交付 zip。

## 追加修改：病例單模組化 refactor

- 已將病例單生成與正規化邏輯從 `frontend/src/App.jsx` 拆到 `frontend/src/lib/caseSheet.js`。
- 已將病例單 UI 從 `App.jsx` 拆到 `frontend/src/components/CaseSheetPanel.jsx`。
- `App.jsx` 現在只保留 session state、cache 呼叫與畫面組合，行數從約 6498 行降到約 5873 行。
- `caseSheet.js` 保留 deterministic fallback、RAG/LLM 生成、欄位正規化、安全提醒與生命徵象模擬。
- `CaseSheetPanel.jsx` 保留學生可見病例單視圖，未把標準化病人內心狀態或教師提示暴露給學生。

## 追加驗證

- 已用 Node 直接 import `frontend/src/lib/caseSheet.js`，確認 `fallbackCaseSheetFor()` 可正常產生模擬教案代碼與生命徵象。
- 已用 TypeScript transpile parser 檢查 `frontend/src/lib/caseSheet.js` 與 `frontend/src/components/CaseSheetPanel.jsx`，兩者無語法診斷錯誤。
- 由於交付 zip 不含 `node_modules`，未執行完整 Vite build；需在本機或 CI 重新 `npm install && npm run build`。

## 2026-04-27 scope clarification: student-first usage

The intended user flow is student-first. Students perform the simulated clinical communication practice; educators mainly supervise, review outcomes, manage cohorts, and export reports. The teacher/educator interface should therefore be positioned as a student practice management console rather than a training console for educators.

Immediate wording changes were applied:

- Onboarding educator option now says the educator manages student practice and outcomes.
- Educator sidebar is labelled as a student practice console.
- Educator reports are described as exports of student practice outcomes.
- Scenario analytics are described as identifying student exercises that need reinforcement.

Future product direction:

- Keep the simulation entry point student-only by default.
- Keep educator flow focused on roster, analytics, review, comments, reports, and assignments.
- If a teacher preview is needed, make it a preview/review mode rather than a practice mode.
