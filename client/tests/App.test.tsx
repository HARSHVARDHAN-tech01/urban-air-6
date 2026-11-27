import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import axe from 'axe-core';
import { DEMO_SCENARIOS, type AirWisePlan } from '@airwise/shared';
import { App } from '../src/App.js';

function createMockPlan(locale: 'en' | 'hi' = 'en'): AirWisePlan {
  return {
    generatedAt: '2026-11-27T06:00:00.000Z',
    locale,
    source: 'gemini',
    model: 'gemini-3.8-flash',
    notice: null,
    today_snapshot: {
      aqi_category: locale === 'hi' ? 'बेहद अस्वस्थ (292)' : 'Very Unhealthy (292)',
      plain_language_meaning:
        locale === 'hi'
          ? 'हवा में बहुत अधिक धुंध है; बाहर समय कम रखें।'
          : 'Dense winter smog is trapped near ground level.',
      who_is_most_at_risk: [locale === 'hi' ? 'अस्थमा के मरीज' : 'Children with asthma'],
      key_pollutant_driver: 'PM2.5 212 µg/m³',
      medical_disclaimer:
        locale === 'hi'
          ? 'यह चिकित्सीय सलाह नहीं है; डॉक्टर से परामर्श लें।'
          : 'Informational guidance only; consult a doctor for asthma.',
    },
    daily_routine: {
      morning: {
        period: 'morning',
        time_window: '06:00–10:00',
        outdoor_safety: 'avoid',
        mask_guidance: 'N95 required outdoors',
        route_and_commute: 'Avoid main road intersections',
        tips: [
          {
            id: 'm1',
            title: 'Shift outdoor walk to afternoon',
            action: 'Wait for warmer midday window.',
            why_it_matters: 'Thermal inversion traps morning smoke.',
            estimated_impact: 'Estimate: ~28% less outdoor PM2.5.',
            cost_level: 'free',
            effort_level: 'low',
            impact_tier: 'high',
            impact_action_key: 'avoid_peak_outdoor',
          },
        ],
      },
      afternoon: {
        period: 'afternoon',
        time_window: '13:00–16:00',
        outdoor_safety: 'limit',
        mask_guidance: 'Fitted N95 on busy roads',
        route_and_commute: 'Keep trips concise',
        tips: [
          {
            id: 'a1',
            title: 'Use sealed N95 mask',
            action: 'Check nose clip seal before leaving.',
            why_it_matters: 'Cloth masks do not filter PM2.5.',
            estimated_impact: 'Estimate: ~75% outdoor PM2.5 filtration.',
            cost_level: 'under_500_inr',
            effort_level: 'low',
            impact_tier: 'high',
            impact_action_key: 'n95_mask',
          },
        ],
      },
      evening: {
        period: 'evening',
        time_window: '17:30–22:00',
        outdoor_safety: 'avoid',
        mask_guidance: 'Wear N95 if traveling',
        route_and_commute: 'Prefer metro over open road',
        tips: [
          {
            id: 'e1',
            title: 'Seal window gaps before dusk',
            action: 'Place rolled damp towel under leaky doors.',
            why_it_matters: 'Nighttime cooling spikes PM2.5 infiltration.',
            estimated_impact: 'Estimate: ~22% lower indoor infiltration.',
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
        title: 'Wet mop instead of dry broom',
        action: 'Use damp microfiber mop daily.',
        why_it_matters: 'Prevents settled dust resuspension.',
        estimated_impact: 'Estimate: ~15% indoor dust reduction.',
        cost_level: 'free',
        effort_level: 'low',
        impact_tier: 'high',
        impact_action_key: 'wet_mop',
      },
      {
        id: 'h2',
        title: 'Run kitchen exhaust fan',
        action: 'Ventilate cooking smoke outdoors.',
        why_it_matters: 'Frying spikes indoor PM2.5.',
        estimated_impact: 'Estimate: ~18% lower cooking peaks.',
        cost_level: 'free',
        effort_level: 'low',
        impact_tier: 'high',
        impact_action_key: 'kitchen_exhaust',
      },
      {
        id: 'h3',
        title: 'DIY Corsi-Rosenthal filter',
        action: 'Pair box fan with MERV-13 filter.',
        why_it_matters: 'Mechanical filtration removes fine PM2.5.',
        estimated_impact: 'Estimate: ~48% bedroom PM2.5 drop.',
        cost_level: 'purifier_level',
        effort_level: 'medium',
        impact_tier: 'high',
        impact_action_key: 'corsi_rosenthal_or_purifier',
      },
    ],
    sustainable_alternatives: [
      {
        id: 's1',
        title: 'Switch car commute to metro',
        action: 'Take metro 3+ days a week.',
        why_it_matters: 'Lowers tailpipe NO2 and CO2.',
        estimated_impact: 'Estimate: saves ~2.9 kg CO2e/day.',
        cost_level: 'free',
        effort_level: 'medium',
        impact_tier: 'high',
        impact_action_key: 'commute_shift_metro_bus',
      },
      {
        id: 's2',
        title: 'Avoid open leaf or waste burning',
        action: 'Compost dry leaves instead of burning.',
        why_it_matters: 'Open burning creates dense neighborhood smoke.',
        estimated_impact: 'Estimate: ~180g CO2e avoided.',
        cost_level: 'free',
        effort_level: 'low',
        impact_tier: 'high',
        impact_action_key: 'stop_open_burning',
      },
    ],
    community_actions: [
      {
        id: 'c1',
        title: 'RWA guardroom electric heaters',
        action: 'Supply heaters to stop night wood fires.',
        why_it_matters: 'Keeps ground-floor smoke out of apartments.',
        estimated_impact: 'Estimate: eliminates gate bonfire smoke.',
        cost_level: 'under_500_inr',
        effort_level: 'medium',
        impact_tier: 'high',
        impact_action_key: 'stop_open_burning',
      },
      {
        id: 'c2',
        title: 'Damp street sweeping',
        action: 'Sprinkle water before sweeping driveways.',
        why_it_matters: 'Reduces PM10 resuspension.',
        estimated_impact: 'Estimate: lower dust clouds.',
        cost_level: 'free',
        effort_level: 'medium',
        impact_tier: 'medium',
        impact_action_key: 'wet_mop',
      },
    ],
  };
}

describe('AirWise React UI & Accessibility', () => {
  beforeEach(() => {
    localStorage.clear();

    // Provide matchMedia stub for jsdom
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    });

    // Inject color-scheme meta tag expected by theme module
    if (!document.querySelector('meta[name="color-scheme"]')) {
      const meta = document.createElement('meta');
      meta.name = 'color-scheme';
      meta.content = 'light dark';
      document.head.appendChild(meta);
    }

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.includes('/api/air-quality')) {
          return new Response(JSON.stringify(DEMO_SCENARIOS[0].fallbackAirQuality), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        }
        if (url.includes('/api/plan')) {
          const body = init?.body ? (JSON.parse(String(init.body)) as { profile?: { locale?: 'en' | 'hi' } }) : {};
          const loc = body.profile?.locale === 'hi' ? 'hi' : 'en';
          return new Response(JSON.stringify(createMockPlan(loc)), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        }
        if (url.includes('/api/chat')) {
          return new Response(
            JSON.stringify({
              reply: 'Keep outdoor play indoors today due to high PM2.5.',
              source: 'gemini',
              disclaimer: 'Not medical advice.',
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          );
        }
        return new Response(JSON.stringify({ results: [] }), { status: 200 });
      }),
    );
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('renders live dashboard, toggles language and dark mode, updates impact score, and passes axe WCAG checks', async () => {
    const { container } = render(<App />);

    // Wait for lazy-loaded Plan + Impact sections to render
    await waitFor(
      () => {
        expect(screen.getByRole('heading', { name: 'Your Personalized Action Plan' })).toBeTruthy();
        expect(
          screen.getByRole('heading', { name: 'Impact Explainer: Your Choices in Numbers' }),
        ).toBeTruthy();
        expect(
          screen.getByRole('heading', { name: '24-Hour Exposure & Ventilation Schedule' }),
        ).toBeTruthy();
      },
      { timeout: 5000 },
    );

    // Verify zero WCAG structural/ARIA/label/heading-order violations via axe-core
    const axeResults = await axe.run(container, {
      rules: {
        // jsdom does not perform layout painting / CSS variable color resolution
        'color-contrast': { enabled: false },
      },
    });
    expect(axeResults.violations).toEqual([]);

    // Toggle an adopted action and verify count updates
    const adoptButtons = screen.getAllByRole('button', { name: /I'll do this today/i });
    expect(adoptButtons.length).toBeGreaterThan(0);
    fireEvent.click(adoptButtons[0]!);
    expect(screen.getByText(/4 \/ 10 actions adopted/i)).toBeTruthy();

    // Toggle dark mode and verify <meta name="color-scheme"> updates
    const themeBtn = screen.getByRole('button', { name: /Toggle color theme/i });
    fireEvent.click(themeBtn);
    const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
    expect(meta?.content).toBe('dark');

    // Toggle Hindi language and verify UI switches cleanly
    const hiBtn = screen.getByRole('button', { name: 'हिन्दी' });
    fireEvent.click(hiBtn);
    await waitFor(
      () => {
        expect(screen.getByText('सर्दियों के स्मॉग में सुरक्षित सांस लें')).toBeTruthy();
        expect(document.documentElement.dir).toBe('ltr');
      },
      { timeout: 5000 },
    );

    // Toggle Arabic language and verify RTL layout switching
    const arBtn = screen.getByRole('button', { name: 'العربية' });
    fireEvent.click(arBtn);
    await waitFor(
      () => {
        expect(document.documentElement.lang).toBe('ar');
        expect(document.documentElement.dir).toBe('rtl');
      },
      { timeout: 5000 },
    );
  });
});

