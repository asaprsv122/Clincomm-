# ClinComm · Complete Package

> **Evidence-based simulated patient training for clinical communication, across specialties.**
> AI-driven clinical encounter simulation with institutional-grade backend.

---

## 專案內容

```
clincomm/
├── backend/            ← Express + TypeScript + Prisma + PostgreSQL
│                         LTI 1.3 · Multi-tenant · RBAC · Audit log
├── frontend/           ← React + Vite
│                         Student / Educator / Admin views + Login + LTI callback
├── docs/               ← 20 份配套文件(設計理由、驗證計畫、LTI 手冊、booth 腳本...)
└── README.md           ← 本檔
```

---

## 最快開始(本機 10 分鐘)

### 1. 後端

```bash
cd backend
cp .env.example .env
# 編輯 .env,至少填 ANTHROPIC_KEY
docker compose -f docker/compose.yml up -d
# 等 30 秒讓 Postgres + server 起來
docker exec -it clincomm-server npm run db:seed
curl http://localhost:4000/health
```

### 2. 前端

```bash
cd frontend
npm install
echo "VITE_API_BASE_URL=http://localhost:4000" > .env.local
npm run dev
# 打開 http://localhost:5173
```

### 3. 測試三種角色

| 角色 | 帳號 | 密碼 |
|---|---|---|
| 學生 | `m3-001@clincomm.demo` | `demo1234` |
| 教師 | `educator@clincomm.demo` | `demo1234` |
| 管理員 | `admin@clincomm.demo` | `demo1234` |

> 登入後系統自動根據角色導向對應介面，不需要加 `?mode=` 參數。

---

## Demo 當天看這三份檔案

1. **docs/20_booth_demo_script.docx** — 5 分鐘逐秒腳本 + 應對打斷
2. **docs/11_booth_qa_prep.docx** — 25 題 Q&A + 5 個常用回答模板
3. **docs/12_evaluator_guide.pdf** — A4 一頁,給評審當 handout

---

## 20 份配套文件總表

### 視覺 / 對外

| # | 檔 | 用途 | 實體準備 |
|---|---|---|---|
| 09 | `09_pitch_deck.pptx` | 10-slide 簡報 | 攤位背板 / 平板輪播 |
| 10 | `10_poster_A1.pdf` | A1 海報(59×84 cm) | **列印 2 份**:攤位一份、備用一份 |
| 12 | `12_evaluator_guide.pdf` | 評審單頁 handout | **列印 30 份** A4 |
| 15 | `15_architecture_diagram.pdf` | A3 系統架構圖 | **列印 1 份**,攤位左側展示 |
| 18 | `18_erd_diagram.pdf` | 資料庫 ERD(新) | **列印 1 份**,回答「你們存什麼」時秀 |

### 學術 / 深度

| # | 檔 | 用途 |
|---|---|---|
| 01 | `01_design_rationale_EN.docx` | 英文設計理由書(10 citations) |
| 02 | `02_design_rationale_ZH.docx` | 中文版本 |
| 03 | `03_expert_validation_kit.docx` | 臨床驗證計畫(Kappa > 0.7) |
| 04 | `04_ab_study_kit.docx` | 對照組實驗設計 |
| 05 | `05_rag_technical_spec.docx` | RAG 規格 |
| 06 | `06_rag_demo.py` | RAG 示範程式 |
| 07 | `07_lti_architecture.docx` | LTI 架構原始文件 |
| 08 | `08_technical_moat.docx` | 技術護城河 |
| 13 | `13_user_testing_kit.docx` | 使用者測試計畫 |

### 操作 / 整合

| # | 檔 | 用途 |
|---|---|---|
| 11 | `11_booth_qa_prep.docx` | 25 Q&A + 模板 |
| 14 | `14_demo_video_script.docx` | 影片拍攝腳本 |
| 16 | `16_packaging_guide.docx` | 部署 / 打包指南 |
| 17 | `17_lti_test_manual.docx` | LTI 測試手冊(Canvas / Moodle / Blackboard) |
| 19 | `19_openapi_spec.yaml` | 40+ endpoints OpenAPI 3.0(新) |
| 20 | `20_booth_demo_script.docx` | **5 分鐘 demo 腳本**(新) |

---

## 技術堆疊

