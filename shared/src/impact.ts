import { resolveEffectiveAqi } from './aqi.js';
import {
  COMMUTE_EMISSION_FACTORS,
  INDOOR_VOLUME_M3,
  MAX_EXPOSURE_REDUCTION_PCT,
  MIN_INDOOR_RETENTION,
  MIN_OUTDOOR_RETENTION,
  OUTDOOR_HOURS,
  SIMPLE_RETENTION_MULTIPLIERS,
  VENTILATION_INFILTRATION,
  buildImpactAssumptions,
} from './impactAssumptions.js';
import type {
  ActionTip,
  AirQualityData,
  AirWisePlan,
  CommuteMode,
  ImpactActionKey,
  ImpactBreakdown,
  UserProfile,
} from './types.js';

/** Extracts all unique actionable tips across a generated plan. */
export function collectPlanTips(plan: AirWisePlan | null): ActionTip[] {
  if (!plan) return [];
  const all = [
    ...plan.daily_routine.morning.tips,
    ...plan.daily_routine.afternoon.tips,
    ...plan.daily_routine.evening.tips,
    ...plan.indoor_hacks,
    ...plan.sustainable_alternatives,
    ...plan.community_actions,
  ];
  const seen = new Set<string>();
  return all.filter((tip) => {
    if (seen.has(tip.id)) return false;
    seen.add(tip.id);
    return true;
  });
}

function resolveOutdoorPm25(airQuality: AirQualityData | null): number {
  const pm25 = airQuality?.current.pm25 ?? null;
  if (pm25 !== null && pm25 > 0) return pm25;
  const effectiveAqi = resolveEffectiveAqi(airQuality?.current.usAqi ?? null, pm25);
  return effectiveAqi !== null && effectiveAqi > 0
    ? Math.max(12, Math.round(effectiveAqi * 0.55))
    : 120;
}

interface RetentionFactors {
  indoor: number;
  outdoor: number;
  co2: number;
  tailpipe: number;
  bonusCo2: number;
  bonusPollutant: number;
}

function applyMetroBusShift(factors: RetentionFactors, commuteMode: CommuteMode): void {
  if (commuteMode === 'car' || commuteMode === 'two_wheeler') {
    factors.co2 *= 0.25;
    factors.tailpipe *= 0.18;
    factors.outdoor *= 0.62;
  } else if (commuteMode === 'bus') {
    factors.co2 *= 0.72;
    factors.tailpipe *= 0.6;
  }
}

function applyActiveShift(factors: RetentionFactors, profile: UserProfile): void {
  const swapEligible =
    profile.commuteMode === 'car' ||
    profile.commuteMode === 'two_wheeler' ||
    profile.commuteMode === 'bus';
  if (!swapEligible) return;
  const activeSwapShare = profile.commuteDistanceKm <= 4 ? 1.0 : 0.45;
  factors.co2 *= 1 - activeSwapShare;
  factors.tailpipe *= 1 - activeSwapShare;
}

function applySpecialRetentionKeys(
  factors: RetentionFactors,
  activeKeys: Set<ImpactActionKey>,
  hasAirPurifier: boolean,
  adoptedCount: number,
): void {
  if (activeKeys.has('corsi_rosenthal_or_purifier')) {
    factors.indoor *= hasAirPurifier ? 0.78 : 0.52;
  }
  if (activeKeys.has('carpool_or_wfh')) {
    factors.co2 *= 0.55;
    factors.tailpipe *= 0.55;
    factors.outdoor *= 0.82;
  }
  if (activeKeys.has('stop_open_burning')) {
    factors.bonusCo2 += 180;
    factors.bonusPollutant += 4.5;
  }
  if (activeKeys.has('general') && adoptedCount > 0 && activeKeys.size === 1) {
    factors.indoor *= 0.92;
    factors.outdoor *= 0.92;
  }
}

function computeRetentionFactors(
  activeKeys: Set<ImpactActionKey>,
  profile: UserProfile,
  adoptedCount: number,
): RetentionFactors {
  const factors: RetentionFactors = {
    indoor: 1.0,
    outdoor: 1.0,
    co2: 1.0,
    tailpipe: 1.0,
    bonusCo2: 0,
    bonusPollutant: 0,
  };

  for (const [key, mod] of Object.entries(SIMPLE_RETENTION_MULTIPLIERS)) {
    if (!activeKeys.has(key as ImpactActionKey)) continue;
    factors.indoor *= mod.indoor ?? 1;
    factors.outdoor *= mod.outdoor ?? 1;
  }

  if (activeKeys.has('commute_shift_metro_bus')) applyMetroBusShift(factors, profile.commuteMode);
  if (activeKeys.has('commute_shift_active')) applyActiveShift(factors, profile);
  applySpecialRetentionKeys(factors, activeKeys, profile.homeType.hasAirPurifier, adoptedCount);

  factors.indoor = Math.max(MIN_INDOOR_RETENTION, factors.indoor);
  factors.outdoor = Math.max(MIN_OUTDOOR_RETENTION, factors.outdoor);
  return factors;
}

