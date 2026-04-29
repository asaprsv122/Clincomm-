import type { Request, Response, NextFunction } from 'express';
import { verifyToken, type AuthClaims } from '../lib/jwt.js';
import { ACCESS_COOKIE } from '../lib/authSessions.js';
import { logger } from '../lib/logger.js';

// Extend Express Request with our auth context
declare global {
  namespace Express {
    interface Request {
      auth?: AuthClaims;
    }
  }
}

export class HttpError extends Error {
  constructor(public status: number, message: string = '', public code?: string) {
    super(message || defaultMessageFor(status));
  }
}

function defaultMessageFor(status: number): string {
  return ({
    400: 'Bad request',
    401: 'Unauthorized',
    403: 'Forbidden',
    404: 'Not found',
    409: 'Conflict',
    429: 'Too many requests',
    500: 'Internal server error',
  } as Record<number, string>)[status] || 'Error';
}

/** Attach req.auth if a valid bearer token is present; fail if missing or invalid. */
export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  try {
    const header = req.headers.authorization;
    const bearer = header?.startsWith('Bearer ') ? header.slice('Bearer '.length) : null;
    const cookieToken = (req as any).cookies?.[ACCESS_COOKIE];
    const token = bearer || cookieToken;
    if (!token) {
      throw new HttpError(401, 'Missing bearer token', 'no_token');
    }
    const claims = await verifyToken(token);
    if (claims.type !== 'access') {
      throw new HttpError(401, 'Invalid token type', 'bad_token_type');
    }
    req.auth = claims;
    next();
  } catch (err) {
    if (err instanceof HttpError) return next(err);
    next(new HttpError(401, 'Invalid or expired token', 'bad_token'));
  }
}

/** Require the authenticated user to have at least one of the given roles. */
export function requireRole(...roles: Array<AuthClaims['role']>) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.auth) return next(new HttpError(401, 'Not authenticated'));
    if (!roles.includes(req.auth.role)) {
      return next(new HttpError(403, `Requires role: ${roles.join(' or ')}`, 'forbidden'));
    }
    next();
  };
}

/** Error handler — must be registered LAST on the app. */
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction): void {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: { message: err.message, code: err.code } });
    return;
  }
  // Zod validation errors — formatted by route handler normally, but fallback here
  if (typeof err === 'object' && err !== null && 'issues' in err) {
    res.status(400).json({ error: { message: 'Validation failed', issues: (err as any).issues } });
    return;
  }
  logger.error({ err: err instanceof Error ? err.stack : err }, '[unhandled]');
  res.status(500).json({ error: { message: 'Internal server error' } });
}
