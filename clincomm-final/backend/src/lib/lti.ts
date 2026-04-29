// ─────────────────────────────────────────────────────────────
// LTI 1.3 Core + AGS + NRPS helpers
// ─────────────────────────────────────────────────────────────
// IMS Spec refs:
//   Core:   https://www.imsglobal.org/spec/lti/v1p3
//   AGS:    https://www.imsglobal.org/spec/lti-ags/v2p0
//   NRPS:   https://www.imsglobal.org/spec/lti-nrps/v2p0
// ─────────────────────────────────────────────────────────────

import {
  SignJWT,
  jwtVerify,
  createRemoteJWKSet,
  importPKCS8,
  exportJWK,
  importSPKI,
  type JWTPayload,
} from 'jose';
import { randomBytes } from 'node:crypto';
import { env } from './env.js';
import { prisma } from './prisma.js';

// ── Claim names (full URI for brevity aliases) ──
export const CLAIM = {
  MESSAGE_TYPE: 'https://purl.imsglobal.org/spec/lti/claim/message_type',
  VERSION:      'https://purl.imsglobal.org/spec/lti/claim/version',
  DEPLOYMENT_ID:'https://purl.imsglobal.org/spec/lti/claim/deployment_id',
  TARGET_LINK:  'https://purl.imsglobal.org/spec/lti/claim/target_link_uri',
  ROLES:        'https://purl.imsglobal.org/spec/lti/claim/roles',
  CONTEXT:      'https://purl.imsglobal.org/spec/lti/claim/context',
  RESOURCE_LINK:'https://purl.imsglobal.org/spec/lti/claim/resource_link',
  CUSTOM:       'https://purl.imsglobal.org/spec/lti/claim/custom',
  AGS_ENDPOINT: 'https://purl.imsglobal.org/spec/lti-ags/claim/endpoint',
  NRPS_ENDPOINT:'https://purl.imsglobal.org/spec/lti-nrps/claim/namesroleservice',
  DEEP_LINKING_SETTINGS: 'https://purl.imsglobal.org/spec/lti-dl/claim/deep_linking_settings',
} as const;

