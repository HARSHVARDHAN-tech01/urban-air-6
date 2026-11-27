import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import {
  DEFAULT_AIR_QUALITY,
  EN_TRANSLATIONS,
  type ActionTip,
  type AirQualityData,
  type AirWisePlan,
} from '@airwise/shared';
import { AqiHero } from '../src/components/AqiHero.js';
import { ChatSection } from '../src/components/ChatSection.js';
import { CommuteComparison } from '../src/components/CommuteComparison.js';
import { ErrorBoundary } from '../src/components/ErrorBoundary.js';
import { HourlySchedule } from '../src/components/HourlySchedule.js';
import { LocationSearch } from '../src/components/LocationSearch.js';
import { PlanSection } from '../src/components/PlanSection.js';
import { ProfileForm } from '../src/components/ProfileForm.js';
import { resolveDropdownKeyIndex } from '../src/components/search/LocationResults.js';
import { useAirQuality } from '../src/hooks/useAirQuality.js';
import { useChat } from '../src/hooks/useChat.js';
import {
  useDashboardActions,
  resolveInitialDashboardState,
} from '../src/hooks/useDashboardActions.js';
import { useLocationSearch } from '../src/hooks/useLocationSearch.js';
import { usePlan } from '../src/hooks/usePlan.js';
import { useSimulation } from '../src/hooks/useSimulation.js';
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

