import {
  getAqiCategory,
  resolveEffectiveAqi,
  type AirQualityData,
  type AirWisePlan,
  type GeminiPlanPayload,
  type Locale,
  type UserProfile,
} from '@airwise/shared';
import { prioritizeTipsByEfficiency, sanitizePlainText } from '@airwise/shared/schemas';
import { buildArFallbackPayload } from './fallbackData/ar.js';
import { buildEnFallbackPayload, type FallbackContext } from './fallbackData/en.js';
import { buildEsFallbackPayload } from './fallbackData/es.js';
import { buildHiFallbackPayload } from './fallbackData/hi.js';

const PAYLOAD_BUILDERS: Record<Locale, (ctx: FallbackContext) => GeminiPlanPayload> = {
  en: buildEnFallbackPayload,
  hi: buildHiFallbackPayload,
  es: buildEsFallbackPayload,
  ar: buildArFallbackPayload,
};

const UNAVAILABLE_WORD: Record<Locale, string> = {
  en: 'unavailable',
  hi: 'उपलब्ध नहीं',
  es: 'no disponible',
  ar: 'غير متوفر',
};

const UNKNOWN_WORD: Record<Locale, string> = {
  en: 'unknown',
  hi: 'अज्ञात',
  es: 'desconocido',
  ar: 'غير معروف',
};

/**
 * Deterministic, AQI-aware and profile-aware fallback plan generator across all 4 locales.
 */
export function buildFallbackPlan(
  airQuality: AirQualityData,
  profile: UserProfile,
  notice: string | null = null,
  model = 'deterministic-fallback',
): AirWisePlan {
  const locale = profile.locale;
  const aqi = resolveEffectiveAqi(airQuality.current.usAqi, airQuality.current.pm25);
  const pm25 = airQuality.current.pm25;
  const wind = airQuality.current.windSpeedKmh;
  const category = getAqiCategory(aqi, pm25);

  const ctx: FallbackContext = {
    locationLabel: `${airQuality.location.name}, ${airQuality.location.country}`,
    aqiText: aqi !== null ? String(aqi) : UNAVAILABLE_WORD[locale],
    pmText: pm25 !== null ? `${pm25} µg/m³` : UNAVAILABLE_WORD[locale],
    windText: wind !== null ? `${wind} km/h` : UNKNOWN_WORD[locale],
    categoryLabel: category.label[locale],
    categorySummary: category.summary[locale],
    bestWindowText: airQuality.bestOutdoorWindow
      ? `${airQuality.bestOutdoorWindow.startHour}–${airQuality.bestOutdoorWindow.endHour}`
      : '13:00–16:00',
    isLive: airQuality.isLive,
    isSevere: (aqi ?? 150) >= 180 || (pm25 ?? 80) >= 100,
    isModerateOrBetter: (aqi ?? 150) <= 100,
    hasSensitiveMember:
      profile.healthSensitivities.some((s) => s !== 'none') ||
      profile.householdType === 'family_with_kids' ||
      profile.householdType === 'elderly_members',
    profile,
    pm25,
    wind,
  };

  const payload = PAYLOAD_BUILDERS[locale](ctx);

  return {
    today_snapshot: payload.today_snapshot,
    daily_routine: {
      morning: {
        ...payload.daily_routine.morning,
        tips: prioritizeTipsByEfficiency(payload.daily_routine.morning.tips),
      },
      afternoon: {
        ...payload.daily_routine.afternoon,
        tips: prioritizeTipsByEfficiency(payload.daily_routine.afternoon.tips),
      },
      evening: {
        ...payload.daily_routine.evening,
        tips: prioritizeTipsByEfficiency(payload.daily_routine.evening.tips),
      },
    },
    indoor_hacks: prioritizeTipsByEfficiency(payload.indoor_hacks),
    sustainable_alternatives: prioritizeTipsByEfficiency(payload.sustainable_alternatives),
    community_actions: prioritizeTipsByEfficiency(payload.community_actions),
    generatedAt: new Date().toISOString(),
    locale,
    source: 'fallback',
    model,
    notice,
  };
}

const FALLBACK_DISCLAIMERS: Record<Locale, string> = {
  en: 'Note: Informational guidance only, not medical advice. Please consult a doctor for asthma or respiratory symptoms.',
  hi: 'नोट: यह चिकित्सीय सलाह नहीं है। अस्थमा या सांस की परेशानी होने पर डॉक्टर से संपर्क करें।',
  es: 'Nota: Guía informativa únicamente, no es consejo médico. Consulte a un médico por asma o síntomas respiratorios.',
  ar: 'ملاحظة: هذه إرشادات معلوماتية وليست استشارة طبية. يُرجى استشارة طبيب لمرضى الربو أو أعراض التنفس.',
};

