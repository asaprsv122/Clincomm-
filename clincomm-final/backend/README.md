# ClinComm Backend (Phase 1 + 2)

> 機構級後端:資料庫 + 認證 + 核心 API + LTI 1.3 + 匯出 + Admin + 假資料 seed。
> Express + TypeScript + Prisma + PostgreSQL,用 Docker Compose 一鍵起。

---

## 這兩輪做了什麼

✅ **Phase 1(前輪)**
- 14 張表 schema,JWT + RBAC,6 套 core API,稽核日誌,Anthropic proxy,Seed,Docker

✅ **Phase 2(本輪)**
- **LTI 1.3 完整實作**
  - OIDC login initiation + launch(含 id_token 密碼學驗證)
  - JWKS endpoint(平台可驗我們簽的 token)
  - Deep Linking(教師從 LMS 內挑選 ClinComm 情境派為作業)
  - AGS(成績自動同步到 LMS 成績簿)
  - NRPS(從 LMS 拉名冊到 ClinComm Cohort)
- **匯出**
  - Excel(班級報表,4 張 sheet:Overview + Summary + All Sessions + Assignments)
  - PDF(學生個人報告,含分數 box、session 歷史)
- **Admin API**
  - User CRUD、CSV 批次匯入、LTI Platform 註冊(自動生成 RSA keypair)
  - 稽核日誌查詢
- **LTI 測試手冊 `17_lti_test_manual.docx`**(Canvas / Moodle / Blackboard 逐步整合步驟)

🚧 **Phase 3 會做**:前端大改(學生 + 教師 + admin UI 接 API、LTI launch handler、派作業介面、真實資料儀表板)

---

## 快速啟動

前置:Docker Desktop(Win/Mac)或 Docker Engine(Linux),Node.js v20+。

```bash
# 1. 複製 env 範本
cp .env.example .env
# 編輯 .env,至少改 JWT_SECRET(或用預設的 dev secret 先試)

# 2. 起 Postgres + server
docker compose -f docker/compose.yml up -d

# 3. 等 30 秒讓它完成 prisma migrate + 啟動,然後確認活著
curl http://localhost:4000/health

# 4. 灌假資料
docker exec -it clincomm-server npm run db:seed

# 5. 測登入
curl -X POST http://localhost:4000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"educator@clincomm.demo","password":"demo1234"}'
```

登入後拿到 `accessToken`,之後每個 API 都帶:

```bash
curl http://localhost:4000/api/analytics/overview \
  -H "Authorization: Bearer <accessToken>"
```

---

## 本機開發模式(不用 Docker)

若想快速改 code + hot reload:

```bash
# 只用 Docker 起 Postgres
docker compose -f docker/compose.yml up -d postgres

# 本機跑 server
npm install
npx prisma migrate dev       # 建表
npm run db:seed              # 灌假資料
npm run dev                  # tsx watch → 熱重載
```

---

## 測試帳號(seed 後)

所有密碼都是 `demo1234`。

| 角色 | Email |
|---|---|
| Admin | admin@clincomm.demo |
| Educator | educator@clincomm.demo (Dr. Catherine Hsu, 教 M3 班) |
| Educator | liu@clincomm.demo (Dr. Michael Liu, 教 M4 班) |
| Student | m3-001@clincomm.demo ~ m4-030@clincomm.demo（60 人） |

---

## 目錄結構

```
clincomm-backend/
├── docker/
│   ├── compose.yml          # Postgres + server
│   └── Dockerfile           # server image
├── prisma/
│   ├── schema.prisma        # 資料 schema
│   └── seed.ts              # 灌假資料腳本
├── src/
│   ├── index.ts             # Express 入口
│   ├── lib/
│   │   ├── env.ts           # Zod 驗證的環境變數
│   │   ├── prisma.ts        # Prisma 單例
│   │   ├── jwt.ts           # JWT 簽發 / 驗證
│   │   └── logger.ts        # Pino
│   ├── middleware/
│   │   ├── auth.ts          # requireAuth / requireRole / errorHandler
│   │   └── audit.ts         # audit() helper
│   └── routes/
│       ├── auth.ts          # login / refresh / me / logout
│       ├── sessions.ts      # student session CRUD
│       ├── cohorts.ts       # 班級管理 + 成員 + 班級統計
│       ├── assignments.ts   # 作業派發 + 完成追蹤
│       ├── reviews.ts       # 老師對 session 留言
│       └── analytics.ts     # 真實資料取代原本 jsx 的假資料
├── .env.example
├── package.json
├── tsconfig.json
└── README.md
```

---

## API 速查

**Auth**
```
POST   /api/auth/login           { email, password, institutionShortCode? }
POST   /api/auth/refresh         { refreshToken }
GET    /api/auth/me              Bearer
POST   /api/auth/logout          Bearer
```

**Sessions**
```
GET    /api/sessions             ?userId&limit  (own, or educator viewing student)
POST   /api/sessions             { scenarioId, transcript, scores, assignmentId? }
GET    /api/sessions/:id
DELETE /api/sessions/:id
```

