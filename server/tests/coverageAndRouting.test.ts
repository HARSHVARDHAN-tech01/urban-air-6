import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { ESLint } from 'eslint';
import type { Express } from 'express';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_AIR_QUALITY, DEMO_SCENARIOS, type HourlyPoint } from '@airwise/shared';
import { createApp } from '../src/app.js';
import { config } from '../src/config.js';
import { runStructuredInteraction } from '../src/clients/geminiClient.js';
import {
  UpstreamError,
  fetchAirQualityRaw,
  fetchGeocodingRaw,
  isUpstreamFailure,
} from '../src/clients/openMeteoClient.js';
import { errorHandler } from '../src/middleware/errorHandler.js';
import {
  clearOpenMeteoCache,
  computeBestOutdoorWindow,
  fetchLiveAirQuality,
  reverseGeocode,
  searchLocations,
} from '../src/services/airQualityService.js';
import { buildPlanUserPrompt } from '../src/services/prompts.js';
import {
  clearPlanCache,
  generatePersonalizedPlan,
  verifyConfiguredModel,
} from '../src/services/planService.js';

const require = createRequire(import.meta.url);
const REPO_ROOT = path.resolve(import.meta.dirname, '../..');

describe('Programmatic code quality and architecture enforcement', () => {
  it('passes strict ESLint complexity, depth, params, and size caps across all src files', async () => {
    const eslint = new ESLint({ cwd: REPO_ROOT });
    const results = await eslint.lintFiles([
      'shared/src/**/*.ts',
      'server/src/**/*.ts',
      'client/src/**/*.{ts,tsx}',
      'api/**/*.ts',
    ]);
    const problemCount = results.reduce((sum, r) => sum + r.errorCount + r.warningCount, 0);
    expect(problemCount).toBe(0);
  }, 20_000);
});

