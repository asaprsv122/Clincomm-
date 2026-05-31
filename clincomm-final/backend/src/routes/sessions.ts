import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { HttpError, requireAuth } from '../middleware/auth.js';
import { audit } from '../middleware/audit.js';
import { getScenarioDefinition } from '../lib/scenarios.js';
import { assertCanAccessStudent } from '../lib/accessControl.js';
import { env } from '../lib/env.js';
import { TranscriptSchema, transcriptHash, verifyEvaluationToken, type Evaluation } from '../lib/evaluationTokens.js';

export const sessionsRouter = Router();

// List own sessions (or a student's sessions if educator viewing them)
sessionsRouter.get('/', requireAuth, async (req, res, next) => {
  try {
    const { userId, limit = '50' } = req.query;
    const auth = req.auth!;
    const targetUserId = (userId as string) || auth.sub;
    const take = z.coerce.number().int().min(1).max(200).catch(50).parse(limit);

    // A student may only read their own sessions
    if (auth.role === 'STUDENT' && targetUserId !== auth.sub) {
      throw new HttpError(403, 'Students may only view their own sessions');
    }

    if (targetUserId !== auth.sub) {
      await assertCanAccessStudent(auth, targetUserId);
    }

    const sessions = await prisma.session.findMany({
      where: {
        userId: targetUserId,
        user: { institutionId: auth.institutionId },
      },
      orderBy: { completedAt: 'desc' },
      take,
      select: {
        id: true,
        scenarioId: true,
        scenarioTitle: true,
        scenarioCategory: true,
        scenarioVersion: true,
        rubricVersion: true,
        evaluationVersion: true,
        startedAt: true,
        completedAt: true,
        durationSec: true,
        messageCount: true,
        scoreOverall: true,
        scoreEmpathy: true,
        scoreTechnique: true,
        scoreSafety: true,
        facultyReviewStatus: true,
        facultyReviewedAt: true,
      },
    });

    if (targetUserId !== auth.sub) {
      await audit(req, 'session.list.other', { type: 'user', id: targetUserId });
    }

    res.json({ sessions });
  } catch (err) { next(err); }
});

const createSessionSchema = z.object({
  scenarioId: z.string().max(120),
  scenarioTitle: z.string().max(300),
  scenarioCategory: z.string().max(80),
  scenarioVersion: z.string().max(80).optional(),
  rubricVersion: z.string().max(120).optional(),
  transcript: z.array(z.any()).max(200).default([]),
  durationSec: z.number().int().min(0).max(24 * 60 * 60).default(0),
  messageCount: z.number().int().min(0).max(500).default(0),
  scoreEmpathy: z.number().min(0).max(10).optional(),
  scoreTechnique: z.number().min(0).max(10).optional(),
  scoreSafety: z.number().min(0).max(10).optional(),
  scoreOverall: z.number().min(0).max(10).optional(),
  keyMoments: z.any().optional(),
  feedback: z.any().optional(),
  techniquesUsed: z.array(z.string()).optional(),  // evaluator-tagged techniques
  expertDemoText: z.preprocess((value) => {
    if (value == null || value === '') return undefined;
    if (typeof value === 'string') return value;
    return JSON.stringify(value);
  }, z.string().max(200_000).optional()),
  evaluationToken: z.string().max(100_000).optional(),
  assignmentId: z.string().optional(),
  completedAt: z.string().datetime().optional(),
});

const issueReportSchema = z.object({
  category: z.enum(['scenario', 'case_sheet', 'ai_reply', 'evaluation', 'technical', 'content', 'other']).default('other'),
  body: z.string().trim().min(5).max(4000),
});

function initialFacultyReviewStatus(scores: { overall?: number | null; safety?: number | null }): 'PENDING' | 'FLAGGED' {
  // Production deployments should surface likely high-value review work immediately.
  // Keep this conservative: do not change scores, only queue faculty attention.
  if (scores.safety != null && scores.safety < 6) return 'FLAGGED';
  if (scores.overall != null && scores.overall < 5.5) return 'FLAGGED';
  return 'PENDING';
}

