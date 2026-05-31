// ─────────────────────────────────────────────────────────────
// Export routes: Excel cohort report + PDF per-student report
// ─────────────────────────────────────────────────────────────

import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { audit } from '../middleware/audit.js';
import { asyncRoute } from '../lib/http.js';
import {
  findExportableCohort,
  findExportableStudent,
  streamAccreditationSummaryPdf,
  streamCohortExcel,
  streamMidtermSkillsPdf,
  streamReflectivePracticeCsv,
  streamResearchDatasetCsv,
  streamScenarioDifficultyAuditPdf,
  streamStudentPdf,
  streamWeeklyClassSummaryPdf,
} from '../services/exportService.js';

export const exportsRouter = Router();

// GET /api/exports/cohorts/:id/xlsx?type=weekly_progress|midterm_review|scenario_analysis|accreditation|reflective_practice|research_dataset
exportsRouter.get('/cohorts/:id/xlsx', requireAuth, requireRole('EDUCATOR', 'ADMIN'), asyncRoute(async (req, res) => {
  const cohort = await findExportableCohort(req.auth!, req.params.id as string);
  const reportType = (req.query.type as string) || 'full';
  await audit(req, 'export.cohort.xlsx', { type: 'cohort', id: cohort.id, metadata: { reportType } });
  await streamCohortExcel(cohort.id, res, reportType);
}));

// GET /api/exports/cohorts/:id/weekly-summary.pdf
exportsRouter.get('/cohorts/:id/weekly-summary.pdf', requireAuth, requireRole('EDUCATOR', 'ADMIN'), asyncRoute(async (req, res) => {
  const cohort = await findExportableCohort(req.auth!, req.params.id as string);
  await audit(req, 'export.cohort.weeklySummaryPdf', { type: 'cohort', id: cohort.id });
  await streamWeeklyClassSummaryPdf(cohort.id, res);
}));

exportsRouter.get('/cohorts/:id/midterm-skills.pdf', requireAuth, requireRole('EDUCATOR', 'ADMIN'), asyncRoute(async (req, res) => {
  const cohort = await findExportableCohort(req.auth!, req.params.id as string);
  await audit(req, 'export.cohort.midtermSkillsPdf', { type: 'cohort', id: cohort.id });
  await streamMidtermSkillsPdf(cohort.id, res);
}));

exportsRouter.get('/cohorts/:id/scenario-difficulty-audit.pdf', requireAuth, requireRole('EDUCATOR', 'ADMIN'), asyncRoute(async (req, res) => {
  const cohort = await findExportableCohort(req.auth!, req.params.id as string);
  await audit(req, 'export.cohort.scenarioDifficultyAuditPdf', { type: 'cohort', id: cohort.id });
  await streamScenarioDifficultyAuditPdf(cohort.id, res);
}));

exportsRouter.get('/cohorts/:id/accreditation-summary.pdf', requireAuth, requireRole('EDUCATOR', 'ADMIN'), asyncRoute(async (req, res) => {
  const cohort = await findExportableCohort(req.auth!, req.params.id as string);
  await audit(req, 'export.cohort.accreditationSummaryPdf', { type: 'cohort', id: cohort.id });
  await streamAccreditationSummaryPdf(cohort.id, res);
}));

exportsRouter.get('/cohorts/:id/reflection-prompts.csv', requireAuth, requireRole('EDUCATOR', 'ADMIN'), asyncRoute(async (req, res) => {
  const cohort = await findExportableCohort(req.auth!, req.params.id as string);
  await audit(req, 'export.cohort.reflectionPromptsCsv', { type: 'cohort', id: cohort.id });
  await streamReflectivePracticeCsv(cohort.id, res);
}));

exportsRouter.get('/cohorts/:id/research-dataset.csv', requireAuth, requireRole('EDUCATOR', 'ADMIN'), asyncRoute(async (req, res) => {
  const cohort = await findExportableCohort(req.auth!, req.params.id as string);
  await audit(req, 'export.cohort.researchDatasetCsv', { type: 'cohort', id: cohort.id });
  await streamResearchDatasetCsv(cohort.id, res);
}));

// GET /api/exports/students/:id/pdf
exportsRouter.get('/students/:id/pdf', requireAuth, asyncRoute(async (req, res) => {
  const auth = req.auth!;
  const user = await findExportableStudent(auth, req.params.id as string);
  await audit(req, 'export.student.pdf', { type: 'user', id: user.id });
  await streamStudentPdf(user.id, res);
}));
