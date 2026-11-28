import type { AqiBandKey, AqiCategoryInfo } from './types.js';

/**
 * Official US EPA AQI breakpoints & accessible visual metadata.
 * Every tier carries a distinct level number (1-6), symbol, and text label
 * so status is never conveyed by color alone (WCAG 1.4.1 / 2.2 AA).
 */
export const AQI_CATEGORIES: readonly [
  AqiCategoryInfo,
  AqiCategoryInfo,
  AqiCategoryInfo,
  AqiCategoryInfo,
  AqiCategoryInfo,
  AqiCategoryInfo,
] = [
  {
    band: 'good',
    levelNumber: 1,
    rangeLabel: '0–50',
    label: { en: 'Good', hi: 'अच्छा', es: 'Bueno', ar: 'جيد' },
    summary: {
      en: 'Air quality is satisfactory with minimal health risk for daily outdoor routines.',
      hi: 'हवा की गुणवत्ता संतोषजनक है और सामान्य बाहरी गतिविधियों के लिए सुरक्षित है।',
      es: 'La calidad del aire es satisfactoria con riesgo mínimo para actividades al aire libre.',
      ar: 'جودة الهواء مرضية مع مخاطر صحية طفيفة جداً للأنشطة اليومية في الخارج.',
    },
    hexColor: '#15803d',
    textHexLight: '#14532d',
    textHexDark: '#86efac',
    badgeBgLight: '#dcfce7',
    badgeBgDark: '#14532d',
    symbol: '●',
  },
  {
    band: 'moderate',
    levelNumber: 2,
    rangeLabel: '51–100',
    label: { en: 'Moderate', hi: 'मध्यम', es: 'Moderado', ar: 'معتدل' },
    summary: {
      en: 'Acceptable air, though unusually sensitive individuals may notice mild symptoms.',
      hi: 'हवा सामान्य है, लेकिन अति-संवेदनशील लोगों को हल्की परेशानी हो सकती है।',
      es: 'Aire aceptable, aunque personas muy sensibles pueden notar molestias leves.',
      ar: 'هواء مقبول، لكن الأشخاص شديدو الحساسية قد يلاحظون أعراضاً خفيفة.',
    },
    hexColor: '#ca8a04',
    textHexLight: '#713f12',
    textHexDark: '#fde047',
    badgeBgLight: '#fef9c3',
    badgeBgDark: '#422006',
    symbol: '▲',
  },
  {
    band: 'sensitive',
    levelNumber: 3,
    rangeLabel: '101–150',
    label: {
      en: 'Unhealthy for Sensitive Groups',
      hi: 'संवेदनशील समूहों के लिए अस्वस्थ',
      es: 'Dañino para grupos sensibles',
      ar: 'غير صحي للفئات الحساسة',
    },
    summary: {
      en: 'Children, older adults, and people with asthma or heart/lung conditions should limit prolonged outdoor exertion.',
      hi: 'बच्चों, बुजुर्गों और अस्थमा या हृदय/फेफड़ों के मरीजों को बाहर लंबे समय तक मेहनत वाले काम सीमित करने चाहिए।',
      es: 'Niños, adultos mayores y personas con asma o afecciones cardiopulmonares deben limitar el esfuerzo prolongado.',
      ar: 'ينبغي للأطفال وكبار السن ومرضى الربو أو القلب/الرئة تقليل المجهود الخارجي الطويل.',
    },
    hexColor: '#ea580c',
    textHexLight: '#7c2d12',
    textHexDark: '#fdba74',
    badgeBgLight: '#ffedd5',
    badgeBgDark: '#431407',
    symbol: '◆',
  },
  {
    band: 'unhealthy',
    levelNumber: 4,
    rangeLabel: '151–200',
    label: { en: 'Unhealthy', hi: 'अस्वस्थ', es: 'Insalubre', ar: 'غير صحي' },
    summary: {
      en: 'Everyone may begin to experience respiratory irritation; sensitive groups face higher risk.',
      hi: 'सभी को सांस या आंखों में जलन महसूस हो सकती है; संवेदनशील लोगों के लिए जोखिम अधिक है।',
      es: 'Todos pueden sentir irritación respiratoria; los grupos sensibles enfrentan mayor riesgo.',
      ar: 'قد يشعر الجميع بتهيج في التنفس؛ وتواجه الفئات الحساسة خطراً أعلى.',
    },
    hexColor: '#dc2626',
    textHexLight: '#7f1d1d',
    textHexDark: '#fca5a5',
    badgeBgLight: '#fee2e2',
    badgeBgDark: '#450a0a',
    symbol: '■',
  },
  {
    band: 'very_unhealthy',
    levelNumber: 5,
    rangeLabel: '201–300',
    label: { en: 'Very Unhealthy', hi: 'बेहद अस्वस्थ', es: 'Muy insalubre', ar: 'غير صحي للغاية' },
    summary: {
      en: 'Health alert: heavy winter smog likely. Minimize outdoor exertion and protect indoor air.',
      hi: 'स्वास्थ्य चेतावनी: घना स्मॉग संभव है। बाहर निकलना कम करें और घर के अंदर की हवा सुरक्षित रखें।',
      es: 'Alerta sanitaria: smog invernal intenso probable. Reduzca salidas y proteja el aire interior.',
      ar: 'تنبيه صحي: ضباب دخاني شتوي كثيف محتمل. قلل الخروج واحمِ الهواء الداخلي.',
    },
    hexColor: '#9333ea',
    textHexLight: '#581c87',
    textHexDark: '#d8b4fe',
    badgeBgLight: '#f3e8ff',
    badgeBgDark: '#3b0764',
    symbol: '⬢',
  },
  {
    band: 'hazardous',
    levelNumber: 6,
    rangeLabel: '301+',
    label: { en: 'Hazardous', hi: 'खतरनाक', es: 'Peligroso', ar: 'خطير' },
    summary: {
      en: 'Severe pollution emergency. Stay indoors with filtered or sealed air and wear N95/FFP2 if travel is unavoidable.',
      hi: 'गंभीर वायु आपातकाल। फ़िल्टर या बंद कमरे में रहें और आवश्यक यात्रा पर N95/FFP2 मास्क पहनें।',
      es: 'Emergencia de contaminación grave. Permanezca bajo techo con filtración y use N95/FFP2 si debe salir.',
      ar: 'طوارئ تلوث شديدة. ابقَ في الداخل مع ترشيح الهواء وارتدِ كمامة N95/FFP2 عند الاضطرار.',
    },
    hexColor: '#881337',
    textHexLight: '#881337',
    textHexDark: '#fda4af',
    badgeBgLight: '#ffe4e6',
    badgeBgDark: '#4c0519',
    symbol: '✖',
  },
] as const;

