import { describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { DEFAULT_AIR_QUALITY, type ActionTip, type AirWisePlan } from '@airwise/shared';
import { useAirQuality } from '../src/hooks/useAirQuality.js';
import { useChat } from '../src/hooks/useChat.js';
import {
  resolveInitialDashboardState,
  useDashboardActions,
} from '../src/hooks/useDashboardActions.js';
import { useLocationSearch } from '../src/hooks/useLocationSearch.js';
import { usePlan } from '../src/hooks/usePlan.js';
import { useSimulation } from '../src/hooks/useSimulation.js';
import { DEFAULT_PROFILE } from '../src/lib/storage.js';

function makeTip(id: string): ActionTip {
  return {
    id,
    title: `Action ${id}`,
    action: `Perform ${id}`,
    why_it_matters: 'Cuts fine particle exposure indoors.',
    estimated_impact: 'Estimate: ~15% lower dose.',
    cost_level: 'free',
    effort_level: 'low',
    impact_tier: 'high',
    impact_action_key: 'wet_mop',
  };
}

const SAMPLE_PLAN: AirWisePlan = {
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
      tips: [makeTip('m1')],
    },
    afternoon: {
      period: 'afternoon',
      time_window: '13:00-16:00',
      outdoor_safety: 'safe',
      mask_guidance: 'None',
      route_and_commute: 'Walk',
      tips: [makeTip('a1')],
    },
    evening: {
      period: 'evening',
      time_window: '18:00-22:00',
      outdoor_safety: 'limit',
      mask_guidance: 'N95',
      route_and_commute: 'Metro',
      tips: [makeTip('e1')],
    },
  },
  indoor_hacks: [makeTip('h1')],
  sustainable_alternatives: [makeTip('s1')],
  community_actions: [makeTip('c1')],
};

