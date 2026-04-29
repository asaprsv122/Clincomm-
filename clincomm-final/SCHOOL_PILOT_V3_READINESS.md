# ClinComm School Pilot v3 Readiness

This build extends the school-pilot version with a real pilot readiness checklist, an admin-facing system setup card, and a repeatable pilot-flow integration test.

## What changed in v3

### 1. Admin pilot readiness checklist

Backend endpoint:

```txt
GET /api/admin/readiness
```

Only institution admins can call it. The response is scoped to the caller's institution and intentionally avoids returning secrets such as API keys or token material.

The checklist verifies:

- Backend-signed evaluations are required before saving sessions.
- The institution has an AI provider and encrypted key configured.
- Active admin, educator, and student accounts exist.
- At least one cohort exists.
- LTI is configured, or warns that LMS launch is not yet ready.
- Session/export retention settings are visible.
- Prisma migrations are present in the database.
- Redis/shared rate-limit storage is configured, or warns that the app is using in-process limiting.
- Runtime mode is production, or warns when the environment is still development/test.

It also returns pilot counts:

```txt
students
educators
admins
cohorts
LTI platforms
recent sessions in the last 7 days
pending review sessions
flagged review sessions
recent audit events in the last 7 days
```

### 2. Admin overview UI

The Admin Console overview now shows a **Pilot readiness checklist** card. Admins can reload it before inviting a cohort and see:

- pass/warn/fail summary
- top blocking or warning items
- student/educator/admin/cohort/LTI counts
- recent sessions, review queue counts, and audit event counts
- full detailed checklist in an expandable section

### 3. Pilot-flow integration test harness

New script:

```bash
cd backend
npm run test:pilot-flow
```

This runs a real Express + Prisma flow against a test Postgres database:

1. creates a temporary institution
2. creates admin, educator, and student accounts
3. creates a cohort and adds the student
4. logs in all three roles through `/api/auth/login`
5. verifies `/api/admin/readiness`
6. signs a backend evaluation token
7. creates a student session with deliberately tampered client-side scores
8. verifies the backend stores the signed evaluation scores instead
9. verifies low safety score auto-flags the session
10. verifies the educator review queue includes the flagged session
11. marks the session reviewed
12. verifies the review action is written to audit log
13. deletes the temporary institution

### 4. CI now runs a disposable Postgres-backed pilot flow

The backend CI job now starts a Postgres 16 service, applies Prisma migrations, and runs:

```bash
npm run verify:school-trial
npm run verify:pilot-v2
npm run verify:pilot-v3
npx prisma migrate deploy
npm run test:pilot-flow
npm run build
```

The frontend CI job now also runs:

```bash
npm run verify:pilot-v3
```

## Recommended pilot launch sequence

1. Deploy backend with `NODE_ENV=production` and `EVALUATION_REQUIRE_SIGNED=true`.
2. Run `npx prisma migrate deploy` against the pilot database.
3. Create the institution admin.
4. Log in to Admin Console and configure AI Provider.
5. Import a small educator/student roster.
6. Create a cohort and add students.
7. Register LTI if the school wants LMS launch.
8. Open Admin Overview and review the Pilot readiness checklist.
9. Run one student session and confirm the educator review queue receives it.
10. Confirm audit log entries appear for session reads/reviews/exports.

## Remaining items before broader production launch

This v3 build is intended for controlled school pilots. Broader production launch should still add:

- Full front-end browser E2E tests with a test server.
- Scenario/rubric single source of truth with versioning.
- Scenario/rubric single source of truth with versioning.
- Security scanning and dependency scanning in CI.
- Human faculty validation study workflow and analysis exports.


## v4 follow-up

See `SCHOOL_PILOT_V4_READINESS.md` for the Redis-backed rate limiter, student data request workflow, Admin Data Requests UI, and CI dependency-audit additions.
