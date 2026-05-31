// ─────────────────────────────────────────────────────────────
// Export service: Excel cohort reports + PDF reports
// ─────────────────────────────────────────────────────────────

import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import type { Response } from 'express';
import { prisma } from '../lib/prisma.js';
import type { AuthClaims } from '../lib/jwt.js';
import { HttpError } from '../middleware/auth.js';

// ───────── Shared palette ─────────
const C = {
  ink:    '1D1D1F',
  muted:  '86868B',
  blue:   '0071E3',
  green:  '2F7A3D',
  amber:  'B8730E',
  red:    'C62828',
};

function scoreColor(s: number | null): string {
  if (s == null) return C.muted;
  if (s >= 7.5) return C.green;
  if (s >= 6) return C.blue;
  if (s >= 4.5) return C.amber;
  return C.red;
}

function average(vals: Array<number | null | undefined>): number | null {
  const v = vals.filter((x): x is number => x != null);
  return v.length ? +(v.reduce((a, b) => a + b, 0) / v.length).toFixed(2) : null;
}

function formatScore(value: number | null | undefined): string {
  return value == null ? '--' : value.toFixed(1);
}

function truncateText(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 3)}...` : text;
}

function cleanCsvText(text: string): string {
  return text
    .replace(/\u00b7/g, ' - ')
    .replace(/[\u2022\u2023\u2043\u2219\u25e6]/g, ' - ')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\ufffd/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

// Prevents CSV/XLSX formula injection: a leading '=', '+', '-', '@', tab or CR
// makes Excel / Google Sheets interpret the cell as a formula. Prefix a single
// quote so the value is rendered as literal text.
function protectFormulaText(text: string): string {
  return /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
}

function csvCell(value: unknown): string {
  if (value == null) return '';
  const text = protectFormulaText(
    cleanCsvText(value instanceof Date ? value.toISOString() : String(value)),
  );
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function sanitizeWorkbookFormulas(wb: ExcelJS.Workbook): void {
  for (const ws of wb.worksheets) {
    ws.eachRow({ includeEmpty: false }, (row) => {
      row.eachCell({ includeEmpty: false }, (cell) => {
        if (typeof cell.value === 'string') {
          const protectedVal = protectFormulaText(cell.value);
          if (protectedVal !== cell.value) cell.value = protectedVal;
        }
      });
    });
  }
}

function streamCsv(res: Response, filename: string, headers: string[], rows: unknown[][]): void {
  const csvBody = [
    headers.map(csvCell).join(','),
    ...rows.map((row) => row.map(csvCell).join(',')),
  ].join('\n');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.end(`\ufeff${csvBody}`);
}

export async function findExportableCohort(auth: AuthClaims, cohortId: string) {
  const cohort = await prisma.cohort.findFirst({
    where: { id: cohortId, institutionId: auth.institutionId },
  });
  if (!cohort) throw new HttpError(404);
  if (auth.role === 'EDUCATOR' && cohort.educatorId !== auth.sub) {
    throw new HttpError(403, 'Only the cohort educator can export');
  }
  return cohort;
}

export async function findExportableStudent(auth: AuthClaims, userId: string) {
  if (auth.role === 'STUDENT' && userId !== auth.sub) {
    throw new HttpError(403, 'Students may only export their own report');
  }

  const user = await prisma.user.findFirst({
    where: { id: userId, institutionId: auth.institutionId },
    include: {
      memberships: { include: { cohort: { select: { educatorId: true } } } },
    },
  }) as any;
  if (!user) throw new HttpError(404);

  if (auth.role === 'EDUCATOR' && userId !== auth.sub) {
    const shared = user.memberships.some((membership: any) => membership.cohort.educatorId === auth.sub);
    if (!shared) throw new HttpError(403);
  }

  return user;
}

function masteryLevel(score: number | null | undefined): string {
  if (score == null) return 'No evidence';
  if (score >= 8) return 'Advanced';
  if (score >= 6.5) return 'Competent';
  if (score >= 5) return 'Developing';
  return 'Novice';
}

function nextMonday(from = new Date()): string {
  const d = new Date(from);
  const days = (8 - d.getDay()) % 7 || 7;
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

async function loadCohortReportData(cohortId: string) {
  const cohort = await prisma.cohort.findUniqueOrThrow({
    where: { id: cohortId },
    include: {
      institution: true,
      educator: { select: { displayName: true, email: true } },
      members: {
        include: { user: true },
        orderBy: { user: { displayName: 'asc' } },
      },
      assignments: {
        where: { isPublished: true },
        include: { completions: true },
      },
    },
  });
  const memberIds = cohort.members.map((m) => m.userId);
  const sessions = await prisma.session.findMany({
    where: { userId: { in: memberIds }, completedAt: { not: null } },
    select: {
      id: true,
      userId: true,
      scenarioId: true,
      scenarioTitle: true,
      scenarioCategory: true,
      scenarioVersion: true,
      rubricVersion: true,
      evaluationVersion: true,
      evaluationModel: true,
      evaluationProvider: true,
      completedAt: true,
      durationSec: true,
      messageCount: true,
      scoreOverall: true,
      scoreEmpathy: true,
      scoreTechnique: true,
      scoreSafety: true,
    },
    orderBy: { completedAt: 'asc' },
  });
  return { cohort, sessions };
}

function scenarioStats(sessions: Awaited<ReturnType<typeof loadCohortReportData>>['sessions']) {
  const grouped = new Map<string, typeof sessions>();
  for (const session of sessions) {
    if (!grouped.has(session.scenarioTitle)) grouped.set(session.scenarioTitle, []);
    grouped.get(session.scenarioTitle)!.push(session);
  }
  return [...grouped.entries()].map(([title, rows]) => {
    const passCount = rows.filter((row) => (row.scoreOverall ?? 0) >= 6.5).length;
    return {
      title,
      category: rows[0]?.scenarioCategory ?? '',
      attempts: rows.length,
      avg: average(rows.map((row) => row.scoreOverall)),
      passRate: rows.length ? Math.round((passCount / rows.length) * 100) : 0,
    };
  });
}

function drawRadar(doc: PDFKit.PDFDocument, x: number, y: number, radius: number, values: Array<{ label: string; value: number | null }>) {
  const centerX = x + radius;
  const centerY = y + radius;
  const pointsFor = (scale: number) => values.map((_, index) => {
    const angle = -Math.PI / 2 + (index / values.length) * Math.PI * 2;
    return [centerX + Math.cos(angle) * radius * scale, centerY + Math.sin(angle) * radius * scale] as [number, number];
  });

  doc.save();
  doc.strokeColor('#EDEDF0').lineWidth(0.6);
  [0.25, 0.5, 0.75, 1].forEach((scale) => {
    const pts = pointsFor(scale);
    doc.moveTo(pts[0][0], pts[0][1]);
    pts.slice(1).forEach((p) => doc.lineTo(p[0], p[1]));
    doc.closePath().stroke();
  });

  const outer = pointsFor(1);
  values.forEach((v, index) => {
    const p = outer[index];
    doc.moveTo(centerX, centerY).lineTo(p[0], p[1]).stroke();
    doc.font('Helvetica').fontSize(7).fillColor(`#${C.muted}`)
      .text(v.label, p[0] - 28, p[1] - 4, { width: 56, align: 'center' });
  });

  const data = values.map((v, index) => {
    const angle = -Math.PI / 2 + (index / values.length) * Math.PI * 2;
    const scale = Math.max(0, Math.min(1, (v.value ?? 0) / 10));
    return [centerX + Math.cos(angle) * radius * scale, centerY + Math.sin(angle) * radius * scale] as [number, number];
  });
  doc.moveTo(data[0][0], data[0][1]);
  data.slice(1).forEach((p) => doc.lineTo(p[0], p[1]));
  doc.closePath().fillOpacity(0.18).fillAndStroke(`#${C.blue}`, `#${C.blue}`);
  doc.fillOpacity(1).restore();
}

