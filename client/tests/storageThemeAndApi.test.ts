import { describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { DEFAULT_AIR_QUALITY, type ActionTip, type AirWisePlan } from '@airwise/shared';
import { useTheme } from '../src/hooks/useTheme.js';
import {
  ApiRequestError,
  fetchAirQuality,
  generatePlan,
  searchCities,
  sendChatMessage,
} from '../src/lib/api.js';
import { reportClientError } from '../src/lib/logger.js';
import {
  DEFAULT_PROFILE,
  clearPersistedState,
  loadPersistedState,
  savePersistedState,
} from '../src/lib/storage.js';
import {
  THEME_STORAGE_KEY,
  applyThemeMeta,
  getSystemDarkPreference,
  toggleColorScheme,
} from '../src/lib/theme.js';

function makeTip(id: string, cost: ActionTip['cost_level']): ActionTip {
  return {
    id,
    title: `Action ${id}`,
    action: `Perform ${id}`,
    why_it_matters: 'Cuts fine particle exposure indoors.',
    estimated_impact: 'Estimate: ~15% lower dose.',
    cost_level: cost,
    effort_level: 'low',
    impact_tier: 'high',
    impact_action_key: 'wet_mop',
  };
}

const SAMPLE_GEMINI_PLAN: AirWisePlan = {
  generatedAt: '2026-11-27T06:00:00Z',
  locale: 'en',
  source: 'gemini',
  model: 'gemini-3.8-flash',
  today_snapshot: {
    aqi_category: 'Moderate',
    plain_language_meaning: 'Light haze in early hours.',
    who_is_most_at_risk: ['Asthma patients'],
    key_pollutant_driver: 'PM2.5 22 µg/m³',
    medical_disclaimer: 'Informational guidance only.',
  },
  daily_routine: {
    morning: {
      period: 'morning',
      time_window: '06:00-10:00',
      outdoor_safety: 'caution',
      mask_guidance: 'Optional',
      route_and_commute: 'Park path',
      tips: [makeTip('m1', 'free')],
    },
    afternoon: {
      period: 'afternoon',
      time_window: '13:00-16:00',
      outdoor_safety: 'safe',
      mask_guidance: 'None',
      route_and_commute: 'Walk',
      tips: [makeTip('a1', 'free')],
    },
    evening: {
      period: 'evening',
      time_window: '18:00-22:00',
      outdoor_safety: 'limit',
      mask_guidance: 'N95',
      route_and_commute: 'Metro',
      tips: [makeTip('e1', 'free')],
    },
  },
  indoor_hacks: [makeTip('h1', 'free')],
  sustainable_alternatives: [makeTip('s1', 'free')],
  community_actions: [makeTip('c1', 'free')],
};

describe('Client storage resilience, logger, theme, and API error mapping', () => {
  it('logs client boundary errors and handles corrupted or blocked localStorage gracefully', () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const errObj = new Error('render boom');
    reportClientError('AppBoundary', errObj, 'stack');
    expect(errSpy).toHaveBeenCalledWith('[AirWise AppBoundary]', errObj, 'stack');

    localStorage.setItem('airwise-state-v1', '{bad-json');
    expect(loadPersistedState()).toBeNull();
    localStorage.setItem('airwise-state-v1', '[]');
    expect(loadPersistedState()).toBeNull();
    localStorage.setItem('airwise-state-v1', JSON.stringify({ locale: 'hi' }));
    expect(loadPersistedState()).toBeNull();

    localStorage.setItem(
      'airwise-state-v1',
      JSON.stringify({
        profile: { householdType: 'students', homeType: 'invalid' },
        airQuality: 'not-object',
        plan: [],
        adoptedTipIds: [123, 'tip1'],
        selectedPledges: 'invalid',
        chatMessages: 'invalid',
        locale: 'fr',
      }),
    );
    const loaded = loadPersistedState();
    expect(loaded?.profile.householdType).toBe('students');
    expect(loaded?.profile.homeType).toEqual(DEFAULT_PROFILE.homeType);
    expect(loaded?.adoptedTipIds).toEqual(['tip1']);
    expect(loaded?.selectedPledges).toEqual(['no_waste_burning', 'wet_sweeping']);
    expect(loaded?.chatMessages).toEqual([]);
    expect(loaded?.locale).toBe('en');

    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('blocked');
    });

    expect(loadPersistedState()).toBeNull();
    expect(() => {
      savePersistedState({
        profile: DEFAULT_PROFILE,
        airQuality: null,
        plan: null,
        adoptedTipIds: [],
        selectedPledges: [],
        chatMessages: [],
        locale: 'en',
      });
    }).not.toThrow();
    expect(() => {
      clearPersistedState();
    }).not.toThrow();

    expect(toggleColorScheme('light', false)).toBe('dark');
    expect(toggleColorScheme('light', true)).toBe('system');
    expect(toggleColorScheme('dark', true)).toBe('light');
    vi.restoreAllMocks();

    Object.defineProperty(window, 'matchMedia', { writable: true, value: undefined });
    expect(getSystemDarkPreference()).toBe(false);

    vi.spyOn(document, 'querySelector').mockReturnValue(null);
    expect(() => {
      applyThemeMeta('dark');
    }).not.toThrow();
  });

  it('synchronizes useTheme across matchMedia changes and cross-tab storage events', () => {
    let mediaListener: ((e: MediaQueryListEvent) => void) | null = null;
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        addEventListener: vi.fn((_ev: string, cb: (e: MediaQueryListEvent) => void) => {
          mediaListener = cb;
        }),
        removeEventListener: vi.fn(),
      })),
    });

    const { result, unmount } = renderHook(() => useTheme());
    expect(result.current.effectiveTheme).toBe('light');

    act(() => {
      mediaListener?.({ matches: true } as MediaQueryListEvent);
    });
    expect(result.current.effectiveTheme).toBe('dark');

    localStorage.setItem(THEME_STORAGE_KEY, 'light');
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: 'unrelated-key' }));
      window.dispatchEvent(new StorageEvent('storage', { key: THEME_STORAGE_KEY }));
    });
    expect(result.current.themePref).toBe('light');

    act(() => {
      result.current.toggleTheme();
    });
    expect(result.current.themePref).toBe('system');
    expect(result.current.effectiveTheme).toBe('dark');
    unmount();
  });

  it('preserves AbortError, handles non-JSON 500s, and parses structured API error payloads', async () => {
    const abortErr = new Error('Aborted');
    abortErr.name = 'AbortError';
    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValueOnce(abortErr).mockRejectedValueOnce('socket hangup'),
    );
    await expect(searchCities('Delhi')).rejects.toMatchObject({ name: 'AbortError' });
    await expect(searchCities('Delhi')).rejects.toMatchObject({
      name: 'ApiRequestError',
      isUnavailable: true,
    });

    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(new Response('null', { status: 200 }))
        .mockResolvedValueOnce(new Response('Upstream crashed', { status: 500 }))
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ error: 'Invalid lat' }), { status: 400 }),
        )
        .mockResolvedValueOnce(new Response(JSON.stringify({ error: 503 }), { status: 502 }))
        .mockResolvedValueOnce(new Response(JSON.stringify(SAMPLE_GEMINI_PLAN), { status: 200 }))
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ reply: 'ok', source: 'gemini' }), { status: 200 }),
        ),
    );

    await expect(fetchAirQuality(DEFAULT_AIR_QUALITY.location)).rejects.toBeInstanceOf(
      ApiRequestError,
    );
    await expect(fetchAirQuality(DEFAULT_AIR_QUALITY.location)).rejects.toMatchObject({
      isUnavailable: true,
      status: 500,
    });
    await expect(fetchAirQuality(DEFAULT_AIR_QUALITY.location)).rejects.toMatchObject({
      message: 'Invalid lat',
      isUnavailable: false,
      status: 400,
    });
    await expect(fetchAirQuality(DEFAULT_AIR_QUALITY.location)).rejects.toMatchObject({
      isUnavailable: true,
      status: 502,
    });

    const plan = await generatePlan(DEFAULT_PROFILE, DEFAULT_AIR_QUALITY);
    expect(plan.source).toBe('gemini');
    const chat = await sendChatMessage({
      message: 'hi',
      locale: 'en',
      profile: DEFAULT_PROFILE,
      airQuality: DEFAULT_AIR_QUALITY,
      history: [],
    });
    expect(chat.reply).toBe('ok');
  });
});
