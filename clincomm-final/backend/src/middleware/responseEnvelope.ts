import type { NextFunction, Request, Response } from 'express';

type ApiEnvelope =
  | { success: true; data: unknown; error: null }
  | { success: false; data: null; error: Record<string, unknown> };

function defaultErrorMessage(statusCode: number): string {
  return ({
    400: 'Bad request',
    401: 'Unauthorized',
    403: 'Forbidden',
    404: 'Not found',
    409: 'Conflict',
    429: 'Too many requests',
    500: 'Internal server error',
    503: 'Service unavailable',
  } as Record<number, string>)[statusCode] || 'Error';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isEnvelope(value: unknown): value is ApiEnvelope {
  return isRecord(value)
    && typeof value.success === 'boolean'
    && 'data' in value
    && 'error' in value;
}

function shouldEnvelope(req: Request, res: Response): boolean {
  if (!req.path.startsWith('/api/')) return false;
  if (req.method === 'HEAD') return false;
  if (req.path.startsWith('/api/docs')) return false;
  if (req.path.startsWith('/api/proxy/')) return false;
  if (req.path.startsWith('/api/exports/')) return false;
  if (res.getHeader('Content-Disposition')) return false;
  return true;
}

function normalizeError(body: unknown, statusCode: number): Record<string, unknown> {
  if (isRecord(body) && isRecord(body.error)) return body.error;
  if (isRecord(body) && typeof body.message === 'string') {
    return { message: body.message };
  }
  if (typeof body === 'string') return { message: body };
  return { message: defaultErrorMessage(statusCode) };
}

function wrapBody(body: unknown, statusCode: number): ApiEnvelope {
  if (isEnvelope(body)) return body;
  if (statusCode >= 400) {
    return { success: false, data: null, error: normalizeError(body, statusCode) };
  }
  return { success: true, data: body ?? null, error: null };
}

export function responseEnvelope(req: Request, res: Response, next: NextFunction): void {
  const originalJson = res.json.bind(res);

  res.json = ((body: unknown) => {
    if (!shouldEnvelope(req, res)) return originalJson(body);
    res.setHeader('X-ClinComm-Response-Envelope', 'v2');
    return originalJson(wrapBody(body, res.statusCode));
  }) as Response['json'];

  next();
}
