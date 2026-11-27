import { resolveEffectiveAqi } from './aqi.js';
import { detectInversionRisk } from './inversion.js';
import type { AirQualityData, HourlyPoint, UserProfile } from './types.js';

export type HourlyRecommendation = 'safe' | 'caution' | 'mask' | 'indoor';
export type VentilationAdvice = 'open_15m' | 'brief_only' | 'keep_sealed';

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
  const part = isoTime.slice(11, 13);
  const num = Number(part);
  return Number.isFinite(num) ? num : null;
}

function formatHourLabel(isoTime: string): string {
  return isoTime.length >= 16 ? isoTime.slice(11, 16) : isoTime;
}

function isInBestWindow(hourStr: string, bestStart?: string, bestEnd?: string): boolean {
  if (!bestStart || !bestEnd) return false;
  return hourStr >= bestStart && hourStr <= bestEnd;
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

  const points: HourlyPoint[] = airQuality.hourly.slice(0, 24);
  const bestStart = airQuality.bestOutdoorWindow?.startHour;
  const bestEnd = airQuality.bestOutdoorWindow?.endHour;

  return points.map((pt) => {
    const aqi = resolveEffectiveAqi(pt.usAqi, pt.pm25);
    const pm25 = pt.pm25 ?? airQuality.current.pm25 ?? 65;
    const wind = pt.windSpeedKmh ?? airQuality.current.windSpeedKmh ?? null;
    const temp = pt.temperatureC ?? airQuality.current.temperatureC ?? null;
    const localHour = parseHourNumber(pt.time);
    const hourLabel = formatHourLabel(pt.time);

    const inversion = detectInversionRisk({
      pm25,
      windSpeedKmh: wind,
      temperatureC: temp,
      humidityPct: airQuality.current.humidityPct,
      localHour,
    });

    const effectiveAqi = aqi ?? 120;
    const severeThreshold = hasSensitivity ? 175 : 205;
    const maskThreshold = hasSensitivity ? 110 : 140;
    const cautionThreshold = hasSensitivity ? 60 : 90;

    let recommendation: HourlyRecommendation = 'safe';
    if (effectiveAqi >= severeThreshold || (inversion.level === 'severe' && pm25 >= 120)) {
      recommendation = 'indoor';
    } else if (effectiveAqi >= maskThreshold) {
      recommendation = 'mask';
    } else if (effectiveAqi >= cautionThreshold) {
      recommendation = 'caution';
    }

    let ventilationAdvice: VentilationAdvice = 'keep_sealed';
    if (effectiveAqi <= 100) {
      ventilationAdvice = 'open_15m';
    } else if (
      isInBestWindow(hourLabel, bestStart, bestEnd) &&
      effectiveAqi < 220 &&
      inversion.level !== 'severe'
    ) {
      ventilationAdvice = 'brief_only';
    }

    const predictedExposureUgHr = Math.round(pm25 * exertionFactor);

    return {
      time: pt.time,
      hourLabel,
      pm25: pt.pm25,
      usAqi: aqi,
      temperatureC: temp,
      windSpeedKmh: wind,
      inversionLevel: inversion.level,
      recommendation,
      ventilationAdvice,
      predictedExposureUgHr,
      isBestWindow: isInBestWindow(hourLabel, bestStart, bestEnd),
    };
  });
}