**Cohorts**
```
GET    /api/cohorts              student: my cohorts | educator: my cohorts
POST   /api/cohorts              { name, term }                      (educator+)
GET    /api/cohorts/:id          cohort detail + members + aggregate stats
POST   /api/cohorts/:id/members  { identifiers: [email|studentNumber] } (educator+)
DELETE /api/cohorts/:id/members/:userId
```

**Assignments**
```
GET    /api/assignments/mine                    (student only)
POST   /api/assignments                         (educator+)
PATCH  /api/assignments/:id/publish             { isPublished }
GET    /api/assignments/:id/completions         completion status per student
```

**Reviews**
```
POST   /api/reviews              { sessionId, turnIndex?, body } (educator+)
DELETE /api/reviews/:id
```

**Analytics** (取代原本教師 console 的假資料)
```
GET    /api/analytics/overview          ?cohortId       → KPIs + trend + heatmap + top
GET    /api/analytics/students/:userId                  → per-student detail
```

**Proxy**
```
POST   /api/proxy/anthropic      (替代 Cloudflare Worker,前端直接打這裡)
```

**LTI 1.3**
```
GET    /lti/jwks                 tool 的 public keys,平台拉來驗我們簽的 token
GET    /lti/login                OIDC login initiation(平台重導來)
POST   /lti/login                同上(form post)
POST   /lti/launch               id_token 回呼,認證完重導到前端
POST   /api/lti/deep-linking/select  (educator) 選完情境回傳 content_items
POST   /api/lti/roster/sync      (educator+) 從平台拉名冊
POST   /api/lti/score/:assignmentId  推分數到平台成績簿
```

**Admin**
```
GET    /api/admin/institution                (educator+)
GET    /api/admin/users                      (admin)
POST   /api/admin/users                      (admin) 建立新使用者
PATCH  /api/admin/users/:id                  (admin)
POST   /api/admin/users/import               (admin) CSV 批次匯入
GET    /api/admin/lti-platforms              (admin)
POST   /api/admin/lti-platforms              (admin) 註冊新 LTI 平台(生 keypair)
DELETE /api/admin/lti-platforms/:id          (admin)
GET    /api/admin/audit                      (admin) 稽核日誌查詢
```

**RAG Knowledge Governance**
```
GET    /api/admin/rag/sources                (educator+) list sources
POST   /api/admin/rag/sources                (educator+) create draft from rawText/chunks
GET    /api/admin/rag/sources/:id            (educator+) source + chunks
POST   /api/admin/rag/sources/:id/submit     (educator+) draft -> in review
POST   /api/admin/rag/sources/:id/approve    (educator+) approve for production retrieval
POST   /api/admin/rag/sources/:id/deprecate  (educator+) retire source/chunks
DELETE /api/admin/rag/sources/:id            (educator+) delete draft/deprecated source
POST   /api/admin/rag/preview                (educator+) test retrieval before approval
GET    /api/admin/rag/usage                  (educator+) chunk/citation usage trail
```

Approved RAG chunks are institution-scoped. The LLM proxy returns citation
metadata and writes `RagUsageLog` rows containing chunk IDs plus a query hash,
not the full prompt text. These endpoints are intentionally backend/API-only;
the frontend Admin Console does not expose RAG upload or approval screens.

**Exports**
```
GET    /api/exports/cohorts/:id/xlsx         班級報表 Excel(4 sheets)
GET    /api/exports/students/:id/pdf         個人報告 PDF
```

---

## 稽核日誌

任何「看別人資料」的操作都自動進 AuditLog:

- `auth.login` / `auth.logout`
- `session.read.other` / `session.list.other` / `session.delete`
- `cohort.create` / `cohort.members.add`
- `assignment.create` / `assignment.publish`
- `review.create` / `review.delete`

查詢(SQL):
```sql
SELECT * FROM "AuditLog" WHERE "institutionId" = 'xxx' ORDER BY "createdAt" DESC LIMIT 100;
```

---

## Production readiness notes

- ✅ LTI 1.3 launch / deep linking / AGS score sync 已有基礎實作。
- ✅ 匯出、批次匯入、LLM proxy rate limit、per-institution budget、RAG、audit log 已有基礎實作。
- ✅ Refresh token 由 server-side AuthSession 管理並輪替；新 refresh token 透過 HttpOnly cookie 傳遞。
- ✅ CORS / Origin check / security headers 已有 baseline。
- ⚠️ Production 仍應使用 secrets manager 管理 `JWT_SECRET` / `FIELD_ENCRYPTION_KEY`。
- ⚠️ 多 instance production 要接 Redis 或 API gateway rate limit；目前預設 in-memory rate limit 只適合單一 process。
- ⚠️ 臨床內容正式上線前要補 reviewer、citation、版本與審核流程。請看 `../docs/ENTERPRISE_READINESS.md`。
- ❌ 忘記密碼 / 自助重設密碼尚未實作；機構正式版建議接 SSO 或 password reset flow。

---

**問題?** 截錯誤訊息回來。
