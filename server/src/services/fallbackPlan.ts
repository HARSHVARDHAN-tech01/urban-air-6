import {
  getAqiCategory,
  resolveEffectiveAqi,
  type ActionTip,
  type AirQualityData,
  type AirWisePlan,
  type GeminiPlanPayload,
  type Locale,
  type UserProfile,
} from '@airwise/shared';
import { prioritizeTipsByEfficiency, sanitizePlainText } from '@airwise/shared/schemas';
import { buildArFallbackPayload } from './fallbackData/ar.js';
import { interpolateTemplate, type FallbackContext } from './fallbackData/builder.js';
import { buildEnFallbackPayload } from './fallbackData/en.js';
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

function hasSensitiveHousehold(profile: UserProfile): boolean {
  return (
    profile.healthSensitivities.some((s) => s !== 'none') ||
    profile.householdType === 'family_with_kids' ||
    profile.householdType === 'elderly_members'
  );
}

function buildFallbackContext(airQuality: AirQualityData, profile: UserProfile): FallbackContext {
  const locale = profile.locale;
  const aqi = resolveEffectiveAqi(airQuality.current.usAqi, airQuality.current.pm25);
  const pm25 = airQuality.current.pm25;
  const wind = airQuality.current.windSpeedKmh;
  const category = getAqiCategory(aqi, pm25);

  return {
    locationLabel: `${airQuality.location.name}, ${airQuality.location.country}`,
    aqiText: aqi !== null ? String(aqi) : UNAVAILABLE_WORD[locale],
    pmText: pm25 !== null ? `${String(pm25)} µg/m³` : UNAVAILABLE_WORD[locale],
    windText: wind !== null ? `${String(wind)} km/h` : UNKNOWN_WORD[locale],
    categoryLabel: category.label[locale],
    categorySummary: category.summary[locale],
    bestWindowText: airQuality.bestOutdoorWindow
      ? `${airQuality.bestOutdoorWindow.startHour}–${airQuality.bestOutdoorWindow.endHour}`
      : '13:00–16:00',
    isLive: airQuality.isLive,
    isSevere: (aqi ?? 150) >= 180 || (pm25 ?? 80) >= 100,
    isModerateOrBetter: (aqi ?? 150) <= 100,
    hasSensitiveMember: hasSensitiveHousehold(profile),
    profile,
    pm25,
    wind,
  };
}

