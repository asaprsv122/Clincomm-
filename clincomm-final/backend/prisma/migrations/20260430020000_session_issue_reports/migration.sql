CREATE TYPE "IssueReportStatus" AS ENUM ('OPEN', 'REVIEWED', 'RESOLVED');

CREATE TABLE "SessionIssueReport" (
    "id" TEXT NOT NULL,
    "institutionId" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "reporterId" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'general',
    "body" TEXT NOT NULL,
    "status" "IssueReportStatus" NOT NULL DEFAULT 'OPEN',
    "adminNote" TEXT,
    "reviewedById" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SessionIssueReport_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "SessionIssueReport_institutionId_status_createdAt_idx" ON "SessionIssueReport"("institutionId", "status", "createdAt");
CREATE INDEX "SessionIssueReport_sessionId_createdAt_idx" ON "SessionIssueReport"("sessionId", "createdAt");
CREATE INDEX "SessionIssueReport_reporterId_createdAt_idx" ON "SessionIssueReport"("reporterId", "createdAt");

ALTER TABLE "SessionIssueReport" ADD CONSTRAINT "SessionIssueReport_institutionId_fkey" FOREIGN KEY ("institutionId") REFERENCES "Institution"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SessionIssueReport" ADD CONSTRAINT "SessionIssueReport_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "Session"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SessionIssueReport" ADD CONSTRAINT "SessionIssueReport_reporterId_fkey" FOREIGN KEY ("reporterId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SessionIssueReport" ADD CONSTRAINT "SessionIssueReport_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
