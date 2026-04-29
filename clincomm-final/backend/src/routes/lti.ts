// ─────────────────────────────────────────────────────────────
// LTI 1.3 routes
// ─────────────────────────────────────────────────────────────
// Flow (launch):
//   1. Platform (Canvas/Moodle) sends browser to  POST /lti/login
//      with iss + login_hint + target_link_uri + lti_message_hint
//   2. Our server stores state+nonce, then 302s browser to the
//      platform's /authorize endpoint with an auth request.
//   3. Platform authenticates the user, redirects browser back
//      to our POST /lti/launch with id_token + state.
//   4. We verify id_token via platform JWKS, map to internal user
//      (create if new), issue our own JWT, redirect to frontend.
//
// Deep Linking (instructor picks content):
//   5. Platform launches with message_type = LtiDeepLinkingRequest
//      to our POST /lti/launch (same endpoint). We render the
//      picker UI at frontend, which POSTs /lti/deep-linking/select
//      with chosen scenarios. We sign a response JWT and auto-submit.
// ─────────────────────────────────────────────────────────────

import { Router } from 'express';
import { z } from 'zod';
import { decodeJwt } from 'jose';
import { createHash } from 'node:crypto';
import { prisma } from '../lib/prisma.js';
import { env } from '../lib/env.js';
import {
  CLAIM,
  mapLtiRole,
  makeNonce,
  makeState,
  verifyPlatformIdToken,
  signToolJwt,
  verifyToolJwt,
  fetchRoster,
  postScore,
  publicKeyToJwk,
} from '../lib/lti.js';
import { HttpError, requireAuth, requireRole } from '../middleware/auth.js';
import { audit } from '../middleware/audit.js';
import { createAuthSessionTokens, setAuthCookies } from '../lib/authSessions.js';

export const ltiRouter = Router();

const LAUNCH_CODE_TTL_MS = 5 * 60 * 1000;

function launchCodeHash(code: string): string {
  return createHash('sha256').update(code).digest('base64url');
}

async function sweepExpiredLaunchCodes(now = new Date()) {
  await prisma.ltiLaunchCode.deleteMany({ where: { expiresAt: { lte: now } } });
}

async function createLaunchCode(payload: Record<string, unknown>): Promise<string> {
  const code = makeState();
  const now = new Date();
  await sweepExpiredLaunchCodes(now).catch(() => {});
  await prisma.ltiLaunchCode.create({
    data: {
      codeHash: launchCodeHash(code),
      payload: payload as any,
      expiresAt: new Date(now.getTime() + LAUNCH_CODE_TTL_MS),
    },
  });
  return code;
}

async function consumeLaunchCode(code: string): Promise<Record<string, unknown> | null> {
  const now = new Date();
  const codeHash = launchCodeHash(code);
  const entry = await prisma.$transaction(async (tx) => {
    const found = await tx.ltiLaunchCode.findUnique({ where: { codeHash } });
    if (!found) return null;
    const removed = await tx.ltiLaunchCode.deleteMany({ where: { codeHash } });
    if (removed.count !== 1 || found.expiresAt <= now) return null;
    return found;
  });
  await sweepExpiredLaunchCodes(now).catch(() => {});
  const payload = entry?.payload;
  return payload && typeof payload === 'object' && !Array.isArray(payload)
    ? payload as Record<string, unknown>
    : null;
}

function frontendLtiCallbackUrl(code: string): string {
  const params = new URLSearchParams({ lti: 'callback', code });
  return `${env.FRONTEND_BASE_URL}/?${params.toString()}`;
}

// ─────────── JWKS — platforms fetch this to verify our signed JWTs ───────────
ltiRouter.get('/jwks', async (_req, res, next) => {
  try {
    const platforms = await prisma.ltiPlatform.findMany({
      select: { toolPublicKey: true, toolKid: true },
    });
    const keys = await Promise.all(
      platforms.map((p) => publicKeyToJwk(p.toolPublicKey, p.toolKid))
    );
    res.json({ keys });
  } catch (err) { next(err); }
});

