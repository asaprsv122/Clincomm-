-- Student data export/delete request workflow for school pilots.
-- Requests are institution-scoped and audited; destructive delete fulfillment
-- is explicit and does not run as an automatic retention purge.

CREATE TYPE "DataRequestType" AS ENUM ('EXPORT', 'DELETE');
CREATE TYPE "DataRequestStatus" AS ENUM ('REQUESTED', 'IN_REVIEW', 'COMPLETED', 'REJECTED', 'CANCELLED');

CREATE TABLE "DataRequest" (
  "id" TEXT NOT NULL,
  "institutionId" TEXT NOT NULL,
  "requesterId" TEXT NOT NULL,
  "targetUserId" TEXT NOT NULL,
  "type" "DataRequestType" NOT NULL,
  "status" "DataRequestStatus" NOT NULL DEFAULT 'REQUESTED',
  "message" TEXT,
  "adminNote" TEXT,
  "fulfilledById" TEXT,
  "completedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "DataRequest_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "DataRequest_institutionId_status_createdAt_idx"
  ON "DataRequest"("institutionId", "status", "createdAt");
CREATE INDEX "DataRequest_targetUserId_createdAt_idx"
  ON "DataRequest"("targetUserId", "createdAt");
CREATE INDEX "DataRequest_requesterId_createdAt_idx"
  ON "DataRequest"("requesterId", "createdAt");

ALTER TABLE "DataRequest"
  ADD CONSTRAINT "DataRequest_institutionId_fkey"
  FOREIGN KEY ("institutionId") REFERENCES "Institution"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "DataRequest"
  ADD CONSTRAINT "DataRequest_requesterId_fkey"
  FOREIGN KEY ("requesterId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "DataRequest"
  ADD CONSTRAINT "DataRequest_targetUserId_fkey"
  FOREIGN KEY ("targetUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "DataRequest"
  ADD CONSTRAINT "DataRequest_fulfilledById_fkey"
  FOREIGN KEY ("fulfilledById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
