import { expect, test } from '@playwright/test';
import { mockPlanRoute } from './fixtures.js';

test.describe('City Search, Simulation Alerts, Arabic RTL, and Chat', () => {
  test('navigates city search, smog simulation alert, grounded chat, and Arabic RTL reload persistence', async ({
    page,
  }) => {
    await page.route('**/api/locations/search*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          results: [
            {
              id: 1,
              name: 'Chandigarh',
              admin1: 'Chandigarh',
              country: 'India',
              latitude: 30.7333,
              longitude: 76.7794,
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
            name: 'Chandigarh',
            admin1: 'Chandigarh',
            country: 'India',
            latitude: 30.7333,
            longitude: 76.7794,
            timezone: 'Asia/Kolkata',
          },
          fetchedAt: '2026-11-27T08:00:00Z',
          isLive: true,
          sourceNote: 'Mocked Open-Meteo E2E telemetry',
          current: {
            usAqi: 172,
            europeanAqi: 90,
            pm25: 94,
            pm10: 155,
            no2: 44,
            o3: 35,
            temperatureC: 16,
            humidityPct: 68,
            windSpeedKmh: 6.0,
          },
          hourly: [
            { time: '2026-11-27T08:00', pm25: 130, usAqi: 190, temperatureC: 12, windSpeedKmh: 4 },
            { time: '2026-11-27T13:00', pm25: 76, usAqi: 162, temperatureC: 20, windSpeedKmh: 9 },
            { time: '2026-11-27T14:00', pm25: 72, usAqi: 159, temperatureC: 21, windSpeedKmh: 10 },
            { time: '2026-11-27T15:00', pm25: 78, usAqi: 163, temperatureC: 20, windSpeedKmh: 8 },
          ],
          bestOutdoorWindow: {
            startHour: '13:00',
            endHour: '15:00',
            avgPm25: 75,
            avgAqi: 161,
            note: 'Midday window lowers thermal trapping.',
          },
        }),
      });
    });

    await mockPlanRoute(page, {
      notice: 'E2E mocked fallback response.',
      aqiCategory: 'Unhealthy (172)',
      driver: 'PM2.5 94 µg/m³',
    });

    await page.route('**/api/chat', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          reply: 'Outdoor sports should wait until midday cleanly.',
          source: 'gemini',
          disclaimer: 'Not medical advice.',
        }),
      });
    });

    await page.goto('/');
    await expect(
      page.getByRole('heading', { name: 'Your Personalized Action Plan' }),
    ).toBeVisible();

    const combo = page.getByRole('combobox', { name: /Search your city/i });
    await combo.fill('Chandi');
    await expect(page.getByRole('listbox')).toBeVisible();
    await page.getByRole('option', { name: /Chandigarh/ }).click();
    await expect(page.getByRole('heading', { name: /Chandigarh/ })).toBeVisible();

    await page.getByRole('button', { name: 'Simulate severe smog spike' }).click();
    await expect(
      page.getByRole('alert').filter({ hasText: /Severe Air Quality Alert/ }),
    ).toBeVisible();

    await page.getByRole('button', { name: 'Simulate clear day' }).click();
    await expect(
      page.getByRole('alert').filter({ hasText: /Severe Air Quality Alert/ }),
    ).toHaveCount(0);

    await page.locator('textarea[name="question"]').fill('Is outdoor sport safe?');
    await page.getByRole('button', { name: 'Ask', exact: true }).click();
    await expect(page.getByText('Outdoor sports should wait until midday cleanly.')).toBeVisible();

    await page.getByRole('button', { name: /العربية/ }).click();
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  });
});
