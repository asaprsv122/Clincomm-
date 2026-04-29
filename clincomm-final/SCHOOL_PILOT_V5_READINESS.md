# ClinComm School Pilot v5 Readiness

This v5 package focuses on **traceability and auditability** for a school pilot. The platform now records which scenario catalog version, rubric version, evaluation version, model, and provider produced each formative evaluation, and the Admin audit log is more useful during institutional review.

## What changed in v5

### 1. Canonical scenario/rubric metadata

The backend scenario registry now exposes explicit version metadata:

- `SCENARIO_CATALOG_VERSION=2026.04-pilot`
- `DEFAULT_RUBRIC_VERSION=clincomm-communication-rubric-v1`
- `DEFAULT_EVALUATION_VERSION=server-evaluator-v1`

A new authenticated endpoint exposes the non-secret catalog:

```txt
GET /api/scenarios
GET /api/scenarios/:id
```

The endpoint returns scenario id, title, specialty, category, scenario version, rubric version, and rubric profile. It does **not** return hidden standardized-patient persona prompts.

### 2. Session-level version traceability

`Session` now stores:

```txt
scenarioVersion
rubricVersion
evaluationVersion
evaluationModel
evaluationProvider
evaluatedAt
```

This lets faculty or admins later answer: “Which rubric/model generated this feedback?” without trusting client-supplied values.

### 3. Assignment snapshot metadata

`Assignment` now stores:

```txt
scenarioVersions
rubricVersion
```

This captures the scenario/rubric snapshot at assignment creation time, which matters if the scenario catalog is updated during a course.

### 4. Signed evaluation token carries version claims

The backend evaluation token now includes:

```txt
scenarioVersion
rubricVersion
evaluationVersion
```

When a student saves a session, the backend rejects a token if the scenario or rubric version changed between evaluation and save. This prevents stale or mismatched evaluation metadata from entering reports.

### 5. Educator session traceability panel

The educator transcript modal now displays scenario version, rubric version, evaluation version, and model/provider metadata next to the scores. This makes faculty review easier because the reviewer can see whether a result came from the expected catalog/rubric before relying on it.

### 6. Admin audit log hardening

The audit log now supports:

```txt
action prefix filter
actor ID filter
target type filter
target ID filter
since/until date filters
limit up to 1000
CSV export
metadata inspection modal
```

CSV export is itself audited as:

```txt
admin.audit.export
```

Cohort reports and research dataset CSV now include scenario/rubric/evaluation version columns so exported pilot evidence remains traceable.

### 7. Readiness checklist includes scenario/rubric catalog

The Admin pilot readiness checklist now reports how many scenarios are in the canonical catalog and which rubric version is active.

## New migrations

```txt
backend/prisma/migrations/20260428030000_scenario_rubric_versioning/migration.sql
backend/prisma/migrations/20260429010000_lti_launch_codes/migration.sql
```

Run as usual:

```bash
cd backend
npx prisma migrate deploy
```

The `LtiLaunchCode` migration moves the post-launch frontend handoff code out of process memory and into the database. This removes the single-instance limitation for LTI launch callbacks in a horizontally scaled deployment, while keeping codes short-lived and one-time use.

## Deployment audit note

`npm audit --omit=dev` currently reports a moderate advisory from `exceljs -> uuid`. Do not apply `npm audit fix --force` for this package set: npm proposes installing `exceljs@3.4.0`, which is a semver-major downgrade and higher deployment risk than the current state. Excel exports remain behind authenticated `EDUCATOR`/`ADMIN` routes, with institution/cohort authorization checks and audit logging.

## New verification scripts

```bash
cd backend
npm run verify:pilot-v5
npm run test:pilot-flow
```

```bash
cd frontend
npm run verify:pilot-v5
```

The backend pilot-flow integration test now checks:

- scenario catalog endpoint returns rubric metadata
- session saves canonical scenario/rubric/evaluation version metadata
- audit CSV export works and is auditable

## Updated pilot checklist

Before a school trial:

```txt
1. Run migrations.
2. Run `npm run db:generate` after dependency install/build setup so the Prisma client includes `LtiLaunchCode`.
3. Confirm Admin readiness shows scenario/rubric catalog as pass.
4. Create educator/student users and cohort.
5. Create assignment; verify scenarioVersions snapshot is present.
6. Student completes one scenario.
7. Confirm session has scenarioVersion, rubricVersion, evaluationVersion, model/provider.
8. Educator reviews the session.
9. Admin exports filtered audit CSV and confirms admin.audit.export is recorded.
10. Export research dataset / cohort report and confirm scenario/rubric/evaluation version columns are present.
```

## Remaining next-phase items

```txt
1. Full browser E2E with Playwright/Cypress once test dependencies are added to lockfiles.
2. Faculty validation-study support: expert rating import and AI-vs-human agreement report.
3. Formal scenario authoring/review workflow instead of static catalog-only updates.
4. SOC 2 / ISO 27001 evidence package.
```