describe('Async React hooks error handling, geolocation, search retry & null guards', () => {
  it('handles AbortError suppression, offline fallbacks, and geolocation failures across hooks', async () => {
    const simNull = renderHook(() => useSimulation(null));
    expect(simNull.result.current.displayedAirQuality).toBeNull();

    const abortErr = new Error('Aborted');
    abortErr.name = 'AbortError';
    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValueOnce(abortErr).mockRejectedValueOnce('non-error failure'),
    );
    const planHook = renderHook(() => usePlan(null, []));
    const onPlanError = vi.fn();
    expect(
      await act(() =>
        planHook.result.current.runPlanGeneration(
          DEFAULT_AIR_QUALITY,
          DEFAULT_PROFILE,
          onPlanError,
        ),
      ),
    ).toBeNull();
    expect(onPlanError).not.toHaveBeenCalled();

    await act(() =>
      planHook.result.current.runPlanGeneration(DEFAULT_AIR_QUALITY, DEFAULT_PROFILE, onPlanError),
    );
    expect(onPlanError).toHaveBeenCalled();

    const chatHook = renderHook(() => useChat([], 'en'));
    const onChatError = vi.fn();
    await act(() =>
      chatHook.result.current.submitQuestion({
        question: 'Skip',
        airQuality: null,
        profile: DEFAULT_PROFILE,
        plan: null,
        onError: onChatError,
      }),
    );
    expect(onChatError).not.toHaveBeenCalled();

    vi.stubGlobal('fetch', vi.fn().mockRejectedValueOnce('chat crash'));
    await act(() =>
      chatHook.result.current.submitQuestion({
        question: 'Hi',
        airQuality: DEFAULT_AIR_QUALITY,
        profile: DEFAULT_PROFILE,
        plan: null,
        onError: onChatError,
      }),
    );
    expect(onChatError).toHaveBeenCalledWith(
      'Service is temporarily unavailable. Please try again.',
    );

    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockRejectedValueOnce(abortErr)
        .mockRejectedValueOnce('offline')
        .mockResolvedValueOnce(new Response('bad', { status: 500 })),
    );
    const aqHook = renderHook(() => useAirQuality(null));
    const onAqErr = vi.fn();
    expect(
      await act(() =>
        aqHook.result.current.loadLocationAirQuality(
          DEFAULT_AIR_QUALITY.location,
          undefined,
          onAqErr,
        ),
      ),
    ).toBeNull();
    expect(onAqErr).not.toHaveBeenCalled();

    await act(() =>
      aqHook.result.current.loadLocationAirQuality(
        DEFAULT_AIR_QUALITY.location,
        undefined,
        onAqErr,
      ),
    );
    expect(onAqErr).toHaveBeenCalled();

    const fallback = await act(() =>
      aqHook.result.current.loadLocationAirQuality(
        DEFAULT_AIR_QUALITY.location,
        DEFAULT_AIR_QUALITY,
        onAqErr,
      ),
    );
    expect(fallback).toEqual(DEFAULT_AIR_QUALITY);

    Object.defineProperty(navigator, 'geolocation', { configurable: true, value: undefined });
    act(() => {
      aqHook.result.current.detectGeolocation(async () => Promise.resolve(), onAqErr);
    });
    expect(onAqErr).toHaveBeenCalledWith(expect.stringContaining('not supported'));

    const getCurrentPosition = vi
      .fn()
      .mockImplementationOnce((_ok: PositionCallback, fail: PositionErrorCallback) => {
        fail({ code: 2, PERMISSION_DENIED: 1 } as GeolocationPositionError);
      })
      .mockImplementationOnce((ok: PositionCallback) => {
        ok({ coords: { latitude: 28.61, longitude: 77.2 } } as GeolocationPosition);
      });
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: { getCurrentPosition },
    });

    const onGeoErr = vi.fn();
    act(() => {
      aqHook.result.current.detectGeolocation(async () => Promise.resolve(), onGeoErr);
    });
    expect(onGeoErr).toHaveBeenCalledWith(expect.stringContaining('Unable to detect'));

    vi.stubGlobal('fetch', vi.fn().mockRejectedValueOnce('reverse failed'));
    await act(async () => {
      aqHook.result.current.detectGeolocation(async () => Promise.resolve(), onGeoErr);
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(onGeoErr).toHaveBeenCalledWith('Service is temporarily unavailable. Please try again.');
  });

  it('recovers search state cleanly across not-found, 400 validation, and 502 retry modes', async () => {
    vi.useFakeTimers();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ results: [] }), { status: 200 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: 'Query invalid' }), { status: 400 }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: 'Upstream down' }), { status: 502 }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ results: [DEFAULT_AIR_QUALITY.location] }), { status: 200 }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: 'Upstream down' }), { status: 502 }),
      )
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: 'Still down' }), { status: 502 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ results: [DEFAULT_AIR_QUALITY.location] }), { status: 200 }),
      );
    vi.stubGlobal('fetch', fetchMock);

    const { result } = renderHook(() => useLocationSearch());
    expect(await act(() => result.current.retrySearch())).toBeNull();

    const none = await act(() => result.current.submitDirectLookup('Zzzz'));
    expect(none).toBeNull();
    expect(result.current.searchErrorKind).toBe('not_found');

    await act(() => result.current.submitDirectLookup('BadQ'));
    expect(result.current.searchErrorKind).toBe('custom');
    expect(result.current.canRetry).toBe(false);

    await act(() => result.current.submitDirectLookup('Delhi'));
    expect(result.current.searchErrorKind).toBe('unavailable');
    expect(result.current.canRetry).toBe(true);
    const recoveredSubmit = await act(() => result.current.retrySearch());
    expect(recoveredSubmit?.name).toBe('New Delhi');

    act(() => {
      result.current.setQuery('Mumbai');
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(350);
    });
    expect(result.current.canRetry).toBe(true);

    await act(() => result.current.retrySearch());
    expect(result.current.searchErrorKind).toBe('unavailable');
    await act(() => result.current.retrySearch());
    expect(result.current.results).toHaveLength(1);

    act(() => {
      result.current.setQuery('A');
    });
    expect(result.current.results).toEqual([]);
    vi.useRealTimers();
  });

  it('guards dashboard actions against missing airQuality and resets saved state cleanly', async () => {
    const saved = {
      profile: DEFAULT_PROFILE,
      airQuality: null,
      plan: SAMPLE_PLAN,
      adoptedTipIds: ['h1'],
      selectedPledges: ['wet_sweeping'],
      chatMessages: [],
      locale: 'hi' as const,
    };
    const resolved = resolveInitialDashboardState(saved);
    expect(resolved.hasSavedAq).toBe(false);
    expect(resolved.restoredBanner).toBe(true);
    expect(resolved.initialAq).toEqual(DEFAULT_AIR_QUALITY);

    const setLocale = vi.fn();
    const setProfile = vi.fn();
    const setSelectedPledges = vi.fn();
    const runPlanGeneration = vi.fn(async () => SAMPLE_PLAN);
    const submitQuestion = vi.fn(async () => Promise.resolve());

    const { result } = renderHook(() =>
      useDashboardActions({
        locale: 'en',
        setLocale,
        profile: DEFAULT_PROFILE,
        setProfile,
        airQuality: null,
        displayedAirQuality: null,
        plan: null,
        setSimulationMode: vi.fn(),
        loadLocationAirQuality: vi.fn(async () => DEFAULT_AIR_QUALITY),
        runPlanGeneration,
        submitQuestion,
        clearChat: vi.fn(),
        setSelectedPledges,
        setActiveScenarioId: vi.fn(),
        setRestoredBanner: vi.fn(),
        showError: vi.fn(),
        setStatusAnnouncement: vi.fn(),
      }),
    );

    act(() => {
      result.current.handleLocaleChange('es');
      result.current.handleSimulationChange('winter_smog');
      result.current.handleSubmitProfile();
      result.current.handleTogglePledge('wet_sweeping');
    });
    await act(() => result.current.handleSendChat('test'));

    expect(setLocale).toHaveBeenCalledWith('es');
    expect(runPlanGeneration).not.toHaveBeenCalled();
    expect(submitQuestion).not.toHaveBeenCalled();

    await act(async () => {
      result.current.handleResetSaved();
      await vi.waitFor(() => {
        expect(runPlanGeneration).toHaveBeenCalledTimes(1);
      });
    });

    const firstUpdater = setSelectedPledges.mock.calls[0]?.[0] as
      ((p: string[]) => string[]) | undefined;
    expect(firstUpdater?.(['wet_sweeping'])).toEqual([]);
    expect(firstUpdater?.([])).toEqual(['wet_sweeping']);
  });
});
