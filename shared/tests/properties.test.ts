import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_AIR_QUALITY,
  buildHourlySchedule,
  calculateImpactMetrics,
  detectInversionRisk,
  buildEmergencyAdvisory,
  getAqiCategory,
  getTranslations,
  loadTranslations,
  pm25ToUsAqi,
  resolveEffectiveAqi,
  type ActionTip,
  type HourlyPoint,
  type ImpactActionKey,
  type Locale,
  type UserProfile,
} from '../src/index.js';
import { parseAndValidatePlanJson, sanitizePlainText } from '../src/schemas.js';

const profileArb: fc.Arbitrary<UserProfile> = fc.record({
  householdType: fc.constantFrom(
    'family_with_kids',
    'elderly_members',
    'students',
    'working_professionals',
    'community_rwa',
  ),
  healthSensitivities: fc.subarray(['asthma', 'allergies', 'respiratory_heart', 'none'] as const, {
    minLength: 1,
    maxLength: 3,
  }),
  commuteMode: fc.constantFrom('walk', 'bike', 'bus', 'metro', 'car', 'two_wheeler'),
  commuteDistanceKm: fc.integer({ min: 0, max: 60 }),
  homeType: fc.record({
    dwelling: fc.constantFrom('apartment', 'independent_house'),
    ventilation: fc.constantFrom('well_ventilated', 'cross_breeze', 'drafty_gaps', 'sealed_ac'),
    hasAirPurifier: fc.boolean(),
  }),
  budgetLevel: fc.constantFrom('zero_cost', 'low', 'flexible'),
  locale: fc.constantFrom('en', 'hi', 'es', 'ar'),
});

const actionKeyArb: fc.Arbitrary<ImpactActionKey> = fc.constantFrom(
  'n95_mask',
  'avoid_peak_outdoor',
  'seal_drafts',
  'wet_mop',
  'corsi_rosenthal_or_purifier',
  'kitchen_exhaust',
  'commute_shift_metro_bus',
  'commute_shift_active',
  'carpool_or_wfh',
  'stop_open_burning',
  'general',
);

function makePropertyTip(id: string, actionKey: ImpactActionKey): ActionTip {
  return {
    id,
    title: 'Action',
    action: 'Step',
    why_it_matters: 'Health benefit',
    estimated_impact: 'Estimate: ~15%',
    cost_level: 'free',
    effort_level: 'low',
    impact_tier: 'high',
    impact_action_key: actionKey,
  };
}

describe('Property-based invariants with fast-check', () => {
  it('satisfies monotonicity and bounded range [0, 500] on pm25ToUsAqi', () => {
    fc.assert(
      fc.property(
        fc.double({ min: 0, max: 600, noNaN: true }),
        fc.double({ min: 0, max: 600, noNaN: true }),
        (a, b) => {
          const [low, high] = a <= b ? [a, b] : [b, a];
          const aqiLow = pm25ToUsAqi(low);
          const aqiHigh = pm25ToUsAqi(high);
          expect(aqiLow).toBeGreaterThanOrEqual(0);
          expect(aqiHigh).toBeLessThanOrEqual(500);
          expect(aqiLow).toBeLessThanOrEqual(aqiHigh);

          const cat = getAqiCategory(aqiHigh, high);
          expect(cat.levelNumber).toBeGreaterThanOrEqual(1);
          expect(cat.levelNumber).toBeLessThanOrEqual(6);
        },
      ),
      { numRuns: 200 },
    );
  });

  it('maintains bounded exposure, score [0, 100], and non-negative savings in calculateImpactMetrics', () => {
    fc.assert(
      fc.property(
        profileArb,
        fc.array(actionKeyArb, { minLength: 0, maxLength: 6 }),
        fc.option(fc.integer({ min: 5, max: 350 }), { nil: null }),
        (profile, keys, pm25) => {
          const tips = keys.map((k, idx) => makePropertyTip(`p-${idx}`, k));
          const aq =
            pm25 === null
              ? null
              : {
                  ...DEFAULT_AIR_QUALITY,
                  current: { ...DEFAULT_AIR_QUALITY.current, pm25, usAqi: pm25ToUsAqi(pm25) },
                };
          const metrics = calculateImpactMetrics(aq, profile, tips, 10);

          expect(metrics.baselineExposureUgDay).toBeGreaterThanOrEqual(1);
          expect(metrics.projectedExposureUgDay).toBeGreaterThanOrEqual(1);
          expect(metrics.projectedExposureUgDay).toBeLessThanOrEqual(metrics.baselineExposureUgDay);
          expect(metrics.exposureReductionPct).toBeGreaterThanOrEqual(0);
          expect(metrics.exposureReductionPct).toBeLessThanOrEqual(85);
          expect(metrics.impactScore).toBeGreaterThanOrEqual(0);
          expect(metrics.impactScore).toBeLessThanOrEqual(100);
          expect(metrics.co2SavedGramsDay).toBeGreaterThanOrEqual(0);
        },
      ),
      { numRuns: 120 },
    );
  });

  it('produces valid schedule slots and bounded inversion risk scores for arbitrary weather inputs', () => {
    fc.assert(
      fc.property(
        profileArb,
        fc.array(
          fc.record({
            time: fc.constantFrom('2026-11-27T07:00', '2026-11-27T14:00', 'bad-time'),
            pm25: fc.option(fc.integer({ min: 0, max: 320 }), { nil: null }),
            usAqi: fc.option(fc.integer({ min: 0, max: 450 }), { nil: null }),
            temperatureC: fc.option(fc.integer({ min: -5, max: 45 }), { nil: null }),
            windSpeedKmh: fc.option(fc.double({ min: 0, max: 40, noNaN: true }), { nil: null }),
          }),
          { minLength: 0, maxLength: 8 },
        ),
        (profile, hourly: HourlyPoint[]) => {
          const slots = buildHourlySchedule({ ...DEFAULT_AIR_QUALITY, hourly }, profile);
          expect(slots.length).toBe(hourly.length);
          for (const slot of slots) {
            expect(['safe', 'caution', 'mask', 'indoor']).toContain(slot.recommendation);
            expect(['open_15m', 'brief_only', 'keep_sealed']).toContain(slot.ventilationAdvice);
          }

          const pt = hourly[0];
          const inv = detectInversionRisk({
            pm25: pt?.pm25 ?? null,
            windSpeedKmh: pt?.windSpeedKmh ?? null,
            temperatureC: pt?.temperatureC ?? null,
            humidityPct: pt?.windSpeedKmh ? 80 : 40,
          });
          expect(inv.score).toBeGreaterThanOrEqual(0);
          expect(inv.score).toBeLessThanOrEqual(100);
          expect(['low', 'moderate', 'high', 'severe']).toContain(inv.level);
        },
      ),
      { numRuns: 100 },
    );
  });
});

