import { Router } from 'express';
import argon2 from 'argon2';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { verifyToken } from '../lib/jwt.js';
import { HttpError, requireAuth } from '../middleware/auth.js';
import { audit } from '../middleware/audit.js';
import { rateLimit } from '../middleware/rateLimit.js';
import {
  REFRESH_COOKIE,
  clearAuthCookies,
  createAuthSessionTokens,
  refreshTokenHash,
  rotateAuthSessionTokens,
} from '../lib/authSessions.js';
import { env } from '../lib/env.js';

export const authRouter = Router();

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
  institutionShortCode: z.string().optional(),  // optional for single-tenant dev
});

const profileSchema = z.object({
  displayName: z.string().trim().min(1).max(120),
  email: z.string().trim().email().max(320),
  phoneNumber: z.preprocess(
    (value) => typeof value === 'string' ? value.trim() || null : value,
    z.string().max(40).nullable().optional(),
  ),
});

function authIpKey(req: any): string {
  const fwd = req.headers['x-forwarded-for'];
  const ip = Array.isArray(fwd) ? fwd[0] : (typeof fwd === 'string' ? fwd.split(',')[0].trim() : req.ip);
  const email = typeof req.body?.email === 'string' ? req.body.email.toLowerCase() : 'unknown';
  return `auth:${ip || 'unknown'}:${email}`;
}

const loginLimiter = rateLimit({ max: 8, windowMs: 60_000, keyGenerator: authIpKey });
const refreshLimiter = rateLimit({ max: 30, windowMs: 60_000 });

authRouter.post('/login', loginLimiter, async (req, res, next) => {
  try {
    const body = loginSchema.parse(req.body);

    // Resolve institution. If not given, and only one exists, use it (dev convenience).
    let institutionId: string;
    if (body.institutionShortCode) {
      const inst = await prisma.institution.findUnique({
        where: { shortCode: body.institutionShortCode },
      });
      if (!inst) throw new HttpError(400, 'Unknown institution');
      institutionId = inst.id;
    } else {
      if (env.NODE_ENV === 'production') {
        throw new HttpError(400, 'institutionShortCode required');
      }
      const all = await prisma.institution.findMany({ take: 2 });
      if (all.length !== 1) throw new HttpError(400, 'institutionShortCode required');
      institutionId = all[0].id;
    }

    const user = await prisma.user.findUnique({
      where: { institutionId_email: { institutionId, email: body.email.toLowerCase() } },
    });
    if (!user || !user.passwordHash) throw new HttpError(401, 'Invalid credentials');
    if (!user.isActive) throw new HttpError(403, 'Account disabled');

    const ok = await argon2.verify(user.passwordHash, body.password);
    if (!ok) throw new HttpError(401, 'Invalid credentials');

    const { accessToken } = await createAuthSessionTokens(user, req, res);

    await audit(req, 'auth.login', { type: 'user', id: user.id });

    res.json({
      accessToken,
      user: {
        id: user.id,
        email: user.email,
        displayName: user.displayName,
        phoneNumber: user.phoneNumber,
        role: user.role,
        institutionId: user.institutionId,
        studentNumber: user.studentNumber,
      },
    });
  } catch (err) { next(err); }
});

