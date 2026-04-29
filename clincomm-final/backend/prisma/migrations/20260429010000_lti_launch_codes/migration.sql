-- DB-backed, one-time LTI launch handoff codes for multi-instance deployments.

CREATE TABLE "LtiLaunchCode" (
  "id" TEXT NOT NULL,
  "codeHash" TEXT NOT NULL,
  "payload" JSONB NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expiresAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "LtiLaunchCode_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "LtiLaunchCode_codeHash_key" ON "LtiLaunchCode"("codeHash");
CREATE INDEX "LtiLaunchCode_expiresAt_idx" ON "LtiLaunchCode"("expiresAt");
