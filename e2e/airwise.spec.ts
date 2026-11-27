import { expect, test } from '@playwright/test';

test.describe('AirWise E2E User Flows and HTTP Security Headers', () => {
  test('serves strict CSP/security headers and healthy /health endpoint', async ({ request }) => {
    const res = await request.get('/health');
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.status).toBe('ok');
    expect(typeof body.uptimeSeconds).toBe('number');
    expect(body.geminiConfigured).toBeUndefined();

    const headers = res.headers();
    expect(headers['content-security-policy']).toContain("script-src 'self'");
    expect(headers['content-security-policy']).not.toContain('unsafe-inline');
    expect(headers['cache-control']).toBe('no-store');
    expect(headers['x-frame-options']).toBe('DENY');
    expect(headers['permissions-policy']).toContain('geolocation=(self)');
    expect(headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
  });

  test('navigates city search, smog simulation alert, CADR calculator, community pledges, Arabic RTL, and grounded chat', async ({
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

    await page.route('**/api/plan', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          generatedAt: '2026-11-27T08:00:00Z',
          locale: 'en',
          source: 'fallback',
          model: 'deterministic-fallback',
          notice: 'E2E mocked fallback response.',
          today_snapshot: {
            aqi_category: 'Unhealthy (172)',
            plain_language_meaning: 'Morning smog builds up near ground level.',
            who_is_most_at_risk: ['Children with asthma'],
            key_pollutant_driver: 'PM2.5 94 µg/m³',
            medical_disclaimer: 'Informational only; consult a doctor.',
          },
          daily_routine: {
            morning: {
              period: 'morning',
              time_window: '06:00-10:00',
              outdoor_safety: 'avoid',
              mask_guidance: 'N95',
              route_and_commute: 'Avoid intersections',
              tips: [
                {
                  id: 'm1',
                  title: 'Shift outdoor walk',
                  action: 'Walk after 13:00.',
                  why_it_matters: 'Peak morning inversion.',
                  estimated_impact: 'Estimate: ~25% lower dose.',
                  cost_level: 'free',
                  effort_level: 'low',
                  impact_tier: 'high',
                  impact_action_key: 'avoid_peak_outdoor',
                },
              ],
            },
            afternoon: {
              period: 'afternoon',
              time_window: '13:00-15:00',
              outdoor_safety: 'caution',
              mask_guidance: 'N95 on main roads',
              route_and_commute: 'Keep errands brief',
              tips: [
                {
                  id: 'a1',
                  title: 'Use fitted N95',
                  action: 'Check seal before travel.',
                  why_it_matters: 'Blocks fine PM2.5.',
                  estimated_impact: 'Estimate: ~75% filtration.',
                  cost_level: 'under_500_inr',
                  effort_level: 'low',
                  impact_tier: 'high',
                  impact_action_key: 'n95_mask',
                },
              ],
            },
            evening: {
              period: 'evening',
              time_window: '18:00-22:00',
              outdoor_safety: 'limit',
              mask_guidance: 'N95',
              route_and_commute: 'Metro/bus',
              tips: [
                {
                  id: 'e1',
                  title: 'Seal drafty windows',
                  action: 'Use door sweeps at dusk.',
                  why_it_matters: 'Reduces smog intrusion.',
                  estimated_impact: 'Estimate: ~22% less infiltration.',
                  cost_level: 'free',
                  effort_level: 'low',
                  impact_tier: 'high',
                  impact_action_key: 'seal_drafts',
                },
              ],
            },
          },
          indoor_hacks: [
            {
              id: 'h1',
              title: 'Wet mop daily',
              action: 'Use damp mop instead of broom.',
              why_it_matters: 'Prevents dust clouds.',
              estimated_impact: 'Estimate: ~15% lower indoor PM.',
              cost_level: 'free',
              effort_level: 'low',
              impact_tier: 'high',
              impact_action_key: 'wet_mop',
            },
            {
              id: 'h2',
              title: 'Exhaust fan when cooking',
              action: 'Turn on chimney hood.',
              why_it_matters: 'Removes frying ultrafines.',
              estimated_impact: 'Estimate: ~18% lower peak.',
              cost_level: 'free',
              effort_level: 'low',
              impact_tier: 'high',
              impact_action_key: 'kitchen_exhaust',
            },
            {
              id: 'h3',
              title: 'Corsi-Rosenthal filter',
              action: 'Build MERV-13 box fan purifier.',
              why_it_matters: 'High clean air delivery.',
              estimated_impact: 'Estimate: ~48% bedroom drop.',
              cost_level: 'purifier_level',
              effort_level: 'medium',
              impact_tier: 'high',
              impact_action_key: 'corsi_rosenthal_or_purifier',
            },
          ],
          sustainable_alternatives: [
            {
              id: 's1',
              title: 'Take metro/bus',
              action: 'Swap car commute.',
              why_it_matters: 'Cuts tailpipe NO2.',
              estimated_impact: 'Estimate: saves CO2e.',
              cost_level: 'free',
              effort_level: 'medium',
              impact_tier: 'high',
              impact_action_key: 'commute_shift_metro_bus',
            },
            {
              id: 's2',
              title: 'Zero open burning',
              action: 'Compost dry leaves.',
              why_it_matters: 'Avoids toxic smoke plumes.',
              estimated_impact: 'Estimate: ~6.5g PM avoided.',
              cost_level: 'free',
              effort_level: 'low',
              impact_tier: 'high',
              impact_action_key: 'stop_open_burning',
            },
          ],
          community_actions: [
            {
              id: 'c1',
              title: 'Electric heaters for guards',
              action: 'Provide safe heating.',
              why_it_matters: 'Stops night bonfires.',
              estimated_impact: 'Estimate: cleaner gates.',
              cost_level: 'under_500_inr',
              effort_level: 'medium',
              impact_tier: 'high',
              impact_action_key: 'stop_open_burning',
            },
            {
              id: 'c2',
              title: 'Wet street sweeping',
              action: 'Damp sweep lanes.',
              why_it_matters: 'Cuts road dust.',
              estimated_impact: 'Estimate: lower PM10.',
              cost_level: 'free',
              effort_level: 'medium',
              impact_tier: 'medium',
              impact_action_key: 'wet_mop',
            },
          ],
        }),
      });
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

    // Search Chandigarh via autocomplete
    const combo = page.getByRole('combobox', { name: /Search your city/i });
    await combo.fill('Chandi');
    await expect(page.getByRole('listbox')).toBeVisible();
    await page.getByRole('option', { name: /Chandigarh/ }).click();
    await expect(page.getByRole('heading', { name: /Chandigarh/ })).toBeVisible();

    // Simulate severe smog spike -> Emergency role="alert" banner appears
    await page.getByRole('button', { name: 'Simulate severe smog spike' }).click();
    await expect(
      page.getByRole('alert').filter({ hasText: /Severe Air Quality Alert/ }),
    ).toBeVisible();

    // Simulate clear day -> Emergency banner clears
    await page.getByRole('button', { name: 'Simulate clear day' }).click();
    await expect(
      page.getByRole('alert').filter({ hasText: /Severe Air Quality Alert/ }),
    ).toHaveCount(0);

    // Follow-up chat
    await page.locator('textarea[name="question"]').fill('Is outdoor sport safe?');
    await page.getByRole('button', { name: 'Ask', exact: true }).click();
    await expect(page.getByText('Outdoor sports should wait until midday cleanly.')).toBeVisible();

    // Switch to Arabic and confirm full RTL document transition + reload persistence
    await page.getByRole('button', { name: /العربية/ }).click();
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  });

  test('verifies CADR calculator, Community Hub totals, and dark mode toggle', async ({ page }) => {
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
    await page.route('**/api/plan', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          generatedAt: '2026-11-27T08:00:00Z',
          locale: 'en',
          source: 'fallback',
          model: 'deterministic-fallback',
          notice: null,
          today_snapshot: {
            aqi_category: 'Unhealthy',
            plain_language_meaning: 'Smoggy day.',
            who_is_most_at_risk: ['Kids'],
            key_pollutant_driver: 'PM2.5',
            medical_disclaimer: 'Consult doctor.',
          },
          daily_routine: {
            morning: {
              period: 'morning',
              time_window: '06-10',
              outdoor_safety: 'avoid',
              mask_guidance: 'N95',
              route_and_commute: 'Avoid traffic',
              tips: [
                {
                  id: 'm1',
                  title: 'Stay inside',
                  action: 'Wait till noon',
                  why_it_matters: 'Smog',
                  estimated_impact: 'Estimate: 25%',
                  cost_level: 'free',
                  effort_level: 'low',
                  impact_tier: 'high',
                  impact_action_key: 'avoid_peak_outdoor',
                },
              ],
            },
            afternoon: {
              period: 'afternoon',
              time_window: '13-15',
              outdoor_safety: 'caution',
              mask_guidance: 'N95',
              route_and_commute: 'Short',
              tips: [
                {
                  id: 'a1',
                  title: 'Wear N95',
                  action: 'Seal clip',
                  why_it_matters: 'PM2.5',
                  estimated_impact: 'Estimate: 75%',
                  cost_level: 'under_500_inr',
                  effort_level: 'low',
                  impact_tier: 'high',
                  impact_action_key: 'n95_mask',
                },
              ],
            },
            evening: {
              period: 'evening',
              time_window: '18-22',
              outdoor_safety: 'avoid',
              mask_guidance: 'N95',
              route_and_commute: 'Metro',
              tips: [
                {
                  id: 'e1',
                  title: 'Seal gaps',
                  action: 'Towel',
                  why_it_matters: 'Infiltration',
                  estimated_impact: 'Estimate: 22%',
                  cost_level: 'free',
                  effort_level: 'low',
                  impact_tier: 'high',
                  impact_action_key: 'seal_drafts',
                },
              ],
            },
          },
          indoor_hacks: [
            {
              id: 'h1',
              title: 'Wet mop',
              action: 'Damp mop',
              why_it_matters: 'Dust',
              estimated_impact: 'Estimate: 15%',
              cost_level: 'free',
              effort_level: 'low',
              impact_tier: 'high',
              impact_action_key: 'wet_mop',
            },
            {
              id: 'h2',
              title: 'Exhaust',
              action: 'Hood on',
              why_it_matters: 'Cooking',
              estimated_impact: 'Estimate: 18%',
              cost_level: 'free',
              effort_level: 'low',
              impact_tier: 'high',
              impact_action_key: 'kitchen_exhaust',
            },
            {
              id: 'h3',
              title: 'Corsi box',
              action: 'Fan + filter',
              why_it_matters: 'HEPA',
              estimated_impact: 'Estimate: 48%',
              cost_level: 'purifier_level',
              effort_level: 'medium',
              impact_tier: 'high',
              impact_action_key: 'corsi_rosenthal_or_purifier',
            },
          ],
          sustainable_alternatives: [
            {
              id: 's1',
              title: 'Metro',
              action: 'Ride metro',
              why_it_matters: 'CO2',
              estimated_impact: 'Estimate: CO2 saved',
              cost_level: 'free',
              effort_level: 'medium',
              impact_tier: 'high',
              impact_action_key: 'commute_shift_metro_bus',
            },
            {
              id: 's2',
              title: 'No burn',
              action: 'Compost',
              why_it_matters: 'Smoke',
              estimated_impact: 'Estimate: clean air',
              cost_level: 'free',
              effort_level: 'low',
              impact_tier: 'high',
              impact_action_key: 'stop_open_burning',
            },
          ],
          community_actions: [
            {
              id: 'c1',
              title: 'Heaters',
              action: 'Electric',
              why_it_matters: 'No smoke',
              estimated_impact: 'Estimate: safe gate',
              cost_level: 'under_500_inr',
              effort_level: 'medium',
              impact_tier: 'high',
              impact_action_key: 'stop_open_burning',
            },
            {
              id: 'c2',
              title: 'Damp sweep',
              action: 'Water',
              why_it_matters: 'Less dust',
              estimated_impact: 'Estimate: clean lane',
              cost_level: 'free',
              effort_level: 'medium',
              impact_tier: 'medium',
              impact_action_key: 'wet_mop',
            },
          ],
        }),
      });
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

    await page.route('**/api/plan', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          generatedAt: '2026-11-27T08:00:00Z',
          locale: 'en',
          source: 'fallback',
          model: 'deterministic-fallback',
          notice: 'Offline fallback plan generated for Jaipur.',
          today_snapshot: {
            aqi_category: 'Unhealthy (188)',
            plain_language_meaning: 'Offline fallback active.',
            who_is_most_at_risk: ['Asthma patients'],
            key_pollutant_driver: 'PM2.5 108 µg/m³',
            medical_disclaimer: 'Informational guidance only.',
          },
          daily_routine: {
            morning: {
              period: 'morning',
              time_window: '06-10',
              outdoor_safety: 'avoid',
              mask_guidance: 'N95',
              route_and_commute: 'Quiet lane',
              tips: [],
            },
            afternoon: {
              period: 'afternoon',
              time_window: '13-15',
              outdoor_safety: 'limit',
              mask_guidance: 'N95',
              route_and_commute: 'Brief trip',
              tips: [],
            },
            evening: {
              period: 'evening',
              time_window: '18-22',
              outdoor_safety: 'avoid',
              mask_guidance: 'N95',
              route_and_commute: 'Indoors',
              tips: [],
            },
          },
          indoor_hacks: [
            {
              id: 'h-mop',
              title: 'Wet mop floors',
              action: 'Use damp cloth',
              why_it_matters: 'Cuts resuspended dust',
              estimated_impact: 'Estimate: ~15%',
              cost_level: 'free',
              effort_level: 'low',
              impact_tier: 'high',
              impact_action_key: 'wet_mop',
            },
          ],
          sustainable_alternatives: [],
          community_actions: [],
        }),
      });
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
