# ClinComm School Pilot v4 Readiness

This build focuses on the infrastructure and data-rights items that a school pilot is likely to ask about before inviting real students.

## What changed in v4

### 1. Redis-backed shared rate limiting is now implemented

The previous readiness checklist could warn when `REDIS_URL` was missing. This version adds a working Redis-backed rate-limit store.

New backend file:

```txt
backend/src/lib/redisRateLimitStore.ts
```

Runtime behavior:

```txt
REDIS_URL unset       -> in-memory per-process rate limit
REDIS_URL reachable   -> Redis shared rate-limit store enabled
REDIS_URL unreachable -> in-memory fallback, readiness reports failure/unhealthy shared store
```

The Admin readiness endpoint now reports the active rate-limit store status, not merely whether `REDIS_URL` exists.

Recommended pilot setting for multi-instance deployments:

```env
REDIS_URL=redis://your-redis-host:6379
```

### 2. Student data export/delete request workflow

New Prisma model:

```txt
DataRequest
```

New backend routes:

```txt
GET   /api/privacy/requests
POST  /api/privacy/requests
PATCH /api/privacy/requests/:id/status
GET   /api/privacy/requests/:id/export.json
POST  /api/privacy/requests/:id/fulfill-delete
```

Students can create and view their own requests. Institution admins can list, review, export, reject, cancel, and fulfill requests. Educators are intentionally excluded from privacy administration unless they also have the admin role.

Delete fulfillment requires explicit confirmation:

```json
{
  "confirm": "DELETE_PRACTICE_DATA"
}
```

Delete fulfillment removes practice records for the target user:

```txt
sessions
transcripts
AI feedback/scores
faculty review status/comments attached to sessions
assignment completions
```

It preserves:

```txt
user account
institution membership
security/audit logs
privacy request record
```

This is safer for school pilots because the institution keeps security traceability while removing student practice artifacts.

### 3. Admin Data Requests UI

The Admin Console now includes a sidebar item:

```txt
Data Requests
```

Admins can:

```txt
filter requests by status
mark requested items as in review
download export JSON
fulfill delete requests
reject/cancel requests
```

The readiness card also includes open data request counts.

### 4. CI security/dependency checks

CI now adds production dependency audit checks:

```bash
npm audit --audit-level=high --omit=dev
```

This runs in both backend and frontend jobs after the pilot verification scripts.

### 5. v4 verification scripts

New scripts:

```txt
backend/scripts/verify-pilot-v4.mjs
frontend/scripts/verify-pilot-v4.mjs
```

New npm scripts:

```bash
npm run verify:pilot-v4
```

These check that Redis rate limiting, privacy request routes, DataRequest migration/schema, Admin UI, and v4 CI gates are present.

## Updated CI flow

Backend CI now runs:

```bash
npm run verify:school-trial
npm run verify:pilot-v2
npm run verify:pilot-v3
npm run verify:pilot-v4
npm audit --audit-level=high --omit=dev
npx prisma migrate deploy
npm run test:pilot-flow
npm run build
```

Frontend CI now runs:

```bash
npm run verify:case-sheet
npm run verify:school-trial
npm run verify:pilot-v2
npm run verify:pilot-v3
npm run verify:pilot-v4
npm audit --audit-level=high --omit=dev
npm run build
```

## Pilot launch checklist after v4

1. Deploy with `NODE_ENV=production`.
2. Set `EVALUATION_REQUIRE_SIGNED=true`.
3. Set `REDIS_URL` if using more than one backend instance or expecting heavy pilot traffic.
4. Run `npx prisma migrate deploy`.
5. Configure the institution AI provider.
6. Import admin/educator/student accounts.
7. Create cohorts and assignments.
8. Open Admin Overview and confirm no blocking readiness failures.
9. Open Admin Data Requests and confirm the queue is visible.
10. Run a student practice session, then have an educator review the queued session.

## Remaining items before broader production launch

This v4 build is appropriate for a controlled school pilot, but broader production launch should still add:

```txt
front-end browser E2E tests with Playwright/Cypress
scenario/rubric single source of truth and versioning
formal audit-log UI filtering/export hardening
access-token architecture review for every deployment mode
vendor/model risk register and AI evaluation report
SOC 2 / ISO 27001 readiness evidence package
```


## Next hardening note

Continue with `SCHOOL_PILOT_V5_READINESS.md` for scenario/rubric version traceability and enhanced audit log exports.