// ─────────── Step 1 — OIDC login initiation ───────────
// Platforms call this via GET or POST. Must respond with 302 to platform's /authorize.
const loginSchema = z.object({
  iss: z.string(),
  login_hint: z.string(),
  target_link_uri: z.string().optional(),
  lti_message_hint: z.string().optional(),
  client_id: z.string().optional(),
  lti_deployment_id: z.string().optional(),
});

async function handleLoginInit(params: Record<string, any>, res: any) {
  const body = loginSchema.parse(params);

  // Find the platform. If client_id was supplied, use it; otherwise assume
  // there's exactly one platform for this issuer.
  const platform = body.client_id
    ? await prisma.ltiPlatform.findUnique({
        where: { issuer_clientId: { issuer: body.iss, clientId: body.client_id } },
      })
    : (await prisma.ltiPlatform.findMany({ where: { issuer: body.iss } }))[0];

  if (!platform) throw new HttpError(400, `Unknown LTI issuer: ${body.iss}`);

  // Persist state + nonce for callback verification
  const state = makeState();
  const nonce = makeNonce();
  await prisma.ltiLoginState.create({
    data: {
      state,
      nonce,
      issuer: body.iss,
      clientId: platform.clientId,
      loginHint: body.login_hint,
      expiresAt: new Date(Date.now() + 5 * 60 * 1000), // 5 min
    },
  });

  // Build auth request URL
  const authUrl = new URL(platform.authEndpoint);
  const qp = authUrl.searchParams;
  qp.set('scope', 'openid');
  qp.set('response_type', 'id_token');
  qp.set('response_mode', 'form_post');
  qp.set('prompt', 'none');
  qp.set('client_id', platform.clientId);
  qp.set('redirect_uri', `${env.TOOL_BASE_URL}/lti/launch`);
  qp.set('login_hint', body.login_hint);
  qp.set('state', state);
  qp.set('nonce', nonce);
  if (body.lti_message_hint) qp.set('lti_message_hint', body.lti_message_hint);

  res.redirect(302, authUrl.toString());
}

ltiRouter.get('/login',  async (req, res, next) => { try { await handleLoginInit(req.query as any, res); } catch (e) { next(e); } });
ltiRouter.post('/login', async (req, res, next) => { try { await handleLoginInit(req.body, res); } catch (e) { next(e); } });

const exchangeSchema = z.object({ code: z.string().min(32) });
ltiRouter.post('/exchange', async (req, res, next) => {
  try {
    const { code } = exchangeSchema.parse(req.body);
    const payload = await consumeLaunchCode(code);
    if (!payload) {
      throw new HttpError(400, 'Invalid or expired launch code');
    }
    const accessToken = payload.accessToken;
    const refreshToken = payload.refreshToken;
    if (typeof accessToken === 'string' && typeof refreshToken === 'string') {
      setAuthCookies(res, accessToken, refreshToken);
    }
    const responsePayload = { ...payload };
    delete responsePayload.refreshToken;
    res.json(responsePayload);
  } catch (err) { next(err); }
});