// ═════════════════════════════════════════════════════════════
// COHORT REPORT — Excel
// ═════════════════════════════════════════════════════════════
export async function streamCohortExcel(cohortId: string, res: Response, reportType: string = 'full'): Promise<void> {
  // findUniqueOrThrow throws a PrismaClientKnownRequestError if the cohort is
  // missing, which the caller surfaces as 500. Using it (vs findUnique + null
  // guard) keeps `cohort` non-nullable across the nested helper closures below.
  const cohort = await prisma.cohort.findUniqueOrThrow({
    where: { id: cohortId },
    include: {
      institution: true,
      educator: { select: { displayName: true, email: true } },
      members: {
        include: { user: true },
        orderBy: { user: { displayName: 'asc' } },
      },
      assignments: {
        where: { isPublished: true },
        include: { completions: true },
      },
    },
  });

  const memberIds = cohort.members.map((m) => m.userId);
  const sessions = await prisma.session.findMany({
    where: { userId: { in: memberIds }, completedAt: { not: null } },
    select: {
      userId: true, scenarioId: true, scenarioTitle: true, scenarioCategory: true,
      scenarioVersion: true, rubricVersion: true, evaluationVersion: true, evaluationModel: true, evaluationProvider: true,
      scoreOverall: true, scoreEmpathy: true, scoreTechnique: true, scoreSafety: true,
      completedAt: true, durationSec: true,
    },
    orderBy: { completedAt: 'desc' },
  });

  // ── Filter sessions by report type ──
  const now = new Date();
  const dayMs = 86400_000;
  let filteredSessions = sessions;
  let reportTitle = 'Cohort Report';

  if (reportType === 'weekly_progress') {
    const weekAgo = new Date(now.getTime() - 7 * dayMs);
    filteredSessions = sessions.filter(s => s.completedAt && s.completedAt >= weekAgo);
    reportTitle = 'Weekly Progress Summary';
  } else if (reportType === 'midterm_review') {
    const halfTermAgo = new Date(now.getTime() - 45 * dayMs);
    filteredSessions = sessions.filter(s => s.completedAt && s.completedAt >= halfTermAgo);
    reportTitle = 'Midterm Competency Review';
  } else if (reportType === 'scenario_analysis') {
    reportTitle = 'Scenario Deep Dive Analysis';
  } else if (reportType === 'accreditation') {
    reportTitle = 'Accreditation Evidence Pack';
  } else if (reportType === 'reflective_practice') {
    reportTitle = 'Reflective Practice Log';
  } else if (reportType === 'research_dataset') {
    reportTitle = 'Research Dataset Export';
  }

  // For scenario_analysis, we'll add a scenario pivot sheet later
  // For research_dataset, include all sessions (no filter)
  // For other types, use filteredSessions

  const wb = new ExcelJS.Workbook();
  wb.creator = 'ClinComm';
  wb.created = new Date();

  const avg = (arr: (number | null)[]): number | null => {
    const v = arr.filter((x): x is number => x != null);
    return v.length ? +(v.reduce((a, b) => a + b, 0) / v.length).toFixed(2) : null;
  };

  const memberById = new Map<string, { displayName: string; studentNumber: string | null; email: string }>(
    cohort.members.map((m: any) => [m.userId, m.user])
  );

  // Build anonymous ID lookup
  const anonById = new Map<string, string>();
  cohort.members.forEach((m, i) => anonById.set(m.userId, `S${String(i + 1).padStart(3, '0')}`));

  // ── Helper: add a standard class summary sheet ──
  function addClassSummary(sheetName = 'Class Summary') {
    const s = wb.addWorksheet(sheetName, { views: [{ state: 'frozen', ySplit: 1 }] });
    s.columns = [
      { header: 'Student',      key: 'name',       width: 28 },
      { header: 'Student #',    key: 'studentNo',  width: 14 },
      { header: 'Sessions',     key: 'n',          width: 10 },
      { header: 'Avg Overall',  key: 'avg',        width: 12 },
      { header: 'Empathy',      key: 'emp',        width: 10 },
      { header: 'Technique',    key: 'tec',        width: 10 },
      { header: 'Safety',       key: 'saf',        width: 10 },
      { header: 'Last Active',  key: 'last',       width: 16 },
    ];
    styleHeader(s.getRow(1));
    for (const m of cohort.members) {
      const mine = filteredSessions.filter(x => x.userId === m.userId);
      const row = s.addRow({
        name: m.user.displayName, studentNo: m.user.studentNumber ?? '', n: mine.length,
        avg: avg(mine.map(x => x.scoreOverall)), emp: avg(mine.map(x => x.scoreEmpathy)),
        tec: avg(mine.map(x => x.scoreTechnique)), saf: avg(mine.map(x => x.scoreSafety)),
        last: mine[0]?.completedAt?.toISOString().slice(0, 10) ?? '—',
      });
      colorScoreCell(row.getCell('avg')); colorScoreCell(row.getCell('emp'));
      colorScoreCell(row.getCell('tec')); colorScoreCell(row.getCell('saf'));
    }
    return s;
  }

  // ── Helper: group sessions by scenario ──
  function groupByScenario() {
    const m = new Map<string, typeof filteredSessions>();
    for (const s of filteredSessions) {
      if (!m.has(s.scenarioTitle)) m.set(s.scenarioTitle, []);
      m.get(s.scenarioTitle)!.push(s);
    }
    return m;
  }

  // ══════════════════════════════════════════════════════════
  // Each report type builds ONLY its own sheets
  // ══════════════════════════════════════════════════════════

  if (reportType === 'weekly_progress') {
    // Sheet 1: Highlights — top/bottom/inactive
    const sh = wb.addWorksheet('Highlights', { views: [{ state: 'frozen', ySplit: 1 }] });
    sh.columns = [
      { header: 'Category',  key: 'cat',  width: 18 }, { header: 'Student', key: 'name', width: 28 },
      { header: 'Student #', key: 'sno',  width: 14 }, { header: 'Sessions This Week', key: 'n', width: 18 },
      { header: 'Avg Score', key: 'avg',  width: 10 }, { header: 'Note', key: 'note', width: 50 },
    ];
    styleHeader(sh.getRow(1));
    const wStats = cohort.members.map(m => {
      const mine = filteredSessions.filter(s => s.userId === m.userId);
      return { m, n: mine.length, avg: avg(mine.map(x => x.scoreOverall)) };
    }).sort((a, b) => (b.avg ?? 0) - (a.avg ?? 0));
    const active = wStats.filter(x => x.n > 0);
    const top3 = active.slice(0, 3);
    const bottom3 = active.slice(-3).reverse();
    const inactive = wStats.filter(x => x.n === 0);
    for (const s of top3) { const r = sh.addRow({ cat: 'TOP', name: s.m.user.displayName, sno: s.m.user.studentNumber ?? '', n: s.n, avg: s.avg, note: 'Performing above class average' }); r.getCell('cat').font = { bold: true, color: { argb: `FF${C.green}` } }; colorScoreCell(r.getCell('avg')); }
    for (const s of bottom3) { const r = sh.addRow({ cat: 'NEEDS SUPPORT', name: s.m.user.displayName, sno: s.m.user.studentNumber ?? '', n: s.n, avg: s.avg, note: 'Below class average' }); r.getCell('cat').font = { bold: true, color: { argb: `FF${C.amber}` } }; colorScoreCell(r.getCell('avg')); }
    for (const s of inactive.slice(0, 10)) { const r = sh.addRow({ cat: 'INACTIVE', name: s.m.user.displayName, sno: s.m.user.studentNumber ?? '', n: 0, avg: null, note: 'No sessions this week' }); r.getCell('cat').font = { bold: true, color: { argb: `FF${C.red}` } }; }

    // Sheet 2: This week's sessions
    const sw = wb.addWorksheet('Sessions This Week', { views: [{ state: 'frozen', ySplit: 1 }] });
    sw.columns = [
      { header: 'Date', key: 'date', width: 12 }, { header: 'Student', key: 'name', width: 28 },
      { header: 'Scenario', key: 'scen', width: 32 }, { header: 'Overall', key: 'over', width: 10 },
      { header: 'Empathy', key: 'emp', width: 10 }, { header: 'Technique', key: 'tec', width: 10 },
      { header: 'Safety', key: 'saf', width: 10 },
    ];
    styleHeader(sw.getRow(1));
    for (const sess of filteredSessions) {
      const u = memberById.get(sess.userId); if (!u) continue;
      const r = sw.addRow({ date: sess.completedAt?.toISOString().slice(0, 10) ?? '', name: u.displayName, scen: sess.scenarioTitle, over: sess.scoreOverall, emp: sess.scoreEmpathy, tec: sess.scoreTechnique, saf: sess.scoreSafety });
      colorScoreCell(r.getCell('over')); colorScoreCell(r.getCell('emp')); colorScoreCell(r.getCell('tec')); colorScoreCell(r.getCell('saf'));
    }

  } else if (reportType === 'midterm_review') {
    // Sheet 1: Skill Mastery Grid
    const sg = wb.addWorksheet('Skill Mastery Grid', { views: [{ state: 'frozen', ySplit: 1 }] });
    sg.columns = [
      { header: 'Student', key: 'name', width: 28 }, { header: 'Student #', key: 'sno', width: 14 },
      { header: 'Sessions', key: 'n', width: 10 }, { header: 'Empathy', key: 'emp', width: 10 },
      { header: 'Emp Trend', key: 'empT', width: 10 }, { header: 'Technique', key: 'tec', width: 10 },
      { header: 'Tec Trend', key: 'tecT', width: 10 }, { header: 'Safety', key: 'saf', width: 10 },
      { header: 'Saf Trend', key: 'safT', width: 10 }, { header: 'Overall', key: 'over', width: 10 },
      { header: 'Mastery Level', key: 'level', width: 16 },
    ];
    styleHeader(sg.getRow(1));
    for (const m of cohort.members) {
      const mine = filteredSessions.filter(s => s.userId === m.userId).sort((a, b) => (a.completedAt?.getTime() ?? 0) - (b.completedAt?.getTime() ?? 0));
      if (mine.length === 0) continue;
      const half = Math.max(1, Math.floor(mine.length / 2));
      const trend = (field: 'scoreEmpathy' | 'scoreTechnique' | 'scoreSafety') => { const a1 = avg(mine.slice(0, half).map(s => s[field])); const a2 = avg(mine.slice(half).map(s => s[field])); if (a1 == null || a2 == null) return '—'; const d = a2 - a1; return d > 0.3 ? '↑' : d < -0.3 ? '↓' : '→'; };
      const oa = avg(mine.map(s => s.scoreOverall));
      const level = oa == null ? '—' : oa >= 8 ? 'Advanced' : oa >= 6.5 ? 'Competent' : oa >= 5 ? 'Developing' : 'Novice';
      const r = sg.addRow({ name: m.user.displayName, sno: m.user.studentNumber ?? '', n: mine.length, emp: avg(mine.map(s => s.scoreEmpathy)), empT: trend('scoreEmpathy'), tec: avg(mine.map(s => s.scoreTechnique)), tecT: trend('scoreTechnique'), saf: avg(mine.map(s => s.scoreSafety)), safT: trend('scoreSafety'), over: oa, level });
      colorScoreCell(r.getCell('emp')); colorScoreCell(r.getCell('tec')); colorScoreCell(r.getCell('saf')); colorScoreCell(r.getCell('over'));
      const lc = level === 'Advanced' ? C.green : level === 'Competent' ? C.blue : level === 'Developing' ? C.amber : C.red;
      r.getCell('level').font = { bold: true, color: { argb: `FF${lc}` } };
    }

    // Sheet 2: Session-by-Session Progression
    const sp = wb.addWorksheet('Session Progression', { views: [{ state: 'frozen', ySplit: 1 }] });
    sp.columns = [
      { header: 'Student', key: 'name', width: 28 }, { header: 'Session #', key: 'seq', width: 10 },
      { header: 'Date', key: 'date', width: 12 }, { header: 'Scenario', key: 'scen', width: 32 },
      { header: 'Overall', key: 'over', width: 10 }, { header: 'Δ vs Prev', key: 'delta', width: 10 },
      { header: 'Empathy', key: 'emp', width: 10 }, { header: 'Technique', key: 'tec', width: 10 },
      { header: 'Safety', key: 'saf', width: 10 },
    ];
    styleHeader(sp.getRow(1));
    for (const m of cohort.members) {
      const mine = filteredSessions.filter(s => s.userId === m.userId).sort((a, b) => (a.completedAt?.getTime() ?? 0) - (b.completedAt?.getTime() ?? 0));
      mine.forEach((s, i) => {
        const prev = i > 0 ? (mine[i - 1].scoreOverall ?? 0) : null;
        const delta = prev != null && s.scoreOverall != null ? +(s.scoreOverall - prev).toFixed(1) : null;
        const r = sp.addRow({ name: m.user.displayName, seq: i + 1, date: s.completedAt?.toISOString().slice(0, 10) ?? '', scen: s.scenarioTitle, over: s.scoreOverall, delta, emp: s.scoreEmpathy, tec: s.scoreTechnique, saf: s.scoreSafety });
        colorScoreCell(r.getCell('over')); colorScoreCell(r.getCell('emp')); colorScoreCell(r.getCell('tec')); colorScoreCell(r.getCell('saf'));
        if (delta != null) r.getCell('delta').font = { bold: true, color: { argb: `FF${delta >= 0 ? C.green : C.red}` } };
      });
    }

  } else if (reportType === 'scenario_analysis') {
    // Sheet 1: By Scenario
    const sb = wb.addWorksheet('By Scenario', { views: [{ state: 'frozen', ySplit: 1 }] });
    sb.columns = [
      { header: 'Scenario', key: 'scen', width: 36 }, { header: 'Category', key: 'cat', width: 14 },
      { header: 'Attempts', key: 'n', width: 10 }, { header: 'Avg Overall', key: 'avg', width: 12 },
      { header: 'Avg Empathy', key: 'emp', width: 12 }, { header: 'Avg Technique', key: 'tec', width: 14 },
      { header: 'Avg Safety', key: 'saf', width: 12 }, { header: 'Pass Rate', key: 'pass', width: 12 },
      { header: 'Status', key: 'status', width: 18 },
    ];
    styleHeader(sb.getRow(1));
    for (const [scen, sArr] of groupByScenario()) {
      const passCount = sArr.filter(s => (s.scoreOverall ?? 0) >= 6.5).length;
      const rate = Math.round((passCount / sArr.length) * 100);
      const r = sb.addRow({ scen, cat: sArr[0]?.scenarioCategory ?? '', n: sArr.length, avg: avg(sArr.map(s => s.scoreOverall)), emp: avg(sArr.map(s => s.scoreEmpathy)), tec: avg(sArr.map(s => s.scoreTechnique)), saf: avg(sArr.map(s => s.scoreSafety)), pass: `${rate}%`, status: rate < 30 ? 'CRITICAL' : rate < 50 ? 'NEEDS REVIEW' : 'OK' });
      colorScoreCell(r.getCell('avg')); colorScoreCell(r.getCell('emp')); colorScoreCell(r.getCell('tec')); colorScoreCell(r.getCell('saf'));
      if (rate < 50) r.getCell('status').font = { bold: true, color: { argb: `FF${rate < 30 ? C.red : C.amber}` } };
    }

    // Sheet 2: Flagged Scenarios (pass rate < 50%)
    const sf = wb.addWorksheet('Flagged — Action Required');
    sf.columns = [
      { header: 'Scenario', key: 'scen', width: 36 }, { header: 'Pass Rate', key: 'rate', width: 12 },
      { header: 'Attempts', key: 'n', width: 10 }, { header: 'Avg Score', key: 'avg', width: 10 },
      { header: 'Recommended Action', key: 'act', width: 60 },
    ];
    styleHeader(sf.getRow(1));
    let flagCount = 0;
    for (const [scen, sArr] of groupByScenario()) {
      const passCount = sArr.filter(s => (s.scoreOverall ?? 0) >= 6.5).length;
      const rate = Math.round((passCount / sArr.length) * 100);
      if (rate < 50) {
        flagCount++;
        const r = sf.addRow({ scen, rate: `${rate}%`, n: sArr.length, avg: avg(sArr.map(s => s.scoreOverall)), act: rate < 30 ? 'URGENT: Schedule additional teaching session or modify scenario difficulty' : 'REVIEW: Consider supplemental instruction or guided practice sessions' });
        colorScoreCell(r.getCell('avg')); r.getCell('rate').font = { bold: true, color: { argb: `FF${C.red}` } };
      }
    }
    if (flagCount === 0) sf.addRow({ scen: 'All scenarios above 50% pass rate ✓', rate: '—', n: 0, avg: null, act: 'No action needed' });

  } else if (reportType === 'accreditation') {
    // Sheet 1: Class Summary
    addClassSummary();
    // Sheet 2: Competency Thresholds
    const sc = wb.addWorksheet('Competency Thresholds', { views: [{ state: 'frozen', ySplit: 1 }] });
    sc.columns = [
      { header: 'Competency', key: 'comp', width: 22 }, { header: 'Threshold', key: 'thresh', width: 12 },
      { header: 'Class Average', key: 'avg', width: 14 }, { header: 'Students Passing', key: 'pass', width: 16 },
      { header: 'Pass Rate', key: 'rate', width: 12 }, { header: 'Status', key: 'status', width: 18 },
    ];
    styleHeader(sc.getRow(1));
    const threshold = 6.5;
    for (const c of [{ name: 'Overall', field: 'scoreOverall' as const }, { name: 'Empathy', field: 'scoreEmpathy' as const }, { name: 'Technique', field: 'scoreTechnique' as const }, { name: 'Safety', field: 'scoreSafety' as const }]) {
      const studentAvgs = cohort.members.map(m => { const mine = filteredSessions.filter(s => s.userId === m.userId); return avg(mine.map(s => s[c.field])); }).filter((v): v is number => v != null);
      const classAvg = avg(studentAvgs); const passing = studentAvgs.filter(v => v >= threshold).length;
      const rate = studentAvgs.length ? Math.round((passing / studentAvgs.length) * 100) : 0;
      const r = sc.addRow({ comp: c.name, thresh: threshold, avg: classAvg, pass: `${passing} / ${studentAvgs.length}`, rate: `${rate}%`, status: rate >= 80 ? 'MEETS STANDARD' : rate >= 60 ? 'APPROACHING' : 'BELOW STANDARD' });
      colorScoreCell(r.getCell('avg')); r.getCell('status').font = { bold: true, color: { argb: `FF${rate >= 80 ? C.green : rate >= 60 ? C.amber : C.red}` } };
    }
    // Sheet 3: By Scenario
    const sb2 = wb.addWorksheet('By Scenario', { views: [{ state: 'frozen', ySplit: 1 }] });
    sb2.columns = [ { header: 'Scenario', key: 'scen', width: 36 }, { header: 'Attempts', key: 'n', width: 10 }, { header: 'Avg Overall', key: 'avg', width: 12 }, { header: 'Pass Rate', key: 'pass', width: 12 } ];
    styleHeader(sb2.getRow(1));
    for (const [scen, sArr] of groupByScenario()) { const pc = sArr.filter(s => (s.scoreOverall ?? 0) >= 6.5).length; const r = sb2.addRow({ scen, n: sArr.length, avg: avg(sArr.map(s => s.scoreOverall)), pass: `${Math.round((pc / sArr.length) * 100)}%` }); colorScoreCell(r.getCell('avg')); }
    // Sheet 4: Assignments completion
    const sa = wb.addWorksheet('Assignment Completion');
    sa.columns = [ { header: 'Assignment', key: 'title', width: 36 }, { header: 'Students', key: 'total', width: 10 }, { header: 'Completed', key: 'done', width: 10 }, { header: 'Rate', key: 'pct', width: 10 }, { header: 'Due', key: 'due', width: 14 } ];
    styleHeader(sa.getRow(1));
    for (const a of cohort.assignments) { const done = a.completions.filter(c => c.completedAt != null).length; sa.addRow({ title: a.title, total: memberIds.length, done, pct: `${Math.round((done / (memberIds.length || 1)) * 100)}%`, due: a.dueAt?.toISOString().slice(0, 10) ?? '—' }); }

  } else if (reportType === 'reflective_practice') {
    // Sheet 1: Reflection Prompts
    const sr = wb.addWorksheet('Reflection Prompts', { views: [{ state: 'frozen', ySplit: 1 }] });
    sr.columns = [
      { header: 'Student', key: 'name', width: 28 }, { header: 'Student #', key: 'sno', width: 14 },
      { header: 'Weakest Area', key: 'weak', width: 16 }, { header: 'Score', key: 'score', width: 10 },
      { header: 'Scenarios Practiced', key: 'scens', width: 40 },
      { header: 'Reflection Prompt', key: 'prompt', width: 80 },
    ];
    styleHeader(sr.getRow(1));
    const prompts: Record<string, string> = {
      empathy: 'Think about a moment where the patient seemed emotionally withdrawn. What feelings might they have been experiencing? How could you have acknowledged those feelings more explicitly?',
      technique: 'Review your use of open-ended questions. Identify one moment where a closed question could have been replaced. How might the conversation have unfolded differently?',
      safety: 'Consider how you assessed risk in your last crisis scenario. What safety signals did you notice? Were there any you missed? How would you structure your safety assessment differently?',
    };
    for (const m of cohort.members) {
      const mine = filteredSessions.filter(s => s.userId === m.userId); if (mine.length === 0) continue;
      const ea = avg(mine.map(s => s.scoreEmpathy)) ?? 10; const ta = avg(mine.map(s => s.scoreTechnique)) ?? 10; const sa2 = avg(mine.map(s => s.scoreSafety)) ?? 10;
      const weakest = ea <= ta && ea <= sa2 ? 'empathy' : ta <= sa2 ? 'technique' : 'safety';
      const scenList = [...new Set(mine.map(s => s.scenarioTitle))].join(', ');
      const r = sr.addRow({ name: m.user.displayName, sno: m.user.studentNumber ?? '', weak: weakest.charAt(0).toUpperCase() + weakest.slice(1), score: +Math.min(ea, ta, sa2).toFixed(1), scens: scenList, prompt: prompts[weakest] });
      colorScoreCell(r.getCell('score'));
    }

  } else if (reportType === 'research_dataset') {
    // Sheet 1: De-identified subjects
    const sd = wb.addWorksheet('Subjects', { views: [{ state: 'frozen', ySplit: 1 }] });
    sd.columns = [ { header: 'Subject ID', key: 'sid', width: 14 }, { header: 'Sessions', key: 'n', width: 10 }, { header: 'Avg Overall', key: 'avg', width: 12 }, { header: 'Avg Empathy', key: 'emp', width: 12 }, { header: 'Avg Technique', key: 'tec', width: 14 }, { header: 'Avg Safety', key: 'saf', width: 12 } ];
    styleHeader(sd.getRow(1));
    for (const m of cohort.members) {
      const mine = filteredSessions.filter(s => s.userId === m.userId);
      const r = sd.addRow({ sid: anonById.get(m.userId) ?? '', n: mine.length, avg: avg(mine.map(x => x.scoreOverall)), emp: avg(mine.map(x => x.scoreEmpathy)), tec: avg(mine.map(x => x.scoreTechnique)), saf: avg(mine.map(x => x.scoreSafety)) });
      colorScoreCell(r.getCell('avg')); colorScoreCell(r.getCell('emp')); colorScoreCell(r.getCell('tec')); colorScoreCell(r.getCell('saf'));
    }
    // Sheet 2: De-identified sessions (raw)
    const ss = wb.addWorksheet('Sessions', { views: [{ state: 'frozen', ySplit: 1 }] });
    ss.columns = [ { header: 'Date', key: 'date', width: 12 }, { header: 'Subject ID', key: 'sid', width: 14 }, { header: 'Scenario ID', key: 'scenId', width: 22 }, { header: 'Category', key: 'cat', width: 14 }, { header: 'Scenario Version', key: 'scenVer', width: 18 }, { header: 'Rubric Version', key: 'rubricVer', width: 28 }, { header: 'Evaluation Version', key: 'evalVer', width: 22 }, { header: 'Duration (sec)', key: 'dur', width: 14 }, { header: 'Empathy', key: 'emp', width: 10 }, { header: 'Technique', key: 'tec', width: 10 }, { header: 'Safety', key: 'saf', width: 10 }, { header: 'Overall', key: 'over', width: 10 } ];
    styleHeader(ss.getRow(1));
    for (const sess of filteredSessions) {
      const r = ss.addRow({ date: sess.completedAt?.toISOString().slice(0, 10) ?? '', sid: anonById.get(sess.userId) ?? '', scenId: sess.scenarioId, cat: sess.scenarioCategory ?? '', scenVer: sess.scenarioVersion ?? '', rubricVer: sess.rubricVersion ?? '', evalVer: sess.evaluationVersion ?? '', dur: sess.durationSec, emp: sess.scoreEmpathy, tec: sess.scoreTechnique, saf: sess.scoreSafety, over: sess.scoreOverall });
      colorScoreCell(r.getCell('emp')); colorScoreCell(r.getCell('tec')); colorScoreCell(r.getCell('saf')); colorScoreCell(r.getCell('over'));
    }

  } else {
    // Full report (default) — all standard sheets
    addClassSummary();
    const s2 = wb.addWorksheet('All Sessions', { views: [{ state: 'frozen', ySplit: 1 }] });
    s2.columns = [ { header: 'Date', key: 'date', width: 12 }, { header: 'Student', key: 'name', width: 28 }, { header: 'Student #', key: 'studentNo', width: 14 }, { header: 'Scenario', key: 'scen', width: 32 }, { header: 'Scenario Version', key: 'scenVer', width: 18 }, { header: 'Rubric Version', key: 'rubricVer', width: 28 }, { header: 'Evaluation Version', key: 'evalVer', width: 22 }, { header: 'Duration (min)', key: 'dur', width: 14 }, { header: 'Empathy', key: 'emp', width: 10 }, { header: 'Technique', key: 'tec', width: 10 }, { header: 'Safety', key: 'saf', width: 10 }, { header: 'Overall', key: 'over', width: 10 } ];
    styleHeader(s2.getRow(1));
    for (const sess of filteredSessions) { const u = memberById.get(sess.userId); if (!u) continue; const r = s2.addRow({ date: sess.completedAt?.toISOString().slice(0, 10) ?? '', name: u.displayName, studentNo: u.studentNumber ?? '', scen: sess.scenarioTitle, scenVer: sess.scenarioVersion ?? '', rubricVer: sess.rubricVersion ?? '', evalVer: sess.evaluationVersion ?? '', dur: +(sess.durationSec / 60).toFixed(1), emp: sess.scoreEmpathy, tec: sess.scoreTechnique, saf: sess.scoreSafety, over: sess.scoreOverall }); colorScoreCell(r.getCell('emp')); colorScoreCell(r.getCell('tec')); colorScoreCell(r.getCell('saf')); colorScoreCell(r.getCell('over')); }
    const s3 = wb.addWorksheet('Assignments');
    s3.columns = [ { header: 'Assignment', key: 'title', width: 36 }, { header: 'Scenarios', key: 'scens', width: 12 }, { header: 'Students', key: 'total', width: 10 }, { header: 'Completed', key: 'done', width: 10 }, { header: 'Completion %', key: 'pct', width: 14 }, { header: 'Due', key: 'due', width: 14 }, { header: 'Status', key: 'status', width: 14 } ];
    styleHeader(s3.getRow(1));
    for (const a of cohort.assignments) { const done = a.completions.filter(c => c.completedAt != null).length; const tot = memberIds.length || 1; s3.addRow({ title: a.title, scens: a.scenarioIds.length, total: tot, done, pct: `${Math.round((done / tot) * 100)}%`, due: a.dueAt?.toISOString().slice(0, 10) ?? '—', status: a.isPublished ? 'Published' : 'Draft' }); }
  }

  // ─── Cover Sheet ───
  const s0 = wb.addWorksheet('Overview');
  s0.getColumn(1).width = 24;
  s0.getColumn(2).width = 60;
  s0.addRow([]);
  s0.addRow([`ClinComm — ${reportTitle}`]).getCell(1).font = { bold: true, size: 18, color: { argb: `FF${C.ink}` } };
  s0.addRow([]);
  s0.addRow(['Institution:', cohort.institution.name]);
  s0.addRow(['Cohort:', cohort.name]);
  s0.addRow(['Term:', cohort.term]);
  s0.addRow(['Educator:', `${cohort.educator.displayName}  <${cohort.educator.email}>`]);
  s0.addRow(['Generated:', new Date().toLocaleString('en-US')]);
  s0.addRow(['Students:', String(cohort.members.length)]);
  s0.addRow(['Report type:', reportTitle]);
  s0.addRow(['Sessions:', String(filteredSessions.length)]);
  const overallAvg = avg(filteredSessions.map((s) => s.scoreOverall));
  s0.addRow(['Class average:', overallAvg != null ? `${overallAvg} / 10` : '—']);
  s0.addRow([]);
  s0.addRow(['Notes:']).getCell(1).font = { bold: true };
  s0.addRow(['', 'Scores are on a 0–10 scale. Pass threshold is 6.5.']);
  s0.addRow(['', 'Data is de-identified by default — see student # column for internal IDs.']);
  wb.worksheets.unshift(wb.worksheets.pop()!); // move Overview to first

  sanitizeWorkbookFormulas(wb);

  // Stream
  const typeSlug = reportType !== 'full' ? `_${reportType}` : '';
  const filename = `cohort_${cohort.name.replace(/[^a-z0-9]+/gi, '_')}${typeSlug}_${new Date().toISOString().slice(0, 10)}.xlsx`;
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  await wb.xlsx.write(res);
  res.end();
}

