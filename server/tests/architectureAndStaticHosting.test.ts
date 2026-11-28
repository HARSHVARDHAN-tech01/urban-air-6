import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { ESLint } from 'eslint';
import type { Express } from 'express';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_AIR_QUALITY, DEMO_SCENARIOS } from '@airwise/shared';
import { createApp } from '../src/app.js';
import { clearOpenMeteoCache } from '../src/services/airQualityService.js';
import { clearPlanCache } from '../src/services/planService.js';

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
  }, 120_000);
});

describe('Static SPA hosting and serverless bundle HTTP routes', () => {
  afterEach(() => {
    clearOpenMeteoCache();
    clearPlanCache();
    vi.unstubAllGlobals();
  });

  it('serves built SPA index.html, immutable /assets headers, and /health/unknown 404 when client/dist exists', async () => {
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

  it('exercises air-quality, plan, and 404 endpoints on the compiled serverless bundle', async () => {
    const bundlePath = path.resolve(import.meta.dirname, '../dist/api-bundle.cjs');
    const loaded = require(bundlePath) as { default: Express };
    const bundleApp = loaded.default;

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url =
          typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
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
    expect((aqRes.body as { location: { name: string } }).location.name).toBe('Delhi');

    const scenario = DEMO_SCENARIOS[0];
    expect(scenario).toBeDefined();
    if (!scenario) return;

    const planRes = await request(bundleApp)
      .post('/api/plan')
      .send({ profile: scenario.profile, airQuality: DEFAULT_AIR_QUALITY });
    expect(planRes.status).toBe(200);
    expect((planRes.body as { today_snapshot?: unknown }).today_snapshot).toBeDefined();

    const notFound = await request(bundleApp).get('/api/not-a-real-endpoint');
    expect(notFound.status).toBe(404);
    expect((notFound.body as { code: string }).code).toBe('NOT_FOUND');
  });
});
