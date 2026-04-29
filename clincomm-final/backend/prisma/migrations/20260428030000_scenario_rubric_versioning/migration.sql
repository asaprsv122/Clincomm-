-- Scenario/rubric version traceability for school pilots.
-- Stores the exact catalog/rubric snapshot used when an assignment is created
-- and when a student session is evaluated, so formative AI feedback can be
-- audited after future scenario or rubric updates.

ALTER TABLE "Session"
  ADD COLUMN "scenarioVersion" TEXT NOT NULL DEFAULT '2026.04-pilot',
  ADD COLUMN "rubricVersion" TEXT NOT NULL DEFAULT 'clincomm-communication-rubric-v1',
  ADD COLUMN "evaluationVersion" TEXT,
  ADD COLUMN "evaluationModel" TEXT,
  ADD COLUMN "evaluationProvider" TEXT,
  ADD COLUMN "evaluatedAt" TIMESTAMP(3);

CREATE INDEX "Session_scenarioVersion_idx" ON "Session"("scenarioVersion");
CREATE INDEX "Session_rubricVersion_idx" ON "Session"("rubricVersion");

ALTER TABLE "Assignment"
  ADD COLUMN "scenarioVersions" JSONB,
  ADD COLUMN "rubricVersion" TEXT;
