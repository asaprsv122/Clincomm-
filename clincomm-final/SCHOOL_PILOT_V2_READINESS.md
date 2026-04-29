# ClinComm School Pilot v2 Readiness

This update moves the school-trial build closer to a real small-cohort pilot. It focuses on instructor workflow, data governance, and reducing browser token exposure.

## What changed

### 1. Faculty review workflow

AI feedback remains formative. Faculty can now explicitly mark a student session as:

- `PENDING` — needs faculty review or has not yet been checked.
- `REVIEWED` — reviewed by an educator/admin.
- `FLAGGED` — requires follow-up, advising, or additional human attention.

New backend support:

```txt
PATCH /api/reviews/sessions/:sessionId/status
GET   /api/analytics/review-queue?limit=8
```

New database fields on `Session`:

```txt
facultyReviewStatus
facultyReviewNote
facultyReviewedAt
facultyReviewerId
```

Automatic queueing:

```txt
scoreSafety < 6.0  -> FLAGGED
scoreOverall < 5.5 -> FLAGGED
otherwise          -> PENDING
```

This does not modify the AI score. It only helps faculty decide what to review first.

### 2. Educator UI review queue

The educator overview now includes a **Faculty review queue** when there are pending or flagged sessions. Clicking a row opens the session transcript modal.

The session transcript modal now includes:

```txt
Current review status
Mark reviewed
Flag follow-up
Reset pending
Optional internal faculty note
Educator written reviews/comments
```

### 3. Privacy / retention control endpoints

New admin endpoints:

```txt
GET  /api/admin/privacy/retention
POST /api/admin/privacy/purge-old-sessions
```

Environment variables:

```env
SESSION_RETENTION_DAYS=365
EXPORT_RETENTION_DAYS=30
RETENTION_PURGE_DRY_RUN_DEFAULT=true
```

`GET /api/admin/privacy/retention` reports the current policy and how many sessions are eligible for purge.

`POST /api/admin/privacy/purge-old-sessions` is dry-run by default. To actually delete records, the request must set:

```json
{
  "dryRun": false,
  "confirm": "PURGE_OLD_SESSIONS"
}
```

The purge deletes old sessions and dependent reviews for the institution. It is audit-logged.

### 4. Access-token storage hardening

Frontend access tokens are now kept in memory by default for school pilots:

```env
VITE_ACCESS_TOKEN_STORAGE=memory
```

The backend already sets HttpOnly access and refresh cookies. On page reload, the frontend rehydrates by calling `/api/auth/me`; if the short-lived access cookie expired, the API client attempts refresh using the HttpOnly refresh cookie.

Legacy local storage mode can still be used for development:

```env
VITE_ACCESS_TOKEN_STORAGE=local
```

Recommended school-pilot posture is `memory`.

### 5. CI/static verification

Added:

```txt
backend/scripts/verify-pilot-v2.mjs
frontend/scripts/verify-pilot-v2.mjs
```

New npm scripts:

```bash
npm run verify:pilot-v2
```

CI now runs:

```txt
verify:school-trial
verify:pilot-v2
build
```

## Recommended pilot setup

Frontend:

```env
VITE_API_BASE_URL=https://your-backend.example.edu
VITE_ENABLE_DEMO_ACCOUNTS=false
VITE_ALLOW_ANON_DEMO=false
VITE_ALLOW_LOCAL_RECORD_FALLBACK=false
VITE_ALLOW_EDUCATOR_SAMPLE_DATA=false
VITE_SHOW_ERROR_STACKS=false
VITE_USE_SERVER_EVALUATION=true
VITE_REQUIRE_SERVER_EVALUATION=true
VITE_ACCESS_TOKEN_STORAGE=memory
VITE_DEFAULT_INSTITUTION_CODE=
```

Backend:

```env
NODE_ENV=production
EVALUATION_REQUIRE_SIGNED=true
SESSION_RETENTION_DAYS=365
EXPORT_RETENTION_DAYS=30
RETENTION_PURGE_DRY_RUN_DEFAULT=true
```

## Pilot test checklist

1. Create one real institution tenant.
2. Configure institution LLM provider/key.
3. Create one educator account and 3–10 student accounts.
4. Create one cohort and one assignment.
5. Ask students to complete one assigned case.
6. Confirm sessions save only after backend-signed evaluation.
7. Confirm educator dashboard shows real students only.
8. Confirm low-scoring/safety sessions appear in the faculty review queue.
9. Open a session, mark reviewed, flag follow-up, and add a review note.
10. Check `/api/admin/privacy/retention` and confirm purge is dry-run by default.
11. Export cohort report and confirm scope is institution/cohort limited.

## Remaining next-phase items

This is still pilot-ready rather than full production launch. Recommended next work:

```txt
Backend integration tests with a test database
Frontend E2E tests for student + educator flows
Redis-backed cross-instance rate limiting
Audit-log UI for admins
Formal data deletion/export request workflow
Faculty validation study support
Move long-term scenario/rubric catalog to a single backend source of truth
```


## See also: v3 readiness additions

`SCHOOL_PILOT_V3_READINESS.md` documents the admin readiness checklist, Postgres-backed pilot-flow integration test, and CI changes added after this v2 workflow.
