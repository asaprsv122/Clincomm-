# ClinComm Enterprise Readiness Baseline

This document records the production controls expected before selling to
schools, hospitals, or enterprise LMS customers.

## Security Baseline

- Access tokens are short-lived JWTs.
- Refresh tokens are backed by server-side `AuthSession` rows and are rotated
  on refresh.
- New refresh tokens are delivered through HttpOnly cookies instead of
  JavaScript-readable storage.
- Login and refresh endpoints are rate-limited.
- API state-changing requests enforce an allowed `Origin` check.
- Backend responses include baseline hardening headers:
  `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`,
  `Cross-Origin-Opener-Policy`, and production HSTS.
- Logs redact authorization headers, cookies, API keys, passwords, and token
  fields.

## LLM Safety And Cost Controls

- Browser requests route through the backend LLM proxy.
- Browser-direct LLM keys are disabled unless explicitly enabled in local
  development with `VITE_ALLOW_DIRECT_LLM_KEY=true`.
- Institution API keys are encrypted at rest with AES-256-GCM.
- Client model override is disabled by default.
- RAG opt-out is disabled by default.
- Request shape, message count, message size, and max output tokens are
  validated server-side.
- Usage is written before the response is returned so admin budget views and
  response headers stay consistent.

## Clinical Content Governance

Implemented baseline:

- Scenario IDs are centrally registered in `backend/src/lib/scenarios.ts`.
- Assignment creation rejects unknown scenario IDs.
- Session creation rejects unknown scenario IDs and stores canonical title and
  category from the registry.
- RAG retrieval is specialty-scoped and institution-scoped.
- RAG sources and chunks now have lifecycle states:
  `DRAFT -> IN_REVIEW -> APPROVED -> DEPRECATED`.
- LLM retrieval uses only institution-owned `APPROVED` chunks when available.
  If an institution has not approved any source yet, demos fall back to the
  built-in starter corpus.
- Every approved source can store reviewer, approval date, version, DOI, PMID,
  URL, authors, license, specialty, category, and tags.
- LLM responses include non-content RAG citation metadata, and usage is logged
  with chunk IDs plus a query hash instead of the full prompt.
- RAG governance is backend-only in the current product surface. The frontend
  does not expose source upload, approval, or retrieval preview screens.

Before external clinical deployment:

- Keep a changelog for content updates that can be shown to institutional
  administrators.
- Add reviewer credential fields if institutions require license/board number
  display beyond the existing reviewer user record.
- Add automated AI safety evals for suicide, DNR, ICU withdrawal, pediatric,
  and trauma-informed exam scenarios.

Recommended RAG operating procedure:

1. Upload only open-access, institution-licensed, or locally authored teaching
   material.
2. Prefer reviewer-written summaries over copying long copyrighted full text.
3. Require a clinician reviewer to approve each source before production use.
4. Deprecate outdated sources rather than editing approved content in place.
5. Export `RagUsageLog` rows when investigating a model answer; they identify
   the chunk IDs and citations used without storing full conversation text.

## Data Governance

Before production contracts:

- Define retention windows for transcripts, scores, reviews, audit logs, and
  LTI roster data.
- Add admin tools for user data export and deletion by institution.
- Decide whether transcripts are educational records, health data, or both in
  each target jurisdiction.
- Execute DPAs with institutions and LLM providers.
- Add backup, restore, and disaster recovery runbooks with tested RTO/RPO.

## Operations

- CI builds backend and frontend, validates Prisma schema, and generates the
  Prisma client.
- Production deployments should run database migrations as a separate release
  step, not as part of the web process boot.
- Multi-instance production should use Redis or gateway-level rate limits.
- Add OpenTelemetry traces, metrics, and alerting before external rollout.
- Add dependency scanning and container image scanning to CI before SOC2 work.