export function buildFallbackChatReply(
  message: string,
  airQuality: AirQualityData,
  profile: UserProfile,
  locale: Locale,
): { reply: string; disclaimer: string } {
  const aqi = resolveEffectiveAqi(airQuality.current.usAqi, airQuality.current.pm25);
  const pm25 = airQuality.current.pm25;
  const bestWindow = airQuality.bestOutdoorWindow
    ? `${airQuality.bestOutdoorWindow.startHour}–${airQuality.bestOutdoorWindow.endHour}`
    : '13:00–16:00';
  const cat = getAqiCategory(aqi, pm25);
  const disclaimer = FALLBACK_DISCLAIMERS[locale];
  const highRisk = (aqi ?? 150) > 150;

  if (locale === 'hi') {
    return {
      reply: [
        `${airQuality.location.name} में अभी US AQI ${aqi ?? 'N/A'} (${cat.label.hi}) और PM2.5 ${pm25 ?? 'N/A'} µg/m³ है।`,
        highRisk
          ? `• बाहर खेलना या भारी व्यायाम टालें। जरूरी काम ${bestWindow} के बीच N95 मास्क के साथ निपटाएं।`
          : `• हल्की बाहरी गतिविधि ${bestWindow} के बीच बेहतर है; व्यस्त सड़कों से बचें।`,
        '• घर में गीले पोंछे, दरारें बंद करने और कुकिंग एग्जॉस्ट से इनडोर PM2.5 ~20–45% (अनुमान) कम रखें।',
      ].join('\n'),
      disclaimer,
    };
  }

  if (locale === 'es') {
    return {
      reply: [
        `En ${airQuality.location.name}, el US AQI es ${aqi ?? 'N/D'} (${cat.label.es}) y PM2.5 es ${pm25 ?? 'N/D'} µg/m³.`,
        highRisk
          ? `• Mantenga juegos y ejercicio en interiores hoy; si sale en ${bestWindow}, use mascarilla N95 bien ajustada.`
          : `• Las salidas breves son más seguras entre ${bestWindow}, lejos de vías con mucho tráfico.`,
        '• En interiores, trapee en húmedo, selle rendijas y use extractor de cocina (~20–45% reducción estimada de PM2.5).',
      ].join('\n'),
      disclaimer,
    };
  }

  if (locale === 'ar') {
    return {
      reply: [
        `في ${airQuality.location.name}، يبلغ مؤشر US AQI ${aqi ?? 'غير متوفر'} (${cat.label.ar}) وPM2.5 ${pm25 ?? 'غير متوفر'} µg/m³.`,
        highRisk
          ? `• أبقِ اللعب والرياضة في الداخل اليوم، وإذا اضطررت للخروج فاجعلها بين ${bestWindow} مع كمامة N95 محكمة.`
          : `• الأنشطة القصيرة أكثر أماناً بين ${bestWindow} بعيداً عن الشوارع المزدحمة.`,
        '• داخل المنزل، استخدم المسح الرطب وإغلاق الفجوات وشفاط المطبخ (تقدير خفض ~20–45% من PM2.5).',
      ].join('\n'),
      disclaimer,
    };
  }

  const safeCity = sanitizePlainText(airQuality.location.name, false);
  const safeQuestion = sanitizePlainText(message, false).slice(0, 60);

  return {
    reply: [
      `Based on ${airQuality.isLive ? 'live' : 'fallback'} readings for ${safeCity} (US AQI ${aqi ?? 'unavailable'}, ${cat.label.en}; PM2.5 ${pm25 ?? 'unavailable'} µg/m³) regarding "${safeQuestion}":`,
      highRisk
        ? `• Keep outdoor play or strenuous exertion indoors today for ${profile.householdType.replace('_', ' ')} (${profile.healthSensitivities.join(', ')}). Use ${bestWindow} with a fitted N95/FFP2 if travel is essential.`
        : `• Moderate caution applies: short outdoor activity is safest around ${bestWindow} away from heavy traffic.`,
      '• Indoors, close windows by dusk, wet-mop instead of dry sweeping, and run kitchen exhaust (estimated ~20–45% indoor PM2.5 reduction).',
    ].join('\n'),
    disclaimer,
  };
}
