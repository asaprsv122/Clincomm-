import type { Request, Response } from 'express';
import argon2 from 'argon2';
import { prisma } from '../lib/prisma.js';
import { verifyToken, type AuthClaims } from '../lib/jwt.js';
import {
  createAuthSessionTokens,
  refreshTokenHash,
  rotateAuthSessionTokens,
} from '../lib/authSessions.js';
import { env } from '../lib/env.js';
import { HttpError } from '../lib/http.js';
import { audit } from '../middleware/audit.js';

export type LoginInput = {
  email: string;
  password: string;
  institutionShortCode?: string;
};

export type ProfileInput = {
  displayName: string;
  email: string;
  phoneNumber?: string | null;
};

async function resolveLoginInstitutionId(institutionShortCode?: string): Promise<string> {
  if (institutionShortCode) {
    const inst = await prisma.institution.findUnique({
      where: { shortCode: institutionShortCode },
    });
    if (!inst) throw new HttpError(400, 'Unknown institution');
    return inst.id;
  }

  if (env.NODE_ENV === 'production') {
    throw new HttpError(400, 'institutionShortCode required');
  }
  const all = await prisma.institution.findMany({ take: 2 });
  if (all.length !== 1) throw new HttpError(400, 'institutionShortCode required');
  return all[0].id;
}

function publicLoginUser(user: {
  id: string;
  email: string;
  displayName: string;
  phoneNumber: string | null;
  role: AuthClaims['role'];
  institutionId: string;
  studentNumber: string | null;
}) {
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    phoneNumber: user.phoneNumber,
    role: user.role,
    institutionId: user.institutionId,
    studentNumber: user.studentNumber,
  };
}

function publicProfileUser(user: {
  id: string;
  email: string;
  displayName: string;
  phoneNumber: string | null;
  role: AuthClaims['role'];
  studentNumber: string | null;
  institution: unknown;
}) {
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    phoneNumber: user.phoneNumber,
    role: user.role,
    studentNumber: user.studentNumber,
    institution: user.institution,
  };
}

export async function loginWithPassword(input: LoginInput, req: Request, res: Response) {
  const institutionId = await resolveLoginInstitutionId(input.institutionShortCode);
  const user = await prisma.user.findUnique({
    where: { institutionId_email: { institutionId, email: input.email.toLowerCase() } },
  });
  if (!user || !user.passwordHash) throw new HttpError(401, 'Invalid credentials');
  if (!user.isActive) throw new HttpError(403, 'Account disabled');

  const ok = await argon2.verify(user.passwordHash, input.password);
  if (!ok) throw new HttpError(401, 'Invalid credentials');

  const { accessToken } = await createAuthSessionTokens(user, req, res);
  await audit(req, 'auth.login', { type: 'user', id: user.id });

  return {
    accessToken,
    user: publicLoginUser(user),
  };
}

export async function refreshAccessToken(refreshToken: string | undefined, req: Request, res: Response) {
  try {
    if (!refreshToken) throw new HttpError(401, 'Missing refresh token');

    const claims = await verifyToken(refreshToken);
    if (claims.type !== 'refresh') throw new HttpError(401, 'Not a refresh token');
    if (!claims.sid) throw new HttpError(401, 'Refresh token is missing a session id');

    const presentedHash = refreshTokenHash(refreshToken);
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
      const current = await prisma.authSession.findUnique({ where: { id: claims.sid } });
      if (current && current.userId === claims.sub && !current.revokedAt && current.refreshTokenHash !== presentedHash) {
        const rotatedRecently = current.rotatedAt && (Date.now() - current.rotatedAt.getTime()) < 30_000;
        if (rotatedRecently && current.expiresAt > nowClaim) {
          const user = await prisma.user.findUnique({ where: { id: claims.sub } });
          if (!user || !user.isActive) throw new HttpError(401, 'User not found or inactive');
          const { accessToken } = await rotateAuthSessionTokens(user, current.id, req, res);
          return { accessToken };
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
    return { accessToken };
  } catch (err) {
    if (err instanceof HttpError) throw err;
    throw new HttpError(401, 'Invalid refresh token');
  }
}

export async function getCurrentUser(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      institution: { select: { id: true, name: true, shortCode: true, department: true } },
    },
  });
  if (!user) throw new HttpError(404, 'User not found');
  return publicProfileUser(user);
}

export async function updateCurrentUserProfile(auth: AuthClaims, input: ProfileInput, req: Request) {
  const current = await prisma.user.findFirst({
    where: { id: auth.sub, institutionId: auth.institutionId },
    include: {
      institution: { select: { id: true, name: true, shortCode: true, department: true } },
    },
  });
  if (!current) throw new HttpError(404, 'User not found');
  if (!current.isActive) throw new HttpError(403, 'Account disabled');

  const email = input.email.toLowerCase();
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
    const next = field === 'email' ? email : (input as any)[field] ?? null;
    const prev = (current as any)[field] ?? null;
    return next !== prev;
  });

  const user = await prisma.user.update({
    where: { id: current.id },
    data: {
      displayName: input.displayName,
      email,
      phoneNumber: input.phoneNumber ?? null,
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

  return publicProfileUser(user);
}

export async function revokeCurrentSession(auth: AuthClaims, req: Request) {
  if (auth.sid) {
    await prisma.authSession.updateMany({
      where: { id: auth.sid, userId: auth.sub },
      data: { revokedAt: new Date() },
    });
  }
  await audit(req, 'auth.logout', { type: 'user', id: auth.sub });
}
