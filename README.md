# ClinComm

Clinical communication simulation for medical education, with AI patient practice, backend-signed evaluation, and institution-level administration.

## Project Purpose

ClinComm is designed for institution-managed clinical communication training.

Core use cases:

- Students complete scenario-based AI patient conversations.
- Students receive structured AI feedback and scores.
- Educators assign scenarios to cohorts and review completion.
- Administrators configure institution-level users, cohorts, AI providers, RAG references, privacy workflows, and system health checks.

The production posture is institution-managed and authenticated. Sample/offline fallbacks are disabled by default for production deployments.

## Tech Stack

Backend:

- Node.js 20
- Express
- TypeScript
- Prisma
- PostgreSQL
- Optional Redis shared rate limiting
- JWT access tokens and refresh sessions
- AES-256-GCM encryption for institution AI API keys

Frontend:

- React 18
- Vite
- JavaScript / JSX
- lucide-react
- Recharts, lazy-loaded for student progress charts

Infrastructure:

- Render Docker web service
- Render PostgreSQL
- Optional Redis shared rate limiting
- Cloudflare Pages or another static host for the Vite frontend
- GitHub Actions CI
- Optional Sentry error tracking

## Architecture

```text
ClinComm/
+-- render.yaml
`-- clincomm-final/
    |-- backend/
    |   |-- src/routes/      Thin Express route handlers
    |   |-- src/services/    Auth, sessions, evaluations, admin, RAG, exports
    |   |-- src/lib/         Prisma, LLM, crypto, scenarios, RAG retrieval
    |   |-- prisma/          Schema and migrations
    |   `-- scripts/         Verification, production flow, smoke checks
    `-- frontend/
        |-- src/App.jsx      Thin wrapper for the student app
        |-- src/Admin.jsx    Thin wrapper for the admin workspace
        |-- src/Educator.jsx Thin wrapper for the educator workspace
        |-- src/features/
        |   |-- student/     Student shell, session, records, assignments, catalog
        |   |-- admin/       Admin workspace, controls, institution operations
        |   `-- educator/    Educator workspace and review workflow
        |-- src/components/  Shared UI components
        `-- src/lib/         API client, auth, schemas, theme, runtime config
```

Backend routes delegate most business logic to services. Frontend entry files stay thin and route to feature modules. API URLs are intentionally kept stable for the deployed frontend.

Primary backend mounts:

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
- `/api/proxy/status`
- `/api/docs`
- `/api/docs/openapi.json`
- `/lti`

## Installation / Local Development

Requirements:

- Node.js 20+
- npm
- Docker Desktop

Start PostgreSQL and Redis:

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

Start the frontend:

```bash
cd clincomm-final/frontend
npm install
cp .env.example .env.local
npm run dev
```

Local URLs:

- Frontend: `http://localhost:5173`
- Backend: `http://localhost:4000`
- Health check: `http://localhost:4000/health`

Create an admin account:

```bash
cd clincomm-final/backend
npm run admin:create:dev
```

## Environment Variables

Use `.env.example` files as templates. Real secrets should be stored in local `.env` files or deployment platform environment variables.

Backend template:

```bash
cd clincomm-final/backend
cp .env.example .env
```

Important backend variables:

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
- `SENTRY_DSN` optional
- `SENTRY_ENVIRONMENT` optional
- `SENTRY_RELEASE` optional
- `SENTRY_TRACES_SAMPLE_RATE` optional
- `SESSION_RETENTION_DAYS`
- `EXPORT_RETENTION_DAYS`
- `RETENTION_PURGE_DRY_RUN_DEFAULT`

Frontend template:

```bash
cd clincomm-final/frontend
cp .env.example .env.local
```

Important frontend variables:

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
- `VITE_SENTRY_DSN` optional
- `VITE_SENTRY_ENVIRONMENT` optional
- `VITE_SENTRY_RELEASE` optional
- `VITE_SENTRY_TRACES_SAMPLE_RATE` optional

Recommended production frontend settings:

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

## Deployment

Backend deployment is configured in `render.yaml`.

Current Render configuration:

- Service name: `clincomm-expo-api`
- Runtime: Docker
- Dockerfile: `clincomm-final/backend/docker/Dockerfile`
- Docker context: `clincomm-final/backend`
- Pre-deploy command: `npm run db:migrate:deploy`
- Health check path: `/health`
- Database: Render PostgreSQL `clincomm-expo-db`
- Region: Singapore

Current backend URL:

```text
https://clincomm-expo-api.onrender.com
```

Current frontend deployment:

```text
https://d9ca1913.clincomm.pages.dev
https://clincomm.pages.dev
```

Production frontend environment:

```env
VITE_API_BASE_URL=https://clincomm-expo-api.onrender.com
```

Check backend health after deployment:

```bash
curl https://clincomm-expo-api.onrender.com/health
```

## Common Commands

Backend:

```bash
cd clincomm-final/backend
npm run dev
npm run build
npm run test:unit
npm run start
npm run db:generate
npm run db:migrate:deploy
npm run db:seed
npm run admin:create:dev
npm run verify:baseline
npm run verify:review-workflow
npm run verify:system-health
npm run verify:data-governance
npm run verify:production
npm audit --audit-level=high --omit=dev
```