function computeOverallImpactScore(params: {
  adoptedCount: number;
  totalActionCount: number;
  exposureReductionPct: number;
  co2SavedGramsDay: number;
  baselineCo2GramsDay: number;
  hasStopBurning: boolean;
}): number {
  if (params.adoptedCount === 0) return 0;
  const adoptionRatio =
    params.totalActionCount > 0
      ? Math.min(1, params.adoptedCount / Math.min(8, params.totalActionCount))
      : 0;
  const zeroCo2Credit = params.hasStopBurning ? 0.85 : 0.4;
  const emissionCredit =
    params.baselineCo2GramsDay > 0
      ? Math.min(1, params.co2SavedGramsDay / Math.max(300, params.baselineCo2GramsDay))
      : zeroCo2Credit;
  return Math.min(
    100,
    Math.round(params.exposureReductionPct * 0.68 + emissionCredit * 24 + adoptionRatio * 18),
  );
}

/**
 * Estimates baseline and post-action inhaled PM2.5 (µg/day) and commute/household
 * emissions (g CO2e and g tailpipe PM/NOx avoided/day) using transparent assumptions.
 */
export function calculateImpactMetrics(
  airQuality: AirQualityData | null,
  profile: UserProfile,
  adoptedTips: ActionTip[],
  totalActionCount = 0,
): ImpactBreakdown {
  const outdoorPm25 = resolveOutdoorPm25(airQuality);
  const purifierFactor = profile.homeType.hasAirPurifier ? 0.55 : 1.0;
  const indoorPm25 =
    outdoorPm25 * VENTILATION_INFILTRATION[profile.homeType.ventilation] * purifierFactor;
  const activeOutdoorRate =
    profile.commuteMode === 'walk' || profile.commuteMode === 'bike' ? 1.15 : 0.95;

  const commuteMeta = COMMUTE_EMISSION_FACTORS[profile.commuteMode];
  const baseIndoorExp = indoorPm25 * INDOOR_VOLUME_M3;
  const baseOutdoorExp =
    outdoorPm25 * commuteMeta.roadsideExposureMultiplier * OUTDOOR_HOURS * activeOutdoorRate;
  const baselineExposureUgDay = Math.max(1, Math.round(baseIndoorExp + baseOutdoorExp));

  const roundTripKm = Math.max(0, profile.commuteDistanceKm) * 2;
  const baselineCo2GramsDay = Math.round(roundTripKm * commuteMeta.co2PerKm);
  const baselineTailpipe = roundTripKm * commuteMeta.tailpipePollutantPerKm;

  const activeKeys = new Set<ImpactActionKey>(adoptedTips.map((tip) => tip.impact_action_key));
  const f = computeRetentionFactors(activeKeys, profile, adoptedTips.length);

  const projectedExposureUgDay = Math.max(
    1,
    Math.round(baseIndoorExp * f.indoor + baseOutdoorExp * f.outdoor),
  );
  const exposureAvoidedUgDay = Math.max(0, baselineExposureUgDay - projectedExposureUgDay);
  const exposureReductionPct = Math.min(
    MAX_EXPOSURE_REDUCTION_PCT,
    Math.round((exposureAvoidedUgDay / baselineExposureUgDay) * 100),
  );

  const projectedCo2GramsDay = Math.round(baselineCo2GramsDay * f.co2);
  const co2SavedGramsDay = Math.max(0, baselineCo2GramsDay - projectedCo2GramsDay) + f.bonusCo2;
  const tailpipePollutantsAvoidedGramsDay = Number(
    (Math.max(0, baselineTailpipe * (1 - f.tailpipe)) + f.bonusPollutant).toFixed(1),
  );
  const impactScore = computeOverallImpactScore({
    adoptedCount: adoptedTips.length,
    totalActionCount,
    exposureReductionPct,
    co2SavedGramsDay,
    baselineCo2GramsDay,
    hasStopBurning: activeKeys.has('stop_open_burning'),
  });

  return {
    isEstimate: true,
    impactScore,
    adoptedCount: adoptedTips.length,
    totalActionCount,
    baselineExposureUgDay,
    projectedExposureUgDay,
    exposureAvoidedUgDay,
    exposureReductionPct,
    baselineCo2GramsDay,
    projectedCo2GramsDay,
    co2SavedGramsDay,
    tailpipePollutantsAvoidedGramsDay,
    assumptions: buildImpactAssumptions(outdoorPm25, roundTripKm),
  };
}
