import type { Request, Response } from 'express';
import { createHash, randomUUID } from 'node:crypto';
import { env } from './env.js';
import { prisma } from './prisma.js';
import { signAccessToken, signRefreshToken } from './jwt.js';

export const ACCESS_COOKIE = 'clincomm_access';
export const REFRESH_COOKIE = 'clincomm_refresh';

type TokenUser = {
  id: string;
  institutionId: string;
  role: 'STUDENT' | 'EDUCATOR' | 'ADMIN';
  displayName: string;
};

function ttlToMs(ttl: string, fallbackMs: number): number {
  const m = ttl.trim().match(/^(\d+)\s*(ms|s|m|h|d)?$/i);
  if (!m) return fallbackMs;
  const n = Number(m[1]);
  const unit = (m[2] || 's').toLowerCase();
  const multipliers: Record<string, number> = {
    ms: 1,
    s: 1000,
    m: 60_000,
    h: 3_600_000,
    d: 86_400_000,
  };
  return n * (multipliers[unit] ?? 1000);
}

export function refreshTokenHash(token: string): string {
  return createHash('sha256').update(token).digest('base64url');
}

export function refreshExpiresAt(): Date {
  return new Date(Date.now() + ttlToMs(env.JWT_REFRESH_TTL, 30 * 86_400_000));
}

function cookieBaseOptions() {
  return {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: env.NODE_ENV === 'production' ? 'none' as const : 'lax' as const,
    path: '/',
  };
}

export function setAuthCookies(res: Response, accessToken: string, refreshToken: string) {
  res.cookie(ACCESS_COOKIE, accessToken, {
    ...cookieBaseOptions(),
    maxAge: ttlToMs(env.JWT_ACCESS_TTL, 15 * 60_000),
  });
  res.cookie(REFRESH_COOKIE, refreshToken, {
    ...cookieBaseOptions(),
    maxAge: ttlToMs(env.JWT_REFRESH_TTL, 30 * 86_400_000),
  });
}

export function clearAuthCookies(res: Response) {
  res.clearCookie(ACCESS_COOKIE, cookieBaseOptions());
  res.clearCookie(REFRESH_COOKIE, cookieBaseOptions());
}

function requestIp(req?: Request): string | undefined {
  if (!req) return undefined;
  const fwd = req.headers['x-forwarded-for'];
  const raw = Array.isArray(fwd) ? fwd[0] : (typeof fwd === 'string' ? fwd.split(',')[0] : req.ip);
  return raw?.trim();
}

function requestUserAgent(req?: Request): string | undefined {
  const ua = req?.headers['user-agent'];
  return Array.isArray(ua) ? ua.join(' ') : ua;
}

function claimsFor(user: TokenUser, sid: string) {
  return {
    sub: user.id,
    institutionId: user.institutionId,
    role: user.role,
    displayName: user.displayName,
    sid,
  };
}

export async function createAuthSessionTokens(user: TokenUser, req?: Request, res?: Response) {
  const sid = randomUUID();
  const claims = claimsFor(user, sid);
  const [accessToken, refreshToken] = await Promise.all([
    signAccessToken(claims),
    signRefreshToken(claims),
  ]);

  await prisma.authSession.create({
    data: {
      id: sid,
      userId: user.id,
      refreshTokenHash: refreshTokenHash(refreshToken),
      userAgent: requestUserAgent(req),
      ipAddress: requestIp(req),
      expiresAt: refreshExpiresAt(),
    },
  });

  if (res) setAuthCookies(res, accessToken, refreshToken);
  return { accessToken, refreshToken, sid };
}

export async function rotateAuthSessionTokens(user: TokenUser, sid: string, req?: Request, res?: Response) {
  const claims = claimsFor(user, sid);
  const [accessToken, refreshToken] = await Promise.all([
    signAccessToken(claims),
    signRefreshToken(claims),
  ]);

  await prisma.authSession.update({
    where: { id: sid },
    data: {
      refreshTokenHash: refreshTokenHash(refreshToken),
      rotatedAt: new Date(),
      userAgent: requestUserAgent(req),
      ipAddress: requestIp(req),
      expiresAt: refreshExpiresAt(),
    },
  });

  if (res) setAuthCookies(res, accessToken, refreshToken);
  return { accessToken, refreshToken, sid };
}
