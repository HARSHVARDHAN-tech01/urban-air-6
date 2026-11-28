import type { Page } from '@playwright/test';

interface MockTipInput {
  id: string;
  title: string;
  action: string;
  why_it_matters: string;
  estimated_impact: string;
  cost_level: 'free' | 'under_500_inr' | 'purifier_level';
  effort_level: 'low' | 'medium' | 'high';
  impact_tier: 'high' | 'medium' | 'low';
  impact_action_key: string;
}

/** Builds a schema-valid ActionTip fixture for Playwright API mocking. */
export function makeMockTip(overrides: Partial<MockTipInput> & { id: string }): MockTipInput {
  return {
    title: `Action ${overrides.id}`,
    action: `Do action ${overrides.id}`,
    why_it_matters: 'Cuts fine particle exposure.',
    estimated_impact: 'Estimate: ~20% lower dose.',
    cost_level: 'free',
    effort_level: 'low',
    impact_tier: 'high',
    impact_action_key: 'wet_mop',
    ...overrides,
  };
}

/** Builds a deterministic fallback plan payload for Playwright route fulfillment. */
export function buildMockPlanPayload(options: {
  notice: string | null;
  aqiCategory: string;
  driver: string;
  indoorHacks?: MockTipInput[];
}) {
  return {
    generatedAt: '2026-11-27T08:00:00Z',
    locale: 'en',
    source: 'fallback',
    model: 'deterministic-fallback',
    notice: options.notice,
    today_snapshot: {
      aqi_category: options.aqiCategory,
      plain_language_meaning: 'Heavy urban smog builds up near ground level.',
      who_is_most_at_risk: ['Children with asthma'],
      key_pollutant_driver: options.driver,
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
          makeMockTip({
            id: 'm1',
            title: 'Shift outdoor walk',
            action: 'Walk after 13:00.',
            impact_action_key: 'avoid_peak_outdoor',
          }),
        ],
      },
      afternoon: {
        period: 'afternoon',
        time_window: '13:00-15:00',
        outdoor_safety: 'caution',
        mask_guidance: 'N95 on main roads',
        route_and_commute: 'Keep errands brief',
        tips: [
          makeMockTip({
            id: 'a1',
            title: 'Use fitted N95',
            action: 'Check seal before travel.',
            cost_level: 'under_500_inr',
            impact_action_key: 'n95_mask',
          }),
        ],
      },
      evening: {
        period: 'evening',
        time_window: '18:00-22:00',
        outdoor_safety: 'limit',
        mask_guidance: 'N95',
        route_and_commute: 'Metro/bus',
        tips: [
          makeMockTip({
            id: 'e1',
            title: 'Seal drafty windows',
            action: 'Use door sweeps at dusk.',
            impact_action_key: 'seal_drafts',
          }),
        ],
      },
    },
    indoor_hacks: options.indoorHacks ?? [
      makeMockTip({ id: 'h1', title: 'Wet mop daily', impact_action_key: 'wet_mop' }),
      makeMockTip({
        id: 'h2',
        title: 'Exhaust fan when cooking',
        impact_action_key: 'kitchen_exhaust',
      }),
      makeMockTip({
        id: 'h3',
        title: 'Corsi-Rosenthal filter',
        cost_level: 'purifier_level',
        effort_level: 'medium',
        impact_action_key: 'corsi_rosenthal_or_purifier',
      }),
    ],
    sustainable_alternatives: [
      makeMockTip({
        id: 's1',
        title: 'Take metro/bus',
        effort_level: 'medium',
        impact_action_key: 'commute_shift_metro_bus',
      }),
      makeMockTip({
        id: 's2',
        title: 'Zero open burning',
        impact_action_key: 'stop_open_burning',
      }),
    ],
    community_actions: [
      makeMockTip({
        id: 'c1',
        title: 'Electric heaters for guards',
        cost_level: 'under_500_inr',
        effort_level: 'medium',
        impact_action_key: 'stop_open_burning',
      }),
      makeMockTip({
        id: 'c2',
        title: 'Wet street sweeping',
        effort_level: 'medium',
        impact_tier: 'medium',
        impact_action_key: 'wet_mop',
      }),
    ],
  };
}

/** Intercepts `/api/plan` with a deterministic schema-valid fallback JSON payload. */
export async function mockPlanRoute(
  page: Page,
  options: Parameters<typeof buildMockPlanPayload>[0],
): Promise<void> {
  await page.route('**/api/plan', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(buildMockPlanPayload(options)),
    });
  });
}
