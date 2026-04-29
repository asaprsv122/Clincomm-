-- ClinComm initial schema for new school-trial deployments.
-- Generated from prisma/schema.prisma and intended to be applied with:
--   npx prisma migrate deploy

CREATE TYPE "Role" AS ENUM ('STUDENT', 'EDUCATOR', 'ADMIN');
CREATE TYPE "RagReviewStatus" AS ENUM ('DRAFT', 'IN_REVIEW', 'APPROVED', 'DEPRECATED');

CREATE TABLE "Institution" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "shortCode" TEXT NOT NULL,
  "department" TEXT,
  "country" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  "llmProvider" TEXT,
  "llmApiKeyCipher" TEXT,
  "llmDefaultModel" TEXT,
  "llmMonthlyBudgetUsd" DOUBLE PRECISION,
  "llmMonthlyUsageUsd" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "llmLastUsageReset" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Institution_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "LtiPlatform" (
  "id" TEXT NOT NULL,
  "institutionId" TEXT NOT NULL,
  "issuer" TEXT NOT NULL,
  "clientId" TEXT NOT NULL,
  "authEndpoint" TEXT NOT NULL,
  "tokenEndpoint" TEXT NOT NULL,
  "jwksEndpoint" TEXT NOT NULL,
  "toolPrivateKey" TEXT NOT NULL,
  "toolPublicKey" TEXT NOT NULL,
  "toolKid" TEXT NOT NULL,
  "deploymentIds" TEXT[] NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "LtiPlatform_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "User" (
  "id" TEXT NOT NULL,
  "institutionId" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "passwordHash" TEXT,
  "displayName" TEXT NOT NULL,
  "studentNumber" TEXT,
  "role" "Role" NOT NULL DEFAULT 'STUDENT',
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "ltiSub" TEXT,
  "ltiPlatformId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AuthSession" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "refreshTokenHash" TEXT NOT NULL,
  "userAgent" TEXT,
  "ipAddress" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "rotatedAt" TIMESTAMP(3),
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "revokedAt" TIMESTAMP(3),
  CONSTRAINT "AuthSession_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Cohort" (
  "id" TEXT NOT NULL,
  "institutionId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "term" TEXT NOT NULL,
  "educatorId" TEXT NOT NULL,
  "isArchived" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Cohort_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "CohortMember" (
  "id" TEXT NOT NULL,
  "cohortId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "joinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CohortMember_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Assignment" (
  "id" TEXT NOT NULL,
  "cohortId" TEXT NOT NULL,
  "authorId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "instructions" TEXT,
  "scenarioIds" TEXT[] NOT NULL,
  "dueAt" TIMESTAMP(3),
  "isPublished" BOOLEAN NOT NULL DEFAULT false,
  "ltiLineItemId" TEXT,
  "ltiMaxScore" DOUBLE PRECISION DEFAULT 10,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Assignment_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AssignmentCompletion" (
  "id" TEXT NOT NULL,
  "assignmentId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "completedScenarioIds" TEXT[] NOT NULL,
  "completedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "AssignmentCompletion_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Session" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "scenarioId" TEXT NOT NULL,
  "scenarioTitle" TEXT NOT NULL,
  "scenarioCategory" TEXT NOT NULL,
  "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "completedAt" TIMESTAMP(3),
  "durationSec" INTEGER NOT NULL DEFAULT 0,
  "messageCount" INTEGER NOT NULL DEFAULT 0,
  "transcript" JSONB NOT NULL DEFAULT '[]',
  "scoreEmpathy" DOUBLE PRECISION,
  "scoreTechnique" DOUBLE PRECISION,
  "scoreSafety" DOUBLE PRECISION,
  "scoreOverall" DOUBLE PRECISION,
  "keyMoments" JSONB,
  "feedback" JSONB,
  "techniquesUsed" JSONB,
  "expertDemoText" TEXT,
  "assignmentCompletionId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Review" (
  "id" TEXT NOT NULL,
  "sessionId" TEXT NOT NULL,
  "authorId" TEXT NOT NULL,
  "turnIndex" INTEGER,
  "body" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Review_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "RagSource" (
  "id" TEXT NOT NULL,
  "institutionId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "sourceType" TEXT NOT NULL DEFAULT 'article',
  "authors" TEXT,
  "year" INTEGER,
  "doi" TEXT,
  "pmid" TEXT,
  "url" TEXT,
  "license" TEXT,
  "abstract" TEXT,
  "specialty" TEXT,
  "category" TEXT NOT NULL DEFAULT 'general',
  "tags" TEXT[] NOT NULL,
  "status" "RagReviewStatus" NOT NULL DEFAULT 'DRAFT',
  "version" INTEGER NOT NULL DEFAULT 1,
  "sourceHash" TEXT,
  "createdById" TEXT,
  "reviewedById" TEXT,
  "reviewNotes" TEXT,
  "submittedAt" TIMESTAMP(3),
  "approvedAt" TIMESTAMP(3),
  "deprecatedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "RagSource_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "RagChunk" (
  "id" TEXT NOT NULL,
  "sourceId" TEXT NOT NULL,
  "institutionId" TEXT NOT NULL,
  "chunkIndex" INTEGER NOT NULL,
  "title" TEXT NOT NULL,
  "content" TEXT NOT NULL,
  "contentHash" TEXT NOT NULL,
  "specialty" TEXT,
  "category" TEXT NOT NULL DEFAULT 'general',
  "tags" TEXT[] NOT NULL,
  "technique" TEXT,
  "status" "RagReviewStatus" NOT NULL DEFAULT 'DRAFT',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "RagChunk_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "RagUsageLog" (
  "id" TEXT NOT NULL,
  "institutionId" TEXT NOT NULL,
  "userId" TEXT,
  "scenarioId" TEXT,
  "specialty" TEXT,
  "category" TEXT,
  "queryHash" TEXT NOT NULL,
  "chunkIds" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "citations" JSONB NOT NULL DEFAULT '[]',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "RagUsageLog_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "LtiLoginState" (
  "id" TEXT NOT NULL,
  "state" TEXT NOT NULL,
  "nonce" TEXT NOT NULL,
  "issuer" TEXT NOT NULL,
  "clientId" TEXT NOT NULL,
  "loginHint" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "LtiLoginState_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AuditLog" (
  "id" TEXT NOT NULL,
  "actorId" TEXT,
  "institutionId" TEXT,
  "action" TEXT NOT NULL,
  "targetType" TEXT,
  "targetId" TEXT,
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Institution_shortCode_key" ON "Institution"("shortCode");
CREATE UNIQUE INDEX "LtiPlatform_issuer_clientId_key" ON "LtiPlatform"("issuer", "clientId");
CREATE UNIQUE INDEX "User_institutionId_email_key" ON "User"("institutionId", "email");
CREATE UNIQUE INDEX "User_institutionId_studentNumber_key" ON "User"("institutionId", "studentNumber");
CREATE UNIQUE INDEX "User_ltiPlatformId_ltiSub_key" ON "User"("ltiPlatformId", "ltiSub");
CREATE INDEX "User_institutionId_role_idx" ON "User"("institutionId", "role");
CREATE UNIQUE INDEX "AuthSession_refreshTokenHash_key" ON "AuthSession"("refreshTokenHash");
CREATE INDEX "AuthSession_userId_idx" ON "AuthSession"("userId");
CREATE INDEX "AuthSession_expiresAt_idx" ON "AuthSession"("expiresAt");
CREATE INDEX "AuthSession_revokedAt_idx" ON "AuthSession"("revokedAt");
CREATE INDEX "Cohort_institutionId_term_idx" ON "Cohort"("institutionId", "term");
CREATE UNIQUE INDEX "CohortMember_cohortId_userId_key" ON "CohortMember"("cohortId", "userId");
CREATE INDEX "CohortMember_userId_idx" ON "CohortMember"("userId");
CREATE INDEX "Assignment_cohortId_idx" ON "Assignment"("cohortId");
CREATE UNIQUE INDEX "AssignmentCompletion_assignmentId_userId_key" ON "AssignmentCompletion"("assignmentId", "userId");
CREATE INDEX "AssignmentCompletion_userId_idx" ON "AssignmentCompletion"("userId");
CREATE INDEX "Session_userId_completedAt_idx" ON "Session"("userId", "completedAt");
CREATE INDEX "Session_scenarioId_idx" ON "Session"("scenarioId");
CREATE INDEX "Session_assignmentCompletionId_idx" ON "Session"("assignmentCompletionId");
CREATE INDEX "Review_sessionId_idx" ON "Review"("sessionId");
CREATE INDEX "Review_authorId_idx" ON "Review"("authorId");
CREATE INDEX "RagSource_institutionId_status_idx" ON "RagSource"("institutionId", "status");
CREATE INDEX "RagSource_institutionId_specialty_category_idx" ON "RagSource"("institutionId", "specialty", "category");
CREATE INDEX "RagSource_institutionId_doi_idx" ON "RagSource"("institutionId", "doi");
CREATE INDEX "RagSource_institutionId_pmid_idx" ON "RagSource"("institutionId", "pmid");
CREATE UNIQUE INDEX "RagChunk_sourceId_chunkIndex_key" ON "RagChunk"("sourceId", "chunkIndex");
CREATE INDEX "RagChunk_institutionId_status_idx" ON "RagChunk"("institutionId", "status");
CREATE INDEX "RagChunk_institutionId_status_specialty_category_idx" ON "RagChunk"("institutionId", "status", "specialty", "category");
CREATE INDEX "RagChunk_contentHash_idx" ON "RagChunk"("contentHash");
CREATE INDEX "RagUsageLog_institutionId_createdAt_idx" ON "RagUsageLog"("institutionId", "createdAt");
CREATE INDEX "RagUsageLog_userId_createdAt_idx" ON "RagUsageLog"("userId", "createdAt");
CREATE INDEX "RagUsageLog_scenarioId_idx" ON "RagUsageLog"("scenarioId");
CREATE UNIQUE INDEX "LtiLoginState_state_key" ON "LtiLoginState"("state");
CREATE INDEX "LtiLoginState_expiresAt_idx" ON "LtiLoginState"("expiresAt");
CREATE INDEX "AuditLog_actorId_createdAt_idx" ON "AuditLog"("actorId", "createdAt");
CREATE INDEX "AuditLog_institutionId_createdAt_idx" ON "AuditLog"("institutionId", "createdAt");
CREATE INDEX "AuditLog_action_createdAt_idx" ON "AuditLog"("action", "createdAt");

ALTER TABLE "LtiPlatform" ADD CONSTRAINT "LtiPlatform_institutionId_fkey" FOREIGN KEY ("institutionId") REFERENCES "Institution"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "User" ADD CONSTRAINT "User_institutionId_fkey" FOREIGN KEY ("institutionId") REFERENCES "Institution"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "User" ADD CONSTRAINT "User_ltiPlatformId_fkey" FOREIGN KEY ("ltiPlatformId") REFERENCES "LtiPlatform"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "AuthSession" ADD CONSTRAINT "AuthSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Cohort" ADD CONSTRAINT "Cohort_institutionId_fkey" FOREIGN KEY ("institutionId") REFERENCES "Institution"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Cohort" ADD CONSTRAINT "Cohort_educatorId_fkey" FOREIGN KEY ("educatorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CohortMember" ADD CONSTRAINT "CohortMember_cohortId_fkey" FOREIGN KEY ("cohortId") REFERENCES "Cohort"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CohortMember" ADD CONSTRAINT "CohortMember_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Assignment" ADD CONSTRAINT "Assignment_cohortId_fkey" FOREIGN KEY ("cohortId") REFERENCES "Cohort"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Assignment" ADD CONSTRAINT "Assignment_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "AssignmentCompletion" ADD CONSTRAINT "AssignmentCompletion_assignmentId_fkey" FOREIGN KEY ("assignmentId") REFERENCES "Assignment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AssignmentCompletion" ADD CONSTRAINT "AssignmentCompletion_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Session" ADD CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Session" ADD CONSTRAINT "Session_assignmentCompletionId_fkey" FOREIGN KEY ("assignmentCompletionId") REFERENCES "AssignmentCompletion"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Review" ADD CONSTRAINT "Review_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "Session"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Review" ADD CONSTRAINT "Review_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "RagSource" ADD CONSTRAINT "RagSource_institutionId_fkey" FOREIGN KEY ("institutionId") REFERENCES "Institution"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "RagSource" ADD CONSTRAINT "RagSource_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "RagSource" ADD CONSTRAINT "RagSource_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "RagChunk" ADD CONSTRAINT "RagChunk_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "RagSource"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "RagChunk" ADD CONSTRAINT "RagChunk_institutionId_fkey" FOREIGN KEY ("institutionId") REFERENCES "Institution"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "RagUsageLog" ADD CONSTRAINT "RagUsageLog_institutionId_fkey" FOREIGN KEY ("institutionId") REFERENCES "Institution"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "RagUsageLog" ADD CONSTRAINT "RagUsageLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
