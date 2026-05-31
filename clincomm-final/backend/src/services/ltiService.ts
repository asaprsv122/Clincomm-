import type { Request, Response } from 'express';
import { z } from 'zod';
import { decodeJwt } from 'jose';
import { createHash } from 'node:crypto';
import { env } from '../lib/env.js';
import { prisma } from '../lib/prisma.js';
import {
  CLAIM,
  fetchRoster,
  makeNonce,
  makeState,
  mapLtiRole,
  postScore,
  publicKeyToJwk,
  signToolJwt,
  verifyPlatformIdToken,
  verifyToolJwt,
} from '../lib/lti.js';
import { createAuthSessionTokens, setAuthCookies } from '../lib/authSessions.js';
import type { AuthClaims } from '../lib/jwt.js';
import { HttpError } from '../middleware/auth.js';
import { audit } from '../middleware/audit.js';

type AuthenticatedRequest = Request & { auth?: AuthClaims };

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

export async function getLtiJwks() {
  const platforms = await prisma.ltiPlatform.findMany({
    select: { toolPublicKey: true, toolKid: true },
  });
  return Promise.all(
    platforms.map((platform) => publicKeyToJwk(platform.toolPublicKey, platform.toolKid))
  );
}

const loginSchema = z.object({
  iss: z.string(),
  login_hint: z.string(),
  target_link_uri: z.string().optional(),
  lti_message_hint: z.string().optional(),
  client_id: z.string().optional(),
  lti_deployment_id: z.string().optional(),
});

