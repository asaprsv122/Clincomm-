// ─────────────────────────────────────────────────────────────
// Export routes: Excel cohort report + PDF per-student report
// ─────────────────────────────────────────────────────────────

import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { HttpError, requireAuth, requireRole } from '../middleware/auth.js';
import { audit } from '../middleware/audit.js';
import {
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

async function findExportableCohort(req: any) {
  const auth = req.auth!;
  const cohort = await prisma.cohort.findFirst({
    where: { id: req.params.id as string, institutionId: auth.institutionId },
  });
  if (!cohort) throw new HttpError(404);
  if (auth.role === 'EDUCATOR' && cohort.educatorId !== auth.sub) {
    throw new HttpError(403, 'Only the cohort educator can export');
  }
  return cohort;
}

// GET /api/exports/cohorts/:id/xlsx?type=weekly_progress|midterm_review|scenario_analysis|accreditation|reflective_practice|research_dataset
exportsRouter.get('/cohorts/:id/xlsx', requireAuth, requireRole('EDUCATOR', 'ADMIN'), async (req, res, next) => {
  try {
    const auth = req.auth!;
    const cohort = await prisma.cohort.findFirst({
      where: { id: req.params.id as string, institutionId: auth.institutionId },
    });
    if (!cohort) throw new HttpError(404);
    if (auth.role === 'EDUCATOR' && cohort.educatorId !== auth.sub) {
      throw new HttpError(403, 'Only the cohort educator can export');
    }
    const reportType = (req.query.type as string) || 'full';
    await audit(req, 'export.cohort.xlsx', { type: 'cohort', id: cohort.id, metadata: { reportType } });
    await streamCohortExcel(cohort.id, res, reportType);
  } catch (err) { next(err); }
});

// GET /api/exports/cohorts/:id/weekly-summary.pdf
exportsRouter.get('/cohorts/:id/weekly-summary.pdf', requireAuth, requireRole('EDUCATOR', 'ADMIN'), async (req, res, next) => {
  try {
    const cohort = await findExportableCohort(req);
    await audit(req, 'export.cohort.weeklySummaryPdf', { type: 'cohort', id: cohort.id });
    await streamWeeklyClassSummaryPdf(cohort.id, res);
  } catch (err) { next(err); }
});

exportsRouter.get('/cohorts/:id/midterm-skills.pdf', requireAuth, requireRole('EDUCATOR', 'ADMIN'), async (req, res, next) => {
  try {
    const cohort = await findExportableCohort(req);
    await audit(req, 'export.cohort.midtermSkillsPdf', { type: 'cohort', id: cohort.id });
    await streamMidtermSkillsPdf(cohort.id, res);
  } catch (err) { next(err); }
});

exportsRouter.get('/cohorts/:id/scenario-difficulty-audit.pdf', requireAuth, requireRole('EDUCATOR', 'ADMIN'), async (req, res, next) => {
  try {
    const cohort = await findExportableCohort(req);
    await audit(req, 'export.cohort.scenarioDifficultyAuditPdf', { type: 'cohort', id: cohort.id });
    await streamScenarioDifficultyAuditPdf(cohort.id, res);
  } catch (err) { next(err); }
});

exportsRouter.get('/cohorts/:id/accreditation-summary.pdf', requireAuth, requireRole('EDUCATOR', 'ADMIN'), async (req, res, next) => {
  try {
    const cohort = await findExportableCohort(req);
    await audit(req, 'export.cohort.accreditationSummaryPdf', { type: 'cohort', id: cohort.id });
    await streamAccreditationSummaryPdf(cohort.id, res);
  } catch (err) { next(err); }
});

exportsRouter.get('/cohorts/:id/reflection-prompts.csv', requireAuth, requireRole('EDUCATOR', 'ADMIN'), async (req, res, next) => {
  try {
    const cohort = await findExportableCohort(req);
    await audit(req, 'export.cohort.reflectionPromptsCsv', { type: 'cohort', id: cohort.id });
    await streamReflectivePracticeCsv(cohort.id, res);
  } catch (err) { next(err); }
});

exportsRouter.get('/cohorts/:id/research-dataset.csv', requireAuth, requireRole('EDUCATOR', 'ADMIN'), async (req, res, next) => {
  try {
    const cohort = await findExportableCohort(req);
    await audit(req, 'export.cohort.researchDatasetCsv', { type: 'cohort', id: cohort.id });
    await streamResearchDatasetCsv(cohort.id, res);
  } catch (err) { next(err); }
});

// GET /api/exports/students/:id/pdf
exportsRouter.get('/students/:id/pdf', requireAuth, async (req, res, next) => {
  try {
    const auth = req.auth!;
    // Student can export own; educator can export students they oversee; admin anyone in institution
    if (auth.role === 'STUDENT' && req.params.id !== auth.sub) {
      throw new HttpError(403, 'Students may only export their own report');
    }
    const user = await prisma.user.findFirst({
      where: { id: req.params.id as string, institutionId: auth.institutionId },
      include: {
        memberships: { include: { cohort: { select: { educatorId: true } } } },
      },
    }) as any;
    if (!user) throw new HttpError(404);
    if (auth.role === 'EDUCATOR' && req.params.id !== auth.sub) {
      // Educator can export their own PDF, or any student they oversee
      const shared = user.memberships.some((m: any) => m.cohort.educatorId === auth.sub);
      if (!shared) throw new HttpError(403);
    }
    await audit(req, 'export.student.pdf', { type: 'user', id: user.id });
    await streamStudentPdf(user.id, res);
  } catch (err) { next(err); }
});
