# International Invention Expo Deployment

This deployment is optimized for a short public demo: low cost, stable enough for the exhibition floor, and easy to shut down afterward.

## Chosen Stack

- Frontend: Cloudflare Pages
- Backend: Render Docker Web Service, Starter plan
- Database: Render Postgres, Basic-256mb
- Redis: not used for the expo deployment
- AI budget: set to USD 20 in Admin > AI Provider
- Frontend URL: `https://clincomm-demo.com`
- Backend URL: `https://api.clincomm-demo.com`

Estimated monthly cost: Render about USD 13 plus AI API usage and domain registration.

## Files Added for This Deployment

- `render.yaml`: Render Blueprint for the backend service and Postgres database.
- `backend/.env.expo.example`: backend production env reference.
- `frontend/.env.expo.example`: Cloudflare Pages env reference.
- `frontend/public/_redirects`: Cloudflare Pages SPA fallback.
- `frontend/public/_headers`: basic security headers for static assets.

## Render Backend

Use the Blueprint flow if possible:

1. Push this repo to GitHub.
2. Render Dashboard > New > Blueprint.
3. Select the repo and `render.yaml`.
4. Confirm it will create:
   - `clincomm-expo-api`
   - `clincomm-expo-db`
5. Before the first public demo, edit `render.yaml` and replace `clincomm-demo.com` if you bought a different domain.
6. Deploy.

The Blueprint uses:

```yaml
dockerfilePath: ./backend/docker/Dockerfile
dockerContext: ./backend
preDeployCommand: npm run db:migrate:deploy
healthCheckPath: /health
```

So Prisma migrations run before each deploy. If you create the Render service manually instead of using the Blueprint, set the same Dockerfile path, Docker context, env vars, and pre-deploy command.

## Backend Domain

1. Render service > Settings > Custom Domains.
2. Add `api.clincomm-demo.com`.
3. Copy the CNAME target Render gives you.
4. Cloudflare DNS > add CNAME:
   - Name: `api`
   - Target: Render CNAME target
   - Proxy status: DNS only until Render verifies the certificate; proxy can stay DNS only for the demo.
5. Verify:

```bash
curl https://api.clincomm-demo.com/health
```

Expected:

```json
{ "ok": true, "db": "connected" }
```

## First Admin

After the backend deploys successfully, open Render Shell for `clincomm-expo-api` and run:

```bash
npm run admin:create
```

Use a real email and strong password. For local development before a production build, use:

```bash
cd backend
npm run admin:create:dev
```

## Cloudflare Pages Frontend

Create a Pages project from the same GitHub repo.

Build settings:

```txt
Build command: cd frontend && npm ci && npm run build
Build output directory: frontend/dist
Root directory: /
```

Production environment variables:

```env
VITE_API_BASE_URL=https://api.clincomm-demo.com
VITE_USE_SERVER_EVALUATION=true
VITE_REQUIRE_SERVER_EVALUATION=true
VITE_ENABLE_DEMO_ACCOUNTS=false
VITE_ALLOW_ANON_DEMO=false
VITE_ALLOW_LOCAL_RECORD_FALLBACK=false
VITE_ALLOW_EDUCATOR_SAMPLE_DATA=false
VITE_SHOW_ERROR_STACKS=false
VITE_ACCESS_TOKEN_STORAGE=memory
VITE_DEFAULT_INSTITUTION_CODE=
```

Then bind `clincomm-demo.com` to the Pages project.

## AI Provider

1. Log in as Admin.
2. Open Admin > AI Provider.
3. Select the provider.
4. Paste the API key.
5. Leave Default model blank unless a specific model is required.
6. Set Monthly budget to `20`.
7. Save.

## Expo Acceptance Test

Run this checklist at least one day before the exhibition, and once again using a phone hotspot at the venue.

- `https://api.clincomm-demo.com/health` returns `ok: true` and `db: connected`.
- Frontend opens at `https://clincomm-demo.com`.
- Admin login works.
- Admin > AI Provider shows the configured key and USD 20 budget.
- Student can complete one scenario.
- Evaluation is generated and saved.
- Educator dashboard shows the session and scenario statistics.
- Case sheet does not show RAG status, teaching code, student task, safety reminder, or simulated prefixes.

## Shutdown After the Expo

1. Export any records you want to keep.
2. Revoke or delete the AI provider API key.
3. Render: delete `clincomm-expo-api`.
4. Render: delete `clincomm-expo-db`.
5. Cloudflare Pages: keep the static site for screenshots or delete the project.
6. Domain: keep it until expiry or disable auto-renew.

If you need to preserve evidence, export files before deleting Postgres. Once the database is deleted, the app records are gone.
