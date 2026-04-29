import { logger } from './logger.js';

type RetryOptions = {
  attempts?: number;
  baseDelayMs?: number;
  context: string;
};

/**
 * Retry a fire-and-forget async write with exponential backoff. Use for background
 * bookkeeping where the user response has already been sent and we don't want a
 * transient DB blip to silently drop a cost-tracking or audit record.
 *
 * On final failure we log at error level so an ops alert can be wired to the log stream.
 */
export async function retryBackground<T>(
  fn: () => Promise<T>,
  { attempts = 3, baseDelayMs = 200, context }: RetryOptions,
): Promise<T | null> {
  let lastErr: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (i < attempts - 1) {
        const delay = baseDelayMs * Math.pow(2, i);
        await new Promise((r) => setTimeout(r, delay));
      }
    }
  }
  logger.error(
    { context, err: lastErr instanceof Error ? lastErr.stack : String(lastErr), attempts },
    '[retry] background task failed after all attempts — investigate (data may be lost)',
  );
  return null;
}
