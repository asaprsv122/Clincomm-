import { describe, expect, test } from '@jest/globals';
import { responseEnvelope } from '../dist/middleware/responseEnvelope.js';

function runEnvelope({ path, method = 'GET', statusCode = 200, body, contentDisposition = false }) {
  const req = { path, method };
  const res = {
    statusCode,
    headers: {},
    payload: undefined,
    setHeader(name, value) {
      this.headers[name.toLowerCase()] = value;
    },
    getHeader(name) {
      if (contentDisposition && name.toLowerCase() === 'content-disposition') return 'attachment';
      return this.headers[name.toLowerCase()];
    },
    json(payload) {
      this.payload = payload;
      return this;
    },
  };

  responseEnvelope(req, res, () => {});
  res.json(body);
  return res;
}

describe('responseEnvelope', () => {
  test('wraps successful /api responses', () => {
    const res = runEnvelope({ path: '/api/sessions', body: { sessions: [] } });
    expect(res.headers['x-clincomm-response-envelope']).toBe('v2');
    expect(res.payload).toEqual({
      success: true,
      data: { sessions: [] },
      error: null,
    });
  });

  test('wraps error /api responses', () => {
    const res = runEnvelope({
      path: '/api/sessions',
      statusCode: 401,
      body: { error: { code: 'no_token', message: 'Missing bearer token' } },
    });
    expect(res.payload).toEqual({
      success: false,
      data: null,
      error: { code: 'no_token', message: 'Missing bearer token' },
    });
  });

  test('does not wrap provider proxy responses', () => {
    const body = { content: [{ type: 'text', text: 'ok' }] };
    const res = runEnvelope({ path: '/api/proxy/llm', body });
    expect(res.headers['x-clincomm-response-envelope']).toBeUndefined();
    expect(res.payload).toBe(body);
  });

  test('does not wrap OpenAPI docs responses', () => {
    const body = { openapi: '3.0.3' };
    const res = runEnvelope({ path: '/api/docs/openapi.json', body });
    expect(res.headers['x-clincomm-response-envelope']).toBeUndefined();
    expect(res.payload).toBe(body);
  });

  test('does not wrap downloads', () => {
    const body = { exported: true };
    const res = runEnvelope({ path: '/api/exports/cohorts/123/xlsx', body, contentDisposition: true });
    expect(res.headers['x-clincomm-response-envelope']).toBeUndefined();
    expect(res.payload).toBe(body);
  });
});
