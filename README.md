# ClinComm

ClinComm 是一套給醫學院或臨床課程使用的臨床溝通模擬平台。學生可與 AI 病人進行情境練習，系統會透過後端簽章評分流程保存練習紀錄；教師與管理員可管理班群、作業、使用者、文獻庫、問題回報與 AI 服務設定。

本 README 是專案唯一的 Markdown 文件。內容以目前程式碼為準；舊階段文件已移除，避免部署或維運時引用過期資訊。

## 目前架構

```text
clincomm-school-pilot-v5/
├─ render.yaml
└─ clincomm-final/
   ├─ backend/    Express + TypeScript + Prisma + PostgreSQL
   └─ frontend/   React + Vite + optional Electron build
```

後端主要技術：

- Node.js 20
- Express
- TypeScript
- Prisma
- PostgreSQL
- Redis optional，用於跨 instance rate limit
- JWT access token + refresh session
- AES-256-GCM 欄位加密，用於學校 AI API key

前端主要技術：

- React 18
- Vite
- lucide-react
- Recharts
- Electron build 設定仍存在，但目前學校測試主要走 Web 部署

## 主要功能

學生端：

- 情境庫，包含精神科、急診、內科、外科、婦產科、兒科、家醫科、神經科、安寧緩和、重症等科別
- AI 病人對話練習
- 病歷表/情境摘要
- 後端簽章 AI 評分
- 練習紀錄
- 我的作業
- 我的進度
- 完成後問題回報

教師端：

- 班群學生檢視
- 情境表現檢視
- 作業建立、發布、刪除
- 作業完成狀態
- 報告與匯出入口

管理員端：

- 使用者建立、匯入、修改、停用、有限條件刪除
- 班群建立、換教師、加入/移除學生
- LTI 平台註冊
- AI Provider 設定
- 主要與備用 AI API key
- 模型下拉選單
- AI 診斷與 AI 健康事件面板
- RAG 文獻庫 PDF 上傳、審核、分類
- 學生問題回報管理與刪除
- 學生資料 export/delete request workflow
- Audit log
- Retention policy / purge dry-run

後端安全與資料完整性：

- 多租戶 institution scope
- Role-based access control：STUDENT / EDUCATOR / ADMIN
- HttpOnly refresh cookie
- Access token in memory by default
- API key 加密保存
- 練習分數需後端簽章 evaluation token
- RAG 只使用已核准來源
- AuditLog 記錄敏感操作
- AI 對話和評分失敗會寫入 AI health events，但不記錄完整對話內容或 API key

## 本機開發

需求：

- Node.js 20+
- npm
- Docker Desktop

啟動資料庫與 Redis：

```bash
cd clincomm-final/backend
npm install
cp .env.example .env
docker compose -f docker/compose.yml up -d postgres redis
npm run db:generate
npm run db:migrate:deploy
npm run db:seed
npm run dev
```

啟動前端：

```bash
cd clincomm-final/frontend
npm install
cp .env.example .env.local
npm run dev
```

預設本機網址：

- Frontend: `http://localhost:5173`
- Backend: `http://localhost:4000`
- Health check: `http://localhost:4000/health`

建立管理員帳號：

```bash
cd clincomm-final/backend
npm run admin:create:dev
```

## 環境變數

實際機密只放在 `.env`、`.env.local` 或部署平台的 Environment Variables，不要 commit。

後端本機範例：

```bash
cd clincomm-final/backend
cp .env.example .env
```

後端重要變數：

- `DATABASE_URL`
- `JWT_SECRET`
- `JWT_ISSUER`
- `JWT_ACCESS_TTL`
- `JWT_REFRESH_TTL`
- `FIELD_ENCRYPTION_KEY`
- `CORS_ORIGINS`
- `TOOL_BASE_URL`
- `FRONTEND_BASE_URL`
- `EVALUATION_REQUIRE_SIGNED`
- `EVALUATION_TOKEN_TTL`
- `LLM_RATE_LIMIT_PER_MIN`
- `LLM_MAX_CONCURRENT`
- `LLM_MAX_TOKENS`
- `LLM_ALLOW_CLIENT_MODEL_OVERRIDE`
- `LLM_ALLOW_RAG_OPTOUT`
- `REDIS_URL` optional
- `SESSION_RETENTION_DAYS`
- `EXPORT_RETENTION_DAYS`
- `RETENTION_PURGE_DRY_RUN_DEFAULT`

前端本機範例：

```bash
cd clincomm-final/frontend
cp .env.example .env.local
```

前端重要變數：

- `VITE_API_BASE_URL`
- `VITE_ENABLE_DEMO_ACCOUNTS`
- `VITE_ALLOW_ANON_DEMO`
- `VITE_ALLOW_LOCAL_RECORD_FALLBACK`
- `VITE_ALLOW_EDUCATOR_SAMPLE_DATA`
- `VITE_SHOW_ERROR_STACKS`
- `VITE_USE_SERVER_EVALUATION`
- `VITE_REQUIRE_SERVER_EVALUATION`
- `VITE_DEFAULT_INSTITUTION_CODE`
- `VITE_ACCESS_TOKEN_STORAGE`

學校測試建議：

```env
VITE_ENABLE_DEMO_ACCOUNTS=false
VITE_ALLOW_ANON_DEMO=false
VITE_ALLOW_LOCAL_RECORD_FALLBACK=false
VITE_ALLOW_EDUCATOR_SAMPLE_DATA=false
VITE_SHOW_ERROR_STACKS=false
VITE_USE_SERVER_EVALUATION=true
VITE_REQUIRE_SERVER_EVALUATION=true
VITE_ACCESS_TOKEN_STORAGE=memory
```

