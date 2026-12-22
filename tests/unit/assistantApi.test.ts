import type { VercelRequest, VercelResponse } from '@vercel/node';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

interface MockResponseState {
  statusCode: number;
  body: unknown;
  headers: Record<string, string>;
}

function createMockRes(): {
  res: VercelResponse;
  state: MockResponseState;
} {
  const state: MockResponseState = {
    statusCode: 200,
    body: null,
    headers: {},
  };

  const res = {
    setHeader(name: string, value: string) {
      state.headers[name.toLowerCase()] = value;
      return this;
    },
    status(code: number) {
      state.statusCode = code;
      return this;
    },
    json(payload: unknown) {
      state.body = payload;
      return this;
    },
  } as unknown as VercelResponse;

  return { res, state };
}

function createMockReq(
  overrides: Partial<{
    method: string;
    body: unknown;
    headers: Record<string, string | string[] | undefined>;
    socket: { remoteAddress?: string };
  }> = {}
): VercelRequest {
  return {
    method: 'POST',
    body: { message: 'compress to 100kb', files: [] },
    headers: {},
    socket: { remoteAddress: '10.0.0.2' },
    ...overrides,
  } as unknown as VercelRequest;
}

describe('api/assistant', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.resetModules();
    process.env = { ...originalEnv };
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
    process.env.GEMINI_API_KEY = 'test-gemini-key';
    delete process.env.VERCEL_ENV;
  });

  afterEach(() => {
    process.env = originalEnv;
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('extracts client IP safely from string, CSV, array headers, and socket fallback', async () => {
    const { extractClientIp } = await import('../../api/assistant');

    expect(
      extractClientIp({ headers: { 'x-forwarded-for': '203.0.113.5, 10.0.0.1' }, socket: {} } as unknown as VercelRequest)
    ).toBe('203.0.113.5');

    expect(
      extractClientIp({ headers: { 'x-forwarded-for': ['198.51.100.7', '10.0.0.9'] }, socket: {} } as unknown as VercelRequest)
    ).toBe('198.51.100.7');

    expect(
      extractClientIp({ headers: {}, socket: { remoteAddress: '192.0.2.44' } } as unknown as VercelRequest)
    ).toBe('192.0.2.44');

    expect(extractClientIp({ headers: {}, socket: {} } as unknown as VercelRequest)).toBe('127.0.0.1');
  });

  it('returns 405 for non-POST requests and 400 for invalid message/files payloads', async () => {
    const { default: handler } = await import('../../api/assistant');

    const getRes = createMockRes();
    await handler(createMockReq({ method: 'GET' }), getRes.res);
    expect(getRes.state.statusCode).toBe(405);
    expect(getRes.state.body).toMatchObject({ code: 'METHOD_NOT_ALLOWED' });

    const emptyRes = createMockRes();
    await handler(createMockReq({ body: { message: '   ' } }), emptyRes.res);
    expect(emptyRes.state.statusCode).toBe(400);
    expect(emptyRes.state.body).toMatchObject({ code: 'INVALID_REQUEST' });

    const longRes = createMockRes();
    await handler(createMockReq({ body: { message: 'x'.repeat(2001) } }), longRes.res);
    expect(longRes.state.statusCode).toBe(400);
    expect(longRes.state.body).toMatchObject({ code: 'MESSAGE_TOO_LONG' });

    const badFilesRes = createMockRes();
    await handler(
      createMockReq({ body: { message: 'compress', files: [{ name: 123 }] } }),
      badFilesRes.res
    );
    expect(badFilesRes.state.statusCode).toBe(400);
    expect(badFilesRes.state.body).toMatchObject({ code: 'INVALID_FILES' });
  });

  it('returns 503 CONFIG_ERROR when GEMINI_API_KEY is absent', async () => {
    delete process.env.GEMINI_API_KEY;
    const { default: handler } = await import('../../api/assistant');

    const { res, state } = createMockRes();
    await handler(createMockReq(), res);
    expect(state.statusCode).toBe(503);
    expect(state.body).toMatchObject({ code: 'CONFIG_ERROR' });
  });

  it('normalizes Gemini functionCall responses and passes API key in header only', async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [
                {
                  functionCall: {
                    name: 'compress_to_target',
                    args: { targetKB: 100, format: 'jpeg' },
                  },
                },
              ],
            },
          },
        ],
      }),
    }));
    vi.stubGlobal('fetch', fetchMock);

    const { default: handler } = await import('../../api/assistant');
    const { res, state } = createMockRes();

    await handler(
      createMockReq({
        body: {
          message: 'shrink to 100kb jpg',
          files: [{ name: 'passport.png', size: 250_000, type: 'image/png', width: 600, height: 600 }],
        },
      }),
      res
    );

    expect(state.statusCode).toBe(200);
    expect(state.body).toEqual({
      type: 'function_call',
      tool: 'compress_to_target',
      args: { targetKB: 100, format: 'jpeg' },
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(fetchMock.mock.calls)).not.toContain('passport.png');
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).not.toContain('key=');
    expect((init.headers as Record<string, string>)['x-goog-api-key']).toBe('test-gemini-key');
  });

  it('returns text fallback, 502 UPSTREAM_ERROR, and 502 UPSTREAM_EXCEPTION accurately', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: true,
        json: async () => ({
          candidates: [{ content: { parts: [{ text: 'Please upload a file first.' }] } }],
        }),
      }))
    );

    const { default: handler } = await import('../../api/assistant');
    const textRes = createMockRes();
    await handler(createMockReq(), textRes.res);
    expect(textRes.state.statusCode).toBe(200);
    expect(textRes.state.body).toEqual({
      type: 'text',
      text: 'Please upload a file first.',
    });

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: false,
        status: 500,
        text: async () => 'upstream fail',
      }))
    );
    const errRes = createMockRes();
    await handler(createMockReq(), errRes.res);
    expect(errRes.state.statusCode).toBe(502);
    expect(errRes.state.body).toMatchObject({ code: 'UPSTREAM_ERROR' });

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('network down');
      })
    );
    const exRes = createMockRes();
    await handler(createMockReq(), exRes.res);
    expect(exRes.state.statusCode).toBe(502);
    expect(exRes.state.body).toMatchObject({ code: 'UPSTREAM_EXCEPTION' });
  });

  it('keeps deployed planning offline without shared limits', async () => {
    process.env.VERCEL_ENV = 'production';
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const { default: handler } = await import('../../api/assistant');
    const { res, state } = createMockRes();
    await handler(createMockReq(), res);
    expect(state.statusCode).toBe(503);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('applies the fifth-request boundary locally and bounds provider calls', async () => {
    const fetchMock = vi.fn(async () => ({ ok: true, json: async () => ({}) }));
    vi.stubGlobal('fetch', fetchMock);
    const { default: handler } = await import('../../api/assistant');
    for (let i = 0; i < 6; i++) {
      const { res, state } = createMockRes();
      await handler(createMockReq(), res);
      expect(state.statusCode).toBe(i === 5 ? 429 : 200);
    }
    expect(fetchMock).toHaveBeenCalledTimes(5);
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(init.signal).toBeDefined();
  });

  it('enforces 429 RATE_LIMITED with Retry-After when Upstash limits the request', async () => {
    process.env.UPSTASH_REDIS_REST_URL = 'https://example.upstash.io';
    process.env.UPSTASH_REDIS_REST_TOKEN = 'secret-token';

    vi.doMock('@upstash/redis', () => ({
      Redis: vi.fn(function () {
        return {};
      }),
    }));
    vi.doMock('@upstash/ratelimit', () => {
      const Ratelimit = vi.fn(function () {
        return {
          limit: vi.fn(async () => ({
            success: false,
            reset: Date.now() + 25_000,
          })),
        };
      });
      (Ratelimit as unknown as { slidingWindow: () => unknown }).slidingWindow = vi.fn(() => ({}));
      return { Ratelimit };
    });

    const { default: handler } = await import('../../api/assistant');
    const { res, state } = createMockRes();
    await handler(createMockReq(), res);

    expect(state.statusCode).toBe(429);
    expect(state.body).toMatchObject({ code: 'RATE_LIMITED' });
    expect(Number(state.headers['retry-after'])).toBeGreaterThanOrEqual(1);
  });
});