function styleHeader(row: ExcelJS.Row): void {
  row.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
  row.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: `FF${C.ink}` } };
  row.alignment = { vertical: 'middle' };
  row.height = 22;
}

function colorScoreCell(cell: ExcelJS.Cell): void {
  const v = typeof cell.value === 'number' ? cell.value : null;
  if (v == null) return;
  cell.font = { color: { argb: `FF${scoreColor(v)}` }, bold: true };
  cell.numFmt = '0.00';
}

export async function streamWeeklyClassSummaryPdf(cohortId: string, res: Response): Promise<void> {
  const cohort = await prisma.cohort.findUniqueOrThrow({
    where: { id: cohortId },
    include: {
      institution: true,
      educator: { select: { displayName: true, email: true } },
      members: {
        include: { user: true },
        orderBy: { user: { displayName: 'asc' } },
      },
    },
  });

  const memberIds = cohort.members.map((m) => m.userId);
  const weekEnd = new Date();
  const weekStart = new Date(weekEnd.getTime() - 7 * 86_400_000);
  const sessions = await prisma.session.findMany({
    where: {
      userId: { in: memberIds },
      completedAt: { gte: weekStart, lte: weekEnd },
    },
    select: {
      userId: true,
      scenarioTitle: true,
      scenarioCategory: true,
      scoreOverall: true,
      scoreSafety: true,
      completedAt: true,
    },
    orderBy: { completedAt: 'desc' },
  });

  const memberStats = cohort.members.map((member) => {
    const mine = sessions.filter((session) => session.userId === member.userId);
    const overall = average(mine.map((session) => session.scoreOverall));
    const safety = average(mine.map((session) => session.scoreSafety));
    return { member, sessions: mine.length, overall, safety };
  });

  const activeStats = memberStats.filter((stat) => stat.sessions > 0 && stat.overall != null);
  const topPerformers = [...activeStats].sort((a, b) => (b.overall ?? 0) - (a.overall ?? 0)).slice(0, 3);
  const needsSupport = [...activeStats].sort((a, b) => (a.overall ?? 0) - (b.overall ?? 0)).slice(0, 3);
  const inactive = memberStats.filter((stat) => stat.sessions === 0);
  const flaggedStudents = [
    ...memberStats
      .filter((stat) => stat.sessions > 0 && ((stat.overall ?? 10) < 6.5 || (stat.safety ?? 10) < 6.5))
      .sort((a, b) => Math.min(a.overall ?? 10, a.safety ?? 10) - Math.min(b.overall ?? 10, b.safety ?? 10))
      .map((stat) => ({
        name: stat.member.user.displayName,
        reason: (stat.safety ?? 10) < 6.5 ? `Safety ${formatScore(stat.safety)}` : `Overall ${formatScore(stat.overall)}`,
      })),
    ...inactive.slice(0, 3).map((stat) => ({
      name: stat.member.user.displayName,
      reason: 'No sessions this week',
    })),
  ].slice(0, 5);

  const scenarioRows = new Map<string, typeof sessions>();
  for (const session of sessions) {
    if (!scenarioRows.has(session.scenarioTitle)) scenarioRows.set(session.scenarioTitle, []);
    scenarioRows.get(session.scenarioTitle)!.push(session);
  }
  const scenariosForReview = [...scenarioRows.entries()]
    .map(([title, rows]) => {
      const passCount = rows.filter((row) => (row.scoreOverall ?? 0) >= 6.5).length;
      const passRate = rows.length ? Math.round((passCount / rows.length) * 100) : 0;
      return { title, attempts: rows.length, passRate, avg: average(rows.map((row) => row.scoreOverall)) };
    })
    .filter((row) => row.passRate < 50)
    .sort((a, b) => a.passRate - b.passRate)
    .slice(0, 5);

  const classAverage = average(sessions.map((session) => session.scoreOverall));
  const activeStudents = new Set(sessions.map((session) => session.userId)).size;
  const filename = `weekly_class_summary_${cohort.name.replace(/[^a-z0-9]+/gi, '_')}_${weekEnd.toISOString().slice(0, 10)}.pdf`;

  const doc = new PDFDocument({ size: 'A4', margin: 36 });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  doc.pipe(res);

  const pageWidth = doc.page.width - 72;
  let y = 36;

  function label(text: string, x: number, yy: number, width: number) {
    doc.font('Helvetica').fontSize(7).fillColor(`#${C.muted}`).text(text.toUpperCase(), x, yy, { width });
  }

  function sectionTitle(text: string, x: number, yy: number) {
    doc.font('Helvetica-Bold').fontSize(11).fillColor(`#${C.ink}`).text(text, x, yy);
  }

  function metricBox(x: number, yy: number, width: number, labelText: string, value: string, color = C.ink) {
    doc.roundedRect(x, yy, width, 58, 8).fill('#F5F5F7');
    label(labelText, x + 10, yy + 10, width - 20);
    doc.font('Helvetica-Bold').fontSize(19).fillColor(`#${color}`).text(value, x + 10, yy + 25, { width: width - 20 });
  }

  function listLine(text: string, detail: string, x: number, yy: number, width: number, color = C.ink) {
    doc.font('Helvetica-Bold').fontSize(8.5).fillColor(`#${color}`).text(text, x, yy, { width: width - 54 });
    doc.font('Helvetica').fontSize(8).fillColor(`#${C.muted}`).text(detail, x + width - 50, yy, { width: 50, align: 'right' });
  }

  doc.font('Helvetica-Bold').fontSize(22).fillColor(`#${C.ink}`).text('Weekly Class Summary', 36, y);
  doc.font('Helvetica').fontSize(9).fillColor(`#${C.muted}`)
    .text(`${cohort.name} - ${cohort.term}`, 36, y + 28)
    .text(`${cohort.institution.name} - ${cohort.educator.displayName}`, 36, y + 41);
  doc.font('Helvetica').fontSize(8).fillColor(`#${C.muted}`)
    .text(`Window: ${weekStart.toISOString().slice(0, 10)} to ${weekEnd.toISOString().slice(0, 10)}`, 390, y + 10, { width: 169, align: 'right' })
    .text('Cadence: auto-generated Mondays', 390, y + 24, { width: 169, align: 'right' });
  y += 72;

  const metricGap = 10;
  const metricW = (pageWidth - metricGap * 3) / 4;
  metricBox(36, y, metricW, 'Class average', classAverage == null ? '--' : `${classAverage.toFixed(1)} / 10`, scoreColor(classAverage));
  metricBox(36 + (metricW + metricGap), y, metricW, 'Weekly sessions', String(sessions.length), C.blue);
  metricBox(36 + (metricW + metricGap) * 2, y, metricW, 'Active students', `${activeStudents} / ${cohort.members.length}`, C.ink);
  metricBox(36 + (metricW + metricGap) * 3, y, metricW, 'Needs review', String(flaggedStudents.length + scenariosForReview.length), flaggedStudents.length + scenariosForReview.length ? C.amber : C.green);
  y += 78;

  const colGap = 18;
  const colW = (pageWidth - colGap) / 2;

  sectionTitle('Best performers', 36, y);
  sectionTitle('Students needing support', 36 + colW + colGap, y);
  y += 18;
  for (let i = 0; i < 3; i++) {
    const top = topPerformers[i];
    const low = needsSupport[i];
    listLine(top ? `${i + 1}. ${truncateText(top.member.user.displayName, 30)}` : `${i + 1}. --`, top ? formatScore(top.overall) : '--', 36, y, colW, top ? scoreColor(top.overall) : C.muted);
    listLine(low ? `${i + 1}. ${truncateText(low.member.user.displayName, 30)}` : `${i + 1}. --`, low ? formatScore(low.overall) : '--', 36 + colW + colGap, y, colW, low ? scoreColor(low.overall) : C.muted);
    y += 16;
  }

  y += 16;
  sectionTitle('Flagged students', 36, y);
  sectionTitle('Scenarios requiring review', 36 + colW + colGap, y);
  y += 18;
  const rowCount = Math.max(5, flaggedStudents.length, scenariosForReview.length);
  for (let i = 0; i < rowCount; i++) {
    const flag = flaggedStudents[i];
    const scenario = scenariosForReview[i];
    listLine(flag ? truncateText(flag.name, 30) : '--', flag ? truncateText(flag.reason, 20) : '', 36, y, colW, flag ? C.amber : C.muted);
    listLine(scenario ? truncateText(scenario.title, 36) : '--', scenario ? `${scenario.passRate}%` : '', 36 + colW + colGap, y, colW, scenario ? (scenario.passRate < 30 ? C.red : C.amber) : C.muted);
    y += 15;
  }

  y += 20;
  doc.roundedRect(36, y, pageWidth, 78, 8).strokeColor('#EDEDF0').lineWidth(0.8).stroke();
  sectionTitle('Recommended next steps', 48, y + 12);
  const nextSteps = [
    scenariosForReview.length
      ? `Review ${truncateText(scenariosForReview[0].title, 48)} first; class pass rate is ${scenariosForReview[0].passRate}%.`
      : 'No scenario is below the 50% pass-rate threshold this week.',
    flaggedStudents.length
      ? 'Schedule check-ins for flagged students before the next practice cycle.'
      : 'No student flags were triggered this week.',
    inactive.length
      ? `${inactive.length} student(s) had no completed sessions this week.`
      : 'All enrolled students completed at least one session this week.',
  ];
  doc.font('Helvetica').fontSize(8.5).fillColor(`#${C.ink}`);
  nextSteps.forEach((step, index) => {
    doc.text(`${index + 1}. ${step}`, 48, y + 31 + index * 13, { width: pageWidth - 24 });
  });

  doc.font('Helvetica').fontSize(7).fillColor(`#${C.muted}`)
    .text(`Generated ${new Date().toLocaleString('en-US')} - ClinComm`, 36, 805, { width: pageWidth, align: 'center' });

  doc.end();
}