sessionsRouter.post('/', requireAuth, async (req, res, next) => {
  try {
    const auth = req.auth!;
    if (auth.role !== 'STUDENT') {
      throw new HttpError(403, 'Only students create sessions');
    }
    const body = createSessionSchema.parse(req.body);
    const scenario = getScenarioDefinition(body.scenarioId);
    if (!scenario) {
      throw new HttpError(400, `Unknown scenario id: ${body.scenarioId}`);
    }

    // Verify backend-issued evaluation token when present. In production this is
    // required by default, so students cannot tamper with scores in DevTools and
    // have those values appear in educator reports or LMS exports.
    let verifiedEvaluation: Evaluation | null = null;
    let verifiedClaims: Awaited<ReturnType<typeof verifyEvaluationToken>> | null = null;
    if (body.evaluationToken) {
      let claims: Awaited<ReturnType<typeof verifyEvaluationToken>>;
      try {
        claims = await verifyEvaluationToken(body.evaluationToken);
        verifiedClaims = claims;
      } catch {
        throw new HttpError(400, 'Invalid or expired evaluation token', 'invalid_evaluation_token');
      }
      if (claims.sub !== auth.sub || claims.institutionId !== auth.institutionId || claims.scenarioId !== body.scenarioId) {
        throw new HttpError(403, 'Evaluation token does not match this session', 'evaluation_token_mismatch');
      }
      if (claims.scenarioVersion && claims.scenarioVersion !== scenario.version) {
        throw new HttpError(409, 'Scenario version changed after evaluation; please re-evaluate this session', 'scenario_version_mismatch');
      }
      if (claims.rubricVersion && claims.rubricVersion !== scenario.rubricVersion) {
        throw new HttpError(409, 'Rubric version changed after evaluation; please re-evaluate this session', 'rubric_version_mismatch');
      }
      const parsedTranscript = TranscriptSchema.parse(body.transcript);
      if (claims.transcriptHash !== transcriptHash(parsedTranscript)) {
        throw new HttpError(400, 'Evaluation token transcript hash does not match', 'evaluation_transcript_mismatch');
      }
      verifiedEvaluation = claims.evaluation;
    } else if (env.EVALUATION_REQUIRE_SIGNED) {
      throw new HttpError(400, 'A signed backend evaluation is required before saving this session', 'signed_evaluation_required');
    }

    // If this session fulfils an assignment, link it
    let assignmentCompletionId: string | undefined;
    if (body.assignmentId) {
      const a = await prisma.assignment.findFirst({
        where: {
          id: body.assignmentId,
          isPublished: true,
          cohort: {
            institutionId: auth.institutionId,
            members: { some: { userId: auth.sub } },
          },
        },
      });
      if (!a) throw new HttpError(404, 'Assignment not found');
      if (!a.scenarioIds.includes(body.scenarioId)) {
        throw new HttpError(400, 'Scenario is not part of this assignment');
      }

      const existing = await prisma.assignmentCompletion.findUnique({
        where: { assignmentId_userId: { assignmentId: a.id, userId: auth.sub } },
      });
      const completedScenarioIds = Array.from(new Set([
        ...(existing?.completedScenarioIds ?? []),
        body.scenarioId,
      ])).filter((id) => a.scenarioIds.includes(id));
      const allDone = a.scenarioIds.every((id) => completedScenarioIds.includes(id));

      const completion = existing
        ? await prisma.assignmentCompletion.update({
            where: { id: existing.id },
            data: {
              completedScenarioIds,
              completedAt: allDone ? (existing.completedAt ?? new Date()) : existing.completedAt,
            },
          })
        : await prisma.assignmentCompletion.create({
            data: {
              assignmentId: a.id,
              userId: auth.sub,
              completedScenarioIds,
              completedAt: allDone ? new Date() : null,
            },
          });
      assignmentCompletionId = completion.id;
    }

    const finalScores = {
      empathy: verifiedEvaluation?.scores.empathy ?? body.scoreEmpathy,
      technique: verifiedEvaluation?.scores.technique ?? body.scoreTechnique,
      safety: verifiedEvaluation?.scores.safety ?? body.scoreSafety,
      overall: verifiedEvaluation?.scores.overall ?? body.scoreOverall,
    };

    const session = await prisma.session.create({
      data: {
        userId: auth.sub,
        scenarioId: body.scenarioId,
        scenarioTitle: scenario.title,
        scenarioCategory: scenario.category,
        scenarioVersion: verifiedClaims?.scenarioVersion || scenario.version,
        rubricVersion: verifiedClaims?.rubricVersion || scenario.rubricVersion,
        evaluationVersion: verifiedClaims?.evaluationVersion || null,
        evaluationModel: verifiedClaims?.model || null,
        evaluationProvider: verifiedClaims?.provider || null,
        evaluatedAt: verifiedClaims?.evaluatedAt ? new Date(verifiedClaims.evaluatedAt) : null,
        transcript: body.transcript as any,
        durationSec: body.durationSec,
        messageCount: body.messageCount,
        scoreEmpathy: finalScores.empathy,
        scoreTechnique: finalScores.technique,
        scoreSafety: finalScores.safety,
        scoreOverall: finalScores.overall,
        facultyReviewStatus: initialFacultyReviewStatus(finalScores),
        keyMoments: (verifiedEvaluation?.keyMoments ?? body.keyMoments) as any,
        feedback: (verifiedEvaluation ? { strengths: verifiedEvaluation.strengths, growth: verifiedEvaluation.growth } : body.feedback) as any,
        techniquesUsed: (verifiedEvaluation?.techniquesUsed ?? body.techniquesUsed) as any,
        expertDemoText: body.expertDemoText,
        completedAt: body.completedAt ? new Date(body.completedAt) : new Date(),
        assignmentCompletionId,
      },
    });
    await audit(req, 'session.create', { type: 'session', id: session.id, metadata: { scenarioVersion: session.scenarioVersion, rubricVersion: session.rubricVersion, evaluationVersion: session.evaluationVersion } });
    res.status(201).json({ session });
  } catch (err) { next(err); }
});

