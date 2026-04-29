import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { HttpError, requireAuth, requireRole } from '../middleware/auth.js';
import { studentVisibilityWhere } from '../lib/accessControl.js';

export const analyticsRouter = Router();

/**
 * Institution overview — replaces the hardcoded Overview data in the educator console.
 * Returns: kpis, class trend (weekly), scenario heatmap, technique utilization, top students.
 */
analyticsRouter.get('/overview', requireAuth, requireRole('EDUCATOR', 'ADMIN'), async (req, res, next) => {
  try {
    const auth = req.auth!;
    const cohortId = req.query.cohortId as string | undefined;

    // Scope: all students in this institution (optionally filtered to one cohort)
    let studentWhere: any = studentVisibilityWhere(auth);
    if (cohortId) {
      const cohort = await prisma.cohort.findFirst({
        where: { id: cohortId, institutionId: auth.institutionId },
      });
      if (!cohort) throw new HttpError(404, 'Cohort not found');
      if (auth.role === 'EDUCATOR' && cohort.educatorId !== auth.sub) throw new HttpError(403);
      studentWhere = { institutionId: auth.institutionId, role: 'STUDENT', memberships: { some: { cohortId } } };
    }

    const students = await prisma.user.findMany({ where: studentWhere, select: { id: true } });
    const studentIds = students.map((s) => s.id);
    const studentsCount = students.length;

    // Recent sessions (last 90 days) for all these students
    const cutoff = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
    const sessions = await prisma.session.findMany({
      where: {
        userId: { in: studentIds },
        completedAt: { gte: cutoff, not: null },
      },
      select: {
        id: true,
        userId: true,
        scenarioId: true,
        scenarioTitle: true,
        scenarioCategory: true,
        completedAt: true,
        scoreOverall: true,
        scoreEmpathy: true,
        scoreTechnique: true,
        scoreSafety: true,
      },
    });

    // ── KPIs ──
    const totalSessions = sessions.length;
    const overallScores = sessions.map((s) => s.scoreOverall).filter((v): v is number => v != null);
    const classAvg = overallScores.length
      ? +(overallScores.reduce((a, b) => a + b, 0) / overallScores.length).toFixed(1)
      : 0;
    const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const activeWeek = new Set(
      sessions.filter((s) => s.completedAt && s.completedAt >= weekAgo).map((s) => s.userId)
    ).size;

    // ── Class trend: last 12 weeks ──
    const trend: Array<{ week: string; avg: number; top25: number; bot25: number; n: number }> = [];
    for (let i = 11; i >= 0; i--) {
      const weekStart = new Date(Date.now() - (i + 1) * 7 * 24 * 60 * 60 * 1000);
      const weekEnd = new Date(Date.now() - i * 7 * 24 * 60 * 60 * 1000);
      const weekScores = sessions
        .filter((s) => s.completedAt && s.completedAt >= weekStart && s.completedAt < weekEnd)
        .map((s) => s.scoreOverall)
        .filter((v): v is number => v != null)
        .sort((a, b) => a - b);
      if (weekScores.length === 0) {
        trend.push({ week: `W${12 - i}`, avg: 0, top25: 0, bot25: 0, n: 0 });
        continue;
      }
      const avg = +(weekScores.reduce((a, b) => a + b, 0) / weekScores.length).toFixed(2);
      const top25Idx = Math.floor(weekScores.length * 0.75);
      const bot25Idx = Math.floor(weekScores.length * 0.25);
      trend.push({
        week: `W${12 - i}`,
        avg,
        top25: weekScores[top25Idx] ?? avg,
        bot25: weekScores[bot25Idx] ?? avg,
        n: weekScores.length,
      });
    }

    // ── Scenario heatmap: pass rate per scenario (pass ≥ 6.5) ──
    const byScenario = new Map<string, { title: string; cat: string; scores: number[] }>();
    for (const s of sessions) {
      if (s.scoreOverall == null) continue;
      const e = byScenario.get(s.scenarioId) || { title: s.scenarioTitle, cat: s.scenarioCategory, scores: [] };
      e.scores.push(s.scoreOverall);
      byScenario.set(s.scenarioId, e);
    }
    const scenarioHeatmap = [...byScenario.entries()].map(([id, v]) => ({
      id,
      name: v.title,
      cat: v.cat,
      attempts: v.scores.length,
      avg: +(v.scores.reduce((a, b) => a + b, 0) / v.scores.length).toFixed(2),
      passRate: Math.round((v.scores.filter((x) => x >= 6.5).length / v.scores.length) * 100),
    })).sort((a, b) => a.passRate - b.passRate);

    // ── Top students: by average of last 20 sessions ──
    const perStudent = new Map<string, number[]>();
    for (const s of sessions) {
      if (s.scoreOverall == null) continue;
      const arr = perStudent.get(s.userId) || [];
      arr.push(s.scoreOverall);
      perStudent.set(s.userId, arr);
    }
    const topStudentsRaw = [...perStudent.entries()]
      .map(([userId, scores]) => ({
        userId,
        sessions: scores.length,
        avg: +(scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(2),
      }))
      .filter((x) => x.sessions >= 3)
      .sort((a, b) => b.avg - a.avg)
      .slice(0, 8);

    const topStudentDetails = await prisma.user.findMany({
      where: { id: { in: topStudentsRaw.map((x) => x.userId) }, institutionId: auth.institutionId, role: 'STUDENT' },
      select: { id: true, displayName: true, studentNumber: true },
    });
    const topStudents = topStudentsRaw.map((x) => ({
      ...x,
      ...topStudentDetails.find((u) => u.id === x.userId),
    }));

    res.json({
      kpis: {
        students: studentsCount,
        totalSessions,
        classAvg,
        activeWeek,
      },
      classTrend: trend,
      scenarioHeatmap,
      topStudents,
    });
  } catch (err) { next(err); }
});

/**
 * Technique utilization across the institution (or a single cohort).
 * Returns per-technique `used` % (share of sessions that tagged it) and
 * `mastery` % (share of those attempts where scoreOverall >= 7).
 */
const CANONICAL_TECHNIQUES = [
  'Open-ended Questions',
  'Active Listening',
  'Reflection',
  'Validation',
  'Grounding',
  'Motivational Interviewing',
  'Trauma-Informed Care',
  'Reality Testing',
];

// Normalise various evaluator-produced technique strings to our canonical set.
// The LLM sometimes returns "open ended questions" or "Active listening" — we
// fold those onto the canonical label so the aggregate is stable.
function canonicalise(raw: string): string | null {
  const s = raw.toLowerCase().trim();
  if (s.includes('open') && s.includes('end'))       return 'Open-ended Questions';
  if (s.includes('active') && s.includes('listen'))  return 'Active Listening';
  if (s === 'reflection' || s.includes('reflect'))   return 'Reflection';
  if (s.includes('validat'))                         return 'Validation';
  if (s.includes('grounding') || s.includes('ground'))return 'Grounding';
  if (s.includes('motivational') || s.includes('mi'))return 'Motivational Interviewing';
  if (s.includes('trauma'))                          return 'Trauma-Informed Care';
  if (s.includes('reality'))                         return 'Reality Testing';
  return null; // unknown — ignored in aggregation
}

analyticsRouter.get('/techniques', requireAuth, requireRole('EDUCATOR', 'ADMIN'), async (req, res, next) => {
  try {
    const auth = req.auth!;
    const cohortId = req.query.cohortId as string | undefined;

    let studentWhere: any = studentVisibilityWhere(auth);
    if (cohortId) {
      const cohort = await prisma.cohort.findFirst({
        where: { id: cohortId, institutionId: auth.institutionId },
      });
      if (!cohort) throw new HttpError(404, 'Cohort not found');
      if (auth.role === 'EDUCATOR' && cohort.educatorId !== auth.sub) throw new HttpError(403);
      studentWhere = { institutionId: auth.institutionId, role: 'STUDENT', memberships: { some: { cohortId } } };
    }

    const students = await prisma.user.findMany({ where: studentWhere, select: { id: true } });
    const studentIds = students.map((s) => s.id);

    const sessions = await prisma.session.findMany({
      where: {
        userId: { in: studentIds },
        completedAt: { not: null },
      },
      select: { techniquesUsed: true, scoreOverall: true },
    });

    const totalSessions = sessions.length;
    const MASTERY_THRESHOLD = 7;

    // Init counters
    const usedCount = new Map<string, number>();
    const masteredCount = new Map<string, number>();
    for (const t of CANONICAL_TECHNIQUES) { usedCount.set(t, 0); masteredCount.set(t, 0); }

    for (const s of sessions) {
      const raw = s.techniquesUsed;
      if (!Array.isArray(raw)) continue;
      const seen = new Set<string>();
      for (const t of raw) {
        if (typeof t !== 'string') continue;
        const canon = canonicalise(t);
        if (!canon || seen.has(canon)) continue;  // dedupe within session
        seen.add(canon);
        usedCount.set(canon, (usedCount.get(canon) || 0) + 1);
        if ((s.scoreOverall ?? 0) >= MASTERY_THRESHOLD) {
          masteredCount.set(canon, (masteredCount.get(canon) || 0) + 1);
        }
      }
    }

    const techniques = CANONICAL_TECHNIQUES.map((name) => {
      const used = usedCount.get(name) || 0;
      const mastered = masteredCount.get(name) || 0;
      return {
        technique: name,
        used:    totalSessions > 0 ? Math.round((used / totalSessions) * 100) : 0,
        // mastery is share of attempts that hit threshold (not share of all sessions)
        mastery: used > 0 ? Math.round((mastered / used) * 100) : 0,
        usedCount: used,
        masteredCount: mastered,
      };
    });

    res.json({ totalSessions, techniques });
  } catch (err) { next(err); }
});

/** Per-student detail dashboard. */
analyticsRouter.get('/students/:userId', requireAuth, requireRole('EDUCATOR', 'ADMIN'), async (req, res, next) => {
  try {
    const auth = req.auth!;
    const user = await prisma.user.findFirst({
      where: { id: req.params.userId as string, institutionId: auth.institutionId, role: 'STUDENT' },
      select: {
        id: true, displayName: true, studentNumber: true, email: true, createdAt: true,
        memberships: {
          include: { cohort: { select: { id: true, name: true, term: true, educatorId: true } } },
        },
      },
    });
    if (!user) throw new HttpError(404);
    // Educators may only view students in their own cohorts
    if (auth.role === 'EDUCATOR') {
      const shared = (user as any).memberships.some((m: any) => m.cohort.educatorId === auth.sub);
      if (!shared) throw new HttpError(403);
    }

    const sessions = await prisma.session.findMany({
      where: { userId: user.id, completedAt: { not: null } },
      orderBy: { completedAt: 'desc' },
      select: {
        id: true, scenarioTitle: true, completedAt: true,
        scoreOverall: true, scoreEmpathy: true, scoreTechnique: true, scoreSafety: true,
        facultyReviewStatus: true, facultyReviewedAt: true, facultyReviewNote: true,
      },
    });
    const avg = (key: 'scoreOverall' | 'scoreEmpathy' | 'scoreTechnique' | 'scoreSafety') => {
      const v = sessions.map((s) => s[key]).filter((x): x is number => x != null);
      return v.length ? +(v.reduce((a, b) => a + b, 0) / v.length).toFixed(2) : 0;
    };
    res.json({
      user,
      stats: {
        sessions: sessions.length,
        empathy: avg('scoreEmpathy'),
        technique: avg('scoreTechnique'),
        safety: avg('scoreSafety'),
        overall: avg('scoreOverall'),
      },
      recentSessions: sessions.slice(0, 20),
    });
  } catch (err) { next(err); }
});


/** Faculty review queue for pilot instructors.
 * Returns sessions that are pending or flagged, scoped to the educator's visible students.
 */
analyticsRouter.get('/review-queue', requireAuth, requireRole('EDUCATOR', 'ADMIN'), async (req, res, next) => {
  try {
    const auth = req.auth!;
    const status = z.enum(['PENDING', 'FLAGGED', 'REVIEWED', 'ALL']).catch('ALL').parse(req.query.status);
    const limit = z.coerce.number().int().min(1).max(200).catch(50).parse(req.query.limit);
    const studentWhere: any = studentVisibilityWhere(auth);
    const students = await prisma.user.findMany({ where: studentWhere, select: { id: true } });
    const studentIds = students.map((s) => s.id);

    const statusWhere = status === 'ALL'
      ? { in: ['PENDING', 'FLAGGED'] }
      : status === 'REVIEWED'
        ? 'REVIEWED'
        : status;

    const sessions = await prisma.session.findMany({
      where: {
        userId: { in: studentIds },
        completedAt: { not: null },
        facultyReviewStatus: statusWhere as any,
      },
      orderBy: [
        { facultyReviewStatus: 'asc' },
        { completedAt: 'desc' },
      ],
      take: limit,
      select: {
        id: true, scenarioId: true, scenarioTitle: true, scenarioCategory: true, completedAt: true,
        scoreOverall: true, scoreEmpathy: true, scoreTechnique: true, scoreSafety: true,
        facultyReviewStatus: true, facultyReviewedAt: true, facultyReviewNote: true,
        user: { select: { id: true, displayName: true, studentNumber: true, email: true } },
      },
    });

    res.json({ sessions });
  } catch (err) { next(err); }
});
