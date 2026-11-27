import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import axe from 'axe-core';
import {
  DEFAULT_AIR_QUALITY,
  DEMO_SCENARIOS,
  EN_TRANSLATIONS,
  type AirWisePlan,
} from '@airwise/shared';
import { App } from '../src/App.js';
import { AqiHero } from '../src/components/AqiHero.js';
import * as api from '../src/lib/api.js';
import {
  clearPersistedState,
  loadPersistedState,
  savePersistedState,
  DEFAULT_PROFILE,
} from '../src/lib/storage.js';
import {
  getEffectiveTheme,
  getStoredThemePreference,
  toggleColorScheme,
} from '../src/lib/theme.js';

function createMockPlan(locale: 'en' | 'hi' = 'en'): AirWisePlan {
  const tip = (id: string) => ({
    id,
    title: `Action ${id}`,
    action: `Take step ${id}`,
    why_it_matters: 'Cuts winter PM2.5 exposure.',
    estimated_impact: 'Estimate: ~20% PM2.5 avoided.',
    cost_level: 'free' as const,
    effort_level: 'low' as const,
    impact_tier: 'high' as const,
    impact_action_key: 'seal_drafts' as const,
  });

  return {
    generatedAt: '2026-11-27T06:00:00.000Z',
    locale,
    source: 'gemini',
    model: 'gemini-3.8-flash',
    notice: null,
    today_snapshot: {
      aqi_category: locale === 'hi' ? 'बेहद अस्वस्थ (292)' : 'Very Unhealthy (292)',
      plain_language_meaning:
        locale === 'hi' ? 'हवा में बहुत धुंध है।' : 'Dense winter smog near ground.',
      who_is_most_at_risk: [locale === 'hi' ? 'अस्थमा के मरीज' : 'Children with asthma'],
      key_pollutant_driver: 'PM2.5 212 µg/m³',
      medical_disclaimer: 'Informational guidance only; consult a doctor.',
    },
    daily_routine: {
      morning: {
        period: 'morning',
        time_window: '06:00–10:00',
        outdoor_safety: 'avoid',
        mask_guidance: 'N95',
        route_and_commute: 'Avoid traffic',
        tips: [tip('m1')],
      },
      afternoon: {
        period: 'afternoon',
        time_window: '13:00–16:00',
        outdoor_safety: 'caution',
        mask_guidance: 'N95',
        route_and_commute: 'Brief errands',
        tips: [tip('a1')],
      },
      evening: {
        period: 'evening',
        time_window: '17:30–22:00',
        outdoor_safety: 'avoid',
        mask_guidance: 'N95',
        route_and_commute: 'Metro',
        tips: [tip('e1')],
      },
    },
    indoor_hacks: [tip('h1'), tip('h2'), tip('h3')],
    sustainable_alternatives: [tip('s1'), tip('s2')],
    community_actions: [tip('c1'), tip('c2')],
  };
}

