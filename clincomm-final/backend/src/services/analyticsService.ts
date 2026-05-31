import { studentVisibilityWhere } from '../lib/accessControl.js';
import type { AuthClaims } from '../lib/jwt.js';
import { prisma } from '../lib/prisma.js';
import { HttpError } from '../middleware/auth.js';

async function studentWhereForAnalytics(auth: AuthClaims, cohortId?: string) {
  if (!cohortId) return studentVisibilityWhere(auth);

  const cohort = await prisma.cohort.findFirst({
    where: { id: cohortId, institutionId: auth.institutionId },
  });
  if (!cohort) throw new HttpError(404, 'Cohort not found');
  if (auth.role === 'EDUCATOR' && cohort.educatorId !== auth.sub) throw new HttpError(403);

  return {
    institutionId: auth.institutionId,
    role: 'STUDENT',
    memberships: { some: { cohortId } },
  };
}

export async function getOverviewAnalytics(auth: AuthClaims, cohortId?: string) {
  const studentWhere = await studentWhereForAnalytics(auth, cohortId);
  const students = await prisma.user.findMany({ where: studentWhere, select: { id: true } });
  const studentIds = students.map((student) => student.id);
  const studentsCount = students.length;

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

  const totalSessions = sessions.length;
  const overallScores = sessions.map((session) => session.scoreOverall).filter((value): value is number => value != null);
  const classAvg = overallScores.length
    ? +(overallScores.reduce((a, b) => a + b, 0) / overallScores.length).toFixed(1)
    : 0;
  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const activeWeek = new Set(
    sessions.filter((session) => session.completedAt && session.completedAt >= weekAgo).map((session) => session.userId)
  ).size;

  const classTrend: Array<{ week: string; avg: number; top25: number; bot25: number; n: number }> = [];
  for (let i = 11; i >= 0; i--) {
    const weekStart = new Date(Date.now() - (i + 1) * 7 * 24 * 60 * 60 * 1000);
    const weekEnd = new Date(Date.now() - i * 7 * 24 * 60 * 60 * 1000);
    const weekScores = sessions
      .filter((session) => session.completedAt && session.completedAt >= weekStart && session.completedAt < weekEnd)
      .map((session) => session.scoreOverall)
      .filter((value): value is number => value != null)
      .sort((a, b) => a - b);
    if (weekScores.length === 0) {
      classTrend.push({ week: `W${12 - i}`, avg: 0, top25: 0, bot25: 0, n: 0 });
      continue;
    }
    const avg = +(weekScores.reduce((a, b) => a + b, 0) / weekScores.length).toFixed(2);
    const top25Idx = Math.floor(weekScores.length * 0.75);
    const bot25Idx = Math.floor(weekScores.length * 0.25);
    classTrend.push({
      week: `W${12 - i}`,
      avg,
      top25: weekScores[top25Idx] ?? avg,
      bot25: weekScores[bot25Idx] ?? avg,
      n: weekScores.length,
    });
  }

  const byScenario = new Map<string, { title: string; cat: string; scores: number[] }>();
  for (const session of sessions) {
    if (session.scoreOverall == null) continue;
    const entry = byScenario.get(session.scenarioId) || {
      title: session.scenarioTitle,
      cat: session.scenarioCategory,
      scores: [],
    };
    entry.scores.push(session.scoreOverall);
    byScenario.set(session.scenarioId, entry);
  }
  const scenarioHeatmap = [...byScenario.entries()].map(([id, value]) => ({
    id,
    name: value.title,
    cat: value.cat,
    attempts: value.scores.length,
    avg: +(value.scores.reduce((a, b) => a + b, 0) / value.scores.length).toFixed(2),
    passRate: Math.round((value.scores.filter((score) => score >= 6.5).length / value.scores.length) * 100),
  })).sort((a, b) => a.passRate - b.passRate);

  const perStudent = new Map<string, number[]>();
  for (const session of sessions) {
    if (session.scoreOverall == null) continue;
    const scores = perStudent.get(session.userId) || [];
    scores.push(session.scoreOverall);
    perStudent.set(session.userId, scores);
  }
  const topStudentsRaw = [...perStudent.entries()]
    .map(([userId, scores]) => ({
      userId,
      sessions: scores.length,
      avg: +(scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(2),
    }))
    .filter((student) => student.sessions >= 3)
    .sort((a, b) => b.avg - a.avg)
    .slice(0, 8);

  const topStudentDetails = await prisma.user.findMany({
    where: {
      id: { in: topStudentsRaw.map((student) => student.userId) },
      institutionId: auth.institutionId,
      role: 'STUDENT',
    },
    select: { id: true, displayName: true, studentNumber: true },
  });
  const topStudents = topStudentsRaw.map((student) => ({
    ...student,
    ...topStudentDetails.find((detail) => detail.id === student.userId),
  }));

  return {
    kpis: {
      students: studentsCount,
      totalSessions,
      classAvg,
      activeWeek,
    },
    classTrend,
    scenarioHeatmap,
    topStudents,
  };
}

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

function canonicalise(raw: string): string | null {
  const value = raw.toLowerCase().trim();
  if (value.includes('open') && value.includes('end')) return 'Open-ended Questions';
  if (value.includes('active') && value.includes('listen')) return 'Active Listening';
  if (value === 'reflection' || value.includes('reflect')) return 'Reflection';
  if (value.includes('validat')) return 'Validation';
  if (value.includes('grounding') || value.includes('ground')) return 'Grounding';
  if (value.includes('motivational') || value.includes('mi')) return 'Motivational Interviewing';
  if (value.includes('trauma')) return 'Trauma-Informed Care';
  if (value.includes('reality')) return 'Reality Testing';
  return null;
}

export async function getTechniqueAnalytics(auth: AuthClaims, cohortId?: string) {
  const studentWhere = await studentWhereForAnalytics(auth, cohortId);
  const students = await prisma.user.findMany({ where: studentWhere, select: { id: true } });
  const studentIds = students.map((student) => student.id);

  const sessions = await prisma.session.findMany({
    where: {
      userId: { in: studentIds },
      completedAt: { not: null },
    },
    select: { techniquesUsed: true, scoreOverall: true },
  });

  const totalSessions = sessions.length;
  const masteryThreshold = 7;
  const usedCount = new Map<string, number>();
  const masteredCount = new Map<string, number>();
  for (const technique of CANONICAL_TECHNIQUES) {
    usedCount.set(technique, 0);
    masteredCount.set(technique, 0);
  }

  for (const session of sessions) {
    const rawTechniques = session.techniquesUsed;
    if (!Array.isArray(rawTechniques)) continue;
    const seen = new Set<string>();
    for (const rawTechnique of rawTechniques) {
      if (typeof rawTechnique !== 'string') continue;
      const technique = canonicalise(rawTechnique);
      if (!technique || seen.has(technique)) continue;
      seen.add(technique);
      usedCount.set(technique, (usedCount.get(technique) || 0) + 1);
      if ((session.scoreOverall ?? 0) >= masteryThreshold) {
        masteredCount.set(technique, (masteredCount.get(technique) || 0) + 1);
      }
    }
  }

  const techniques = CANONICAL_TECHNIQUES.map((technique) => {
    const used = usedCount.get(technique) || 0;
    const mastered = masteredCount.get(technique) || 0;
    return {
      technique,
      used: totalSessions > 0 ? Math.round((used / totalSessions) * 100) : 0,
      mastery: used > 0 ? Math.round((mastered / used) * 100) : 0,
      usedCount: used,
      masteredCount: mastered,
    };
  });

  return { totalSessions, techniques };
}

export async function getStudentAnalytics(auth: AuthClaims, userId: string) {
  const user = await prisma.user.findFirst({
    where: { id: userId, institutionId: auth.institutionId, role: 'STUDENT' },
    select: {
      id: true,
      displayName: true,
      studentNumber: true,
      email: true,
      createdAt: true,
      memberships: {
        include: { cohort: { select: { id: true, name: true, term: true, educatorId: true } } },
      },
    },
  });
  if (!user) throw new HttpError(404);
  if (auth.role === 'EDUCATOR') {
    const shared = (user as any).memberships.some((membership: any) => membership.cohort.educatorId === auth.sub);
    if (!shared) throw new HttpError(403);
  }

  const sessions = await prisma.session.findMany({
    where: { userId: user.id, completedAt: { not: null } },
    orderBy: { completedAt: 'desc' },
    select: {
      id: true,
      scenarioTitle: true,
      completedAt: true,
      scoreOverall: true,
      scoreEmpathy: true,
      scoreTechnique: true,
      scoreSafety: true,
      facultyReviewStatus: true,
      facultyReviewedAt: true,
      facultyReviewNote: true,
    },
  });
  const avg = (key: 'scoreOverall' | 'scoreEmpathy' | 'scoreTechnique' | 'scoreSafety') => {
    const values = sessions.map((session) => session[key]).filter((value): value is number => value != null);
    return values.length ? +(values.reduce((a, b) => a + b, 0) / values.length).toFixed(2) : 0;
  };

  return {
    user,
    stats: {
      sessions: sessions.length,
      empathy: avg('scoreEmpathy'),
      technique: avg('scoreTechnique'),
      safety: avg('scoreSafety'),
      overall: avg('scoreOverall'),
    },
    recentSessions: sessions.slice(0, 20),
  };
}

export async function getReviewQueue(auth: AuthClaims, status: 'PENDING' | 'FLAGGED' | 'REVIEWED' | 'ALL', limit: number) {
  const studentWhere = studentVisibilityWhere(auth);
  const students = await prisma.user.findMany({ where: studentWhere, select: { id: true } });
  const studentIds = students.map((student) => student.id);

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
      id: true,
      scenarioId: true,
      scenarioTitle: true,
      scenarioCategory: true,
      completedAt: true,
      scoreOverall: true,
      scoreEmpathy: true,
      scoreTechnique: true,
      scoreSafety: true,
      facultyReviewStatus: true,
      facultyReviewedAt: true,
      facultyReviewNote: true,
      user: { select: { id: true, displayName: true, studentNumber: true, email: true } },
    },
  });

  return { sessions };
}