/** Converts fine particulate concentration (`ug/m^3`) into EPA US AQI using 2024 breakpoints. */
export function pm25ToUsAqi(pm25: number): number {
  const c = Math.max(0, Math.floor(pm25 * 10) / 10);
  const breakpoints: [number, number, number, number][] = [
    [0, 9.0, 0, 50],
    [9.1, 35.4, 51, 100],
    [35.5, 55.4, 101, 150],
    [55.5, 125.4, 151, 200],
    [125.5, 225.4, 201, 300],
    [225.5, 325.4, 301, 400],
    [325.5, 500.4, 401, 500],
  ];

  for (const [cLow, cHigh, iLow, iHigh] of breakpoints) {
    if (c <= cHigh) {
      return Math.round(((iHigh - iLow) / (cHigh - cLow)) * (c - cLow) + iLow);
    }
  }
  return 500;
}

/** Maps a US AQI value (or PM2.5 fallback) to its accessible EPA category metadata. */
export function getAqiCategory(
  usAqi: number | null | undefined,
  pm25Fallback?: number | null,
): AqiCategoryInfo {
  const effectiveAqi =
    typeof usAqi === 'number' && Number.isFinite(usAqi)
      ? Math.max(0, Math.round(usAqi))
      : typeof pm25Fallback === 'number' && Number.isFinite(pm25Fallback)
        ? pm25ToUsAqi(pm25Fallback)
        : 100;

  if (effectiveAqi <= 50) return AQI_CATEGORIES[0];
  if (effectiveAqi <= 100) return AQI_CATEGORIES[1];
  if (effectiveAqi <= 150) return AQI_CATEGORIES[2];
  if (effectiveAqi <= 200) return AQI_CATEGORIES[3];
  if (effectiveAqi <= 300) return AQI_CATEGORIES[4];
  return AQI_CATEGORIES[5];
}

/** Returns the hex accent color for a given EPA AQI category band. */
export function getBandColor(band: AqiBandKey): string {
  return AQI_CATEGORIES.find((cat) => cat.band === band)?.hexColor ?? '#ca8a04';
}

/** Resolves US AQI from direct telemetry or converts PM2.5 when AQI is omitted. */
export function resolveEffectiveAqi(
  usAqi: number | null | undefined,
  pm25: number | null | undefined,
): number | null {
  if (typeof usAqi === 'number' && Number.isFinite(usAqi)) {
    return Math.max(0, Math.round(usAqi));
  }
  if (typeof pm25 === 'number' && Number.isFinite(pm25)) {
    return pm25ToUsAqi(pm25);
  }
  return null;
}
