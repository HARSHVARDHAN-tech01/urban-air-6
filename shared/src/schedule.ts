import { resolveEffectiveAqi } from './aqi.js';
import { detectInversionRisk, type InversionRiskResult } from './inversion.js';
import type { AirQualityData, HourlyPoint, UserProfile } from './types.js';

/** Hourly outdoor activity classification derived from AQI, PM2.5, and household sensitivity. */
export type HourlyRecommendation = 'safe' | 'caution' | 'mask' | 'indoor';
/** Recommended window ventilation posture for an hourly forecast slot. */
export type VentilationAdvice = 'open_15m' | 'brief_only' | 'keep_sealed';

/** Enriched hourly forecast slot combining air quality, weather, inversion risk, and guidance. */
export interface HourlyExposureSlot {
  time: string;
  hourLabel: string;
  pm25: number | null;
  usAqi: number | null;
  temperatureC: number | null;
  windSpeedKmh: number | null;
  inversionLevel: 'low' | 'moderate' | 'high' | 'severe';
  recommendation: HourlyRecommendation;
  ventilationAdvice: VentilationAdvice;
  predictedExposureUgHr: number;
  isBestWindow: boolean;
}

function parseHourNumber(isoTime: string): number | null {
  const num = Number(isoTime.slice(11, 13));
  return Number.isFinite(num) ? num : null;
}

function formatHourLabel(isoTime: string): string {
  return isoTime.length >= 16 ? isoTime.slice(11, 16) : isoTime;
}

function isInBestWindow(hourStr: string, bestStart?: string, bestEnd?: string): boolean {
  if (!bestStart || !bestEnd) return false;
  return hourStr >= bestStart && hourStr <= bestEnd;
}

function classifyRecommendation(
  effectiveAqi: number,
  pm25: number,
  inversionLevel: InversionRiskResult['level'],
  hasSensitivity: boolean,
): HourlyRecommendation {
  const severeLimit = hasSensitivity ? 175 : 205;
  const maskLimit = hasSensitivity ? 110 : 140;
  const cautionLimit = hasSensitivity ? 60 : 90;

  if (effectiveAqi >= severeLimit || (inversionLevel === 'severe' && pm25 >= 120)) {
    return 'indoor';
  }
  if (effectiveAqi >= maskLimit) return 'mask';
  if (effectiveAqi >= cautionLimit) return 'caution';
  return 'safe';
}

function classifyVentilation(
  effectiveAqi: number,
  inBestWindow: boolean,
  inversionLevel: InversionRiskResult['level'],
): VentilationAdvice {
  if (effectiveAqi <= 100) return 'open_15m';
  if (inBestWindow && effectiveAqi < 220 && inversionLevel !== 'severe') return 'brief_only';
  return 'keep_sealed';
}

function buildHourlySlot(
  pt: HourlyPoint,
  airQuality: AirQualityData,
  hasSensitivity: boolean,
  exertionFactor: number,
): HourlyExposureSlot {
  const aqi = resolveEffectiveAqi(pt.usAqi, pt.pm25);
  const pm25 = pt.pm25 ?? airQuality.current.pm25 ?? 65;
  const wind = pt.windSpeedKmh ?? airQuality.current.windSpeedKmh ?? null;
  const temp = pt.temperatureC ?? airQuality.current.temperatureC ?? null;
  const hourLabel = formatHourLabel(pt.time);
  const inBest = isInBestWindow(
    hourLabel,
    airQuality.bestOutdoorWindow?.startHour,
    airQuality.bestOutdoorWindow?.endHour,
  );
  const inversion = detectInversionRisk({
    pm25,
    windSpeedKmh: wind,
    temperatureC: temp,
    humidityPct: airQuality.current.humidityPct,
    localHour: parseHourNumber(pt.time),
  });
  const effectiveAqi = aqi ?? 120;

  return {
    time: pt.time,
    hourLabel,
    pm25: pt.pm25,
    usAqi: aqi,
    temperatureC: temp,
    windSpeedKmh: wind,
    inversionLevel: inversion.level,
    recommendation: classifyRecommendation(effectiveAqi, pm25, inversion.level, hasSensitivity),
    ventilationAdvice: classifyVentilation(effectiveAqi, inBest, inversion.level),
    predictedExposureUgHr: Math.round(pm25 * exertionFactor),
    isBestWindow: inBest,
  };
}

/**
 * Generates an hourly outdoor exposure & ventilation schedule grounded in live
 * Open-Meteo hourly PM2.5, AQI, wind, temperature, and user sensitivity.
 */
export function buildHourlySchedule(
  airQuality: AirQualityData,
  profile: UserProfile,
): HourlyExposureSlot[] {
  const hasSensitivity =
    profile.healthSensitivities.some((s) => s !== 'none') ||
    profile.householdType === 'family_with_kids' ||
    profile.householdType === 'elderly_members';

  const exertionFactor =
    profile.commuteMode === 'walk' || profile.commuteMode === 'bike' ? 1.25 : 0.95;

  return airQuality.hourly
    .slice(0, 24)
    .map((pt) => buildHourlySlot(pt, airQuality, hasSensitivity, exertionFactor));
}
