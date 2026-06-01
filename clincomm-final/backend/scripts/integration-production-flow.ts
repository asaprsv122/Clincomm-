import { once } from 'node:events';
import type { Server } from 'node:http';

// This script runs a real Express + Prisma flow against a test Postgres DB.
// It deliberately avoids upstream LLM calls by signing a backend evaluation
// token directly, then verifies that the session route stores token-backed
// scores rather than client-supplied scores.
process.env.CLINCOMM_NO_LISTEN = 'true';
process.env.NODE_ENV = process.env.NODE_ENV || 'test';
process.env.EVALUATION_REQUIRE_SIGNED = process.env.EVALUATION_REQUIRE_SIGNED || 'true';

type Json = Record<string, any>;

async function main() {
  const [{ app }, { prisma }, argon2, evalTokens, scenarios] = await Promise.all([
    import('../src/index.ts'),
    import('../src/lib/prisma.ts'),
    import('argon2'),
    import('../src/lib/evaluationTokens.ts'),
    import('../src/lib/scenarios.ts'),
  ]);
  const { signEvaluationToken, transcriptHash, TranscriptSchema } = evalTokens;
  const { getScenarioDefinition, DEFAULT_EVALUATION_VERSION } = scenarios;

  const suffix = Math.random().toString(36).slice(2, 8);
  const shortCode = `ops-${suffix}`;
  const password = 'ProductionFlow123!';
  const server = app.listen(0);
  await once(server, 'listening');
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Could not bind test server');
  const base = `http://127.0.0.1:${address.port}`;

  async function closeServer() {
    await new Promise<void>((resolve, reject) => (server as Server).close((err) => err ? reject(err) : resolve()));
  }

  async function http(method: string, path: string, token?: string, body?: Json) {
    const res = await fetch(`${base}${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body == null ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    const data = text ? JSON.parse(text) : {};
    if (!res.ok) {
      throw new Error(`${method} ${path} failed ${res.status}: ${JSON.stringify(data)}`);
    }
    return data && data.success === true && Object.prototype.hasOwnProperty.call(data, 'data')
      ? data.data
      : data;
  }

  let institutionId: string | null = null;
  try {
    const institution = await prisma.institution.create({
      data: {
        name: `Operations Flow Test ${suffix}`,
        shortCode,
        department: 'Clinical Skills',
        country: 'US',
        llmProvider: 'anthropic',
        // Non-secret placeholder; system health only checks presence, and this
        // integration test does not decrypt or call the provider.
        llmApiKeyCipher: 'test-cipher-placeholder',
        llmDefaultModel: 'test-model',
        llmMonthlyBudgetUsd: 50,
      },
    });
    institutionId = institution.id;
    const passwordHash = await argon2.hash(password);
    const [admin, educator, student] = await Promise.all([
      prisma.user.create({ data: { institutionId, email: `admin-${suffix}@example.edu`, displayName: 'Operations Admin', role: 'ADMIN', passwordHash } }),
      prisma.user.create({ data: { institutionId, email: `educator-${suffix}@example.edu`, displayName: 'Operations Educator', role: 'EDUCATOR', passwordHash } }),
      prisma.user.create({ data: { institutionId, email: `student-${suffix}@example.edu`, displayName: 'Operations Student', role: 'STUDENT', studentNumber: `S-${suffix}`, passwordHash } }),
    ]);
    const cohort = await prisma.cohort.create({
      data: { institutionId, name: 'Operations Cohort', term: 'Test', educatorId: educator.id },
    });
    await prisma.cohortMember.create({ data: { cohortId: cohort.id, userId: student.id } });

    const adminLogin = await http('POST', '/api/auth/login', undefined, {
      institutionShortCode: shortCode,
      email: admin.email,
      password,
    });
    const educatorLogin = await http('POST', '/api/auth/login', undefined, {
      institutionShortCode: shortCode,
      email: educator.email,
      password,
    });
    const studentLogin = await http('POST', '/api/auth/login', undefined, {
      institutionShortCode: shortCode,
      email: student.email,
      password,
    });

    const readiness = await http('GET', '/api/admin/readiness', adminLogin.accessToken);
    if (!readiness.checks?.some((c: Json) => c.id === 'server-evaluation' && c.status === 'pass')) {
      throw new Error('System health did not report backend-signed evaluation as pass');
    }

    const catalog = await http('GET', '/api/scenarios', studentLogin.accessToken);
    if (!catalog.scenarios?.some((s: Json) => s.id === 'anxiety-james' && s.rubricVersion)) {
      throw new Error('Scenario catalog endpoint did not return canonical rubric metadata');
    }

    const canonicalScenario = getScenarioDefinition('anxiety-james');
    if (!canonicalScenario) throw new Error('Missing canonical integration-test scenario');

    const transcript = TranscriptSchema.parse([
      { role: 'user', text: 'Hi, I am here to understand what happened and what you need.' },
      { role: 'patient', text: 'I cannot breathe and I feel panicky.', arousal: 72 },
      { role: 'user', text: 'That sounds frightening. I will stay with you and ask a few questions.' },
    ]);
    const evaluation = {
      scores: { empathy: 6.2, technique: 5.8, safety: 5.4, overall: 5.6 },
      techniquesUsed: ['Validation', 'Open-ended Questions'],
      strengths: 'The student acknowledged distress and used a calm opening.',
      growth: 'The student should make immediate safety/acuity checks more explicit.',
      keyMoments: [{ turnIndex: 1, type: 'miss' as const, note: 'Safety check was delayed.', suggestion: 'Ask about immediate breathing risk and call for help if unstable.' }],
    };
    const evaluationToken = await signEvaluationToken({
      sub: student.id,
      institutionId,
      scenarioId: 'anxiety-james',
      scenarioVersion: canonicalScenario.version,
      rubricVersion: canonicalScenario.rubricVersion,
      evaluationVersion: DEFAULT_EVALUATION_VERSION,
      transcriptHash: transcriptHash(transcript),
      evaluation,
      model: 'integration-test',
      provider: 'test',
      evaluatedAt: new Date().toISOString(),
    });

    const created = await http('POST', '/api/sessions', studentLogin.accessToken, {
      scenarioId: 'anxiety-james',
      scenarioTitle: 'Client supplied title should not win',
      scenarioCategory: 'client_supplied_category',
      transcript,
      durationSec: 180,
      messageCount: transcript.length,
      // Deliberately tampered client scores. The backend must ignore these and
      // persist the signed evaluation scores instead.
      scoreEmpathy: 10,
      scoreTechnique: 10,
      scoreSafety: 10,
      scoreOverall: 10,
      evaluationToken,
    });
    if (created.session.scoreOverall !== evaluation.scores.overall || created.session.scoreSafety !== evaluation.scores.safety) {
      throw new Error('Session did not store signed evaluation scores');
    }
    if (created.session.scenarioTitle !== 'De-escalating Acute Anxiety Attack') {
      throw new Error('Session did not use canonical scenario title');
    }
    if (created.session.scenarioVersion !== canonicalScenario.version || created.session.rubricVersion !== canonicalScenario.rubricVersion) {
      throw new Error('Session did not persist canonical scenario/rubric version metadata');
    }
    if (created.session.evaluationVersion !== DEFAULT_EVALUATION_VERSION) {
      throw new Error('Session did not persist evaluation version metadata');
    }
    if (created.session.facultyReviewStatus !== 'FLAGGED') {
      throw new Error('Low safety score was not automatically flagged for faculty review');
    }

    const queue = await http('GET', '/api/analytics/review-queue?limit=5', educatorLogin.accessToken);
    if (!queue.sessions?.some((s: Json) => s.id === created.session.id)) {
      throw new Error('Educator review queue did not include flagged session');
    }

    const reviewed = await http('PATCH', `/api/reviews/sessions/${created.session.id}/status`, educatorLogin.accessToken, {
      status: 'REVIEWED',
      note: 'Reviewed in integration test.',
    });
    if (reviewed.session.facultyReviewStatus !== 'REVIEWED') {
      throw new Error('Educator could not mark session reviewed');
    }

    const audit = await http('GET', '/api/admin/audit?action=review&limit=20', adminLogin.accessToken);
    if (!audit.logs?.some((l: Json) => l.action === 'review.status.update')) {
      throw new Error('Review status update was not audited');
    }
    const csvRes = await fetch(`${base}/api/admin/audit?action=review&format=csv&limit=20`, {
      headers: { Authorization: `Bearer ${adminLogin.accessToken}` },
    });
    const csvText = await csvRes.text();
    if (!csvRes.ok || !csvText.includes('review.status.update') || !csvText.includes('createdAt')) {
      throw new Error('Audit CSV export did not return expected content');
    }
    const auditAfterExport = await http('GET', '/api/admin/audit?action=admin.audit.export&limit=5', adminLogin.accessToken);
    if (!auditAfterExport.logs?.some((l: Json) => l.action === 'admin.audit.export')) {
      throw new Error('Audit CSV export was not itself audited');
    }

    const exportRequest = await http('POST', '/api/privacy/requests', studentLogin.accessToken, {
      type: 'EXPORT',
      message: 'Student self-service export request from integration test.',
    });
    const exported = await http('GET', `/api/privacy/requests/${exportRequest.request.id}/export.json`, studentLogin.accessToken);
    if (!exported.sessions?.some((s: Json) => s.id === created.session.id)) {
      throw new Error('Student data export did not include the completed session');
    }

    const deleteRequest = await http('POST', '/api/privacy/requests', studentLogin.accessToken, {
      type: 'DELETE',
      message: 'Student self-service delete request from integration test.',
    });
    const openRequests = await http('GET', '/api/privacy/requests?status=REQUESTED', adminLogin.accessToken);
    if (!openRequests.requests?.some((r: Json) => r.id === deleteRequest.request.id)) {
      throw new Error('Admin could not see open student data request');
    }

    const deleted = await http('POST', `/api/privacy/requests/${deleteRequest.request.id}/fulfill-delete`, adminLogin.accessToken, {
      confirm: 'DELETE_PRACTICE_DATA',
    });
    if ((deleted.deleted?.sessions ?? 0) < 1) {
      throw new Error('Delete request did not remove practice sessions');
    }
    const remainingSessions = await prisma.session.count({ where: { userId: student.id } });
    if (remainingSessions !== 0) {
      throw new Error('Practice sessions remain after delete request fulfillment');
    }

    console.log('Production operations integration test passed.');
  } finally {
    if (institutionId) {
      await prisma.institution.delete({ where: { id: institutionId } }).catch(() => {});
    }
    await closeServer().catch(() => {});
    await prisma.$disconnect().catch(() => {});
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