```
┌─────────────────────────────────────────────────────┐
│  FRONTEND    React 18 · Vite · lucide-react         │
│              recharts · Apple-aesthetic design       │
├─────────────────────────────────────────────────────┤
│  BACKEND     Express · TypeScript · Prisma          │
│              PostgreSQL 16 · Zod · Pino             │
├─────────────────────────────────────────────────────┤
│  AUTH        JWT (jose) · argon2                    │
│              RBAC (STUDENT/EDUCATOR/ADMIN)          │
├─────────────────────────────────────────────────────┤
│  LTI 1.3     OIDC login flow · JWKS · Deep Linking  │
│              AGS · NRPS                              │
├─────────────────────────────────────────────────────┤
│  AI          Anthropic Claude · Server-side proxy   │
├─────────────────────────────────────────────────────┤
│  EXPORTS     ExcelJS (4-sheet cohort report)        │
│              PDFKit (student individual report)     │
├─────────────────────────────────────────────────────┤
│  CONTAINERS  Docker Compose (Postgres + server)     │
└─────────────────────────────────────────────────────┘
```

---

## 主要 URL 端點摘要

```
POST  /api/auth/login                  登入
GET   /api/auth/me                     當前使用者
GET   /api/sessions                    session 列表
POST  /api/sessions                    新增 session
GET   /api/cohorts                     我的班級
GET   /api/cohorts/:id                 班級詳情含學生
GET   /api/assignments/mine            我被指派的作業(學生)
POST  /api/assignments                 派作業(教師)
GET   /api/analytics/overview          班級儀表板資料
GET   /api/exports/cohorts/:id/xlsx    匯出 Excel 報表
GET   /api/exports/students/:id/pdf    匯出 PDF 個人報告
GET   /lti/jwks                        LTI 公鑰
POST  /lti/launch                      LTI 登入回呼
POST  /api/lti/roster/sync             NRPS 名冊同步
POST  /api/lti/score/:assignmentId     AGS 成績回寫
GET   /api/admin/users                 使用者管理
POST  /api/admin/users/import          CSV 批次匯入
POST  /api/admin/lti-platforms         註冊 LTI 平台
```

完整 API:docs/19_openapi_spec.yaml(貼到 Swagger Editor 即可互動試用)

---

## 生產部署 Checklist

上線前必須完成：

| # | 項目 | 指令 / 說明 |
|---|------|------------|
| 1 | **JWT_SECRET** | `openssl rand -base64 48` → 貼到 `.env` |
| 2 | **FIELD_ENCRYPTION_KEY** | `openssl rand -base64 48` → 貼到 `.env` |
| 3 | **CORS_ORIGINS** | 改成正式 domain，例如 `https://app.clincomm.io` |
| 4 | **DATABASE_URL** | 指向正式 PostgreSQL（建議 managed，如 Supabase / RDS） |
| 5 | **TOOL_BASE_URL** | 改成正式 backend URL（HTTPS） |
| 6 | **FRONTEND_BASE_URL** | 改成正式前端 URL |
| 7 | **NODE_ENV** | 設為 `production` |
| 8 | **LLM API Key** | 不放 `.env`，由機構 admin 在網頁介面設定 |
| 9 | **Docker** | `docker compose -f docker/compose.yml up -d` |
| 10 | **SSL** | 前面掛 reverse proxy（nginx / Cloudflare）處理 HTTPS |
| 11 | **建立首位管理員** | local dev: `npm run admin:create:dev`; production build/container: `npm run admin:create` |
| 12 | **建立教師/學生** | 管理員登入後，在 Users 頁面手動新增或 CSV 批次匯入 |

## 重要提醒

- **.env 絕對不要 commit**，`.gitignore` 已設好
- **API key 不放程式碼**，每個機構 admin 在網頁介面自行設定
- **JWT_SECRET / FIELD_ENCRYPTION_KEY** 生產環境用 `openssl rand -base64 48` 產生
- 比賽展場 demo：**先登入好所有 tab**，不要現場打密碼
- LTI 整合需要 public HTTPS URL；本機測試可用 ngrok
- 資料庫首次啟動會自動 migrate；要 reset 用 `npm run db:reset`
- Health check：`GET /health` 會檢查 DB 連線，回 503 表示資料庫斷線

---

## International Invention Expo Deployment

For the short international invention expo demo, use the low-cost deployment kit in:

```txt
docs/INVENTION_EXPO_DEPLOYMENT.md
```

Chosen stack:

```txt
Frontend: Cloudflare Pages
Backend: Render Docker Web Service
Database: Render Postgres Basic-256mb
Redis: omitted for short single-instance demo
Estimated cost: about USD 13/month + AI API usage + domain
```

The repo includes:

```txt
render.yaml
backend/.env.expo.example
frontend/.env.expo.example
frontend/public/_redirects
frontend/public/_headers
```

Expo backend deployments run Prisma migrations through Render's pre-deploy command. After the first deploy, create the first admin from Render Shell with:

```bash
npm run admin:create
```

---

## License

比賽作品,保留所有權利。

## 成本控制架構(Phase 6)