export async function streamMidtermSkillsPdf(cohortId: string, res: Response): Promise<void> {
  const { cohort, sessions } = await loadCohortReportData(cohortId);
  const filename = `midterm_skills_${cohort.name.replace(/[^a-z0-9]+/gi, '_')}_${new Date().toISOString().slice(0, 10)}.pdf`;
  const doc = new PDFDocument({ size: 'A4', margin: 42 });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  doc.pipe(res);

  cohort.members.forEach((member, index) => {
    if (index > 0) doc.addPage();
    const mine = sessions.filter((s) => s.userId === member.userId);
    const empathy = average(mine.map((s) => s.scoreEmpathy));
    const technique = average(mine.map((s) => s.scoreTechnique));
    const safety = average(mine.map((s) => s.scoreSafety));
    const overall = average(mine.map((s) => s.scoreOverall));

    doc.font('Helvetica-Bold').fontSize(20).fillColor(`#${C.ink}`).text('Midterm Skills Report', 42, 42);
    doc.font('Helvetica').fontSize(9).fillColor(`#${C.muted}`)
      .text(`${cohort.name} - ${cohort.term}`, 42, 68)
      .text(`${member.user.displayName} (${member.user.studentNumber ?? member.user.email})`, 42, 82);

    doc.roundedRect(42, 108, 210, 210, 8).strokeColor('#EDEDF0').lineWidth(0.8).stroke();
    doc.font('Helvetica-Bold').fontSize(11).fillColor(`#${C.ink}`).text('Student Skill Radar', 58, 122);
    drawRadar(doc, 76, 146, 72, [
      { label: 'Empathy', value: empathy },
      { label: 'Technique', value: technique },
      { label: 'Safety', value: safety },
      { label: 'Overall', value: overall },
    ]);

    const boxX = 282;
    doc.font('Helvetica-Bold').fontSize(11).fillColor(`#${C.ink}`).text('Technique Mastery Table', boxX, 122);
    const rows = [
      ['Empathy', empathy],
      ['Technique', technique],
      ['Safety', safety],
      ['Overall', overall],
    ] as Array<[string, number | null]>;
    let y = 148;
    for (const [label, value] of rows) {
      doc.roundedRect(boxX, y, 270, 34, 6).fill('#F5F5F7');
      doc.font('Helvetica-Bold').fontSize(9).fillColor(`#${C.ink}`).text(label, boxX + 10, y + 8, { width: 92 });
      doc.font('Helvetica-Bold').fontSize(13).fillColor(`#${scoreColor(value)}`).text(formatScore(value), boxX + 112, y + 7, { width: 48 });
      doc.font('Helvetica').fontSize(8.5).fillColor(`#${C.muted}`).text(masteryLevel(value), boxX + 172, y + 9, { width: 86, align: 'right' });
      y += 42;
    }

    doc.font('Helvetica-Bold').fontSize(11).fillColor(`#${C.ink}`).text('Session-by-Session Progression', 42, 350);
    doc.font('Helvetica-Bold').fontSize(8).fillColor(`#${C.muted}`);
    doc.text('DATE', 42, 374);
    doc.text('SCENARIO', 102, 374);
    doc.text('OVERALL', 408, 374);
    doc.text('DELTA', 478, 374);
    doc.strokeColor('#EDEDF0').moveTo(42, 388).lineTo(552, 388).stroke();

    const recent = mine.slice(-12);
    let rowY = 398;
    recent.forEach((session, i) => {
      const prev = i > 0 ? recent[i - 1].scoreOverall : null;
      const delta = prev != null && session.scoreOverall != null ? +(session.scoreOverall - prev).toFixed(1) : null;
      doc.font('Helvetica').fontSize(8.5).fillColor(`#${C.ink}`).text(session.completedAt?.toISOString().slice(0, 10) ?? '', 42, rowY);
      doc.text(truncateText(session.scenarioTitle, 54), 102, rowY, { width: 290 });
      doc.font('Helvetica-Bold').fillColor(`#${scoreColor(session.scoreOverall)}`).text(formatScore(session.scoreOverall), 408, rowY, { width: 48 });
      doc.fillColor(delta == null ? `#${C.muted}` : `#${delta >= 0 ? C.green : C.red}`).text(delta == null ? '--' : `${delta > 0 ? '+' : ''}${delta}`, 478, rowY, { width: 48 });
      rowY += 17;
    });
    if (recent.length === 0) {
      doc.font('Helvetica').fontSize(9).fillColor(`#${C.muted}`).text('No completed practice sessions yet.', 42, rowY);
    }

    doc.font('Helvetica').fontSize(7).fillColor(`#${C.muted}`)
      .text(`Generated ${new Date().toLocaleString('en-US')} - ClinComm`, 42, 805, { width: 510, align: 'center' });
  });

  doc.end();
}

