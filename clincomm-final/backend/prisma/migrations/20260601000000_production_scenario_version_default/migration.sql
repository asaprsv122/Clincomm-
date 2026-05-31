-- Align the default scenario catalog version with the production catalog name.
ALTER TABLE "Session" ALTER COLUMN "scenarioVersion" SET DEFAULT '2026.04-production';
