import { describe, expect, it } from 'vitest';
import {
  COMMUNITY_PLEDGES,
  CORSI_ROSENTHAL_MATERIALS,
  DEFAULT_AIR_QUALITY,
  applySimulationMode,
  buildHourlySchedule,
  calculateCadrNeeds,
  calculateCommunityPledgeTotals,
  compareCommuteModes,
  type UserProfile,
} from '../src/index.js';

const BASE_PROFILE: UserProfile = {
  householdType: 'family_with_kids',
  healthSensitivities: ['asthma'],
  commuteMode: 'walk',
  commuteDistanceKm: 5,
  homeType: {
    dwelling: 'apartment',
    ventilation: 'drafty_gaps',
    hasAirPurifier: false,
  },
  budgetLevel: 'low',
  locale: 'en',
};

describe('Hourly exposure & ventilation schedule', () => {
  it('assigns indoor/mask recommendations for polluted hours and flags best outdoor window', () => {
    const slots = buildHourlySchedule(DEFAULT_AIR_QUALITY, BASE_PROFILE);
    expect(slots).toHaveLength(6);
    expect(slots[0]?.recommendation).toBe('indoor');
    expect(slots[0]?.ventilationAdvice).toBe('keep_sealed');

    const midday = slots.find((s) => s.hourLabel === '13:00');
    expect(midday?.isBestWindow).toBe(true);
    expect(midday?.ventilationAdvice).toBe('brief_only');
    expect(midday?.predictedExposureUgHr).toBe(Math.round(148 * 1.25));
  });

  it('recommends safe outdoor activity and open_15m ventilation on clear days', () => {
    const clearAq = applySimulationMode(DEFAULT_AIR_QUALITY, 'clear_day');
    const adultProfile: UserProfile = {
      ...BASE_PROFILE,
      householdType: 'working_professionals',
      healthSensitivities: ['none'],
      commuteMode: 'metro',
    };
    const slots = buildHourlySchedule(clearAq, adultProfile);
    expect(slots.every((s) => s.recommendation === 'safe')).toBe(true);
    expect(slots.every((s) => s.ventilationAdvice === 'open_15m')).toBe(true);
  });

  it('handles caution and mask bands cleanly for moderate pollution', () => {
    const moderateAq = {
      ...DEFAULT_AIR_QUALITY,
      bestOutdoorWindow: null,
      hourly: [
        { time: '2026-11-27T11:00', pm25: 22, usAqi: 72, temperatureC: 20, windSpeedKmh: 12 },
        { time: '2026-11-27T14:00', pm25: 50, usAqi: 136, temperatureC: 21, windSpeedKmh: 9 },
        { time: 'short-time', pm25: null, usAqi: null, temperatureC: null, windSpeedKmh: null },
      ],
    };
    const adultProfile: UserProfile = {
      ...BASE_PROFILE,
      householdType: 'students',
      healthSensitivities: ['none'],
      commuteMode: 'car',
    };
    const slots = buildHourlySchedule(moderateAq, adultProfile);
    expect(slots[0]?.recommendation).toBe('safe');
    expect(slots[1]?.recommendation).toBe('caution');
    expect(slots[2]?.hourLabel).toBe('short-time');
  });
});

describe('Indoor CADR calculator and Corsi-Rosenthal guide', () => {
  it.each([
    [10, 10, 8, 2, 27],
    [14, 12, 9, 4, 101],
    [20, 15, 10, 6, 300],
  ])('computes required CADR CFM (%s×%s×%s ft @ %s ACH -> >= %s CFM)', (l, w, h, ach, minCadr) => {
    const res = calculateCadrNeeds({ lengthFt: l, widthFt: w, heightFt: h, targetAch: ach });
    expect(res.requiredCadrCfm).toBeGreaterThanOrEqual(minCadr);
    expect(res.minutesToClear90Pct).toBeGreaterThanOrEqual(1);
  });

  it('computes room volume, required CADR, unit count, and clearance minutes using AHAM math', () => {
    const result = calculateCadrNeeds({
      lengthFt: 15,
      widthFt: 12,
      heightFt: 10,
      targetAch: 4,
    });
    expect(result.volumeFt3).toBe(1800);
    expect(result.requiredCadrCfm).toBe(120);
    expect(result.effectiveCadrCfm).toBe(120);
    expect(result.recommendedUnitCount).toBe(1);
    expect(result.minutesToClear90Pct).toBe(Math.round((1800 / 120) * Math.LN10));
    expect(result.minutesToClear95Pct).toBeGreaterThan(result.minutesToClear90Pct);
  });

  it('uses custom purifier CADR when supplied and clamps out-of-range inputs', () => {
    const custom = calculateCadrNeeds({
      lengthFt: 200,
      widthFt: 1,
      heightFt: 30,
      targetAch: 12,
      purifierCadrCfm: 350,
    });
    expect(custom.volumeFt3).toBe(100 * 4 * 20);
    expect(custom.effectiveCadrCfm).toBe(350);
    expect(custom.recommendedUnitCount).toBeGreaterThan(1);
  });

  it('provides complete localized materials list for Corsi-Rosenthal DIY box', () => {
    expect(CORSI_ROSENTHAL_MATERIALS.length).toBeGreaterThanOrEqual(3);
    for (const item of CORSI_ROSENTHAL_MATERIALS) {
      expect(item.approxCostInr).toBeGreaterThan(0);
      expect(item.name.en.length).toBeGreaterThan(0);
      expect(item.name.ar.length).toBeGreaterThan(0);
    }
  });
});