export async function streamScenarioDifficultyAuditPdf(cohortId: string, res: Response): Promise<void> {
  const { cohort, sessions } = await loadCohortReportData(cohortId);
  const stats = scenarioStats(sessions).sort((a, b) => a.passRate - b.passRate);
  const flagged = stats.filter((s) => s.passRate < 50);
  const filename = `scenario_difficulty_audit_${cohort.name.replace(/[^a-z0-9]+/gi, '_')}_${new Date().toISOString().slice(0, 10)}.pdf`;
  const doc = new PDFDocument({ size: 'A4', margin: 42 });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  doc.pipe(res);

  doc.font('Helvetica-Bold').fontSize(20).fillColor(`#${C.ink}`).text('Scenario Difficulty Audit', 42, 42);
  doc.font('Helvetica').fontSize(9).fillColor(`#${C.muted}`)
    .text(`${cohort.name} - ${cohort.term}`, 42, 68)
    .text('Flags scenarios where class pass rate is below 50% for curriculum committee review.', 42, 82);

  doc.roundedRect(42, 112, 160, 58, 8).fill('#F5F5F7');
  doc.font('Helvetica').fontSize(7).fillColor(`#${C.muted}`).text('FLAGGED SCENARIOS', 54, 124);
  doc.font('Helvetica-Bold').fontSize(22).fillColor(flagged.length ? `#${C.amber}` : `#${C.green}`).text(String(flagged.length), 54, 140);
  doc.roundedRect(218, 112, 160, 58, 8).fill('#F5F5F7');
  doc.font('Helvetica').fontSize(7).fillColor(`#${C.muted}`).text('TOTAL ATTEMPTS', 230, 124);
  doc.font('Helvetica-Bold').fontSize(22).fillColor(`#${C.ink}`).text(String(sessions.length), 230, 140);
  doc.roundedRect(394, 112, 158, 58, 8).fill('#F5F5F7');
  doc.font('Helvetica').fontSize(7).fillColor(`#${C.muted}`).text('CLASS AVERAGE', 406, 124);
  const classAvg = average(sessions.map((s) => s.scoreOverall));
  doc.font('Helvetica-Bold').fontSize(22).fillColor(`#${scoreColor(classAvg)}`).text(formatScore(classAvg), 406, 140);

  let y = 202;
  doc.font('Helvetica-Bold').fontSize(12).fillColor(`#${C.ink}`).text('Action Required: Pass Rate < 50%', 42, y);
  y += 24;
  const rows = flagged.length ? flagged : [{ title: 'No scenarios below threshold', category: '', attempts: 0, avg: null, passRate: 100 }];
  rows.forEach((row) => {
    if (y > 742) { doc.addPage(); y = 42; }
    const action = row.passRate < 30 ? 'Urgent reinforcement' : row.passRate < 50 ? 'Review teaching plan' : 'No action needed';
    doc.roundedRect(42, y, 510, 42, 6).strokeColor('#EDEDF0').lineWidth(0.6).stroke();
    doc.font('Helvetica-Bold').fontSize(9).fillColor(`#${row.passRate < 30 ? C.red : row.passRate < 50 ? C.amber : C.green}`)
      .text(truncateText(row.title, 62), 54, y + 8, { width: 310 });
    doc.font('Helvetica').fontSize(8).fillColor(`#${C.muted}`).text(action, 54, y + 23, { width: 300 });
    doc.font('Helvetica-Bold').fontSize(12).fillColor(`#${row.passRate < 50 ? C.red : C.green}`).text(`${row.passRate}%`, 420, y + 8, { width: 46, align: 'right' });
    doc.font('Helvetica').fontSize(8).fillColor(`#${C.muted}`).text(`${row.attempts} attempts`, 470, y + 11, { width: 68, align: 'right' });
    y += 50;
  });

  y += 12;
  doc.font('Helvetica-Bold').fontSize(12).fillColor(`#${C.ink}`).text('All Scenarios by Difficulty', 42, y);
  y += 20;
  stats.slice(0, 18).forEach((row) => {
    if (y > 760) { doc.addPage(); y = 42; }
    doc.font('Helvetica').fontSize(8.5).fillColor(`#${C.ink}`).text(truncateText(row.title, 58), 42, y, { width: 305 });
    doc.font('Helvetica').fontSize(8).fillColor(`#${C.muted}`).text(row.category, 350, y, { width: 70 });
    doc.font('Helvetica-Bold').fontSize(8.5).fillColor(`#${scoreColor(row.avg)}`).text(formatScore(row.avg), 432, y, { width: 40, align: 'right' });
    doc.font('Helvetica-Bold').fillColor(`#${row.passRate < 50 ? C.red : C.green}`).text(`${row.passRate}%`, 496, y, { width: 42, align: 'right' });
    y += 15;
  });

  doc.end();
}

