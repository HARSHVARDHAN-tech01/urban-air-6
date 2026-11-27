import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_AIR_QUALITY, EN_TRANSLATIONS, type AirWisePlan } from '@airwise/shared';
import { useAirQuality } from '../src/hooks/useAirQuality.js';
import { useChat } from '../src/hooks/useChat.js';
import { usePlan } from '../src/hooks/usePlan.js';
import { DEFAULT_PROFILE } from '../src/lib/storage.js';

const MOCK_PLAN: AirWisePlan = {
  generatedAt: '2026-11-27T06:00:00Z',
  locale: 'en',
  source: 'fallback',
  model: 'deterministic-fallback',
  notice: null,
  today_snapshot: {
    aqi_category: 'Severe',
    plain_language_meaning: 'Heavy smog.',
    who_is_most_at_risk: ['Children'],
    key_pollutant_driver: 'PM2.5',
    medical_disclaimer: 'Consult doctor.',
  },
  daily_routine: {
    morning: {
      period: 'morning',
      time_window: '06-10',
      outdoor_safety: 'avoid',
      mask_guidance: 'N95',
      route_and_commute: 'Indoors',
      tips: [],
    },
    afternoon: {
      period: 'afternoon',
      time_window: '13-16',
      outdoor_safety: 'caution',
      mask_guidance: 'N95',
      route_and_commute: 'Brief',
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
  indoor_hacks: [],
  sustainable_alternatives: [],
  community_actions: [],
};

describe('React hooks error handling, geolocation, plan adoption, and chat', () => {
  it('handles useAirQuality geolocation granted, permission denied, and unsupported browser', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(JSON.stringify({ location: DEFAULT_AIR_QUALITY.location }), { status: 200 }),
      ),
    );

    const { result } = renderHook(() => useAirQuality(null));
    const onResolved = vi.fn().mockResolvedValue(undefined);
    const onError = vi.fn();

    // Unsupported navigator.geolocation
    Object.defineProperty(navigator, 'geolocation', { value: undefined, configurable: true });
    act(() => {
      result.current.detectGeolocation(onResolved, onError);
    });
    expect(onError).toHaveBeenCalledWith(expect.stringMatching(/not supported/i));

    // Permission denied
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: {
        getCurrentPosition: (_ok: PositionCallback, err: PositionErrorCallback) =>
          err({ code: 1, PERMISSION_DENIED: 1, message: 'Denied' } as GeolocationPositionError),
      },
    });
    act(() => {
      result.current.detectGeolocation(onResolved, onError);
    });
    expect(onError).toHaveBeenCalledWith(expect.stringMatching(/declined/i));

    // Granted geolocation
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: {
        getCurrentPosition: (ok: PositionCallback) =>
          void ok({ coords: { latitude: 28.61, longitude: 77.2 } } as GeolocationPosition),
      },
    });
    await act(async () => {
      result.current.detectGeolocation(onResolved, onError);
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(onResolved).toHaveBeenCalledWith(expect.objectContaining({ name: 'New Delhi' }));
  });

  it('surfaces loadLocationAirQuality errors when offlineFallback is absent', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ error: 'Net down' }), { status: 502 })),
    );
    const { result } = renderHook(() => useAirQuality(null));
    const onError = vi.fn();
    const res = await act(() =>
      result.current.loadLocationAirQuality(DEFAULT_AIR_QUALITY.location, undefined, onError),
    );
    expect(res).toBeNull();
    expect(onError).toHaveBeenCalledWith('Net down');
  });

  it('handles usePlan generation error and toggleAdoptTip', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ error: 'Rate limited' }), { status: 429 })),
    );
    const { result } = renderHook(() => usePlan(MOCK_PLAN, ['m1']));
    const onError = vi.fn();

    await act(async () => {
      await result.current.runPlanGeneration(DEFAULT_AIR_QUALITY, DEFAULT_PROFILE, onError);
    });
    expect(onError).toHaveBeenCalledWith('Rate limited');

    act(() => {
      result.current.toggleAdoptTip('m1');
      result.current.toggleAdoptTip('h1');
    });
    expect(result.current.adoptedTipIds).toEqual(['h1']);
  });

  it('submits questions, records assistant responses, handles chat failures, and clears chat in useChat', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              reply: EN_TRANSLATIONS.chatSend ? 'Stay indoors with N95.' : '',
              source: 'fallback',
              disclaimer: 'Not medical advice.',
            }),
            { status: 200 },
          ),
      ),
    );

    const { result } = renderHook(() => useChat([], 'en'));
    const onError = vi.fn();

    await act(async () => {
      await result.current.submitQuestion({
        question: 'Safe to walk?',
        airQuality: DEFAULT_AIR_QUALITY,
        profile: DEFAULT_PROFILE,
        plan: MOCK_PLAN,
        onError,
      });
    });
    expect(result.current.chatMessages).toHaveLength(2);
    expect(result.current.chatMessages[1]?.source).toBe('fallback');

    act(() => {
      result.current.clearChat();
    });
    expect(result.current.chatMessages).toHaveLength(0);

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ error: 'Chat error' }), { status: 500 })),
    );
    await act(async () => {
      await result.current.submitQuestion({
        question: 'Retry?',
        airQuality: DEFAULT_AIR_QUALITY,
        profile: DEFAULT_PROFILE,
        plan: null,
        onError,
      });
    });
    expect(onError).toHaveBeenCalledWith('Chat error');
  });
});