// ─────────── Step 2 — Launch (OIDC callback with id_token) ───────────
ltiRouter.post('/launch', async (req, res, next) => {
  try {
    const { id_token, state } = req.body;
    if (!id_token || !state) throw new HttpError(400, 'Missing id_token or state');

    // Verify state exists and not expired
    const st = await prisma.ltiLoginState.findUnique({ where: { state } });
    if (!st || st.expiresAt < new Date()) throw new HttpError(400, 'Invalid or expired state');

    // We need issuer+clientId from id_token to find the signing keys.
    const unverified = decodeJwt(id_token) as any;
    const iss = unverified.iss;
    const aud = Array.isArray(unverified.aud) ? unverified.aud[0] : unverified.aud;
    if (iss !== st.issuer || aud !== st.clientId) {
      throw new HttpError(400, 'iss/aud mismatch with login state');
    }

    // Cryptographic verification
    const claims = await verifyPlatformIdToken(id_token, iss, aud) as any;

    // Nonce check
    if (claims.nonce !== st.nonce) throw new HttpError(400, 'Nonce mismatch');

    // Deployment ID must be pre-registered
    const deploymentId = claims[CLAIM.DEPLOYMENT_ID];
    const platform = await prisma.ltiPlatform.findUnique({
      where: { issuer_clientId: { issuer: iss, clientId: aud } },
    });
    if (!platform) throw new HttpError(400, 'Platform not registered');
    if (!platform.deploymentIds.includes(deploymentId)) {
      throw new HttpError(400, `Deployment ${deploymentId} not registered`);
    }

    // Consume the login state
    await prisma.ltiLoginState.delete({ where: { state } });

    // Extract user info + roles
    const sub: string = claims.sub;
    const email: string | undefined = claims.email;
    const name: string = claims.name || claims.given_name || claims.family_name || email || 'LTI User';
    const roles: string[] = claims[CLAIM.ROLES] || [];
    const role = mapLtiRole(roles);

    // Find or create user (bound by ltiPlatformId + ltiSub)
    let user = await prisma.user.findUnique({
      where: { ltiPlatformId_ltiSub: { ltiPlatformId: platform.id, ltiSub: sub } },
    });
    if (!user) {
      // Also try to merge by email (if they registered both ways)
      if (email) {
        const existing = await prisma.user.findUnique({
          where: { institutionId_email: { institutionId: platform.institutionId, email: email.toLowerCase() } },
        });
        if (existing && !existing.ltiPlatformId) {
          user = await prisma.user.update({
            where: { id: existing.id },
            data: { ltiPlatformId: platform.id, ltiSub: sub },
          });
        }
      }
      if (!user) {
        user = await prisma.user.create({
          data: {
            institutionId: platform.institutionId,
            email: (email ?? `${sub}@lti.${platform.id}`).toLowerCase(),
            displayName: name,
            role,
            ltiPlatformId: platform.id,
            ltiSub: sub,
          },
        });
      }
    }

    await audit(
      { auth: { sub: user.id, institutionId: user.institutionId, role: user.role, displayName: user.displayName, type: 'access' } } as any,
      'lti.launch',
      { type: 'user', id: user.id, metadata: { iss, deploymentId, roles } }
    );

    // Issue our own tokens
    const { accessToken, refreshToken } = await createAuthSessionTokens(user, req, res);

    // Deep linking? Redirect to picker page.
    if (claims[CLAIM.MESSAGE_TYPE] === 'LtiDeepLinkingRequest') {
      const dlSettings = claims[CLAIM.DEEP_LINKING_SETTINGS] || {};
      // Persist DL state in a short-lived cookie-safe token (signed)
      const dlToken = await signToolJwt(platform.id, {
        kind: 'dl',
        deploymentId,
        returnUrl: dlSettings.deep_link_return_url,
        data: dlSettings.data,
        userId: user.id,
      }, platform.issuer, 600);
      const code = await createLaunchCode({
        mode: 'deep-linking',
        accessToken,
        refreshToken,
        deepLinkToken: dlToken,
      });
      return res.redirect(302, frontendLtiCallbackUrl(code));
    }

    // Normal resource launch — redirect to frontend with tokens + context
    const ctx = claims[CLAIM.CONTEXT] || {};
    const ags = claims[CLAIM.AGS_ENDPOINT] || null;
    const nrps = claims[CLAIM.NRPS_ENDPOINT] || null;
    const custom = claims[CLAIM.CUSTOM] || {};

    // Store the AGS lineItem (if present) on the assignment pointed to by custom.assignmentId
    if (ags?.lineitem && custom.assignment_id) {
      await prisma.assignment.updateMany({
        where: { id: String(custom.assignment_id), cohort: { institutionId: platform.institutionId } },
        data: { ltiLineItemId: ags.lineitem },
      });
    }

    const code = await createLaunchCode({
      mode: 'launch',
      accessToken,
      refreshToken,
      ctx: ctx.id || '',
      ctxLabel: ctx.label || ctx.title || '',
      target: String(custom.assignment_id || ''),
    });
    res.redirect(302, frontendLtiCallbackUrl(code));
  } catch (err) { next(err); }
});

// ─────────── Step 3 — Deep Linking: teacher selects content ───────────
// Called by frontend picker after teacher chooses scenarios/assignments.
const dlSelectSchema = z.object({
  dlToken: z.string(),
  items: z.array(z.object({
    type: z.enum(['ltiResourceLink']).default('ltiResourceLink'),
    title: z.string(),
    assignmentId: z.string(),
    scoreMaximum: z.number().default(10),
  })).min(1),
});

