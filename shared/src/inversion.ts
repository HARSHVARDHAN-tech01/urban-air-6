import type { Locale } from './types.js';

export interface InversionRiskResult {
  level: 'low' | 'moderate' | 'high' | 'severe';
  score: number;
  factors: string[];
  explanation: Record<Locale, string>;
}

export interface InversionInput {
  pm25: number | null;
  windSpeedKmh: number | null;
  temperatureC: number | null;
  humidityPct: number | null;
  localHour?: number | null;
}

/**
 * Pure heuristic detector for winter thermal inversions that trap pollutants near ground level.
 * Combines wind stagnation, cool boundary-layer temperature/hour, elevated PM2.5, and humidity.
 */
export function detectInversionRisk(input: InversionInput): InversionRiskResult {
  let score = 0;
  const factors: string[] = [];

  const wind = input.windSpeedKmh;
  if (wind !== null && Number.isFinite(wind)) {
    if (wind < 6) {
      score += 35;
      factors.push(`Calm wind (${wind} km/h) limits vertical dispersion`);
    } else if (wind < 10) {
      score += 20;
      factors.push(`Light wind (${wind} km/h) slows pollutant clearing`);
    }
  }

  const temp = input.temperatureC;
  const hour = input.localHour ?? null;
  const isCoolWindow = hour === null || hour <= 9 || hour >= 17;
  if (temp !== null && Number.isFinite(temp)) {
    if (temp <= 15 && isCoolWindow) {
      score += 25;
      factors.push(`Cool surface air (${temp}°C) supports radiation inversion`);
    } else if (temp <= 20 && isCoolWindow) {
      score += 12;
      factors.push(`Mild cooling (${temp}°C) slows afternoon mixing`);
    }
  }

  const pm25 = input.pm25;
  if (pm25 !== null && Number.isFinite(pm25)) {
    if (pm25 >= 150) {
      score += 30;
      factors.push(`Severe PM2.5 accumulation (${pm25} µg/m³)`);
    } else if (pm25 >= 55) {
      score += 20;
      factors.push(`Elevated PM2.5 concentration (${pm25} µg/m³)`);
    } else if (pm25 >= 35) {
      score += 10;
      factors.push(`Moderate PM2.5 buildup (${pm25} µg/m³)`);
    }
  }

  const humidity = input.humidityPct;
  if (humidity !== null && Number.isFinite(humidity) && humidity >= 65) {
    score += 10;
    factors.push(`High humidity (${humidity}%) promotes hazy aerosol growth`);
  }

  const boundedScore = Math.min(100, Math.max(0, score));
  const level: InversionRiskResult['level'] =
    boundedScore >= 75
      ? 'severe'
      : boundedScore >= 50
        ? 'high'
        : boundedScore >= 25
          ? 'moderate'
          : 'low';

  const explanation: Record<Locale, string> = {
    en:
      level === 'severe' || level === 'high'
        ? 'Cool surface air and calm winds are acting like a lid, trapping smoke and vehicle exhaust at breathing height until midday sun warms the ground.'
        : level === 'moderate'
          ? 'Partial atmospheric stagnation is slowing dispersion; morning and evening hours will hold noticeably more particulates than mid-afternoon.'
          : 'Breezy or warmer mixing conditions are helping disperse ground-level pollutants across the city.',
    hi:
      level === 'severe' || level === 'high'
        ? 'ठंडी ज़मीनी हवा और धीमी हवाएं ढक्कन की तरह काम कर रही हैं, जिससे धुआँ और वाहन प्रदूषण दोपहर की धूप तक सांस की ऊंचाई पर फंसा रहता है।'
        : level === 'moderate'
          ? 'हवा का बहाव धीमा है; दोपहर की तुलना में सुबह और शाम के समय धुंध अधिक जमी रहेगी।'
          : 'बेहतर हवा और तापमान मिश्रण से ज़मीनी स्तर का प्रदूषण तेजी से फैलकर कम हो रहा है।',
    es:
      level === 'severe' || level === 'high'
        ? 'El aire frío en superficie y el viento en calma actúan como una tapa que atrapa el humo y las emisiones a la altura de respiración hasta el mediodía.'
        : level === 'moderate'
          ? 'Un estancamiento parcial frena la dispersión; la mañana y la noche concentrarán más partículas que la tarde.'
          : 'La brisa y la mezcla térmica ayudan a dispersar los contaminantes cerca del suelo.',
    ar:
      level === 'severe' || level === 'high'
        ? 'يعمل الهواء البارد والرياح الهادئة كغطاء يحبس الدخان وعوادم المركبات عند مستوى التنفس حتى دفء الظهيرة.'
        : level === 'moderate'
          ? 'الركود الجزئي يبطئ تشتت الملوثات؛ وستبقى مستويات الجسيمات أعلى في الصباح والمساء مقارنة بالظهيرة.'
          : 'الرياح والاختلاط الحراري يساعدان على تشتيت الملوثات القريبة من سطح الأرض.',
  };

  return { level, score: boundedScore, factors, explanation };
}
