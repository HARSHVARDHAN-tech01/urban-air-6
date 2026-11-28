import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_AIR_QUALITY,
  SUPPORTED_LOCALES,
  applySimulationMode,
  type AirWisePlan,
} from '@airwise/shared';
import { GeminiPlanOutputSchema } from '@airwise/shared/schemas';

const { interactionsCreateMock, modelsListMock } = vi.hoisted(() => ({
  interactionsCreateMock: vi.fn(),
  modelsListMock: vi.fn(),
}));

vi.mock('@google/genai', () => ({
  GoogleGenAI: class {
    interactions = { create: interactionsCreateMock };
    models = { list: modelsListMock };
  },
}));

import {
  checkModelInSdkList,
  createGeminiClient,
  runStatelessChatInteraction,
  runStructuredInteraction,
} from '../src/clients/geminiClient.js';
import { createConfig, resetConfig } from '../src/config.js';
import {
  clearOpenMeteoCache,
  computeBestOutdoorWindow,
  fetchLiveAirQuality,
  reverseGeocode,
  searchLocations,
} from '../src/services/airQualityService.js';
import { generateGroundedChatReply } from '../src/services/chatService.js';
import { buildFallbackChatReply, buildFallbackPlan } from '../src/services/fallbackPlan.js';
import {
  clearPlanCache,
  generatePersonalizedPlan,
  getGeminiStatus,
  verifyConfiguredModel,
} from '../src/services/planService.js';

function createValidModelJson(): string {
  const plan = buildFallbackPlan(DEFAULT_AIR_QUALITY, {
    householdType: 'family_with_kids',
    healthSensitivities: ['asthma'],
    commuteMode: 'car',
    commuteDistanceKm: 10,
    homeType: { dwelling: 'apartment', ventilation: 'drafty_gaps', hasAirPurifier: false },
    budgetLevel: 'low',
    locale: 'en',
  });
  return JSON.stringify({
    today_snapshot: plan.today_snapshot,
    daily_routine: plan.daily_routine,
    indoor_hacks: plan.indoor_hacks,
    sustainable_alternatives: plan.sustainable_alternatives,
    community_actions: plan.community_actions,
  });
}