describe('Commute exposure and CO2 comparison', () => {
  it.each(['metro', 'bus', 'car', 'two_wheeler', 'bike', 'walk'] as const)(
    'computes positive trip minutes and inhaled PM2.5 dose for commute mode %s',
    (mode) => {
      const rows = compareCommuteModes(10, 150);
      const row = rows.find((r) => r.mode === mode);
      expect(row).toBeDefined();
      expect(row!.tripMinutes).toBeGreaterThanOrEqual(1);
      expect(row!.inhaledPm25Ug).toBeGreaterThan(0);
    },
  );

  it('returns metrics for all 6 transport modes with zero emissions for bike and walk', () => {
    const rows = compareCommuteModes(10, 150);
    expect(rows).toHaveLength(6);

    const metro = rows.find((r) => r.mode === 'metro');
    const car = rows.find((r) => r.mode === 'car');
    const twoWheeler = rows.find((r) => r.mode === 'two_wheeler');
    const bike = rows.find((r) => r.mode === 'bike');
    const walk = rows.find((r) => r.mode === 'walk');

    expect(metro && car && twoWheeler && bike && walk).toBeTruthy();
    expect(bike?.co2Grams).toBe(0);
    expect(walk?.co2Grams).toBe(0);
    expect(bike?.tailpipeGrams).toBe(0);
    expect(car!.co2Grams).toBeGreaterThan(metro!.co2Grams);
    expect(twoWheeler!.inhaledPm25Ug).toBeGreaterThan(metro!.inhaledPm25Ug);
  });

  it('falls back to baseline PM2.5 when outdoorPm25 is null and clamps distance', () => {
    const rows = compareCommuteModes(0, null);
    expect(rows.every((r) => r.tripMinutes >= 1 && r.inhaledPm25Ug > 0)).toBe(true);
  });
});

describe('Community pledges aggregator', () => {
  it('sums CO2 and PM2.5 averted across selected pledges and participating households', () => {
    const single = calculateCommunityPledgeTotals(['carpool', 'no_waste_burning', 'carpool'], 1);
    expect(single.pledgeCount).toBe(2);
    expect(single.totalCo2SavedGramsDay).toBe(1450 + 420);
    expect(single.totalPm25AvertedGramsDay).toBe(7.7);

    const block = calculateCommunityPledgeTotals(
      COMMUNITY_PLEDGES.map((p) => p.id),
      20,
    );
    expect(block.pledgeCount).toBe(COMMUNITY_PLEDGES.length);
    expect(block.households).toBe(20);
    expect(block.totalCo2SavedGramsDay).toBe(
      single.totalCo2SavedGramsDay >= 0 ? (1450 + 420 + 60 + 0 + 300) * 20 : 0,
    );
  });

  it('clamps household count bounds between 1 and 500 and handles empty selections', () => {
    const minClamped = calculateCommunityPledgeTotals([], -10);
    expect(minClamped.households).toBe(1);
    expect(minClamped.totalCo2SavedGramsDay).toBe(0);

    const maxClamped = calculateCommunityPledgeTotals(['unknown_id'], 999);
    expect(maxClamped.households).toBe(500);
    expect(maxClamped.totalPm25AvertedGramsDay).toBe(0);
  });
});
