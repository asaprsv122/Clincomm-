# ClinComm school-trial readiness changes

This version is hardened for an authenticated school pilot rather than a booth-only demo.

## What changed

### 1. Student-first trial posture

The app now assumes students are the active training users. Educators/admins manage cohorts, assignments, reports, exports, and review workflows.

### 2. Demo shortcuts are feature-gated

Frontend runtime flags were added in `frontend/src/lib/runtimeConfig.js`:

```env
VITE_ENABLE_DEMO_ACCOUNTS=false
VITE_ALLOW_ANON_DEMO=false
VITE_ALLOW_LOCAL_RECORD_FALLBACK=false
VITE_ALLOW_EDUCATOR_SAMPLE_DATA=false
VITE_SHOW_ERROR_STACKS=false
VITE_USE_SERVER_EVALUATION=true
VITE_REQUIRE_SERVER_EVALUATION=true
VITE_DEFAULT_INSTITUTION_CODE=
```

For a school pilot, keep the flags above. For a booth/sandbox demo, explicitly enable only the needed shortcuts.

### 3. Server-side evaluation integrity

Students now request session evaluation through:

```txt
POST /api/evaluations/session
```

The backend builds the evaluator prompt, calls the institution-configured LLM provider, returns structured feedback, and signs the evaluation as a short-lived token. When the student saves the session, `POST /api/sessions` verifies that signed token and transcript hash before storing scores in educator reports.

This prevents a student from changing frontend score fields in DevTools and having those modified values stored as real trial data.

Backend flags:

```env
EVALUATION_REQUIRE_SIGNED=true
EVALUATION_TOKEN_TTL=24h
```

In production, `EVALUATION_REQUIRE_SIGNED` defaults to true.

### 4. Educator console no longer silently shows fake data

If the backend is unavailable, the educator dashboard no longer falls back to hardcoded sample data unless this is explicitly enabled:

```env
VITE_ALLOW_EDUCATOR_SAMPLE_DATA=true
```

This avoids misleading teachers during a real trial.

### 5. Student records no longer silently fall back to localStorage

School trial mode requires backend persistence. If the backend fails, the app does not silently treat localStorage as the source of truth unless explicitly enabled for demo/offline use:

```env
VITE_ALLOW_LOCAL_RECORD_FALLBACK=true
```

### 6. Migration flow added

`backend/prisma/migrations/20260428000000_initial/migration.sql` was added so new pilot databases can be created with:

```bash
cd backend
npm run db:migrate:deploy
```

Docker Compose now runs migration as a separate `migrate` service before the app server starts, instead of running migrations inside every app container startup.


### 7. Student history opens full backend session details

The student history list still loads lightweight session rows for speed. When a student opens a past session, the app now fetches `GET /api/sessions/:id` so transcript, feedback, key moments, and expert demonstration fields come from the backend rather than from stale browser-only state.

### 8. CI smoke checks added

New verification scripts:

```bash
cd frontend
npm run verify:case-sheet
npm run verify:school-trial

cd ../backend
npm run verify:school-trial
```

CI now runs these trial-readiness checks along with Prisma validation and builds.

## Recommended pilot setup checklist

1. Create a real institution tenant, not the `demo` tenant.
2. Configure that institution's LLM provider/key in the admin console.
3. Keep anonymous demo, local fallback, and educator sample data disabled.
4. Create/import students and at least one educator.
5. Create cohorts and published assignments.
6. Ask 3–5 students to complete assigned scenarios.
7. Verify teacher dashboard, student detail, exports, and audit logs.
8. Collect student/faculty qualitative feedback before expanding the pilot.

## Remaining items before broader production launch

- Move access tokens away from long-lived `localStorage` storage.
- Add Redis/shared rate-limit store for multi-instance deployments.
- Add richer backend integration tests for auth, RBAC, tenancy, LTI, export scope, and signed evaluation rejection.
- Add formal retention/deletion policy and UI for school admins.
- Run an expert validation study comparing AI formative feedback with faculty ratings.

## Pilot v2 hardening

A follow-up school pilot hardening pass is documented in `SCHOOL_PILOT_V2_READINESS.md`. It adds faculty review queue/status handling, privacy retention endpoints, memory-only frontend access-token storage, and pilot-v2 verification scripts.
