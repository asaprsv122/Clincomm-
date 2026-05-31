# ClinComm

ClinComm is a clinical communication simulation platform for medical education. Students practice with AI simulated patients, receive backend-signed AI evaluation, and save practice records for later review. Educators manage cohorts and assignments. Administrators manage users, AI provider settings, RAG references, issue reports, audit logs, and school-pilot readiness.

## Project Purpose

ClinComm is designed for school pilots and clinical communication training.

Core use cases:

- Students complete scenario-based AI patient conversations.
- Students receive structured AI feedback and scores.
- Educators assign scenarios to cohorts and review completion.
- Administrators configure institution-level users, cohorts, AI providers, RAG references, privacy workflows, and readiness checks.

The production posture is institution-managed and authenticated. Demo/offline fallbacks are disabled by default for school testing.

## Architecture

```text
clincomm-school-pilot-v5/
+-- render.yaml
`-- clincomm-final/
    |-- backend/    Express + TypeScript + Prisma + PostgreSQL
    `-- frontend/   React + Vite
```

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
- lucide-react
- Recharts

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

Recommended school-pilot frontend settings:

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
https://clincomm.pages.dev
https://d9ca1913.clincomm.pages.dev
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
npm run start
npm run db:generate
npm run db:migrate:deploy
npm run db:seed
npm run admin:create:dev
npm run verify:pilot-v5
```

Frontend:

```bash
cd clincomm-final/frontend
npm run dev
npm run build
npm run preview
npm run verify:pilot-v5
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

cd ../frontend
npm run build
```

Pilot verification scripts:

```bash
cd clincomm-final/backend
npm run verify:pilot-v5

cd ../frontend
npm run verify:pilot-v5
```

Manual school-pilot smoke test:

1. Log in as admin.
2. Confirm readiness checks in the admin overview.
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

Evaluation integrity:

- School-pilot mode expects backend-signed evaluation tokens.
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