const GEMINI_PLAN: AirWisePlan = {
  generatedAt: '2026-11-27T06:00:00Z',
  locale: 'en',
  source: 'gemini',
  model: 'gemini-2.5-flash',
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

describe('Client Edge Branches, Storage, Theme, API & Error Recovery', () => {
  it('covers logger, storage corruption/exceptions, and theme fallbacks', () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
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
    expect(() => clearPersistedState()).not.toThrow();

    expect(toggleColorScheme('light', false)).toBe('dark');
    expect(toggleColorScheme('light', true)).toBe('system');
    expect(toggleColorScheme('dark', true)).toBe('light');
    vi.restoreAllMocks();

    Object.defineProperty(window, 'matchMedia', { writable: true, value: undefined });
    expect(getSystemDarkPreference()).toBe(false);

    vi.spyOn(document, 'querySelector').mockReturnValue(null);
    expect(() => applyThemeMeta('dark')).not.toThrow();
  });

  it('synchronizes useTheme across matchMedia and cross-tab storage events', () => {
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

  it('handles AbortError, non-JSON 500, and non-string API error payloads cleanly', async () => {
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
        .mockResolvedValueOnce(new Response(JSON.stringify(GEMINI_PLAN), { status: 200 }))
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

  it('covers useSimulation, usePlan, useChat, and useAirQuality fallback & error paths', async () => {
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
      aqHook.result.current.detectGeolocation(
        vi.fn(async () => {}),
        onAqErr,
      );
    });
    expect(onAqErr).toHaveBeenCalledWith(expect.stringContaining('not supported'));

    const getCurrentPosition = vi
      .fn()
      .mockImplementationOnce((_ok: PositionCallback, fail: PositionErrorCallback) =>
        fail({ code: 2, PERMISSION_DENIED: 1 } as GeolocationPositionError),
      )
      .mockImplementationOnce((ok: PositionCallback) =>
        ok({ coords: { latitude: 28.61, longitude: 77.2 } } as GeolocationPosition),
      );
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: { getCurrentPosition },
    });

    const onGeoErr = vi.fn();
    act(() => {
      aqHook.result.current.detectGeolocation(
        vi.fn(async () => {}),
        onGeoErr,
      );
    });
    expect(onGeoErr).toHaveBeenCalledWith(expect.stringContaining('Unable to detect'));

    vi.stubGlobal('fetch', vi.fn().mockRejectedValueOnce('reverse failed'));
    await act(async () => {
      aqHook.result.current.detectGeolocation(
        vi.fn(async () => {}),
        onGeoErr,
      );
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(onGeoErr).toHaveBeenCalledWith('Service is temporarily unavailable. Please try again.');
  });

  it('covers useLocationSearch debounce, abort, custom error, not-found, and retry modes', async () => {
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

  it('covers resolveInitialDashboardState and useDashboardActions null-guards and updates', async () => {
    const saved = {
      profile: DEFAULT_PROFILE,
      airQuality: null,
      plan: GEMINI_PLAN,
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
    const runPlanGeneration = vi.fn(async () => GEMINI_PLAN);
    const submitQuestion = vi.fn(async () => {});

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
      await vi.waitFor(() => expect(runPlanGeneration).toHaveBeenCalledTimes(1));
    });

    const firstUpdater = setSelectedPledges.mock.calls[0]?.[0] as
      ((p: string[]) => string[]) | undefined;
    expect(firstUpdater?.(['wet_sweeping'])).toEqual([]);
    expect(firstUpdater?.([])).toEqual(['wet_sweeping']);
  });

  it('covers ErrorBoundary default message, onError, and reload button', () => {
    const onError = vi.fn();
    const reloadSpy = vi.fn();
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { ...window.location, reload: reloadSpy },
    });

    function Boom(): null {
      throw new Error('');
    }
    vi.spyOn(console, 'error').mockImplementation(() => {});

    render(
      <ErrorBoundary onError={onError}>
        <Boom />
      </ErrorBoundary>,
    );
    expect(screen.getByText('Something went wrong while rendering AirWise.')).toBeTruthy();
    expect(onError).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Reload AirWise' }));
    expect(reloadSpy).toHaveBeenCalledTimes(1);
  });

  it('covers AqiHero, HourlySchedule, PlanSection, ProfileForm, LocationSearch, CommuteComparison, and ChatSection edge UI branches', () => {
    const sparseAq: AirQualityData = {
      ...DEFAULT_AIR_QUALITY,
      isLive: false,
      isSimulated: false,
      location: {
        id: 1,
        name: 'SmallTown',
        country: 'India',
        countryCode: 'IN',
        latitude: 28,
        longitude: 77,
      },
      bestOutdoorWindow: {
        startHour: '14:00',
        endHour: '16:00',
        avgPm25: null,
        note: 'Estimated calm window.',
      },
      current: {
        pm25: null,
        pm10: null,
        usAqi: 18,
        europeanAqi: null,
        no2: null,
        o3: null,
        temperatureC: null,
        windSpeedKmh: null,
        humidityPct: null,
        timestamp: '2026-11-27T08:00:00Z',
      },
      hourly: [
        {
          time: '08:00',
          pm25: null,
          pm10: null,
          usAqi: null,
          temperatureC: null,
          windSpeedKmh: null,
          humidityPct: null,
        },
        {
          time: '2026-11-27T14:00:00Z',
          pm25: 10,
          pm10: 18,
          usAqi: 42,
          temperatureC: 24,
          windSpeedKmh: 19,
          humidityPct: 40,
        },
      ],
    };

    const { rerender } = render(
      <AqiHero t={EN_TRANSLATIONS} locale="en" airQuality={null} isLoading={false} />,
    );
    expect(screen.queryByRole('heading')).toBeNull();

    rerender(<AqiHero t={EN_TRANSLATIONS} locale="en" airQuality={sparseAq} isLoading={false} />);
    expect(screen.getByText(EN_TRANSLATIONS.fallbackBadge)).toBeTruthy();

    rerender(
      <AqiHero
        t={EN_TRANSLATIONS}
        locale="en"
        airQuality={{ ...sparseAq, isSimulated: true }}
        isLoading={false}
      />,
    );
    expect(screen.getByText(EN_TRANSLATIONS.simulatedBadge)).toBeTruthy();

    render(
      <HourlySchedule
        t={EN_TRANSLATIONS}
        locale="en"
        airQuality={sparseAq}
        profile={DEFAULT_PROFILE}
      />,
    );
    expect(screen.getByText(EN_TRANSLATIONS.inversionTitle)).toBeTruthy();

    render(
      <PlanSection
        t={EN_TRANSLATIONS}
        plan={GEMINI_PLAN}
        isLoading={false}
        adoptedIds={new Set()}
        onToggleAdopt={vi.fn()}
      />,
    );
    expect(screen.getByText(/gemini-2.5-flash/)).toBeTruthy();
    fireEvent.click(
      screen.getByRole('button', { name: EN_TRANSLATIONS.costLabels.purifier_level }),
    );
    expect(screen.getByText(/No indoor tips in this cost tier/i)).toBeTruthy();

    const onProfileChange = vi.fn();
    render(
      <ProfileForm
        t={EN_TRANSLATIONS}
        profile={{ ...DEFAULT_PROFILE, healthSensitivities: ['asthma'] }}
        onChange={onProfileChange}
        onSubmit={vi.fn()}
        isGenerating={false}
        disabled={false}
      />,
    );
    const checkboxes = screen.getAllByRole('checkbox');
    fireEvent.click(checkboxes[0]!);
    expect(onProfileChange).toHaveBeenCalledWith(
      expect.objectContaining({ healthSensitivities: ['none'] }),
    );
    fireEvent.click(checkboxes[3]!);
    expect(onProfileChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ healthSensitivities: ['none'] }),
    );

    const commuteSelect = screen.getByLabelText(EN_TRANSLATIONS.commuteModeLabel);
    fireEvent.change(commuteSelect, { target: { value: 'invalid_option' } });
    fireEvent.change(screen.getByLabelText(EN_TRANSLATIONS.ventilationLabel), {
      target: { value: 'invalid_vent' },
    });

    render(
      <CommuteComparison t={EN_TRANSLATIONS} distanceKm={5} outdoorPm25={null} currentMode="car" />,
    );
    expect(screen.getByRole('heading', { name: EN_TRANSLATIONS.commuteCompareTitle })).toBeTruthy();

    render(
      <ChatSection
        t={EN_TRANSLATIONS}
        locale="en"
        messages={[
          {
            role: 'assistant',
            content: 'Cloud reply',
            timestamp: '2026-11-27T08:00:00Z',
            source: 'gemini',
          },
        ]}
        suggestedQuestions={[]}
        isSending={true}
        onSendMessage={vi.fn(async () => {})}
      />,
    );
    expect(screen.getByText(EN_TRANSLATIONS.chatThinking)).toBeTruthy();

    render(
      <LocationSearch
        t={EN_TRANSLATIONS}
        onSelectLocation={vi.fn()}
        onUseMyLocation={vi.fn()}
        isLocating={false}
        isLoadingAq={false}
      />,
    );
    fireEvent.mouseDown(document.body);
    expect(resolveDropdownKeyIndex('Tab', 0, 2)).toBeNull();
    expect(resolveDropdownKeyIndex('ArrowUp', 0, 3)).toBe(2);
  });
});