## AI Provider 設定

正式使用時，不建議把學校 AI key 放在 `.env`。管理員應在後台 `AI Provider` 頁面設定：

- 主要供應商：Anthropic / OpenAI / Google
- 主要 API key
- 預設模型
- 備用供應商
- 備用 API key
- 備用模型
- 月預算上限 optional

目前前端提供模型下拉選單，避免手動輸入錯誤：

- Anthropic: Claude Sonnet / Haiku 系列
- OpenAI: GPT-5.5、GPT-5.4、GPT-5.4 mini、GPT-5.4 nano、GPT-5.1、GPT-5 mini、GPT-4o、GPT-4o mini
- Google: Gemini 2.5 / 2.0 Pro / Flash

備用 API 只在主要供應商出現 transient failure 時使用，例如 500、timeout、overload 或 network failure。管理員可在 `AI Provider` 頁的 AI health events 查看最近失敗原因與備用啟用紀錄。

## RAG 文獻庫

管理員可在後台 `RAG Library` 上傳 PDF 文獻。系統會：

- 擷取 PDF 文字
- 切 chunk
- 保存來源與 chunk
- 支援科別分類
- 支援審核狀態
- 僅使用 APPROVED 來源進入 AI 對話或評分參考

已上傳文獻應由課程或臨床負責人審核後再核准。

## 後端 API 概覽

主要 mount point：

- `/health`
- `/api/auth`
- `/api/sessions`
- `/api/cohorts`
- `/api/assignments`
- `/api/reviews`
- `/api/analytics`
- `/api/admin`
- `/api/admin/rag`
- `/api/exports`
- `/api/evaluations`
- `/api/privacy`
- `/api/scenarios`
- `/api/proxy/llm`
- `/api/proxy/anthropic`
- `/api/proxy/status`
- `/lti`

管理員常用 API：

- `GET /api/admin/readiness`
- `GET /api/admin/users`
- `POST /api/admin/users`
- `PATCH /api/admin/users/:id`
- `DELETE /api/admin/users/:id`
- `GET /api/admin/llm-config`
- `PATCH /api/admin/llm-config`
- `POST /api/admin/llm-config/diagnostics`
- `GET /api/admin/llm-health`
- `GET /api/admin/issue-reports`
- `PATCH /api/admin/issue-reports/:id`
- `DELETE /api/admin/issue-reports/:id`

## 部署

目前 `render.yaml` 定義後端 Render 服務：

- Service name: `clincomm-expo-api`
- Runtime: Docker
- Dockerfile: `clincomm-final/backend/docker/Dockerfile`
- Health check: `/health`
- Pre-deploy command: `npm run db:migrate:deploy`
- Database: Render PostgreSQL `clincomm-expo-db`
- Region: Singapore

目前 Render CORS 設定包含：

- `https://clincomm.pages.dev`
- `https://d9ca1913.clincomm.pages.dev`
- `https://clincomm-demo.com`

前端部署為 Vite static build，通常由 Cloudflare Pages 部署：

```bash
cd clincomm-final/frontend
npm run build
```

前端正式環境需設定：

```env
VITE_API_BASE_URL=https://clincomm-expo-api.onrender.com
```

後端部署後可檢查：

```bash
curl https://clincomm-expo-api.onrender.com/health
```

## 常用指令

後端：

```bash
cd clincomm-final/backend
npm run build
npm run start
npm run db:generate
npm run db:migrate:deploy
npm run db:seed
npm run admin:create:dev
npm run verify:pilot-v5
```

前端：

```bash
cd clincomm-final/frontend
npm run dev
npm run build
npm run preview
npm run verify:pilot-v5
```

## Git 與文件規則

不要 commit：

- `.env`
- `.env.local`
- `.env.production`
- `node_modules/`
- `dist/`
- `build/`
- `.wrangler/`
- log / cache / temporary files

可以 commit：

- `.env.example`
- 程式碼
- Prisma schema / migrations
- `render.yaml`
- 這份 `README.md`

文件維護原則：

- 只保留本檔作為專案文件入口
- 不再新增階段型 Markdown 文件
- 變更部署、環境變數、AI provider、RAG、權限或資料流程時，同步更新本 README
- 不把真實 API key、學校帳號密碼、學生資料或測試用個資寫入文件

## 目前資料模型

Prisma schema 目前包含：

- Institution
- User
- AuthSession
- Cohort
- CohortMember
- Session
- Review
- Assignment
- AssignmentCompletion
- DataRequest
- SessionIssueReport
- RagSource
- RagChunk
- RagUsageLog
- LtiPlatform
- LtiLoginState
- LtiLaunchCode
- AuditLog

主要 enum：

- Role
- RagReviewStatus
- DataRequestType
- DataRequestStatus
- IssueReportStatus

## 學校測試前檢查

管理員後台 `Overview` / readiness 會檢查：

- Backend-signed evaluation
- Institution AI provider
- Active admin account
- Educator account
- Student roster
- Cohort setup
- LTI platform
- Scenario/rubric catalog
- Student data request workflow
- Retention policy
- Database migrations
- Shared rate-limit store
- Runtime mode

至少需完成：

1. 建立管理員帳號
2. 建立教師帳號
3. 匯入學生
4. 建立班群
5. 設定主要 AI provider
6. 建議設定備用 AI provider
7. 執行主要與備用 AI diagnostics
8. 用學生帳號完成一筆情境練習並確認紀錄已保存
