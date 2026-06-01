import * as Sentry from '@sentry/node';
import { env } from './env.js';

let initialized = false;

export function initSentry(): void {
  if (!env.SENTRY_DSN || initialized) return;
  Sentry.init({
    dsn: env.SENTRY_DSN,
    environment: env.SENTRY_ENVIRONMENT || env.NODE_ENV,
    release: env.SENTRY_RELEASE,
    tracesSampleRate: env.SENTRY_TRACES_SAMPLE_RATE,
  });
  initialized = true;
}

export function captureException(err: unknown, extra?: Record<string, unknown>): void {
  if (!initialized) return;
  Sentry.captureException(err, extra ? { extra } : undefined);
}