function sortTipList(tips: ActionTip[]): ActionTip[] {
  return prioritizeTipsByEfficiency(tips);
}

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
  const payload = PAYLOAD_BUILDERS[locale](buildFallbackContext(airQuality, profile));

  return {
    today_snapshot: payload.today_snapshot,
    daily_routine: {
      morning: {
        ...payload.daily_routine.morning,
        tips: sortTipList(payload.daily_routine.morning.tips),
      },
      afternoon: {
        ...payload.daily_routine.afternoon,
        tips: sortTipList(payload.daily_routine.afternoon.tips),
      },
      evening: {
        ...payload.daily_routine.evening,
        tips: sortTipList(payload.daily_routine.evening.tips),
      },
    },
    indoor_hacks: sortTipList(payload.indoor_hacks),
    sustainable_alternatives: sortTipList(payload.sustainable_alternatives),
    community_actions: sortTipList(payload.community_actions),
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

interface ChatLocaleTemplate {
  missingVal: string;
  header: string;
  highRiskBullet: string;
  lowRiskBullet: string;
  indoorBullet: string;
}

const CHAT_TEMPLATES: Record<Locale, ChatLocaleTemplate> = {
  en: {
    missingVal: 'unavailable',
    header:
      'Based on {sourceWord} readings for {city} (US AQI {aqi}, {catLabel}; PM2.5 {pm25} µg/m³) regarding "{question}":',
    highRiskBullet:
      '• Keep outdoor play or strenuous exertion indoors today for {household} ({sensitivities}). Use {bestWindow} with a fitted N95/FFP2 if travel is essential.',
    lowRiskBullet:
      '• Moderate caution applies: short outdoor activity is safest around {bestWindow} away from heavy traffic.',
    indoorBullet:
      '• Indoors, close windows by dusk, wet-mop instead of dry sweeping, and run kitchen exhaust (estimated ~20–45% indoor PM2.5 reduction).',
  },
  hi: {
    missingVal: 'N/A',
    header: '{city} में अभी US AQI {aqi} ({catLabel}) और PM2.5 {pm25} µg/m³ है।',
    highRiskBullet:
      '• बाहर खेलना या भारी व्यायाम टालें। जरूरी काम {bestWindow} के बीच N95 मास्क के साथ निपटाएं।',
    lowRiskBullet: '• हल्की बाहरी गतिविधि {bestWindow} के बीच बेहतर है; व्यस्त सड़कों से बचें।',
    indoorBullet: '• घर में गीले पोंछे, दरारें बंद करने और कुकिंग एग्जॉस्ट से इनडोर PM2.5 ~20–45% (अनुमान) कम रखें।',
  },
  es: {
    missingVal: 'N/D',
    header: 'En {city}, el US AQI es {aqi} ({catLabel}) y PM2.5 es {pm25} µg/m³.',
    highRiskBullet:
      '• Mantenga juegos y ejercicio en interiores hoy; si sale en {bestWindow}, use mascarilla N95 bien ajustada.',
    lowRiskBullet:
      '• Las salidas breves son más seguras entre {bestWindow}, lejos de vías con mucho tráfico.',
    indoorBullet:
      '• En interiores, trapee en húmedo, selle rendijas y use extractor de cocina (~20–45% reducción estimada de PM2.5).',
  },
  ar: {
    missingVal: 'غير متوفر',
    header: 'في {city}، يبلغ مؤشر US AQI {aqi} ({catLabel}) وPM2.5 {pm25} µg/m³.',
    highRiskBullet:
      '• أبقِ اللعب والرياضة في الداخل اليوم، وإذا اضطررت للخروج فاجعلها بين {bestWindow} مع كمامة N95 محكمة.',
    lowRiskBullet: '• الأنشطة القصيرة أكثر أماناً بين {bestWindow} بعيداً عن الشوارع المزدحمة.',
    indoorBullet:
      '• داخل المنزل، استخدم المسح الرطب وإغلاق الفجوات وشفاط المطبخ (تقدير خفض ~20–45% من PM2.5).',
  },
};

/** Builds a grounded localized chat reply and medical disclaimer when Gemini is unavailable. */
export function buildFallbackChatReply(
  message: string,
  airQuality: AirQualityData,
  profile: UserProfile,
  locale: Locale,
): { reply: string; disclaimer: string } {
  const aqi = resolveEffectiveAqi(airQuality.current.usAqi, airQuality.current.pm25);
  const pm25 = airQuality.current.pm25;
  const tpl = CHAT_TEMPLATES[locale];
  const vars = {
    sourceWord: airQuality.isLive ? 'live' : 'fallback',
    city:
      locale === 'en'
        ? sanitizePlainText(airQuality.location.name, false)
        : airQuality.location.name,
    aqi: aqi !== null ? String(aqi) : tpl.missingVal,
    pm25: pm25 !== null ? String(pm25) : tpl.missingVal,
    catLabel: getAqiCategory(aqi, pm25).label[locale],
    question: sanitizePlainText(message, false).slice(0, 60),
    household: profile.householdType.replace('_', ' '),
    sensitivities: profile.healthSensitivities.join(', '),
    bestWindow: airQuality.bestOutdoorWindow
      ? `${airQuality.bestOutdoorWindow.startHour}–${airQuality.bestOutdoorWindow.endHour}`
      : '13:00–16:00',
  };

  const riskBullet = (aqi ?? 150) > 150 ? tpl.highRiskBullet : tpl.lowRiskBullet;
  return {
    reply: [tpl.header, riskBullet, tpl.indoorBullet]
      .map((line) => interpolateTemplate(line, vars))
      .join('\n'),
    disclaimer: FALLBACK_DISCLAIMERS[locale],
  };
}