describe('Server branch coverage: static hosting, bundle routes, OpenMeteo, Gemini & errorHandler', () => {
  afterEach(() => {
    clearOpenMeteoCache();
    clearPlanCache();
    vi.unstubAllGlobals();
  });

  it('serves built SPA index.html, immutable /assets headers, and fallback HTML routes when client/dist exists', async () => {
    const clientDist = path.join(REPO_ROOT, 'client/dist');
    if (!fs.existsSync(path.join(clientDist, 'index.html'))) return;

    const app = createApp();
    const home = await request(app).get('/');
    expect(home.status).toBe(200);
    expect(home.headers['content-type']).toMatch(/text\/html/);

    const spaRoute = await request(app).get('/some/deep/spa/path');
    expect(spaRoute.status).toBe(200);
    expect(spaRoute.headers['cache-control']).toBe('no-cache');

    const cssFile = fs.readdirSync(path.join(clientDist, 'assets')).find((f) => f.endsWith('.css'));
    if (cssFile) {
      const assetRes = await request(app).get(`/assets/${cssFile}`);
      expect(assetRes.status).toBe(200);
      expect(assetRes.headers['cache-control']).toContain('immutable');
    }

    const unknownHealth = await request(app).get('/health/unknown');
    expect(unknownHealth.status).toBe(404);
  });

  it('covers production CSP headers, non-retry errors, errorHandler variants, and hourly merges', async () => {
    const prevEnv = process.env.NODE_ENV;
    const prevCfgEnv = config.nodeEnv;
    process.env.NODE_ENV = 'production';
    config.nodeEnv = 'production';
    try {
      const prodApp = createApp();
      const res = await request(prodApp).get('/health');
      expect(res.headers['content-security-policy']).toContain('upgrade-insecure-requests');

      const prodRes = {
        statusCode: 200,
        headersSent: false,
        body: null as Record<string, unknown> | null,
        status(s: number) {
          this.statusCode = s;
          return this;
        },
        json(b: Record<string, unknown>) {
          this.body = b;
        },
      };
      errorHandler(new Error('secret db crash'), {} as never, prodRes as never, vi.fn());
      expect(prodRes.body?.error).toBe('Internal server error');
      errorHandler(null, {} as never, prodRes as never, vi.fn());
      errorHandler({ status: 499 }, {} as never, prodRes as never, vi.fn());
      errorHandler({ status: 'bad' }, {} as never, prodRes as never, vi.fn());
      expect(prodRes.statusCode).toBe(500);
    } finally {
      process.env.NODE_ENV = prevEnv;
      config.nodeEnv = prevCfgEnv;
    }

    expect(isUpstreamFailure(new TypeError('bad url'))).toBe(true);
    expect(isUpstreamFailure(new SyntaxError('bad json'))).toBe(true);
    expect(isUpstreamFailure(Object.assign(new Error('reset'), { code: 'ECONNRESET' }))).toBe(true);
    expect(isUpstreamFailure(new Error('Upstream HTTP 503'))).toBe(true);

    const pollutedWin = computeBestOutdoorWindow([
      { time: '2026-11-27T10:00', pm25: 180, usAqi: null },
      { time: '2026-11-27T11:00', pm25: 185, usAqi: null },
      { time: '2026-11-27T12:00', pm25: 190, usAqi: null },
    ]);
    expect(pollutedWin?.note).toContain('N95');

    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              results: [{ id: 1, name: 'TestCity', latitude: 20, longitude: 78 }],
            }),
            { status: 200 },
          ),
        )
        .mockResolvedValueOnce(new Response(JSON.stringify({}), { status: 200 }))
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              address: { town: 'Noida', state: 'UP', country: 'India', country_code: 'in' },
            }),
            { status: 200 },
          ),
        )
        .mockRejectedValueOnce(new Error('nominatim down')),
    );
    const hits = await searchLocations('TestCity');
    expect(hits[0]?.country).toBe('Unknown');
    expect((await reverseGeocode(10.0, 20.0)).country).toBe('GPS Coordinates');
    expect((await reverseGeocode(28.5, 77.3)).name).toBe('Noida');
    expect((await reverseGeocode(28.5, 77.3)).name).toBe('Noida');
    expect((await reverseGeocode(30.1, 75.1)).country).toBe('GPS Coordinates');

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        if (String(input).includes('air-quality-api')) {
          return new Response(
            JSON.stringify({
              timezone: 'Asia/Kolkata',
              current: { time: '2026-11-27T10:00', pm2_5: 60, us_aqi: 155 },
              hourly: {
                time: ['', '2026-11-27T10:00', '2026-11-27T11:00'],
                pm2_5: [null, 60, 40],
                us_aqi: [null, 155, 112],
              },
            }),
            { status: 200 },
          );
        }
        return new Response(
          JSON.stringify({
            current: { temperature_2m: 18, relative_humidity_2m: 60, wind_speed_10m: 5 },
            hourly: {
              time: ['', '2026-11-27T10:00', '2026-11-27T11:00'],
              temperature_2m: [null, 18, 19],
              wind_speed_10m: [null, 5, 6],
            },
          }),
          { status: 200 },
        );
      }),
    );
    const richAq = await fetchLiveAirQuality(28.7, 77.1, {
      name: 'Rohini',
      admin1: 'Delhi',
      country: 'India',
      timezone: 'Asia/Kolkata',
    });
    expect(richAq.hourly).toHaveLength(2);
    expect(richAq.hourly[0]?.temperatureC).toBe(18);
  });

  it('exercises air-quality, plan, and 404 endpoints on the compiled serverless bundle', async () => {
    const bundlePath = path.resolve(import.meta.dirname, '../dist/api-bundle.cjs');
    const loaded = require(bundlePath) as { default: Express };
    const bundleApp = loaded.default;

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes('air-quality-api')) {
          return new Response(
            JSON.stringify({
              timezone: 'Asia/Kolkata',
              current: { time: '2026-11-27T10:00', us_aqi: 140, pm2_5: 52 },
              hourly: { time: [], pm2_5: [], us_aqi: [] },
            }),
            { status: 200 },
          );
        }
        return new Response(
          JSON.stringify({
            current: { temperature_2m: 20, relative_humidity_2m: 50, wind_speed_10m: 8 },
            hourly: {},
          }),
          { status: 200 },
        );
      }),
    );

    const aqRes = await request(bundleApp).get('/api/air-quality?lat=28.61&lon=77.2&name=Delhi');
    expect(aqRes.status).toBe(200);
    expect(aqRes.body.location.name).toBe('Delhi');

    const planRes = await request(bundleApp)
      .post('/api/plan')
      .send({ profile: DEMO_SCENARIOS[0]!.profile, airQuality: DEFAULT_AIR_QUALITY });
    expect(planRes.status).toBe(200);
    expect(planRes.body.today_snapshot).toBeDefined();

    const notFound = await request(bundleApp).get('/api/not-a-real-endpoint');
    expect(notFound.status).toBe(404);
    expect(notFound.body.code).toBe('NOT_FOUND');
  });

  it('covers upstream failure predicates, 4xx non-retry errors, and non-upstream 500 error forwarding', async () => {
    expect(isUpstreamFailure(null)).toBe(false);
    expect(isUpstreamFailure('error-string')).toBe(false);
    expect(isUpstreamFailure(Object.assign(new Error('timeout'), { name: 'TimeoutError' }))).toBe(
      true,
    );
    expect(isUpstreamFailure(Object.assign(new Error('net'), { name: 'FetchError' }))).toBe(true);
    expect(isUpstreamFailure(new Error('outer', { cause: new UpstreamError('deep', 502) }))).toBe(
      true,
    );
    expect(isUpstreamFailure(new Error('too deep'), 3)).toBe(false);

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('Bad Request', { status: 400 })),
    );
    await expect(fetchGeocodingRaw('Delhi')).rejects.toMatchObject({ statusCode: 400 });

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw 'raw string failure';
      }),
    );
    await expect(fetchAirQualityRaw(28.6, 77.2)).rejects.toBeInstanceOf(UpstreamError);
  });

  it('covers outdoorWindow edge cases, live air quality cache override merges, and internal error redaction', async () => {
    expect(computeBestOutdoorWindow([])).toBeNull();
    const nullPts: HourlyPoint[] = [
      { time: '2026-11-27T08:00', pm25: null, usAqi: null },
      { time: '2026-11-27T09:00', pm25: null, usAqi: null },
      { time: '2026-11-27T10:00', pm25: null, usAqi: null },
    ];
    expect(computeBestOutdoorWindow(nullPts)).toBeNull();

    const mixedWindow = computeBestOutdoorWindow([
      { time: '2026-11-27T21:00', pm25: 18, usAqi: null },
      { time: '2026-11-27T22:00', pm25: 18, usAqi: null },
      { time: '2026-11-27T23:00', pm25: 18, usAqi: null },
      { time: '2026-11-27T12:00', pm25: 25, usAqi: null },
      { time: '2026-11-27T13:00', pm25: 25, usAqi: null },
      { time: '2026-11-27T14:00', pm25: 25, usAqi: null },
    ]);
    expect(mixedWindow?.startHour).toBe('12:00');
    expect(mixedWindow?.avgAqi).toBeGreaterThan(0);

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        if (String(input).includes('air-quality-api')) {
          return new Response(JSON.stringify({ timezone: 'UTC', current: {}, hourly: {} }), {
            status: 200,
          });
        }
        return new Response(JSON.stringify({ current: {}, hourly: {} }), { status: 200 });
      }),
    );
    const first = await fetchLiveAirQuality(19.07, 72.87);
    expect(first.location.country).toBe('Coordinates');
    const secondNoOverride = await fetchLiveAirQuality(19.07, 72.87);
    expect(secondNoOverride.location.name).toBe(first.location.name);
    const thirdPartialOverride = await fetchLiveAirQuality(19.07, 72.87, { name: 'Mumbai' });
    expect(thirdPartialOverride.location.name).toBe('Mumbai');
    expect(thirdPartialOverride.location.country).toBe('Coordinates');

    const promptNullWindow = buildPlanUserPrompt(
      { ...DEFAULT_AIR_QUALITY, bestOutdoorWindow: null },
      DEMO_SCENARIOS[0]!.profile,
    );
    expect(promptNullWindow).not.toContain('window_note');

    const resMake = () => ({
      statusCode: 200,
      headersSent: false,
      body: null as unknown,
      status(s: number) {
        this.statusCode = s;
        return this;
      },
      json(b: unknown) {
        this.body = b;
      },
    });
    const nonErrorRes = resMake();
    errorHandler('non-error-throwable', {} as never, nonErrorRes as never, vi.fn());
    expect(nonErrorRes.statusCode).toBe(500);

    const headersSentNext = vi.fn();
    errorHandler(new Error('late'), {} as never, { headersSent: true } as never, headersSentNext);
    expect(headersSentNext).toHaveBeenCalled();
  });

  it('covers missing GEMINI_API_KEY errors, verifyConfiguredModel caching, and non-Error retries', async () => {
    await expect(
      runStructuredInteraction({
        model: 'gemini-3.8-flash',
        systemInstruction: 'sys',
        input: 'hi',
        schema: {},
      }),
    ).rejects.toThrow(/GEMINI_API_KEY/);
    expect(await verifyConfiguredModel()).toBeNull();

    const prevKey = config.geminiApiKey;
    config.geminiApiKey = 'fake-test-key';
    clearPlanCache();
    try {
      vi.stubGlobal(
        'fetch',
        vi.fn(async () => new Response('unauthorized', { status: 401 })),
      );
      expect(await verifyConfiguredModel()).toBeNull();
      expect(await verifyConfiguredModel()).toBeNull();

      vi.stubGlobal(
        'fetch',
        vi.fn(async () => {
          throw 'non-error string failure';
        }),
      );
      const fallbackPlan = await generatePersonalizedPlan(
        DEFAULT_AIR_QUALITY,
        DEMO_SCENARIOS[0]!.profile,
      );
      expect(fallbackPlan.source).toBe('fallback');
    } finally {
      config.geminiApiKey = prevKey;
      clearPlanCache();
    }
  });
});
