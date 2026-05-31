import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { rateLimit } from '../middleware/rateLimit.js';
import { REFRESH_COOKIE, clearAuthCookies } from '../lib/authSessions.js';
import { asyncRoute } from '../lib/http.js';
import {
  getCurrentUser,
  loginWithPassword,
  refreshAccessToken,
  revokeCurrentSession,
  updateCurrentUserProfile,
} from '../services/authService.js';

export const authRouter = Router();

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
  institutionShortCode: z.string().optional(),
});

const refreshSchema = z.object({ refreshToken: z.string().optional() }).optional();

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

authRouter.post('/login', loginLimiter, asyncRoute(async (req, res) => {
  const body = loginSchema.parse(req.body);
  res.json(await loginWithPassword(body, req, res));
}));

authRouter.post('/refresh', refreshLimiter, asyncRoute(async (req, res) => {
  const parsed = refreshSchema.parse(req.body);
  const refreshToken = parsed?.refreshToken || req.cookies?.[REFRESH_COOKIE];
  res.json(await refreshAccessToken(refreshToken, req, res));
}));

authRouter.get('/me', requireAuth, asyncRoute(async (req, res) => {
  res.json(await getCurrentUser(req.auth!.sub));
}));

authRouter.patch('/me', requireAuth, asyncRoute(async (req, res) => {
  const body = profileSchema.parse(req.body || {});
  res.json({ user: await updateCurrentUserProfile(req.auth!, body, req) });
}));

authRouter.post('/logout', requireAuth, asyncRoute(async (req, res) => {
  await revokeCurrentSession(req.auth!, req);
  clearAuthCookies(res);
  res.json({ ok: true });
}));