ltiRouter.post('/deep-linking/select', requireAuth, requireRole('EDUCATOR', 'ADMIN'), async (req, res, next) => {
  try {
    const auth = req.auth!;
    const body = dlSelectSchema.parse(req.body);
    // Decode unverified only to find which platform's public key should verify
    // this token. Anything decoded here is untrusted; all trust decisions
    // happen after verifyToolJwt below.
    const decoded = decodeJwt(body.dlToken) as any;
    const platformIssuer = Array.isArray(decoded.aud) ? decoded.aud[0] : decoded.aud;
    const toolClientId = decoded.iss;
    if (!platformIssuer || !toolClientId) throw new HttpError(400, 'Invalid DL token');

    const platform = await prisma.ltiPlatform.findUnique({
      where: { issuer_clientId: { issuer: String(platformIssuer), clientId: String(toolClientId) } },
    });
    if (!platform) throw new HttpError(400, 'Invalid DL token');

    // Cryptographically verify the token before trusting any claim or checking
    // tenant binding. A forged token fails here; institution mismatch is only
    // reported for already-verified tokens to avoid a registration oracle.
    const dl = await verifyToolJwt(platform.id, body.dlToken, platform.issuer) as any;

    if (platform.institutionId !== auth.institutionId) {
      throw new HttpError(403, 'Platform not available to this institution');
    }
    if (dl.kind !== 'dl') throw new HttpError(400, 'Not a DL token');
    if (dl.userId !== auth.sub) throw new HttpError(403, 'DL token does not belong to this user');
    if (!dl.returnUrl) throw new HttpError(400, 'DL token missing return URL');

    const assignmentIds = [...new Set(body.items.map((it) => it.assignmentId))];
    const assignments = await prisma.assignment.findMany({
      where: {
        id: { in: assignmentIds },
        cohort: {
          institutionId: auth.institutionId,
          ...(auth.role === 'EDUCATOR' ? { educatorId: auth.sub } : {}),
        },
      },
    });
    if (assignments.length !== assignmentIds.length) {
      throw new HttpError(403, 'One or more assignments are not available for deep linking');
    }
    const assignmentById = new Map(assignments.map((a) => [a.id, a]));

    // Build ContentItems
    const contentItems = body.items.map((it) => {
      const assignment = assignmentById.get(it.assignmentId)!;
      const title = assignment.title || it.title;
      return {
        type: 'ltiResourceLink',
        title,
        url: `${env.TOOL_BASE_URL}/lti/launch`,
        custom: { assignment_id: assignment.id },
        lineItem: {
          scoreMaximum: assignment.ltiMaxScore ?? it.scoreMaximum,
          label: title,
          resourceId: assignment.id,
        },
      };
    });

    // Sign the response JWT (tool → platform)
    const responseJwt = await signToolJwt(platform.id, {
      [CLAIM.DEPLOYMENT_ID]: dl.deploymentId,
      [CLAIM.MESSAGE_TYPE]: 'LtiDeepLinkingResponse',
      [CLAIM.VERSION]: '1.3.0',
      'https://purl.imsglobal.org/spec/lti-dl/claim/content_items': contentItems,
      'https://purl.imsglobal.org/spec/lti-dl/claim/data': dl.data ?? undefined,
    }, platform.issuer, 600);

    await audit(req, 'lti.dl.select', { metadata: { count: body.items.length } });

    // Return the return URL + JWT for the frontend to auto-POST
    res.json({
      returnUrl: dl.returnUrl,
      formField: 'JWT',
      formValue: responseJwt,
    });
  } catch (err) { next(err); }
});