describe('Open-Meteo client retries and airQualityService caching', () => {
  afterEach(() => {
    clearOpenMeteoCache();
    vi.unstubAllGlobals();
  });

  it('retries transient 5xx responses and succeeds on second attempt', async () => {
    let calls = 0;
    const fetchMock = vi.fn(async () => {
      calls++;
      if (calls === 1) return new Response('Server Busy', { status: 503 });
      return new Response(
        JSON.stringify({
          results: [
            {
              id: 1,
              name: 'Jaipur',
              admin1: 'Rajasthan',
              country: 'India',
              country_code: 'IN',
              latitude: 26.91,
              longitude: 75.79,
              timezone: 'Asia/Kolkata',
            },
          ],
        }),
        { status: 200 },
      );
    });
    vi.stubGlobal('fetch', fetchMock);

    const hits = await searchLocations('Jaipur');
    expect(hits).toHaveLength(1);
    expect(hits[0]?.name).toBe('Jaipur');
    expect(calls).toBe(2);

    // Repeat query hits TTL cache without another upstream fetch
    const cachedHits = await searchLocations('jaipur');
    expect(cachedHits).toHaveLength(1);
    expect(calls).toBe(2);
  });

  it('throws immediately on upstream 400 and falls back to coordinates on reverseGeocode error', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes('nominatim')) {
          return new Response('Rate limited', { status: 429 });
        }
        return new Response('Bad Query', { status: 400 });
      }),
    );

    await expect(searchLocations('BadCityQuery')).rejects.toThrow(/Upstream HTTP 400/);

    const fallbackGeo = await reverseGeocode(28.6139, 77.209);
    expect(fallbackGeo.name).toContain('28.61');
    expect(fallbackGeo.country).toBe('GPS Coordinates');
  });

  it('resolves Nominatim reverse geocoding and merges AQ + hourly weather telemetry', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes('nominatim')) {
          return new Response(
            JSON.stringify({
              address: {
                city: 'Bengaluru',
                state: 'Karnataka',
                country: 'India',
                country_code: 'in',
              },
            }),
            { status: 200 },
          );
        }
        if (url.includes('air-quality-api.open-meteo.com')) {
          return new Response(
            JSON.stringify({
              timezone: 'Asia/Kolkata',
              current: {
                time: '2026-11-27T12:00',
                us_aqi: 145,
                pm2_5: 58,
                pm10: 98,
                nitrogen_dioxide: 31,
                ozone: 42,
              },
              hourly: {
                time: ['2026-11-27T12:00', '2026-11-27T13:00', '2026-11-27T14:00'],
                pm2_5: [58, 35, 38],
                us_aqi: [145, 99, 105],
              },
            }),
            { status: 200 },
          );
        }
        return new Response(
          JSON.stringify({
            current: { temperature_2m: 22.4, relative_humidity_2m: 58, wind_speed_10m: 9.2 },
            hourly: {
              time: ['2026-11-27T12:00', '2026-11-27T13:00', '2026-11-27T14:00'],
              temperature_2m: [22, 24, 24.5],
              wind_speed_10m: [9, 12, 11.5],
            },
          }),
          { status: 200 },
        );
      }),
    );

    const loc = await reverseGeocode(12.97, 77.59);
    expect(loc.name).toBe('Bengaluru');
    expect(loc.countryCode).toBe('IN');

    const aq = await fetchLiveAirQuality(12.97, 77.59, { name: 'Bengaluru' });
    expect(aq.isLive).toBe(true);
    expect(aq.hourly).toHaveLength(3);
    expect(aq.hourly[1]?.windSpeedKmh).toBe(12);
    expect(aq.bestOutdoorWindow?.startHour).toBe('12:00');

    // Cache hit with and without override
    const cachedPlain = await fetchLiveAirQuality(12.97, 77.59);
    expect(cachedPlain.location.name).toBe('Bengaluru');
    const cachedNamed = await fetchLiveAirQuality(12.97, 77.59, { name: 'Whitefield' });
    expect(cachedNamed.location.name).toBe('Whitefield');
  });

  it('handles null upstream sensor metrics and empty reverseGeocode addresses safely', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes('nominatim')) {
          return new Response(JSON.stringify({}), { status: 200 });
        }
        return new Response(JSON.stringify({ current: {}, hourly: {} }), { status: 200 });
      }),
    );

    const loc = await reverseGeocode(19.07, 72.87);
    expect(loc.country).toBe('GPS Coordinates');

    const aq = await fetchLiveAirQuality(19.07, 72.87);
    expect(aq.current.pm25).toBeNull();
    expect(aq.current.windSpeedKmh).toBeNull();
    expect(aq.bestOutdoorWindow).toBeNull();
  });

  it('computes cautious vs clean outdoor windows accurately', () => {
    const clean = computeBestOutdoorWindow([
      { time: '2026-11-27T13:00', pm25: 15, usAqi: 56 },
      { time: '2026-11-27T14:00', pm25: 18, usAqi: 62 },
      { time: '2026-11-27T15:00', pm25: 16, usAqi: 59 },
    ]);
    expect(clean?.note).toContain('safest time');
    expect(computeBestOutdoorWindow([])).toBeNull();
  });
});

