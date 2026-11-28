import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import type { Express } from 'express';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createConfig } from '../src/config.js';
import { clearOpenMeteoCache } from '../src/services/airQualityService.js';
import vercelApp, { createApp } from '../src/vercel.js';

const require = createRequire(import.meta.url);

describe('Supertest API endpoints, upstream resilience, and Vercel bundle verification', () => {
  afterEach(() => {
    clearOpenMeteoCache();
    vi.unstubAllGlobals();
  });

  it('serves minimal GET /health publicly and protects GET /health/details behind HEALTH_TOKEN', async () => {
    const app = createApp(createConfig({ NODE_ENV: 'test' }));
    const res = await request(app).get('/health');

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/application\/json/);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(Object.keys(res.body).sort()).toEqual(['status', 'timestamp', 'uptimeSeconds']);
    expect(res.body.status).toBe('ok');
    expect(res.headers['content-security-policy']).toContain("script-src 'self'");
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('DENY');

    const disabledDetails = await request(app).get('/health/details');
    expect(disabledDetails.status).toBe(404);

    const authedApp = createApp(
      createConfig({ NODE_ENV: 'test', HEALTH_TOKEN: 'secret-telemetry-token-123' }),
    );
    const missingAuth = await request(authedApp).get('/health/details');
    expect(missingAuth.status).toBe(401);

    const wrongAuth = await request(authedApp)
      .get('/health/details')
      .set('X-Health-Token', 'wrong-token');
    expect(wrongAuth.status).toBe(401);

    const headerAuthed = await request(authedApp)
      .get('/health/details')
      .set('X-Health-Token', 'secret-telemetry-token-123');
    expect(headerAuthed.status).toBe(200);
    expect(headerAuthed.body).toMatchObject({
      status: 'ok',
      service: 'airwise-api',
      geminiConfigured: expect.any(Boolean),
      lastModelCallStatus: expect.any(String),
    });

    const bearerAuthed = await request(authedApp)
      .get('/health/details')
      .set('Authorization', 'Bearer secret-telemetry-token-123');
    expect(bearerAuthed.status).toBe(200);
    expect(bearerAuthed.body.service).toBe('airwise-api');
  });

  it('returns matching locations for valid search queries and empty list when none match', async () => {
    const app = createApp();
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes('New+Delhi') || url.includes('New%20Delhi')) {
          return new Response(
            JSON.stringify({
              results: [
                {
                  id: 1261481,
                  name: 'New Delhi',
                  admin1: 'Delhi',
                  country: 'India',
                  country_code: 'IN',
                  latitude: 28.6139,
                  longitude: 77.209,
                  timezone: 'Asia/Kolkata',
                },
              ],
            }),
            { status: 200 },
          );
        }
        return new Response(JSON.stringify({}), { status: 200 });
      }),
    );

    const hit = await request(app).get('/api/locations/search?q=New%20Delhi');
    expect(hit.status).toBe(200);
    expect(hit.body.results).toHaveLength(1);
    expect(hit.body.results[0]).toMatchObject({ name: 'New Delhi', country: 'India' });

    const empty = await request(app).get('/api/locations/search?q=NoSuchCityXYZ');
    expect(empty.status).toBe(200);
    expect(empty.body.results).toEqual([]);
  });

  it('returns 400 JSON validation error when query parameter q is too short', async () => {
    const app = createApp();
    const res = await request(app).get('/api/locations/search?q=a');

    expect(res.status).toBe(400);
    expect(res.headers['content-type']).toMatch(/application\/json/);
    expect(res.body).toMatchObject({
      code: 'VALIDATION_ERROR',
      error: expect.any(String),
    });
  });

  it('retries once and maps upstream HTTP errors, AbortError timeouts, and network failures to JSON 502', async () => {
    const app = createApp();

    // Upstream HTTP 503 across retry attempts
    let httpCalls = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        httpCalls++;
        return new Response('Upstream overloaded', { status: 503 });
      }),
    );
    const httpErr = await request(app).get('/api/locations/search?q=New%20Delhi');
    expect(httpErr.status).toBe(502);
    expect(httpCalls).toBe(2);
    expect(httpErr.body).toMatchObject({ code: 'UPSTREAM_ERROR', error: expect.any(String) });
    expect(JSON.stringify(httpErr.body)).not.toContain('at ');

    // Upstream AbortError timeout
    clearOpenMeteoCache();
    let timeoutCalls = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        timeoutCalls++;
        throw new DOMException('The operation was aborted due to timeout', 'AbortError');
      }),
    );
    const timeoutErr = await request(app).get('/api/locations/search?q=New%20Delhi');
    expect(timeoutErr.status).toBe(502);
    expect(timeoutCalls).toBe(2);
    expect(timeoutErr.body).toMatchObject({ code: 'UPSTREAM_ERROR', error: expect.any(String) });

    // Upstream network failure (TypeError: fetch failed)
    clearOpenMeteoCache();
    let netCalls = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        netCalls++;
        throw new TypeError('fetch failed');
      }),
    );
    const netErr = await request(app).get('/api/locations/search?q=New%20Delhi');
    expect(netErr.status).toBe(502);
    expect(netCalls).toBe(2);
    expect(netErr.body).toMatchObject({ code: 'UPSTREAM_ERROR', error: expect.any(String) });

    // /api/air-quality also maps timeout and network errors cleanly to JSON 502
    const aqErr = await request(app).get('/api/air-quality?lat=28.61&lon=77.2');
    expect(aqErr.status).toBe(502);
    expect(aqErr.body).toMatchObject({
      code: 'OPEN_METEO_UNAVAILABLE',
      error: expect.any(String),
    });

    // Unmatched /api/* routes return JSON 404 rather than HTML
    const missing = await request(app).get('/api/does-not-exist');
    expect(missing.status).toBe(404);
    expect(missing.body).toMatchObject({ code: 'NOT_FOUND' });
  });

  it('loads the self-contained serverless bundle cleanly and answers /health and /api/locations/search', async () => {
    // Exercise default export from server/src/vercel.ts
    const directRes = await request(vercelApp).get('/health');
    expect(directRes.status).toBe(200);
    expect(directRes.body.status).toBe('ok');

    // Load compiled self-contained CommonJS serverless bundle produced by scripts/build-api.mjs
    const bundlePath = path.resolve(import.meta.dirname, '../dist/api-bundle.cjs');
    expect(fs.existsSync(bundlePath)).toBe(true);

    const loaded = require(bundlePath) as { default?: Express; createApp?: () => Express };
    const bundleApp = loaded.default;
    expect(typeof bundleApp).toBe('function');

    const bundleHealth = await request(bundleApp!).get('/health');
    expect(bundleHealth.status).toBe(200);
    expect(Object.keys(bundleHealth.body).sort()).toEqual(['status', 'timestamp', 'uptimeSeconds']);

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ results: [] }), { status: 200 })),
    );
    const bundleSearch = await request(bundleApp!).get('/api/locations/search?q=Mumbai');
    expect(bundleSearch.status).toBe(200);
    expect(bundleSearch.body).toEqual({ results: [] });

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('fetch failed');
      }),
    );
    const bundleNetErr = await request(bundleApp!).get('/api/locations/search?q=New%20Delhi');
    expect(bundleNetErr.status).toBe(502);
    expect(bundleNetErr.body).toMatchObject({ code: 'UPSTREAM_ERROR' });
  });
});