const refreshSchema = z.object({ refreshToken: z.string().optional() }).optional();
authRouter.post('/refresh', refreshLimiter, async (req, res, next) => {
  try {
    const parsed = refreshSchema.parse(req.body);
    const refreshToken = parsed?.refreshToken || req.cookies?.[REFRESH_COOKIE];
    if (!refreshToken) throw new HttpError(401, 'Missing refresh token');

    const claims = await verifyToken(refreshToken);
    if (claims.type !== 'refresh') throw new HttpError(401, 'Not a refresh token');
    if (!claims.sid) throw new HttpError(401, 'Refresh token is missing a session id');

    const presentedHash = refreshTokenHash(refreshToken);

    // Atomically claim the session for rotation. By matching on both the session id AND
    // the presented refresh-token hash in a single updateMany, we serialize concurrent
    // refreshes: the loser's updateMany matches 0 rows (because the winner has already
    // rotated the hash), and we can detect that without racing a separate read.
    // Why: previously we did findUnique → compare → update, which let two concurrent
    // refreshes both pass the compare and both issue fresh tokens.
    const nowClaim = new Date();
    const claimed = await prisma.authSession.updateMany({
      where: {
        id: claims.sid,
        userId: claims.sub,
        refreshTokenHash: presentedHash,
        revokedAt: null,
        expiresAt: { gt: nowClaim },
      },
      data: { rotatedAt: nowClaim },
    });

    if (claimed.count === 0) {
      // Could be: session missing, user mismatch, revoked/expired, OR hash mismatch
      // (reuse). Read the current row to distinguish; if the session row still exists
      // but the hash differs, it's reuse — revoke to invalidate any outstanding
      // sibling refresh token the attacker may also hold.
      const current = await prisma.authSession.findUnique({ where: { id: claims.sid } });
      if (current && current.userId === claims.sub && !current.revokedAt && current.refreshTokenHash !== presentedHash) {
        const rotatedRecently = current.rotatedAt && (Date.now() - current.rotatedAt.getTime()) < 30_000;
        if (rotatedRecently && current.expiresAt > nowClaim) {
          const user = await prisma.user.findUnique({ where: { id: claims.sub } });
          if (!user || !user.isActive) throw new HttpError(401, 'User not found or inactive');
          const { accessToken } = await rotateAuthSessionTokens(user, current.id, req, res);
          res.json({ accessToken });
          return;
        }
        await prisma.authSession.update({
          where: { id: current.id },
          data: { revokedAt: new Date() },
        }).catch(() => {});
        throw new HttpError(401, 'Refresh token reuse detected');
      }
      throw new HttpError(401, 'Refresh session is invalid or expired');
    }

    const user = await prisma.user.findUnique({ where: { id: claims.sub } });
    if (!user || !user.isActive) throw new HttpError(401, 'User not found or inactive');

    const { accessToken } = await rotateAuthSessionTokens(user, claims.sid, req, res);
    res.json({ accessToken });
  } catch (err) {
    if (err instanceof HttpError) return next(err);
    next(new HttpError(401, 'Invalid refresh token'));
  }
});

authRouter.get('/me', requireAuth, async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.auth!.sub },
      include: {
        institution: { select: { id: true, name: true, shortCode: true, department: true } },
      },
    });
    if (!user) throw new HttpError(404, 'User not found');
    res.json({
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      phoneNumber: user.phoneNumber,
      role: user.role,
      studentNumber: user.studentNumber,
      institution: user.institution,
    });
  } catch (err) { next(err); }
});

authRouter.patch('/me', requireAuth, async (req, res, next) => {
  try {
    const body = profileSchema.parse(req.body || {});
    const current = await prisma.user.findFirst({
      where: { id: req.auth!.sub, institutionId: req.auth!.institutionId },
      include: {
        institution: { select: { id: true, name: true, shortCode: true, department: true } },
      },
    });
    if (!current) throw new HttpError(404, 'User not found');
    if (!current.isActive) throw new HttpError(403, 'Account disabled');

    const email = body.email.toLowerCase();
    if (email !== current.email) {
      const existing = await prisma.user.findUnique({
        where: { institutionId_email: { institutionId: current.institutionId, email } },
        select: { id: true },
      });
      if (existing && existing.id !== current.id) {
        throw new HttpError(409, 'Email is already used by another account in this institution', 'email_conflict');
      }
    }

    const changedFields = ['displayName', 'email', 'phoneNumber'].filter((field) => {
      const next = field === 'email' ? email : (body as any)[field] ?? null;
      const prev = (current as any)[field] ?? null;
      return next !== prev;
    });

    const user = await prisma.user.update({
      where: { id: current.id },
      data: {
        displayName: body.displayName,
        email,
        phoneNumber: body.phoneNumber ?? null,
      },
      include: {
        institution: { select: { id: true, name: true, shortCode: true, department: true } },
      },
    });

    if (changedFields.length) {
      await audit(req, 'auth.profile.update', {
        type: 'user',
        id: user.id,
        metadata: { changedFields },
      });
    }

    res.json({
      user: {
        id: user.id,
        email: user.email,
        displayName: user.displayName,
        phoneNumber: user.phoneNumber,
        role: user.role,
        studentNumber: user.studentNumber,
        institution: user.institution,
      },
    });
  } catch (err) { next(err); }
});

authRouter.post('/logout', requireAuth, async (req, res) => {
  if (req.auth!.sid) {
    await prisma.authSession.updateMany({
      where: { id: req.auth!.sid, userId: req.auth!.sub },
      data: { revokedAt: new Date() },
    });
  }
  await audit(req, 'auth.logout', { type: 'user', id: req.auth!.sub });
  clearAuthCookies(res);
  res.json({ ok: true });
});
