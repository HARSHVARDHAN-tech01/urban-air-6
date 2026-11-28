import type { Locale } from './types.js';

/** Risk classification and human-readable explanation for winter thermal inversions. */
export interface InversionRiskResult {
  level: 'low' | 'moderate' | 'high' | 'severe';
  score: number;
  factors: string[];
  explanation: Record<Locale, string>;
}

/** Meteorological and particulate inputs evaluated by the thermal inversion detector. */
export interface InversionInput {
  pm25: number | null;
  windSpeedKmh: number | null;
  temperatureC: number | null;
  humidityPct: number | null;
  localHour?: number | null;
}

const WIND_CALM_KMH = 6;
const WIND_LIGHT_KMH = 10;
const COOL_SURFACE_TEMP_C = 15;
const MILD_SURFACE_TEMP_C = 20;
const HUMIDITY_HAZE_PCT = 65;

const EXPLANATIONS: Record<'high_tier' | 'moderate' | 'low', Record<Locale, string>> = {
  high_tier: {
    en: 'Cool surface air and calm winds are acting like a lid, trapping smoke and vehicle exhaust at breathing height until midday sun warms the ground.',
    hi: 'ठंडी ज़मीनी हवा और धीमी हवाएं ढक्कन की तरह काम कर रही हैं, जिससे धुआँ और वाहन प्रदूषण दोपहर की धूप तक सांस की ऊंचाई पर फंसा रहता है।',
    es: 'El aire frío en superficie y el viento en calma actúan como una tapa que atrapa el humo y las emisiones a la altura de respiración hasta el mediodía.',
    ar: 'يعمل الهواء البارد والرياح الهادئة كغطاء يحبس الدخان وعوادم المركبات عند مستوى التنفس حتى دفء الظهيرة.',
  },
  moderate: {
    en: 'Partial atmospheric stagnation is slowing dispersion; morning and evening hours will hold noticeably more particulates than mid-afternoon.',
    hi: 'हवा का बहाव धीमा है; दोपहर की तुलना में सुबह और शाम के समय धुंध अधिक जमी रहेगी।',
    es: 'Un estancamiento parcial frena la dispersión; la mañana y la noche concentrarán más partículas que la tarde.',
    ar: 'الركود الجزئي يبطئ تشتت الملوثات؛ وستبقى مستويات الجسيمات أعلى في الصباح والمساء مقارنة بالظهيرة.',
  },
  low: {
    en: 'Breezy or warmer mixing conditions are helping disperse ground-level pollutants across the city.',
    hi: 'बेहतर हवा और तापमान मिश्रण से ज़मीनी स्तर का प्रदूषण तेजी से फैलकर कम हो रहा है।',
    es: 'La brisa y la mezcla térmica ayudan a dispersar los contaminantes cerca del suelo.',
    ar: 'الرياح والاختلاط الحراري يساعدان على تشتيت الملوثات القريبة من سطح الأرض.',
  },
};

function isFiniteMetric(value: number | null | undefined): value is number {
  return value !== null && value !== undefined && Number.isFinite(value);
}

function scoreWindStagnation(wind: number | null, factors: string[]): number {
  if (!isFiniteMetric(wind)) return 0;
  if (wind < WIND_CALM_KMH) {
    factors.push(`Calm wind (${String(wind)} km/h) limits vertical dispersion`);
    return 35;
  }
  if (wind < WIND_LIGHT_KMH) {
    factors.push(`Light wind (${String(wind)} km/h) slows pollutant clearing`);
    return 20;
  }
  return 0;
}

function scoreSurfaceCooling(
  temp: number | null,
  localHour: number | null | undefined,
  factors: string[],
): number {
  if (!isFiniteMetric(temp)) return 0;
  const hour = localHour ?? null;
  const isCoolWindow = hour === null || hour <= 9 || hour >= 17;
  if (!isCoolWindow) return 0;
  if (temp <= COOL_SURFACE_TEMP_C) {
    factors.push(`Cool surface air (${String(temp)}°C) supports radiation inversion`);
    return 25;
  }
  if (temp <= MILD_SURFACE_TEMP_C) {
    factors.push(`Mild cooling (${String(temp)}°C) slows afternoon mixing`);
    return 12;
  }
  return 0;
}

function scorePmAccumulation(pm25: number | null, factors: string[]): number {
  if (!isFiniteMetric(pm25)) return 0;
  if (pm25 >= 150) {
    factors.push(`Severe PM2.5 accumulation (${String(pm25)} µg/m³)`);
    return 30;
  }
  if (pm25 >= 55) {
    factors.push(`Elevated PM2.5 concentration (${String(pm25)} µg/m³)`);
    return 20;
  }
  if (pm25 >= 35) {
    factors.push(`Moderate PM2.5 buildup (${String(pm25)} µg/m³)`);
    return 10;
  }
  return 0;
}

function classifyInversionLevel(score: number): InversionRiskResult['level'] {
  if (score >= 75) return 'severe';
  if (score >= 50) return 'high';
  if (score >= 25) return 'moderate';
  return 'low';
}

/**
 * Pure heuristic detector for winter thermal inversions that trap pollutants near ground level.
 */
export function detectInversionRisk(input: InversionInput): InversionRiskResult {
  const factors: string[] = [];
  let rawScore =
    scoreWindStagnation(input.windSpeedKmh, factors) +
    scoreSurfaceCooling(input.temperatureC, input.localHour, factors) +
    scorePmAccumulation(input.pm25, factors);

  if (isFiniteMetric(input.humidityPct) && input.humidityPct >= HUMIDITY_HAZE_PCT) {
    rawScore += 10;
    factors.push(`High humidity (${String(input.humidityPct)}%) promotes hazy aerosol growth`);
  }

  const score = Math.min(100, Math.max(0, rawScore));
  const level = classifyInversionLevel(score);
  const tierKey = level === 'severe' || level === 'high' ? 'high_tier' : level;

  return { level, score, factors, explanation: EXPLANATIONS[tierKey] };
}
