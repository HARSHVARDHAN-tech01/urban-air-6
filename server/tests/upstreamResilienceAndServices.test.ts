import type { NextFunction, Request, Response } from 'express';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_AIR_QUALITY, DEMO_SCENARIOS, type HourlyPoint } from '@airwise/shared';
import { createApp } from '../src/app.js';
import { runStructuredInteraction } from '../src/clients/geminiClient.js';
import {
  UpstreamError,
  fetchAirQualityRaw,
  fetchGeocodingRaw,
  isUpstreamFailure,
} from '../src/clients/openMeteoClient.js';
import { createConfig, resetConfig } from '../src/config.js';
import { createErrorHandler, errorHandler } from '../src/middleware/errorHandler.js';
import {
  clearOpenMeteoCache,
  computeBestOutdoorWindow,
  fetchLiveAirQuality,
  reverseGeocode,
  searchLocations,
} from '../src/services/airQualityService.js';
import {
  clearPlanCache,
  generatePersonalizedPlan,
  verifyConfiguredModel,
} from '../src/services/planService.js';
import { buildPlanUserPrompt } from '../src/services/prompts.js';
import { resolveModuleDir } from '../src/utils/paths.js';

function createMockResponse() {
  return {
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
}

describe('Upstream resilience, air-quality merging, error redaction, and Gemini fallbacks', () => {
  afterEach(() => {
    clearOpenMeteoCache();
    clearPlanCache();
    resetConfig();
    vi.unstubAllGlobals();
  });

  it('redacts production 500 error messages and handles non-Error/headersSent edge cases', async () => {
    const prodCfg = createConfig({});
    expect(prodCfg.isProduction).toBe(true);
    const prodApp = createApp(prodCfg);
    const res = await request(prodApp).get('/health');
    expect(res.headers['content-security-policy']).toContain('upgrade-insecure-requests');

    const prodErrorMiddleware = createErrorHandler(prodCfg);
    const prodRes = createMockResponse();
    const nextFn = vi.fn() as unknown as NextFunction;
    prodErrorMiddleware(
      new Error('secret db crash'),
      {} as Request,
      prodRes as unknown as Response,
      nextFn,
    );
    expect(prodRes.body?.error).toBe('Internal server error');
    expect(JSON.stringify(prodRes.body)).not.toContain('secret db crash');

    errorHandler(null, {} as Request, prodRes as unknown as Response, nextFn);
    errorHandler({ status: 499 }, {} as Request, prodRes as unknown as Response, nextFn);
    errorHandler({ status: 'bad' }, {} as Request, prodRes as unknown as Response, nextFn);
    errorHandler('non-error-throwable', {} as Request, prodRes as unknown as Response, nextFn);
    expect(prodRes.statusCode).toBe(500);

    const headersSentNext = vi.fn();
    errorHandler(
      new Error('late'),
      {} as Request,
      { headersSent: true } as unknown as Response,
      headersSentNext,
    );
    expect(headersSentNext).toHaveBeenCalled();
  });

  it('classifies upstream transport/HTTP failures and avoids retrying 4xx responses', async () => {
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
    expect(isUpstreamFailure(new TypeError('bad url'))).toBe(true);
    expect(isUpstreamFailure(new SyntaxError('bad json'))).toBe(true);
    expect(isUpstreamFailure(Object.assign(new Error('reset'), { code: 'ECONNRESET' }))).toBe(true);
    expect(isUpstreamFailure(new Error('Upstream HTTP 503'))).toBe(true);

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Promise.resolve(new Response('Bad Request', { status: 400 }))),
    );
    await expect(fetchGeocodingRaw('Delhi')).rejects.toMatchObject({ statusCode: 400 });

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Promise.reject(new Error('raw transport down'))),
    );
    await expect(fetchAirQualityRaw(28.6, 77.2)).rejects.toBeInstanceOf(UpstreamError);
  });

  it('merges Open-Meteo hourly series, computes outdoor windows, and falls back on reverse geocode failures', async () => {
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
        const url =
          typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
        if (url.includes('air-quality-api')) {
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
    expect((await fetchLiveAirQuality(28.7, 77.1)).location.name).toBe('Rohini');
    expect((await fetchLiveAirQuality(28.7, 77.1, { name: 'Pitampura' })).location.name).toBe(
      'Pitampura',
    );

    const scenario = DEMO_SCENARIOS[0];
    expect(scenario).toBeDefined();
    if (scenario) {
      const promptNullWindow = buildPlanUserPrompt(
        { ...DEFAULT_AIR_QUALITY, bestOutdoorWindow: null },
        scenario.profile,
      );
      expect(promptNullWindow).not.toContain('window_note');
    }
  });

  it('guards missing GEMINI_API_KEY errors, path resolution fallback, and SDK failure fallbacks', async () => {
    expect(resolveModuleDir(undefined)).toBe(process.cwd());
    await expect(
      runStructuredInteraction({
        model: 'gemini-3.8-flash',
        systemInstruction: 'sys',
        input: 'hi',
        schema: {},
        apiKey: '',
      }),
    ).rejects.toThrow(/GEMINI_API_KEY/);
    expect(await verifyConfiguredModel(createConfig({ NODE_ENV: 'test' }))).toBeNull();

    const fakeKeyCfg = createConfig({ NODE_ENV: 'test', GEMINI_API_KEY: 'fake-test-key' });
    clearPlanCache();
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Promise.resolve(new Response('unauthorized', { status: 401 }))),
    );
    expect(await verifyConfiguredModel(fakeKeyCfg)).toBeNull();
    expect(await verifyConfiguredModel(fakeKeyCfg)).toBeNull();

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Promise.reject(new Error('non-error string failure'))),
    );
    const scenario = DEMO_SCENARIOS[0];
    expect(scenario).toBeDefined();
    if (!scenario) return;
    const fallbackPlan = await generatePersonalizedPlan(
      DEFAULT_AIR_QUALITY,
      scenario.profile,
      fakeKeyCfg,
    );
    expect(fallbackPlan.source).toBe('fallback');
  });
});