describe('Gemini client, planService retry/fallback, and chatService privacy', () => {
  const mockGeminiCfg = createConfig({ NODE_ENV: 'test', GEMINI_API_KEY: 'mock-gemini-key' });
  const noKeyCfg = createConfig({ NODE_ENV: 'test' });

  afterEach(() => {
    resetConfig();
    clearPlanCache();
    interactionsCreateMock.mockReset();
    modelsListMock.mockReset();
  });

  it('generates validated Gemini plans with store=false and caches repeated requests', async () => {
    expect(createGeminiClient('')).toBeNull();
    expect(createGeminiClient('mock-gemini-key')).not.toBeNull();
    interactionsCreateMock.mockResolvedValue({ output_text: createValidModelJson() });

    const profile = {
      householdType: 'family_with_kids' as const,
      healthSensitivities: ['asthma' as const],
      commuteMode: 'car' as const,
      commuteDistanceKm: 10,
      homeType: {
        dwelling: 'apartment' as const,
        ventilation: 'drafty_gaps' as const,
        hasAirPurifier: false,
      },
      budgetLevel: 'low' as const,
      locale: 'en' as const,
    };

    const plan: AirWisePlan = await generatePersonalizedPlan(
      DEFAULT_AIR_QUALITY,
      profile,
      mockGeminiCfg,
    );
    expect(plan.source).toBe('gemini');
    expect(plan.notice).toBeNull();
    expect(interactionsCreateMock).toHaveBeenCalledTimes(1);
    expect(interactionsCreateMock.mock.calls[0]?.[0]).toMatchObject({ store: false });
    expect(interactionsCreateMock.mock.calls[0]?.[1]?.signal).toBeInstanceOf(AbortSignal);
    expect(getGeminiStatus(mockGeminiCfg).lastModelCallStatus).toBe('gemini_ok');

    // Second identical call hits planCache
    const cached = await generatePersonalizedPlan(DEFAULT_AIR_QUALITY, profile, mockGeminiCfg);
    expect(cached.generatedAt).toBe(plan.generatedAt);
    expect(interactionsCreateMock).toHaveBeenCalledTimes(1);
  });

  it('retries malformed Gemini JSON once before succeeding, and falls back after double failure', async () => {
    interactionsCreateMock
      .mockResolvedValueOnce({ output_text: '{"broken": true}' })
      .mockResolvedValueOnce({ output_text: createValidModelJson() });

    const profile = {
      householdType: 'students' as const,
      healthSensitivities: ['none' as const],
      commuteMode: 'metro' as const,
      commuteDistanceKm: 6,
      homeType: {
        dwelling: 'apartment' as const,
        ventilation: 'well_ventilated' as const,
        hasAirPurifier: false,
      },
      budgetLevel: 'zero_cost' as const,
      locale: 'en' as const,
    };

    const retried = await generatePersonalizedPlan(DEFAULT_AIR_QUALITY, profile, mockGeminiCfg);
    expect(retried.source).toBe('gemini');
    expect(interactionsCreateMock).toHaveBeenCalledTimes(2);

    clearPlanCache();
    interactionsCreateMock.mockRejectedValue(new Error('Gemini quota exceeded'));
    const fallback = await generatePersonalizedPlan(
      DEFAULT_AIR_QUALITY,
      {
        ...profile,
        locale: 'ar',
      },
      mockGeminiCfg,
    );
    expect(fallback.source).toBe('fallback');
    expect(fallback.locale).toBe('ar');
    expect(fallback.notice).toContain('Gemini');
    expect(getGeminiStatus(mockGeminiCfg).lastModelCallStatus).toBe('fallback_error');
  });

  it('verifies configured model against models.list pager with AbortSignal and 10-minute TTL caching', async () => {
    vi.useFakeTimers();
    try {
      modelsListMock.mockImplementation(async () => ({
        async *[Symbol.asyncIterator]() {
          yield { name: `models/${mockGeminiCfg.geminiModel}` };
        },
      }));

      const [r1, r2, r3] = await Promise.all([
        verifyConfiguredModel(mockGeminiCfg),
        verifyConfiguredModel(mockGeminiCfg),
        verifyConfiguredModel(mockGeminiCfg),
      ]);
      expect([r1, r2, r3]).toEqual([true, true, true]);
      expect(modelsListMock).toHaveBeenCalledTimes(1);
      expect(modelsListMock.mock.calls[0]?.[0]?.config?.abortSignal).toBeInstanceOf(AbortSignal);

      await vi.advanceTimersByTimeAsync(10 * 60 * 1000 + 50);
      expect(await verifyConfiguredModel(mockGeminiCfg)).toBe(true);
      expect(modelsListMock).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }

    clearPlanCache();
    modelsListMock.mockRejectedValueOnce(new Error('Network down'));
    expect(await verifyConfiguredModel(mockGeminiCfg)).toBeNull();
    expect(await verifyConfiguredModel(mockGeminiCfg)).toBeNull();
    expect(modelsListMock).toHaveBeenCalledTimes(3);

    // Direct geminiClient guards when API key missing or model unmatched
    clearPlanCache();
    expect(await checkModelInSdkList(noKeyCfg.geminiModel, '')).toBeNull();
    await expect(
      runStructuredInteraction({
        model: noKeyCfg.geminiModel,
        systemInstruction: 'sys',
        input: 'in',
        schema: {},
        apiKey: '',
      }),
    ).rejects.toThrow(/GEMINI_API_KEY/);
    await expect(
      runStatelessChatInteraction({
        model: noKeyCfg.geminiModel,
        systemInstruction: 'sys',
        input: 'in',
        apiKey: '',
      }),
    ).rejects.toThrow(/GEMINI_API_KEY/);

    modelsListMock.mockResolvedValue({
      async *[Symbol.asyncIterator]() {
        yield { name: 'models/other-model' };
      },
    });
    expect(await checkModelInSdkList(mockGeminiCfg.geminiModel, mockGeminiCfg.geminiApiKey)).toBe(
      false,
    );
  });

  it('keeps chat stateless (store=false), bounds history to 6 turns, and falls back cleanly', async () => {
    interactionsCreateMock.mockResolvedValue({ output_text: 'Stay indoors and use an N95 mask.' });

    const history = Array.from({ length: 10 }, (_, idx) => ({
      role: (idx % 2 === 0 ? 'user' : 'assistant') as 'user' | 'assistant',
      content: `Turn ${idx}`,
      timestamp: '2026-11-27T06:00:00Z',
    }));

    const res = await generateGroundedChatReply({
      message: 'Can kids go out? <script>bad</script>',
      locale: 'en',
      profile: {
        householdType: 'family_with_kids',
        healthSensitivities: ['asthma'],
        commuteMode: 'car',
        commuteDistanceKm: 5,
        homeType: { dwelling: 'apartment', ventilation: 'drafty_gaps', hasAirPurifier: false },
        budgetLevel: 'low',
        locale: 'en',
      },
      airQuality: DEFAULT_AIR_QUALITY,
      history,
      appConfig: mockGeminiCfg,
    });

    expect(res.source).toBe('gemini');
    expect(res.reply).toContain('N95');
    const sentInput = String(interactionsCreateMock.mock.calls[0]?.[0]?.input ?? '');
    expect(sentInput).not.toContain('Turn 0');
    expect(sentInput).toContain('Turn 4');
    expect(interactionsCreateMock.mock.calls[0]?.[0]?.store).toBe(false);

    interactionsCreateMock.mockResolvedValueOnce({ output_text: '' });
    const fb = await generateGroundedChatReply({
      message: 'Hello?',
      locale: 'es',
      profile: {
        householdType: 'students',
        healthSensitivities: ['none'],
        commuteMode: 'bus',
        commuteDistanceKm: 4,
        homeType: { dwelling: 'apartment', ventilation: 'well_ventilated', hasAirPurifier: false },
        budgetLevel: 'zero_cost',
        locale: 'es',
      },
      airQuality: applySimulationMode(DEFAULT_AIR_QUALITY, 'clear_day'),
      history: [],
      appConfig: mockGeminiCfg,
    });
    expect(fb.source).toBe('fallback');
    expect(fb.reply).toContain('US AQI');
  });

  it('produces schema-valid offline fallback plans and chat replies across all conditions in en, hi, es, and ar', () => {
    const clearAq = applySimulationMode(DEFAULT_AIR_QUALITY, 'clear_day');
    const nullMetricsAq = {
      ...DEFAULT_AIR_QUALITY,
      isLive: false,
      bestOutdoorWindow: null,
      current: {
        ...DEFAULT_AIR_QUALITY.current,
        usAqi: null,
        pm25: null,
        windSpeedKmh: null,
      },
    };
    const moderateLiveAq = {
      ...DEFAULT_AIR_QUALITY,
      isLive: true,
      current: {
        ...DEFAULT_AIR_QUALITY.current,
        usAqi: 135,
        pm25: 48,
        windSpeedKmh: 4,
      },
    };

    for (const locale of SUPPORTED_LOCALES) {
      const sensitiveProfile = {
        householdType: 'elderly_members' as const,
        healthSensitivities: ['respiratory_heart' as const],
        commuteMode: 'two_wheeler' as const,
        commuteDistanceKm: 6,
        homeType: {
          dwelling: 'apartment' as const,
          ventilation: 'drafty_gaps' as const,
          hasAirPurifier: false,
        },
        budgetLevel: 'low' as const,
        locale,
      };
      const adultCleanProfile = {
        householdType: 'students' as const,
        healthSensitivities: ['none' as const],
        commuteMode: 'car' as const,
        commuteDistanceKm: 10,
        homeType: {
          dwelling: 'independent_house' as const,
          ventilation: 'well_ventilated' as const,
          hasAirPurifier: true,
        },
        budgetLevel: 'flexible' as const,
        locale,
      };

      expect(() =>
        GeminiPlanOutputSchema.parse(buildFallbackPlan(nullMetricsAq, sensitiveProfile)),
      ).not.toThrow();
      expect(() =>
        GeminiPlanOutputSchema.parse(
          buildFallbackPlan({ ...clearAq, isLive: true }, adultCleanProfile),
        ),
      ).not.toThrow();
      expect(() =>
        GeminiPlanOutputSchema.parse(buildFallbackPlan(moderateLiveAq, sensitiveProfile)),
      ).not.toThrow();

      expect(
        buildFallbackChatReply('Should I ventilate?', DEFAULT_AIR_QUALITY, sensitiveProfile, locale)
          .reply.length,
      ).toBeGreaterThan(20);
      expect(
        buildFallbackChatReply('Safe to walk?', clearAq, adultCleanProfile, locale).reply.length,
      ).toBeGreaterThan(20);
      expect(
        buildFallbackChatReply('Null readings?', nullMetricsAq, sensitiveProfile, locale).reply
          .length,
      ).toBeGreaterThan(20);
    }
  });
});
