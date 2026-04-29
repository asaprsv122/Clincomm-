import type { Request } from 'express';
import { prisma } from '../lib/prisma.js';
import { retryBackground } from '../lib/retry.js';

/**
 * Fire-and-forget audit log. Never throws. Safe to call from route handlers
 * after any sensitive read/write — e.g. accessing another user's records,
 * exporting a cohort, or editing another user's assignment.
 *
 * Retries on transient DB failures before giving up — a silently-dropped audit
 * record is a compliance gap. Final failure logs at error for ops alerting.
 */
export async function audit(
  req: Request,
  action: string,
  target?: { type?: string; id?: string; metadata?: Record<string, unknown> }
): Promise<void> {
  await retryBackground(
    () => prisma.auditLog.create({
      data: {
        actorId: req.auth?.sub,
        institutionId: req.auth?.institutionId,
        action,
        targetType: target?.type,
        targetId: target?.id,
        metadata: {
          ...target?.metadata,
          ip: req.ip,
          userAgent: req.headers['user-agent'],
        } as any,
      },
    }),
    { context: `audit:${action}`, attempts: 3 },
  );
}
