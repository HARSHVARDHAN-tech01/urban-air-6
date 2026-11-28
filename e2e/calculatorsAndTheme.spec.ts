import { expect, test } from '@playwright/test';
import { mockPlanRoute } from './fixtures.js';

test.describe('Indoor CADR Calculator and Color Scheme Switching', () => {
  test('verifies CADR calculator math updates and dark color-scheme meta toggle', async ({
    page,
  }) => {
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
            usAqi: 180,
            europeanAqi: 90,
            pm25: 100,
            pm10: 150,
            no2: 40,
            o3: 30,
            temperatureC: 15,
            humidityPct: 70,
            windSpeedKmh: 5,
          },
          hourly: [],
          bestOutdoorWindow: null,
        }),
      });
    });

    await mockPlanRoute(page, {
      notice: null,
      aqiCategory: 'Unhealthy',
      driver: 'PM2.5',
    });

    await page.goto('/');
    await expect(
      page.getByRole('heading', { name: 'Indoor Air Center & CADR Calculator' }),
    ).toBeVisible();
    await page.getByLabel('Length (ft)').fill('20');
    await expect(page.getByText('144 CFM', { exact: true })).toBeVisible();

    await page.getByRole('button', { name: /Toggle color theme/i }).click();
    await expect(page.locator('meta[name="color-scheme"]')).toHaveAttribute('content', 'dark');
  });
});