// ── Role URI → internal role ──
export function mapLtiRole(roles: string[]): 'STUDENT' | 'EDUCATOR' | 'ADMIN' {
  const r = roles.join(' ');
  if (/#Instructor|#Faculty|#TeachingAssistant|#Mentor/i.test(r)) return 'EDUCATOR';
  if (/#Administrator|#SysAdmin|#AccountAdmin/i.test(r)) return 'ADMIN';
  return 'STUDENT';
}

// ── Nonce / state generation ──
export function makeNonce(): string { return randomBytes(24).toString('hex'); }
export function makeState(): string { return randomBytes(32).toString('hex'); }

/**
 * Verify the id_token from the platform in the launch step.
 * Fetches the platform's JWKS based on the issuer/clientId registration.
 */
export async function verifyPlatformIdToken(
  idToken: string,
  issuer: string,
  clientId: string
): Promise<JWTPayload> {
  const platform = await prisma.ltiPlatform.findUnique({
    where: { issuer_clientId: { issuer, clientId } },
  });
  if (!platform) {
    throw new Error(`Unknown LTI platform: ${issuer} / ${clientId}`);
  }
  // Cache platform JWKS for 10 minutes and cap each fetch at 5s so a slow or
  // unreachable platform cannot stall the launch flow indefinitely.
  const jwks = createRemoteJWKSet(new URL(platform.jwksEndpoint), {
    timeoutDuration: 5_000,
    cooldownDuration: 30_000,
    cacheMaxAge: 10 * 60_000,
  });
  const { payload } = await jwtVerify(idToken, jwks, {
    issuer,
    audience: clientId,
  });
  return payload;
}

/**
 * Sign a JWT as the TOOL (for AGS / NRPS service calls), using the tool's
 * private key stored on the LtiPlatform record.
 */
export async function signToolJwt(
  platformId: string,
  claims: Record<string, unknown>,
  audience: string,
  ttlSeconds = 300
): Promise<string> {
  const platform = await prisma.ltiPlatform.findUnique({ where: { id: platformId } });
  if (!platform) throw new Error('Platform not found');
  const key = await importPKCS8(platform.toolPrivateKey, 'RS256');
  return new SignJWT(claims)
    .setProtectedHeader({ alg: 'RS256', kid: platform.toolKid, typ: 'JWT' })
    .setIssuer(platform.clientId)   // tool's clientId as issuer when calling back
    .setSubject(platform.clientId)
    .setAudience(audience)
    .setIssuedAt()
    .setExpirationTime(Math.floor(Date.now() / 1000) + ttlSeconds)
    .setJti(makeNonce())
    .sign(key);
}

/** Verify a JWT that was signed by this tool for a specific platform. */
export async function verifyToolJwt(
  platformId: string,
  token: string,
  audience?: string
): Promise<JWTPayload> {
  const platform = await prisma.ltiPlatform.findUnique({ where: { id: platformId } });
  if (!platform) throw new Error('Platform not found');
  const key = await importSPKI(platform.toolPublicKey, 'RS256');
  const { payload } = await jwtVerify(token, key, {
    issuer: platform.clientId,
    audience: audience ?? platform.issuer,
  });
  return payload;
}

/**
 * Exchange a tool-signed JWT for a platform access token (RFC 7523).
 * Used before each AGS / NRPS call.
 */
export async function getPlatformAccessToken(
  platformId: string,
  scopes: string[]
): Promise<string> {
  const platform = await prisma.ltiPlatform.findUnique({ where: { id: platformId } });
  if (!platform) throw new Error('Platform not found');

  const clientAssertion = await signToolJwt(
    platformId,
    {},
    platform.tokenEndpoint
  );

  const body = new URLSearchParams({
    grant_type: 'client_credentials',
    client_assertion_type: 'urn:ietf:params:oauth:client-assertion-type:jwt-bearer',
    client_assertion: clientAssertion,
    scope: scopes.join(' '),
  });

  const res = await fetch(platform.tokenEndpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Token exchange failed: ${res.status} ${text}`);
  }
  const json = await res.json() as { access_token: string };
  return json.access_token;
}

// ─────────── AGS — Assignment & Grades Service ───────────
export const AGS_SCOPES = {
  LINEITEM: 'https://purl.imsglobal.org/spec/lti-ags/scope/lineitem',
  LINEITEM_RO: 'https://purl.imsglobal.org/spec/lti-ags/scope/lineitem.readonly',
  RESULT_RO: 'https://purl.imsglobal.org/spec/lti-ags/scope/result.readonly',
  SCORE: 'https://purl.imsglobal.org/spec/lti-ags/scope/score',
};

/** Post a score back to the platform's gradebook. */
export async function postScore(
  platformId: string,
  lineItemUrl: string,
  ltiUserSub: string,
  scoreGiven: number,
  scoreMaximum: number
): Promise<void> {
  const token = await getPlatformAccessToken(platformId, [AGS_SCOPES.SCORE]);
  const scoresUrl = lineItemUrl.endsWith('/scores') ? lineItemUrl : `${lineItemUrl}/scores`;
  const res = await fetch(scoresUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/vnd.ims.lis.v1.score+json',
      'Authorization': `Bearer ${token}`,
    },
    body: JSON.stringify({
      userId: ltiUserSub,
      scoreGiven,
      scoreMaximum,
      activityProgress: 'Completed',
      gradingProgress: 'FullyGraded',
      timestamp: new Date().toISOString(),
    }),
  });
  if (!res.ok) {
    throw new Error(`AGS score post failed: ${res.status} ${await res.text()}`);
  }
}

// ─────────── NRPS — Names & Roles Provisioning ───────────
export const NRPS_SCOPE =
  'https://purl.imsglobal.org/spec/lti-nrps/scope/contextmembership.readonly';

export interface NrpsMember {
  user_id: string;      // platform sub
  email?: string;
  name?: string;
  given_name?: string;
  family_name?: string;
  roles: string[];
  status?: 'Active' | 'Inactive' | 'Deleted';
}

/** Fetch the full class roster from the platform. */
export async function fetchRoster(
  platformId: string,
  membershipsUrl: string
): Promise<NrpsMember[]> {
  const token = await getPlatformAccessToken(platformId, [NRPS_SCOPE]);
  const all: NrpsMember[] = [];
  let next: string | null = membershipsUrl;
  while (next) {
    const res: Response = await fetch(next, {
      headers: {
        'Accept': 'application/vnd.ims.lti-nrps.v2.membershipcontainer+json',
        'Authorization': `Bearer ${token}`,
      },
    });
    if (!res.ok) throw new Error(`NRPS failed: ${res.status}`);
    const json = await res.json() as { members: NrpsMember[] };
    all.push(...(json.members || []));

    // Pagination (RFC 5988 Link header)
    const link = res.headers.get('link') || '';
    const m = link.match(/<([^>]+)>;\s*rel="next"/);
    next = m ? m[1] : null;
  }
  return all;
}

// ─────────── JWKS (tool's public key for platform to verify our JWTs) ───────────
export async function publicKeyToJwk(publicKeyPem: string, kid: string) {
  const key = await importSPKI(publicKeyPem, 'RS256', { extractable: true });
  const jwk = await exportJWK(key);
  return { ...jwk, alg: 'RS256', use: 'sig', kid };
}