// ─────────── Sync roster from platform (NRPS) ───────────
ltiRouter.post('/roster/sync', requireAuth, requireRole('EDUCATOR', 'ADMIN'), async (req, res, next) => {
  try {
    const auth = req.auth!;
    const { cohortId, membershipsUrl, platformId } = req.body;
    const platform = await prisma.ltiPlatform.findFirst({
      where: { id: platformId, institutionId: auth.institutionId },
    });
    if (!platform) throw new HttpError(404, 'Platform not found');

    const cohort = await prisma.cohort.findFirst({
      where: { id: cohortId, institutionId: auth.institutionId },
    });
    if (!cohort) throw new HttpError(404, 'Cohort not found');
    if (auth.role === 'EDUCATOR' && cohort.educatorId !== auth.sub) {
      throw new HttpError(403, 'Only the cohort educator can sync this roster');
    }

    const membershipsOrigin = new URL(String(membershipsUrl)).origin;
    const allowedOrigins = new Set([
      new URL(platform.issuer).origin,
      new URL(platform.tokenEndpoint).origin,
      new URL(platform.jwksEndpoint).origin,
    ]);
    if (!allowedOrigins.has(membershipsOrigin)) {
      throw new HttpError(400, 'Membership URL does not match the registered LTI platform');
    }

    const members = await fetchRoster(platformId, membershipsUrl);

    let created = 0, added = 0, skipped = 0;
    for (const m of members) {
      if (m.status === 'Inactive' || m.status === 'Deleted') { skipped++; continue; }
      const email = (m.email || `${m.user_id}@lti.${platformId}`).toLowerCase();
      let user = await prisma.user.findUnique({
        where: { ltiPlatformId_ltiSub: { ltiPlatformId: platformId, ltiSub: m.user_id } },
      });
      if (!user) {
        user = await prisma.user.create({
          data: {
            institutionId: auth.institutionId,
            email,
            displayName: m.name || `${m.given_name ?? ''} ${m.family_name ?? ''}`.trim() || email,
            role: mapLtiRole(m.roles),
            ltiPlatformId: platformId,
            ltiSub: m.user_id,
          },
        });
        created++;
      }
      const exists = await prisma.cohortMember.findUnique({
        where: { cohortId_userId: { cohortId: cohort.id, userId: user.id } },
      });
      if (!exists) {
        await prisma.cohortMember.create({ data: { cohortId: cohort.id, userId: user.id } });
        added++;
      } else skipped++;
    }

    await audit(req, 'lti.roster.sync', { type: 'cohort', id: cohort.id, metadata: { created, added, skipped } });
    res.json({ created, added, skipped, total: members.length });
  } catch (err) { next(err); }
});

// ─────────── Push score to gradebook (AGS) ───────────
ltiRouter.post('/score/:assignmentId', requireAuth, async (req, res, next) => {
  try {
    const auth = req.auth!;
    if (auth.role !== 'STUDENT') throw new HttpError(403, 'Only students can post their own score');
    const assignment = await prisma.assignment.findFirst({
      where: {
        id: req.params.assignmentId as string,
        isPublished: true,
        cohort: {
          institutionId: auth.institutionId,
          members: { some: { userId: auth.sub } },
        },
      },
    });
    if (!assignment) throw new HttpError(404);
    if (!assignment.ltiLineItemId) throw new HttpError(400, 'Assignment has no LTI lineitem');

    const user = await prisma.user.findUnique({ where: { id: auth.sub } });
    if (!user?.ltiPlatformId || !user.ltiSub) {
      throw new HttpError(400, 'User not linked to LTI platform');
    }

    // Compute score as average of this student's sessions for the assignment's scenarios
    const sessions = await prisma.session.findMany({
      where: {
        userId: auth.sub,
        scenarioId: { in: assignment.scenarioIds },
        completedAt: { not: null },
        scoreOverall: { not: null },
      },
      select: { scoreOverall: true },
      orderBy: { completedAt: 'desc' },
    });
    if (sessions.length === 0) throw new HttpError(400, 'No completed sessions');
    const avg = sessions.reduce((s, x) => s + (x.scoreOverall || 0), 0) / sessions.length;

    await postScore(user.ltiPlatformId, assignment.ltiLineItemId, user.ltiSub, avg, assignment.ltiMaxScore ?? 10);
    await audit(req, 'lti.score.post', {
      type: 'assignment', id: assignment.id,
      metadata: { score: avg, max: assignment.ltiMaxScore },
    });
    res.json({ ok: true, scoreGiven: avg, scoreMaximum: assignment.ltiMaxScore });
  } catch (err) { next(err); }
});