sessionsRouter.get('/:id', requireAuth, async (req, res, next) => {
  try {
    const auth = req.auth!;
    const session = await prisma.session.findFirst({
      where: {
        id: req.params.id as string,
        user: { institutionId: auth.institutionId },
      },
      include: {
        reviews: {
          include: { author: { select: { id: true, displayName: true, role: true } } },
          orderBy: { createdAt: 'asc' },
        },
        user: { select: { id: true, displayName: true, studentNumber: true } },
      },
    });
    if (!session) throw new HttpError(404, 'Session not found');

    // Students may only see their own
    if (auth.role === 'STUDENT' && session.userId !== auth.sub) {
      throw new HttpError(403, 'Forbidden');
    }
    await assertCanAccessStudent(auth, session.userId);
    if (session.userId !== auth.sub) {
      await audit(req, 'session.read.other', { type: 'session', id: session.id });
    }
    res.json({ session });
  } catch (err) { next(err); }
});

sessionsRouter.post('/:id/issue-reports', requireAuth, async (req, res, next) => {
  try {
    const auth = req.auth!;
    if (auth.role !== 'STUDENT') {
      throw new HttpError(403, 'Only students can report practice issues');
    }
    const body = issueReportSchema.parse(req.body || {});
    const session = await prisma.session.findFirst({
      where: {
        id: req.params.id as string,
        userId: auth.sub,
        user: { institutionId: auth.institutionId },
      },
      select: { id: true, scenarioId: true, scenarioTitle: true },
    });
    if (!session) throw new HttpError(404, 'Session not found');

    const report = await prisma.sessionIssueReport.create({
      data: {
        institutionId: auth.institutionId,
        sessionId: session.id,
        reporterId: auth.sub,
        category: body.category,
        body: body.body,
      },
      include: {
        session: { select: { id: true, scenarioId: true, scenarioTitle: true, completedAt: true } },
        reporter: { select: { id: true, displayName: true, email: true, studentNumber: true } },
      },
    });

    await audit(req, 'session.issueReport.create', {
      type: 'sessionIssueReport',
      id: report.id,
      metadata: { sessionId: session.id, scenarioId: session.scenarioId, category: report.category },
    });
    res.status(201).json({ report });
  } catch (err) { next(err); }
});

sessionsRouter.delete('/:id', requireAuth, async (req, res, next) => {
  try {
    const auth = req.auth!;
    const session = await prisma.session.findFirst({
      where: {
        id: req.params.id as string,
        user: { institutionId: auth.institutionId },
      },
    });
    if (!session) throw new HttpError(404, 'Session not found');
    if (session.userId !== auth.sub && auth.role !== 'ADMIN') {
      throw new HttpError(403, 'Forbidden');
    }
    await prisma.session.delete({ where: { id: session.id } });
    await audit(req, 'session.delete', { type: 'session', id: session.id });
    res.json({ ok: true });
  } catch (err) { next(err); }
});