export async function handleLtiLoginInit(params: Record<string, any>, res: Response) {
  const body = loginSchema.parse(params);
  const platform = body.client_id
    ? await prisma.ltiPlatform.findUnique({
        where: { issuer_clientId: { issuer: body.iss, clientId: body.client_id } },
      })
    : (await prisma.ltiPlatform.findMany({ where: { issuer: body.iss } }))[0];

  if (!platform) throw new HttpError(400, `Unknown LTI issuer: ${body.iss}`);

  const state = makeState();
  const nonce = makeNonce();
  await prisma.ltiLoginState.create({
    data: {
      state,
      nonce,
      issuer: body.iss,
      clientId: platform.clientId,
      loginHint: body.login_hint,
      expiresAt: new Date(Date.now() + 5 * 60 * 1000),
    },
  });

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

const exchangeSchema = z.object({ code: z.string().min(32) });

export async function exchangeLtiLaunchCode(body: unknown, res: Response) {
  const { code } = exchangeSchema.parse(body);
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
  return responsePayload;
}

export async function handleLtiLaunch(req: Request, res: Response) {
  const { id_token, state } = req.body;
  if (!id_token || !state) throw new HttpError(400, 'Missing id_token or state');

  const st = await prisma.ltiLoginState.findUnique({ where: { state } });
  if (!st || st.expiresAt < new Date()) throw new HttpError(400, 'Invalid or expired state');

  const unverified = decodeJwt(id_token) as any;
  const iss = unverified.iss;
  const aud = Array.isArray(unverified.aud) ? unverified.aud[0] : unverified.aud;
  if (iss !== st.issuer || aud !== st.clientId) {
    throw new HttpError(400, 'iss/aud mismatch with login state');
  }

  const claims = await verifyPlatformIdToken(id_token, iss, aud) as any;
  if (claims.nonce !== st.nonce) throw new HttpError(400, 'Nonce mismatch');

  const deploymentId = claims[CLAIM.DEPLOYMENT_ID];
  const platform = await prisma.ltiPlatform.findUnique({
    where: { issuer_clientId: { issuer: iss, clientId: aud } },
  });
  if (!platform) throw new HttpError(400, 'Platform not registered');
  if (!platform.deploymentIds.includes(deploymentId)) {
    throw new HttpError(400, `Deployment ${deploymentId} not registered`);
  }

  await prisma.ltiLoginState.delete({ where: { state } });

  const sub: string = claims.sub;
  const email: string | undefined = claims.email;
  const name: string = claims.name || claims.given_name || claims.family_name || email || 'LTI User';
  const roles: string[] = claims[CLAIM.ROLES] || [];
  const role = mapLtiRole(roles);

  let user = await prisma.user.findUnique({
    where: { ltiPlatformId_ltiSub: { ltiPlatformId: platform.id, ltiSub: sub } },
  });
  if (!user) {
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

  const { accessToken, refreshToken } = await createAuthSessionTokens(user, req, res);

  if (claims[CLAIM.MESSAGE_TYPE] === 'LtiDeepLinkingRequest') {
    const dlSettings = claims[CLAIM.DEEP_LINKING_SETTINGS] || {};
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
    res.redirect(302, frontendLtiCallbackUrl(code));
    return;
  }

  const ctx = claims[CLAIM.CONTEXT] || {};
  const ags = claims[CLAIM.AGS_ENDPOINT] || null;
  const custom = claims[CLAIM.CUSTOM] || {};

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
}

const dlSelectSchema = z.object({
  dlToken: z.string(),
  items: z.array(z.object({
    type: z.enum(['ltiResourceLink']).default('ltiResourceLink'),
    title: z.string(),
    assignmentId: z.string(),
    scoreMaximum: z.number().default(10),
  })).min(1),
});

export async function selectDeepLink(req: AuthenticatedRequest) {
  const auth = req.auth!;
  const body = dlSelectSchema.parse(req.body);
  const decoded = decodeJwt(body.dlToken) as any;
  const platformIssuer = Array.isArray(decoded.aud) ? decoded.aud[0] : decoded.aud;
  const toolClientId = decoded.iss;
  if (!platformIssuer || !toolClientId) throw new HttpError(400, 'Invalid DL token');

  const platform = await prisma.ltiPlatform.findUnique({
    where: { issuer_clientId: { issuer: String(platformIssuer), clientId: String(toolClientId) } },
  });
  if (!platform) throw new HttpError(400, 'Invalid DL token');

  const dl = await verifyToolJwt(platform.id, body.dlToken, platform.issuer) as any;
  if (platform.institutionId !== auth.institutionId) {
    throw new HttpError(403, 'Platform not available to this institution');
  }
  if (dl.kind !== 'dl') throw new HttpError(400, 'Not a DL token');
  if (dl.userId !== auth.sub) throw new HttpError(403, 'DL token does not belong to this user');
  if (!dl.returnUrl) throw new HttpError(400, 'DL token missing return URL');

  const assignmentIds = [...new Set(body.items.map((item) => item.assignmentId))];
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
  const assignmentById = new Map(assignments.map((assignment) => [assignment.id, assignment]));

  const contentItems = body.items.map((item) => {
    const assignment = assignmentById.get(item.assignmentId)!;
    const title = assignment.title || item.title;
    return {
      type: 'ltiResourceLink',
      title,
      url: `${env.TOOL_BASE_URL}/lti/launch`,
      custom: { assignment_id: assignment.id },
      lineItem: {
        scoreMaximum: assignment.ltiMaxScore ?? item.scoreMaximum,
        label: title,
        resourceId: assignment.id,
      },
    };
  });

  const responseJwt = await signToolJwt(platform.id, {
    [CLAIM.DEPLOYMENT_ID]: dl.deploymentId,
    [CLAIM.MESSAGE_TYPE]: 'LtiDeepLinkingResponse',
    [CLAIM.VERSION]: '1.3.0',
    'https://purl.imsglobal.org/spec/lti-dl/claim/content_items': contentItems,
    'https://purl.imsglobal.org/spec/lti-dl/claim/data': dl.data ?? undefined,
  }, platform.issuer, 600);

  await audit(req, 'lti.dl.select', { metadata: { count: body.items.length } });

  return {
    returnUrl: dl.returnUrl,
    formField: 'JWT',
    formValue: responseJwt,
  };
}

export async function syncLtiRoster(req: AuthenticatedRequest) {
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
  let created = 0;
  let added = 0;
  let skipped = 0;
  for (const member of members) {
    if (member.status === 'Inactive' || member.status === 'Deleted') {
      skipped++;
      continue;
    }
    const email = (member.email || `${member.user_id}@lti.${platformId}`).toLowerCase();
    let user = await prisma.user.findUnique({
      where: { ltiPlatformId_ltiSub: { ltiPlatformId: platformId, ltiSub: member.user_id } },
    });
    if (!user) {
      user = await prisma.user.create({
        data: {
          institutionId: auth.institutionId,
          email,
          displayName: member.name || `${member.given_name ?? ''} ${member.family_name ?? ''}`.trim() || email,
          role: mapLtiRole(member.roles),
          ltiPlatformId: platformId,
          ltiSub: member.user_id,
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
    } else {
      skipped++;
    }
  }

  await audit(req, 'lti.roster.sync', { type: 'cohort', id: cohort.id, metadata: { created, added, skipped } });
  return { created, added, skipped, total: members.length };
}

export async function postLtiAssignmentScore(req: AuthenticatedRequest, assignmentId: string) {
  const auth = req.auth!;
  if (auth.role !== 'STUDENT') throw new HttpError(403, 'Only students can post their own score');

  const assignment = await prisma.assignment.findFirst({
    where: {
      id: assignmentId,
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
  const avg = sessions.reduce((sum, session) => sum + (session.scoreOverall || 0), 0) / sessions.length;

  await postScore(user.ltiPlatformId, assignment.ltiLineItemId, user.ltiSub, avg, assignment.ltiMaxScore ?? 10);
  await audit(req, 'lti.score.post', {
    type: 'assignment',
    id: assignment.id,
    metadata: { score: avg, max: assignment.ltiMaxScore },
  });
  return { ok: true, scoreGiven: avg, scoreMaximum: assignment.ltiMaxScore };
}