Production smoke test:

```powershell
cd clincomm-final/backend
$env:SMOKE_BASE_URL="https://clincomm-expo-api.onrender.com"
$env:SMOKE_INSTITUTION_SHORT_CODE="your-school-code"
$env:SMOKE_ADMIN_EMAIL="admin@example.edu"
$env:SMOKE_ADMIN_PASSWORD="your-admin-password"
npm run smoke:production
```

Frontend:

```bash
cd clincomm-final/frontend
npm run dev
npm run build
npm run preview
npm run verify:baseline
npm run verify:production
npm run verify:review-workflow
npm run verify:system-health
npm run verify:data-governance
npm audit --audit-level=high --omit=dev
```

Docker services for local development:

```bash
cd clincomm-final/backend
docker compose -f docker/compose.yml up -d postgres redis
docker compose -f docker/compose.yml down
```

## Testing

Build checks:

```bash
cd clincomm-final/backend
npm run build
npm run test:unit

cd ../frontend
npm run build
```

Production verification scripts:

```bash
cd clincomm-final/backend
npm run verify:baseline
npm run verify:review-workflow
npm run verify:system-health
npm run verify:data-governance
npm run verify:production
npm audit --audit-level=high --omit=dev

cd ../frontend
npm run verify:baseline
npm run verify:production
npm run verify:review-workflow
npm run verify:system-health
npm run verify:data-governance
npm audit --audit-level=high --omit=dev
```

CI:

- GitHub Actions workflow: `.github/workflows/ci.yml`
- Backend job runs Prisma validation/generation, unit tests, production gates, high-severity audit, migrations, production-flow integration test, and build.
- Frontend job runs verification gates, high-severity audit, and build.

API documentation:

- Human entry point: `/api/docs`
- Raw OpenAPI JSON: `/api/docs/openapi.json`

Production smoke script:

```bash
cd clincomm-final/backend
SMOKE_BASE_URL=https://clincomm-expo-api.onrender.com \
SMOKE_INSTITUTION_SHORT_CODE=your-school-code \
SMOKE_ADMIN_EMAIL=admin@example.edu \
SMOKE_ADMIN_PASSWORD=your-admin-password \
npm run smoke:production
```

The smoke script checks:

- `/health`
- `/api/auth/login`
- `/api/auth/me`
- `/api/cohorts`
- `/api/assignments`
- `/api/admin/readiness`
- `/api/admin/llm-health`

Manual production smoke test:

1. Log in as admin.
2. Confirm system health checks in the admin overview.
3. Create or confirm one educator account.
4. Create or confirm student accounts.
5. Create a cohort and add students.
6. Configure the primary AI provider.
7. Configure a backup AI provider if available.
8. Run primary and backup AI diagnostics.
9. Log in as a student.
10. Complete one scenario.
11. Confirm evaluation succeeds.
12. Confirm the practice record is saved.
13. Submit an issue report from the completed record.
14. Confirm the report appears in the admin issue-report view.

## Important Operations Notes

AI provider configuration:

- Institution AI keys are configured in the admin `AI Provider` page.
- Keys are encrypted at rest with `FIELD_ENCRYPTION_KEY`.
- Anthropic, OpenAI, and Google providers are supported.
- A backup provider can be configured for transient upstream failures.
- Admin diagnostics test primary and backup providers.
- AI health events show recent conversation, evaluation, diagnostic, and fallback-provider events.

Sentry error tracking:

- Backend uses `SENTRY_DSN` when configured.
- Frontend uses `VITE_SENTRY_DSN` when configured.
- Leave DSN variables blank to disable Sentry without code changes.
- Do not send API keys, passwords, or full transcripts to Sentry.

Evaluation integrity:

- Production mode expects backend-signed evaluation tokens.
- Saved sessions should use server-issued evaluation results.
- Client-supplied scores are not trusted when signed evaluation is required.

RAG library:

- Admins can upload PDF references.
- Uploaded sources are chunked and stored per institution.
- Only approved sources should be used for production AI grounding.
- Do not upload copyrighted or sensitive documents unless the institution has permission to use them for this purpose.

Privacy and audit:

- Student export/delete request workflow is available.
- Session retention and export retention are controlled by backend environment variables.
- Sensitive administrative operations are written to `AuditLog`.
- AI health events do not store API keys or full student-patient transcripts.

Rate limits and scaling:

- `LLM_RATE_LIMIT_PER_MIN` limits per-user LLM calls.
- `LLM_MAX_CONCURRENT` limits concurrent upstream LLM requests.
- `REDIS_URL` enables shared rate limiting for multi-instance or higher-traffic deployments.
- Without Redis, rate limiting is process-local.

API compatibility:

- JSON responses under `/api/*` use the v2 envelope:
  `{ success: true, data, error: null }` or `{ success: false, data: null, error }`.
- The frontend `apiClient` unwraps v2 responses, so page code can still work with domain objects such as `{ user }`, `{ sessions }`, and `{ assignments }`.
- Streaming/download endpoints and provider-compatible proxy endpoints stay raw:
  `/api/exports/*`, `/api/privacy/*/export.json`, `/api/proxy/*`, `/api/docs/*`, `/health`, and `/lti/*`.