describe('Client storage, theme helpers, API client, and AqiHero states', () => {
  it('handles localStorage persistence, corrupted JSON fallback, and clearPersistedState cleanly', () => {
    expect(loadPersistedState()).toBeNull();
    localStorage.setItem('airwise-state-v1', '{broken-json');
    expect(loadPersistedState()).toBeNull();
    localStorage.setItem('airwise-state-v1', JSON.stringify({ nope: true }));
    expect(loadPersistedState()).toBeNull();

    localStorage.setItem(
      'airwise-state-v1',
      JSON.stringify({
        profile: DEFAULT_PROFILE,
        adoptedTipIds: 'invalid',
        selectedPledges: 'invalid',
        chatMessages: 'invalid',
        locale: 'xx',
      }),
    );
    const normalized = loadPersistedState();
    expect(normalized?.locale).toBe('en');
    expect(normalized?.adoptedTipIds).toEqual([]);
    expect(normalized?.selectedPledges).toEqual(['no_waste_burning', 'wet_sweeping']);

    savePersistedState({
      profile: DEFAULT_PROFILE,
      airQuality: DEFAULT_AIR_QUALITY,
      plan: null,
      adoptedTipIds: ['m1'],
      selectedPledges: ['carpool'],
      chatMessages: [],
      locale: 'en',
    });

    const restored = loadPersistedState();
    expect(restored?.adoptedTipIds).toEqual(['m1']);
    clearPersistedState();
    expect(loadPersistedState()).toBeNull();

    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceeded');
    });
    expect(() =>
      savePersistedState({
        profile: DEFAULT_PROFILE,
        airQuality: null,
        plan: null,
        adoptedTipIds: [],
        selectedPledges: [],
        chatMessages: [],
        locale: 'en',
      }),
    ).not.toThrow();
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('Blocked');
    });
    expect(() => clearPersistedState()).not.toThrow();
  });

  it('manages theme toggles across light, dark, system overrides, and blocked storage', () => {
    expect(getStoredThemePreference()).toBe('system');
    localStorage.setItem('airwise-color-scheme', 'dark');
    expect(getStoredThemePreference()).toBe('dark');
    expect(getEffectiveTheme('system', true)).toBe('dark');
    expect(getEffectiveTheme('system', false)).toBe('light');

    const toLight = toggleColorScheme('dark', false);
    expect(toLight).toBe('system');
    const toDark = toggleColorScheme('system', false);
    expect(toDark).toBe('dark');

    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('Blocked');
    });
    expect(getStoredThemePreference()).toBe('system');
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('Blocked');
    });
    expect(() => toggleColorScheme('system', false)).not.toThrow();
  });

  it('parses API client responses and surfaces readable HTTP error messages', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes('/api/locations/reverse')) {
          return new Response(JSON.stringify({ location: DEFAULT_AIR_QUALITY.location }), {
            status: 200,
          });
        }
        return new Response(JSON.stringify({ error: 'Upstream offline' }), { status: 502 });
      }),
    );

    const loc = await api.reverseLookupLocation(28.61, 77.2);
    expect(loc.name).toBe('New Delhi');

    await expect(api.fetchAirQuality({ latitude: 28.61, longitude: 77.2 })).rejects.toThrow(
      'Upstream offline',
    );
  });

  it('renders AqiHero loading skeleton and missing telemetry N/A fallback', async () => {
    const { container, rerender } = render(
      <AqiHero t={EN_TRANSLATIONS} locale="en" airQuality={null} isLoading={true} />,
    );
    expect(container.querySelector('[aria-busy="true"]')).toBeTruthy();

    rerender(<AqiHero t={EN_TRANSLATIONS} locale="en" airQuality={null} isLoading={false} />);
    expect(container.textContent).toBe('');

    const partialAq = {
      ...DEFAULT_AIR_QUALITY,
      hourly: [],
      bestOutdoorWindow: null,
      current: {
        usAqi: null,
        europeanAqi: null,
        pm25: null,
        pm10: null,
        no2: null,
        o3: null,
        temperatureC: null,
        humidityPct: null,
        windSpeedKmh: null,
      },
    };
    rerender(<AqiHero t={EN_TRANSLATIONS} locale="en" airQuality={partialAq} isLoading={false} />);
    expect(screen.getByLabelText(/US AQI unavailable/)).toBeTruthy();
  });
});

