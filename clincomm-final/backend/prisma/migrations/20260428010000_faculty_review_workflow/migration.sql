-- Add faculty review workflow fields for school pilot deployments.
-- AI scores stay immutable/formative; educators can mark sessions reviewed
-- or flagged for follow-up without overwriting the evaluator output.

ALTER TABLE "Session"
  ADD COLUMN "facultyReviewStatus" TEXT NOT NULL DEFAULT 'PENDING',
  ADD COLUMN "facultyReviewNote" TEXT,
  ADD COLUMN "facultyReviewedAt" TIMESTAMP(3),
  ADD COLUMN "facultyReviewerId" TEXT;

CREATE INDEX "Session_facultyReviewStatus_completedAt_idx"
  ON "Session"("facultyReviewStatus", "completedAt");
