import { describe, it, expect, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../../server/src/app.js';

const clientUrl = 'http://localhost:5173';
function api(options = {}) {
  return request(createApp({ clientUrl, logger: vi.fn(), isReady: () => false, ...options }));
}

describe('SUMITR API v1', () => {
  it('serves health independently of readiness with a unique server-issued request ID', async () => {
    const app = api();
    const first = await app.get('/api/v1/health').set('X-Request-Id', 'untrusted').expect(200);
    expect(first.body).toEqual({
      success: true,
      message: 'Service is running',
      data: {
        status: 'ok',
        service: 'sumitr-api',
        timestamp: expect.any(String),
        requestId: first.headers['x-request-id'],
      },
    });
    expect(new Date(first.body.data.timestamp).toISOString()).toBe(first.body.data.timestamp);
    expect(first.headers['x-request-id']).not.toBe('untrusted');
    expect(first.headers['cache-control']).toBe('no-store');
    expect(first.headers['x-content-type-options']).toBe('nosniff');
    expect(first.headers['x-powered-by']).toBeUndefined();
    const second = await app.get('/api/v1/health');
    expect(second.headers['x-request-id']).not.toBe(first.headers['x-request-id']);
  });

  it('checks current connection state on every probe, including after a disconnect', async () => {
    const isReady = vi
      .fn()
      .mockReturnValueOnce(false)
      .mockReturnValueOnce(true)
      .mockReturnValueOnce(false);
    const app = api({ isReady });
    const unavailable = await app.get('/api/v1/ready').expect(503);
    expect(unavailable.body).toEqual({
      success: false,
      code: 'NOT_READY',
      requestId: unavailable.headers['x-request-id'],
      message: 'Database is not ready',
      data: { ready: false, database: 'disconnected' },
    });
    const connected = await app.get('/api/v1/ready').expect(200);
    expect(connected.body.data).toEqual({ ready: true, database: 'connected' });
    await app.get('/api/v1/ready').expect(503);
  });

  it.each([
    ['/api/v1/unknown', 404, 'NOT_FOUND'],
    ['/api/v1/ready', 500, 'INTERNAL_ERROR'],
  ])('returns a safe error envelope for %s', async (path, status, code) => {
    const logger = vi.fn();
    const response = await api({
      logger,
      isReady: () => {
        throw new Error('sensitive-detail');
      },
    })
      .get(path)
      .expect(status);
    expect(response.body).toEqual({
      success: false,
      message: expect.any(String),
      code,
      requestId: response.headers['x-request-id'],
    });
    expect(JSON.stringify([response.body, logger.mock.calls])).not.toContain('sensitive-detail');
  });

  it('does not log request headers, raw URLs, query strings or bodies', async () => {
    const logger = vi.fn();
    const response = await api({ logger })
      .post('/api/v1/sensitive-detail?otp=sensitive-detail')
      .set('Authorization', 'sensitive-detail')
      .set('Cookie', 'sensitive-detail')
      .send({ password: 'sensitive-detail' })
      .expect(404);
    expect(logger).toHaveBeenCalledWith(
      'http.request',
      expect.objectContaining({
        route: 'unmatched',
        status: 404,
        method: 'POST',
        requestId: response.body.requestId,
      }),
    );
    expect(JSON.stringify(logger.mock.calls)).not.toContain('sensitive-detail');
  });

  it('limits JSON and maps parser errors without echoing body content', async () => {
    const app = api();
    const invalid = await app.post('/api/v1').type('json').send('{sensitive-detail').expect(400);
    expect(invalid.body.code).toBe('INVALID_JSON');
    expect(invalid.text).not.toContain('sensitive-detail');
    const large = await app
      .post('/api/v1')
      .send({ text: 'x'.repeat(33000) })
      .expect(413);
    expect(large.body.code).toBe('PAYLOAD_TOO_LARGE');
  });

  it('allows the configured browser origin and rejects others', async () => {
    const app = api();
    await app
      .options('/api/v1/health')
      .set('Origin', clientUrl)
      .expect('Access-Control-Allow-Origin', clientUrl)
      .expect(204);
    const denied = await app
      .get('/api/v1/health')
      .set('Origin', 'https://example.invalid')
      .expect(403);
    expect(denied.headers['access-control-allow-origin']).toBeUndefined();
    expect(denied.body.code).toBe('ORIGIN_FORBIDDEN');
  });

  it('returns the standard error on rate limit', async () => {
    const app = api({ requestLimit: 1 });
    await app.get('/api/v1/health').expect(200);
    const result = await app.get('/api/v1/health').expect(429);
    expect(result.body).toMatchObject({
      code: 'RATE_LIMITED',
      success: false,
      requestId: result.headers['x-request-id'],
    });
  });
});