export async function streamAccreditationSummaryPdf(cohortId: string, res: Response): Promise<void> {
  const { cohort, sessions } = await loadCohortReportData(cohortId);
  const filename = `accreditation_ics_summary_${cohort.name.replace(/[^a-z0-9]+/gi, '_')}_${new Date().toISOString().slice(0, 10)}.pdf`;
  const doc = new PDFDocument({ size: 'A4', margin: 42 });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  doc.pipe(res);

  function header() {
    doc.font('Helvetica-Bold').fontSize(18).fillColor(`#${C.ink}`).text('Accreditation Summary: ICS Milestone Tracking', 42, 42);
    doc.font('Helvetica').fontSize(8.5).fillColor(`#${C.muted}`)
      .text('ACGME / LCME-aligned Interpersonal and Communication Skills evidence report', 42, 66)
      .text(`${cohort.name} - ${cohort.term}`, 42, 80);
  }

  header();
  let y = 116;
  doc.font('Helvetica-Bold').fontSize(8).fillColor(`#${C.muted}`);
  doc.text('STUDENT', 42, y);
  doc.text('ICS LEVEL', 216, y);
  doc.text('OVERALL', 312, y, { width: 48, align: 'right' });
  doc.text('EMPATHY', 370, y, { width: 48, align: 'right' });
  doc.text('TECHNIQUE', 428, y, { width: 56, align: 'right' });
  doc.text('SAFETY', 494, y, { width: 44, align: 'right' });
  y += 16;

  for (const member of cohort.members) {
    if (y > 760) { doc.addPage(); header(); y = 116; }
    const mine = sessions.filter((s) => s.userId === member.userId);
    const empathy = average(mine.map((s) => s.scoreEmpathy));
    const technique = average(mine.map((s) => s.scoreTechnique));
    const safety = average(mine.map((s) => s.scoreSafety));
    const overall = average(mine.map((s) => s.scoreOverall));
    const level = masteryLevel(overall);
    const color = scoreColor(overall);

    doc.strokeColor('#EDEDF0').lineWidth(0.5).moveTo(42, y - 5).lineTo(552, y - 5).stroke();
    doc.font('Helvetica-Bold').fontSize(8.5).fillColor(`#${C.ink}`)
      .text(truncateText(member.user.displayName, 30), 42, y, { width: 160 });
    doc.font('Helvetica').fontSize(7.5).fillColor(`#${C.muted}`)
      .text(member.user.studentNumber ?? '', 42, y + 11, { width: 160 });
    doc.font('Helvetica-Bold').fontSize(8.5).fillColor(`#${color}`).text(level, 216, y, { width: 82 });
    doc.text(formatScore(overall), 312, y, { width: 48, align: 'right' });
    doc.text(formatScore(empathy), 370, y, { width: 48, align: 'right' });
    doc.text(formatScore(technique), 428, y, { width: 56, align: 'right' });
    doc.text(formatScore(safety), 494, y, { width: 44, align: 'right' });
    y += 28;
  }

  doc.end();
}