describe('Full AirWise App end-to-end client flow and WCAG axe check', () => {
  it('boots dashboard, runs axe audit, switches theme/Hindi/Arabic RTL, toggles simulation, and chats', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.includes('/api/air-quality')) {
          return new Response(JSON.stringify(DEMO_SCENARIOS[0]!.fallbackAirQuality), {
            status: 200,
          });
        }
        if (url.includes('/api/plan')) {
          const body = init?.body
            ? (JSON.parse(String(init.body)) as { profile?: { locale?: 'en' | 'hi' } })
            : {};
          return new Response(
            JSON.stringify(createMockPlan(body.profile?.locale === 'hi' ? 'hi' : 'en')),
            {
              status: 200,
            },
          );
        }
        if (url.includes('/api/chat')) {
          return new Response(
            JSON.stringify({
              reply: 'Keep outdoor play indoors today due to high PM2.5.',
              source: 'gemini',
              disclaimer: 'Not medical advice.',
            }),
            { status: 200 },
          );
        }
        return new Response(JSON.stringify({ results: [] }), { status: 200 });
      }),
    );

    const { container } = render(<App />);

    await waitFor(
      () => {
        expect(screen.getByRole('heading', { name: EN_TRANSLATIONS.planHeading })).toBeTruthy();
        expect(screen.getByRole('heading', { name: EN_TRANSLATIONS.impactHeading })).toBeTruthy();
        expect(screen.getByRole('heading', { name: EN_TRANSLATIONS.hourlyTitle })).toBeTruthy();
      },
      { timeout: 6000 },
    );

    const axeResults = await axe.run(container, {
      rules: { 'color-contrast': { enabled: false } },
    });
    expect(axeResults.violations).toEqual([]);

    // Simulation mode toggles clearly
    fireEvent.click(screen.getByRole('button', { name: EN_TRANSLATIONS.simulateClearBtn }));
    expect(screen.getAllByText(EN_TRANSLATIONS.simulatedBadge).length).toBeGreaterThanOrEqual(1);

    // Switch scenario, reset data, submit profile, and send chat question cleanly inside App
    fireEvent.click(screen.getByRole('button', { name: new RegExp(DEMO_SCENARIOS[1]!.title.en) }));
    fireEvent.submit(
      screen.getByRole('button', { name: EN_TRANSLATIONS.generatePlanBtn }).closest('form')!,
    );
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Safe indoors?' } });
    fireEvent.click(screen.getByRole('button', { name: EN_TRANSLATIONS.chatSend }));
    await waitFor(() => {
      expect(screen.getByText(/Keep outdoor play indoors/)).toBeTruthy();
    });

    // Dark mode updates meta tag
    fireEvent.click(screen.getByRole('button', { name: /Toggle color theme/i }));
    expect(document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]')?.content).toBe(
      'dark',
    );

    // Reset saved data button
    fireEvent.click(screen.getByRole('button', { name: EN_TRANSLATIONS.clearSavedData }));

    // Hindi switch
    fireEvent.click(screen.getByRole('button', { name: /हिन्दी/ }));
    await waitFor(() => {
      expect(screen.getByText('सर्दियों के स्मॉग में सुरक्षित सांस लें')).toBeTruthy();
      expect(document.documentElement.dir).toBe('ltr');
    });

    // Arabic RTL switch
    fireEvent.click(screen.getByRole('button', { name: /العربية/ }));
    await waitFor(() => {
      expect(document.documentElement.lang).toBe('ar');
      expect(document.documentElement.dir).toBe('rtl');
    });
  }, 15000);

  it('restores saved localStorage plan, toggles pledges, dismisses saved/error banners cleanly', async () => {
    savePersistedState({
      profile: DEFAULT_PROFILE,
      airQuality: DEFAULT_AIR_QUALITY,
      plan: createMockPlan('en'),
      adoptedTipIds: ['m1'],
      selectedPledges: ['carpool'],
      chatMessages: [],
      locale: 'en',
    });

    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(JSON.stringify({ error: 'Upstream unavailable' }), { status: 502 }),
      ),
    );

    render(<App />);
    await waitFor(
      () => {
        expect(screen.getByText(EN_TRANSLATIONS.savedBanner)).toBeTruthy();
      },
      { timeout: 6000 },
    );

    fireEvent.click(screen.getByRole('button', { name: EN_TRANSLATIONS.errorDismiss }));
    expect(screen.queryByText(EN_TRANSLATIONS.savedBanner)).toBeNull();

    // Toggle a Community Hub pledge
    const carpoolBtn = screen.getByRole('button', { name: /Shared school\/office carpool/i });
    fireEvent.click(carpoolBtn);
    fireEvent.click(carpoolBtn);

    // Submit profile form against failing API -> triggers alert error banner and dismisses cleanly
    fireEvent.submit(
      screen.getByRole('button', { name: EN_TRANSLATIONS.generatePlanBtn }).closest('form')!,
    );
    await waitFor(() => {
      expect(screen.getByText('Upstream unavailable')).toBeTruthy();
    });
    fireEvent.click(screen.getByRole('button', { name: EN_TRANSLATIONS.errorDismiss }));
    expect(screen.queryByText('Upstream unavailable')).toBeNull();
  }, 12000);
});