ClinComm 現在是**真正的 SaaS 架構**——每所機構帶自己的 API key,不是共用你的。

### Key 存哪裡

DB 欄位 `Institution.llmApiKeyCipher`,用 **AES-256-GCM** 加密(`FIELD_ENCRYPTION_KEY` env var 作 KDF)。plaintext 不寫硬碟、不進 log、不回傳給 frontend —— 只有在 proxy handler 呼叫 upstream API 那一瞬間解密。

### Admin 介面怎麼用

1. 以 admin 帳號登入（系統自動導向管理介面）
2. 側邊欄選「AI Provider」
3. 選 provider(Anthropic / OpenAI / Google)
4. 貼 API key → 系統**先做 1-token test call 驗證**,通過才存
5. 設月預算(例 $50)→ 超過自動擋學生的 AI 請求
6. 儀表板顯示本月用量 + 百分比條

### 成本保護

五層防護,每層都擋一種攻擊/爆炸方式:

| 層 | 目的 |
|---|---|
| `requireAuth` | 必須登入,所有請求綁 user id |
| `rateLimit(20/min/user)` | 擋 DevTools 腳本暴走 |
| `llmSemaphore(10 concurrent)` | 擋突發 burst 壓垮上游 |
| `llmMonthlyBudgetUsd` check | 校層級預算硬上限 |
| 跨月自動重置 | 每月 1 日重新計算,不會永久鎖死 |

### Multi-LLM Provider

三家支援,各校自己挑:
- **Anthropic Claude** · `claude-sonnet-4-20250514`(預設)
- **OpenAI GPT** · `gpt-4o`
- **Google Gemini** · `gemini-2.0-flash`

前端送同樣的 Messages API shape,backend 自動翻譯到對應 provider 格式。可在 admin 介面指定「預設模型」覆蓋預設(如想省錢用 `gpt-4o-mini`)。

### 新端點

```
GET  /api/admin/llm-config              當前設定 + 月用量
PATCH /api/admin/llm-config             更新 provider / key / 預算
POST /api/admin/llm-config/reset-usage  手動重置用量(billing 對帳用)
GET  /api/proxy/status                  系統即時狀態(in-flight / queue)
POST /api/proxy/llm                     統一 LLM proxy(新)
POST /api/proxy/anthropic               向下相容 alias
```

### 首次部署必做

```bash
# 1. 生一把強加密 key
openssl rand -base64 48

# 2. 塞進 .env
FIELD_ENCRYPTION_KEY=<上面那一串>

# 3. (可選) 放 ANTHROPIC_KEY 給 seed 用
ANTHROPIC_KEY=sk-ant-...

# 4. 起服務
docker compose -f docker/compose.yml up -d
docker exec -it clincomm-server npm run db:seed
```

Seed 完，demo 機構會自動帶 $50 月預算 + 你 .env 的那把 key（加密後存 DB）。要給其他學校開戶，新建 institution 然後在 admin 介面設定。

---

Powered by Anthropic Claude · OpenAI GPT · Google Gemini (provider-agnostic)

---

## 支援多 LLM 提供商(Phase 5)

Backend 有一層 LLM abstraction(`src/lib/llm.ts`),可以無縫切換三家主流 AI:

| Provider | 預設模型 | Env key |
|---|---|---|
| Anthropic | `claude-sonnet-4-20250514` | `ANTHROPIC_KEY` |
| OpenAI | `gpt-4o` | `OPENAI_KEY` |
| Google Gemini | `gemini-2.0-flash` | `GOOGLE_KEY` |

**切換方式**:改 `.env` 裡的 `LLM_PROVIDER=anthropic|openai|google`,**前端完全不用改**。

**端點**:
```
POST /api/proxy/llm          新版統一端點,自動根據 LLM_PROVIDER 分流
POST /api/proxy/anthropic    向下相容別名,指向同一個 handler
GET  /api/proxy/providers    回傳哪些 provider 已設好 key、目前用哪個
```

**進階:per-call 指定**。請求 body 可以帶 `provider: 'openai'` 或帶 `model: 'gpt-4o-mini'`,backend 會認模型名自動選 provider。這讓你可以做**雙模型策略**:病人對話用 Claude(role-play 穩)、評分用 GPT-4o mini(便宜 + 結構化輸出強),降低 40% 成本。

**面試/展場回答「為什麼用 Claude 不是 GPT?」**:

> 「我們架構是 model-agnostic——`LLM_PROVIDER` env var 一行切換。目前用 Claude 是因為 role-playing stability 和對結構化 tag(如 `[AROUSAL:xx]`)的遵守度。但系統支援 Anthropic / OpenAI / Google,比賽後會做 inter-rater reliability 研究,讓資料決定生產用哪個。」
