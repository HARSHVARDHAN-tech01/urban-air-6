import { expect, test } from '@playwright/test';
import { makeMockTip, mockPlanRoute } from './fixtures.js';

test.describe('WCAG Accessibility Audits and Network Error Recovery', () => {
  test('passes full Chromium axe-core WCAG 2.1 AA audit including color-contrast in Light and Dark modes', async ({
    browser,
  }) => {
    const context = await browser.newContext({ bypassCSP: true });
    const page = await context.newPage();
    try {
      await page.route('**/api/air-quality*', async (route) => {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            location: { name: 'Delhi', country: 'India', latitude: 28.61, longitude: 77.2 },
            fetchedAt: '2026-11-27T08:00:00Z',
            isLive: true,
            sourceNote: 'E2E',
            current: {
              usAqi: 225,
              europeanAqi: 110,
              pm25: 150,
              pm10: 210,
              no2: 50,
              o3: 32,
              temperatureC: 13,
              humidityPct: 76,
              windSpeedKmh: 4,
            },
            hourly: [
              {
                time: '2026-11-27T08:00',
                pm25: 170,
                usAqi: 240,
                temperatureC: 11,
                windSpeedKmh: 3.5,
              },
              {
                time: '2026-11-27T13:00',
                pm25: 110,
                usAqi: 185,
                temperatureC: 18,
                windSpeedKmh: 7.5,
              },
            ],
            bestOutdoorWindow: {
              startHour: '13:00',
              endHour: '15:00',
              avgPm25: 110,
              avgAqi: 185,
              note: 'Midday improvement.',
            },
          }),
        });
      });
      await page.route('**/api/plan', async (route) => {
        await route.fulfill({ status: 400, body: '{}' });
      });

      await page.goto('/');
      await expect(page.getByRole('heading', { name: /Delhi/ })).toBeVisible();
      await expect(
        page.getByRole('heading', { name: 'Indoor Air Center & CADR Calculator' }),
      ).toBeVisible();

      await page.addScriptTag({ path: 'node_modules/axe-core/axe.min.js' });
      const lightViolations = await page.evaluate(async () => {
        const axeGlobal = (
          window as unknown as {
            axe: { run: (opts: unknown) => Promise<{ violations: Array<{ id: string }> }> };
          }
        ).axe;
        const res = await axeGlobal.run({
          runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa'] },
        });
        return res.violations;
      });
      expect(lightViolations).toEqual([]);

      await page.getByRole('button', { name: /Toggle color theme/i }).click();
      await expect(page.locator('meta[name="color-scheme"]')).toHaveAttribute('content', 'dark');
      await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(11, 18, 24)');
      await page.waitForTimeout(220);
      const darkViolations = await page.evaluate(async () => {
        const axeGlobal = (
          window as unknown as {
            axe: { run: (opts: unknown) => Promise<{ violations: Array<{ id: string }> }> };
          }
        ).axe;
        const res = await axeGlobal.run({
          runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa'] },
        });
        return res.violations;
      });
      expect(darkViolations).toEqual([]);
    } finally {
      await context.close();
    }
  });

  test('shows friendly search Retry recovery on 502 error, offline fallback badge, and keyboard-only flow', async ({
    page,
  }) => {
    let searchAttempts = 0;
    await page.route('**/api/locations/search*', async (route) => {
      searchAttempts++;
      if (searchAttempts === 1) {
        await route.fulfill({
          status: 502,
          contentType: 'application/json',
          body: JSON.stringify({ error: 'Upstream unavailable', code: 'UPSTREAM_ERROR' }),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          results: [
            {
              id: 2,
              name: 'Jaipur',
              admin1: 'Rajasthan',
              country: 'India',
              latitude: 26.9124,
              longitude: 75.7873,
              timezone: 'Asia/Kolkata',
            },
          ],
        }),
      });
    });

    await page.route('**/api/air-quality*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          location: {
            name: 'Jaipur',
            admin1: 'Rajasthan',
            country: 'India',
            latitude: 26.9124,
            longitude: 75.7873,
            timezone: 'Asia/Kolkata',
          },
          fetchedAt: '2026-11-27T08:00:00Z',
          isLive: false,
          sourceNote: 'Offline fallback active in E2E',
          current: {
            usAqi: 188,
            europeanAqi: 96,
            pm25: 108,
            pm10: 162,
            no2: 38,
            o3: 29,
            temperatureC: 17,
            humidityPct: 62,
            windSpeedKmh: 5,
          },
          hourly: [
            { time: '2026-11-27T13:00', pm25: 78, usAqi: 163, temperatureC: 22, windSpeedKmh: 9 },
            { time: '2026-11-27T14:00', pm25: 74, usAqi: 160, temperatureC: 23, windSpeedKmh: 10 },
          ],
          bestOutdoorWindow: {
            startHour: '13:00',
            endHour: '15:00',
            avgPm25: 76,
            avgAqi: 162,
            note: 'Best daytime dip.',
          },
        }),
      });
    });

    await mockPlanRoute(page, {
      notice: 'Offline fallback plan generated for Jaipur.',
      aqiCategory: 'Unhealthy (188)',
      driver: 'PM2.5 108 µg/m³',
      indoorHacks: [
        makeMockTip({
          id: 'h-mop',
          title: 'Wet mop floors',
          action: 'Use damp cloth',
          why_it_matters: 'Cuts resuspended dust',
          estimated_impact: 'Estimate: ~15%',
          impact_action_key: 'wet_mop',
        }),
      ],
    });

    await page.goto('/');
    const searchBox = page.getByRole('combobox');
    await searchBox.focus();
    await searchBox.fill('Jaipur');
    await searchBox.press('Enter');

    const retryBtn = page.getByRole('button', { name: 'Retry' });
    await expect(retryBtn).toBeVisible();
    await retryBtn.focus();
    await retryBtn.press('Enter');

    await expect(page.getByRole('heading', { name: /Jaipur/ })).toBeVisible();
    await expect(page.getByText('Offline fallback plan generated for Jaipur.')).toBeVisible();

    const freeFilter = page.getByRole('button', { name: 'Free (₹0)' });
    await freeFilter.focus();
    await freeFilter.press('Enter');
    await expect(freeFilter).toHaveAttribute('aria-pressed', 'true');
  });
});