describe('Additional branch coverage for i18n, advisory, schemas, and impacts', () => {
  it('handles i18n bundles, null/fallback advisory inputs, negative AQI bounds, and schema edge cases', async () => {
    expect(pm25ToUsAqi(-5)).toBe(0);
    expect(pm25ToUsAqi(750)).toBe(500);
    expect(resolveEffectiveAqi(null, NaN)).toBeNull();
    expect(getAqiCategory(null, NaN).band).toBe('moderate');

    expect(buildEmergencyAdvisory(null)).toBeNull();
    const mildAq = {
      ...DEFAULT_AIR_QUALITY,
      isSimulated: false,
      current: { ...DEFAULT_AIR_QUALITY.current, usAqi: 75, pm25: 22 },
    };
    expect(buildEmergencyAdvisory(mildAq)).toBeNull();
    const pmOnlySevere = {
      ...DEFAULT_AIR_QUALITY,
      current: { ...DEFAULT_AIR_QUALITY.current, usAqi: null, pm25: 160 },
    };
    expect(buildEmergencyAdvisory(pmOnlySevere)?.severity).toBe('very_unhealthy');
    const pmOnlyHazardous = {
      ...DEFAULT_AIR_QUALITY,
      current: { ...DEFAULT_AIR_QUALITY.current, usAqi: null, pm25: 260 },
    };
    expect(buildEmergencyAdvisory(pmOnlyHazardous)?.severity).toBe('hazardous');

    for (const loc of ['en', 'hi', 'es', 'ar'] as Locale[]) {
      const loaded = await loadTranslations(loc);
      expect(loaded.appName).toBeTruthy();
      expect(getTranslations(loc).appName).toBeTruthy();
    }
    expect(getTranslations('unknown' as Locale).appName).toBeTruthy();

    expect(sanitizePlainText('A\tB\n\n\n\nC\u007FD', true)).toBe('A B\n\nCD');
    expect(() => parseAndValidatePlanJson('no json braces here')).toThrow();
  });

  it('covers commute shifts, carpool, general-only tips, and zero totalActionCount in impact', () => {
    const walkerProfile: UserProfile = {
      householdType: 'students',
      healthSensitivities: ['none'],
      commuteMode: 'bus',
      commuteDistanceKm: 12,
      homeType: { dwelling: 'apartment', ventilation: 'well_ventilated', hasAirPurifier: true },
      budgetLevel: 'flexible',
      locale: 'en',
    };

    const mGeneral = calculateImpactMetrics(
      {
        ...DEFAULT_AIR_QUALITY,
        current: { ...DEFAULT_AIR_QUALITY.current, usAqi: null, pm25: null },
      },
      walkerProfile,
      [makePropertyTip('g1', 'general')],
      0,
    );
    expect(mGeneral.impactScore).toBeGreaterThan(0);

    const walkProfile = { ...walkerProfile, commuteMode: 'walk' as const, commuteDistanceKm: 2 };
    const mShift = calculateImpactMetrics(
      DEFAULT_AIR_QUALITY,
      walkProfile,
      [
        makePropertyTip('m1', 'commute_shift_metro_bus'),
        makePropertyTip('m2', 'commute_shift_active'),
        makePropertyTip('m3', 'carpool_or_wfh'),
        makePropertyTip('m4', 'stop_open_burning'),
        makePropertyTip('m5', 'corsi_rosenthal_or_purifier'),
      ],
      10,
    );
    expect(mShift.co2SavedGramsDay).toBeGreaterThanOrEqual(180);

    const shortCarProfile = { ...walkerProfile, commuteMode: 'car' as const, commuteDistanceKm: 3 };
    const mShortActive = calculateImpactMetrics(
      DEFAULT_AIR_QUALITY,
      shortCarProfile,
      [makePropertyTip('m2', 'commute_shift_active')],
      5,
    );
    expect(mShortActive.co2SavedGramsDay).toBeGreaterThan(0);
  });
});