export async function streamReflectivePracticeCsv(cohortId: string, res: Response): Promise<void> {
  const { cohort, sessions } = await loadCohortReportData(cohortId);
  const prompts: Record<string, string> = {
    empathy: 'Identify one moment where the patient disclosed emotion. How could you name, validate, or explore that emotion more clearly next time?',
    technique: 'Review your question pattern. Rewrite one closed or leading question as an open-ended invitation, then note what you expect to learn.',
    safety: 'Revisit the risk signals in your last scenario. What did you ask, what did you miss, and how would you structure safety planning differently?',
    engagement: 'Complete one practice session this week, then write a short reflection on what felt difficult and what support would help.',
  };
  const rows = cohort.members.map((member) => {
    const mine = sessions.filter((s) => s.userId === member.userId);
    const empathy = average(mine.map((s) => s.scoreEmpathy));
    const technique = average(mine.map((s) => s.scoreTechnique));
    const safety = average(mine.map((s) => s.scoreSafety));
    let weakest = 'engagement';
    let score: number | null = null;
    if (mine.length > 0) {
      const candidates = [
        ['empathy', empathy],
        ['technique', technique],
        ['safety', safety],
      ] as Array<[string, number | null]>;
      candidates.sort((a, b) => (a[1] ?? 10) - (b[1] ?? 10));
      weakest = candidates[0][0];
      score = candidates[0][1];
    }
    return [
      member.user.displayName,
      member.user.studentNumber ?? '',
      member.user.email,
      weakest,
      score == null ? '' : score.toFixed(1),
      'weekly',
      nextMonday(),
      prompts[weakest],
    ];
  });
  streamCsv(
    res,
    `reflective_practice_prompts_${cohort.name.replace(/[^a-z0-9]+/gi, '_')}_${new Date().toISOString().slice(0, 10)}.csv`,
    ['student_name', 'student_number', 'email', 'focus_area', 'focus_score', 'send_cadence', 'next_send_date', 'reflection_prompt'],
    rows,
  );
}

