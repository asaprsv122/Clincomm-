# Phase 3 — Complete

## 本輪產出(Phase 3 上下兩輪合計)

### 新增檔案(5 個,約 1,000 行)

| 檔案 | 行 | 功能 |
|---|---|---|
| `src/lib/apiClient.js` | 110 | JWT-aware fetch wrapper,自動 refresh,download blob |
| `src/lib/AuthContext.jsx` | 70 | `useAuth()` hook |
| `src/pages/Login.jsx` | 150 | Apple 美感登入頁 |
| `src/pages/LtiCallback.jsx` | 60 | LTI launch 回呼處理 |
| `src/Admin.jsx` | 600 | 完整 Admin console(users / LTI / audit) |

### 改動既有檔案

**`main.jsx`**
- `window.__clincommApi = api` 掛全域
- Fetch 攔截器:登入後自動把 anthropic call 轉去 `/api/proxy/anthropic`
- URL 路由加 `?mode=admin` / `?lti=callback` / `?guest=1`
- 全包在 `<AuthProvider>`,強制登入(guest mode 可繞過)

**`App.jsx`(學生端)**
- `loadRecords` / `saveRecord` 雙模式:登入走 API、沒登入走 localStorage
- Sidebar 加 `<SidebarSignOut/>`
- Nav 加「My Assignments」(僅登入可見)
- 新 `<Assignments/>` 頁:讀 `/api/assignments/mine`,顯示進度條、情境清單、到期,點情境會帶 assignmentId 進 session

**`Educator.jsx`(教師端)**
- 固定「Dr. C. Hsu」卡片 → `<EducatorUserCard/>` 讀真使用者 + sign out
- `<Overview/>` 接 `/api/analytics/overview`,失敗才 fallback 假資料
- Reports 頁加 `<LiveExports/>`:列班級 → 點下載 xlsx;個人 PDF 下載

## 使用流程示範

### 學生
1. `http://localhost:5173/`
2. 登入 `m3-001@clincomm.demo` / `demo1234`
3. Sidebar 多「My Assignments」→ 點進去看到兩份作業,有進度條
4. 點作業裡的 Jordan Chen 情境 → session 開始
5. 完成 → 自動 POST 到後端、link 回 assignment → 進度 +1

### 教師
1. 登入 `educator@clincomm.demo` / `demo1234`（自動導向教師介面）
2. Overview:**真實**學生數、真實趨勢圖、真實 scenario heatmap
3. Reports → Live exports → 點「M3 Psychiatry Rotation · xlsx」→ 下載 Excel
4. 打開 Excel:4 sheets,含 60 學生成績、所有 session 列表、assignments

### 管理員
1. 登入 `admin@clincomm.demo` / `demo1234`（自動導向管理介面）
2. Users:看到 60 學生,CSV 匯入可再加
3. LTI Platforms:Register → 系統生 RSA keypair,給你 Canvas 要填的所有 URL
4. Audit Log:看剛才所有動作的稽核紀錄

### LTI(真正整合需要 Canvas/Moodle)
按 `17_lti_test_manual.docx` 一步一步做。

## Build 驗證

✅ `npm run build` 成功
- Bundle: 208 KB(gzipped 57 KB)
- Phase 2 → Phase 3: 151 → 208 KB
- 零錯誤

## 測試步驟

```bash
# 1. 後端(clincomm-backend-phase2.zip)
cd clincomm-backend
cp .env.example .env
docker compose -f docker/compose.yml up -d
docker exec -it clincomm-server npm run db:seed

# 2. 前端
cd clincomm-standalone
npm install
echo "VITE_API_BASE_URL=http://localhost:4000" > .env.local
npm run dev

# 3. 三個 URL
# http://localhost:5173/                 學生
# http://localhost:5173/?mode=educator    教師
# http://localhost:5173/?mode=admin       管理員
```

## Phase 4 剩下

- ERD diagram
- OpenAPI spec
- 5-min demo 腳本(booth)
- 最終完整 zip(backend + frontend + 所有文件)
- 同步更新 artifact 版本的兩個 jsx