export async function streamResearchDatasetCsv(cohortId: string, res: Response): Promise<void> {
  const { cohort, sessions } = await loadCohortReportData(cohortId);
  const anonById = new Map<string, string>();
  cohort.members.forEach((member, index) => anonById.set(member.userId, `S${String(index + 1).padStart(3, '0')}`));
  const rows = sessions.map((session) => [
    session.completedAt?.toISOString() ?? '',
    anonById.get(session.userId) ?? 'unknown',
    session.scenarioId,
    session.scenarioTitle,
    session.scenarioCategory,
    session.scenarioVersion,
    session.rubricVersion,
    session.evaluationVersion,
    session.evaluationModel,
    session.evaluationProvider,
    session.durationSec,
    session.messageCount,
    session.scoreEmpathy,
    session.scoreTechnique,
    session.scoreSafety,
    session.scoreOverall,
  ]);
  streamCsv(
    res,
    `research_dataset_${cohort.name.replace(/[^a-z0-9]+/gi, '_')}_${new Date().toISOString().slice(0, 10)}.csv`,
    ['completed_at', 'subject_id', 'scenario_id', 'scenario_title', 'scenario_category', 'scenario_version', 'rubric_version', 'evaluation_version', 'evaluation_model', 'evaluation_provider', 'duration_sec', 'message_count', 'score_empathy', 'score_technique', 'score_safety', 'score_overall'],
    rows,
  );
}

// ═════════════════════════════════════════════════════════════
// STUDENT REPORT — PDF
// ═════════════════════════════════════════════════════════════
export async function streamStudentPdf(userId: string, res: Response): Promise<void> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      institution: true,
      memberships: { include: { cohort: true } },
    },
  });
  if (!user) throw new Error('User not found');

  const sessions = await prisma.session.findMany({
    where: { userId: user.id, completedAt: { not: null } },
    orderBy: { completedAt: 'desc' },
  });

  const doc = new PDFDocument({ size: 'A4', margin: 48 });
  const filename = `student_${(user.studentNumber || user.id).replace(/[^a-z0-9]+/gi, '_')}.pdf`;
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  doc.pipe(res);

  // ─── Header ───
  doc.fillColor(`#${C.ink}`).font('Helvetica-Bold').fontSize(22).text('ClinComm');
  doc.moveDown(0.3);
  doc.font('Helvetica').fontSize(9).fillColor(`#${C.muted}`)
    .text('Individual Performance Report', { characterSpacing: 2 });
  doc.moveDown(1.5);

  // Student info box
  doc.rect(48, doc.y, 499, 78).fill('#F5F5F7');
  doc.fill(`#${C.ink}`).font('Helvetica-Bold').fontSize(18).text(user.displayName, 60, doc.y - 72);
  doc.font('Helvetica').fontSize(10).fillColor(`#${C.muted}`)
    .text(`${user.studentNumber ?? user.email}`, 60)
    .text(user.institution.name, 60)
    .text(`Cohort: ${user.memberships.map((m) => m.cohort.name).join(', ') || '—'}`, 60);
  doc.moveDown(2.5);

  // ─── Score summary ───
  const avg = (vals: (number | null)[]): number | null => {
    const v = vals.filter((x): x is number => x != null);
    return v.length ? +(v.reduce((a, b) => a + b, 0) / v.length).toFixed(2) : null;
  };
  const overall = avg(sessions.map((s) => s.scoreOverall));
  const empathy = avg(sessions.map((s) => s.scoreEmpathy));
  const technique = avg(sessions.map((s) => s.scoreTechnique));
  const safety = avg(sessions.map((s) => s.scoreSafety));

  const y0 = doc.y;
  const boxes = [
    { label: 'SESSIONS', value: String(sessions.length), color: C.ink },
    { label: 'OVERALL',  value: overall?.toFixed(1) ?? '—', color: scoreColor(overall) },
    { label: 'EMPATHY',  value: empathy?.toFixed(1) ?? '—', color: scoreColor(empathy) },
    { label: 'TECHNIQUE', value: technique?.toFixed(1) ?? '—', color: scoreColor(technique) },
    { label: 'SAFETY',   value: safety?.toFixed(1) ?? '—', color: scoreColor(safety) },
  ];
  const boxW = 499 / boxes.length;
  boxes.forEach((b, i) => {
    const x = 48 + i * boxW;
    doc.rect(x + 3, y0, boxW - 6, 68).strokeColor('#EDEDF0').lineWidth(0.5).stroke();
    doc.fillColor(`#${b.color}`).font('Helvetica-Bold').fontSize(24)
      .text(b.value, x + 3, y0 + 16, { width: boxW - 6, align: 'center' });
    doc.fillColor(`#${C.muted}`).font('Helvetica').fontSize(8)
      .text(b.label, x + 3, y0 + 48, { width: boxW - 6, align: 'center', characterSpacing: 1 });
  });
  doc.y = y0 + 80;
  doc.moveDown(1);

  // ─── Session history ───
  doc.fillColor(`#${C.ink}`).font('Helvetica-Bold').fontSize(13).text('Recent sessions');
  doc.moveDown(0.5);

  if (sessions.length === 0) {
    doc.font('Helvetica').fontSize(10).fillColor(`#${C.muted}`).text('No sessions completed yet.');
  } else {
    doc.font('Helvetica-Bold').fontSize(8.5).fillColor(`#${C.muted}`);
    const col = { date: 48, scen: 118, dur: 380, over: 440, emp: 478 };
    doc.text('DATE', col.date, doc.y);
    doc.text('SCENARIO', col.scen, doc.y - 11);
    doc.text('DURATION', col.dur, doc.y - 11);
    doc.text('OVERALL', col.over, doc.y - 11);
    doc.text('EMP', col.emp, doc.y - 11);
    doc.moveDown(0.4);
    doc.strokeColor('#EDEDF0').lineWidth(0.5).moveTo(48, doc.y).lineTo(547, doc.y).stroke();
    doc.moveDown(0.3);

    for (const s of sessions.slice(0, 25)) {
      if (doc.y > 750) { doc.addPage(); }
      const y = doc.y;
      doc.font('Helvetica').fontSize(9).fillColor(`#${C.ink}`);
      doc.text(s.completedAt?.toISOString().slice(0, 10) ?? '', col.date, y);
      doc.text(s.scenarioTitle.slice(0, 48), col.scen, y, { width: 258 });
      doc.text(`${Math.round(s.durationSec / 60)}m`, col.dur, y);
      doc.fillColor(`#${scoreColor(s.scoreOverall)}`).font('Helvetica-Bold')
        .text(s.scoreOverall?.toFixed(1) ?? '—', col.over, y);
      doc.fillColor(`#${scoreColor(s.scoreEmpathy)}`)
        .text(s.scoreEmpathy?.toFixed(1) ?? '—', col.emp, y);
      doc.moveDown(0.9);
    }
  }

  // ─── Footer ───
  const bottomY = 790;
  doc.fillColor(`#${C.muted}`).font('Helvetica').fontSize(8)
    .text(`Generated ${new Date().toLocaleString('en-US')}  ·  ClinComm — Evidence-based simulated patient training`,
      48, bottomY, { width: 499, align: 'center' });

  doc.end();
}
