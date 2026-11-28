import { resolveEffectiveAqi } from './aqi.js';
import type { AirQualityData, Locale } from './types.js';

/** Localized emergency smog alert payload rendered inside an urgent alert banner. */
export interface EmergencyAdvisoryData {
  active: boolean;
  severity: 'very_unhealthy' | 'hazardous';
  aqi: number;
  headline: Record<Locale, string>;
  actions: Record<Locale, string[]>;
  disclaimer: Record<Locale, string>;
}

/**
 * Evaluates whether air quality crosses the severe winter-smog threshold (US AQI >= 201 or PM2.5 >= 125)
 * requiring a high-visibility role="alert" emergency banner.
 */
export function buildEmergencyAdvisory(
  airQuality: AirQualityData | null,
): EmergencyAdvisoryData | null {
  if (!airQuality) return null;
  const effectiveAqi = resolveEffectiveAqi(airQuality.current.usAqi, airQuality.current.pm25);
  const pm25 = airQuality.current.pm25 ?? 0;

  if ((effectiveAqi ?? 0) < 201 && pm25 < 125) {
    return null;
  }

  const aqiVal = effectiveAqi ?? 250;
  const severity: EmergencyAdvisoryData['severity'] =
    aqiVal >= 301 ? 'hazardous' : 'very_unhealthy';

  return {
    active: true,
    severity,
    aqi: aqiVal,
    headline: {
      en: `Severe Air Quality Alert (US AQI ${String(aqiVal)}): Stay indoors and protect sensitive groups`,
      hi: `गंभीर वायु गुणवत्ता चेतावनी (US AQI ${String(aqiVal)}): घर के अंदर रहें और संवेदनशील सदस्यों को बचाएं`,
      es: `Alerta grave de calidad del aire (US AQI ${String(aqiVal)}): Permanezca en interiores y proteja a grupos sensibles`,
      ar: `تنبيه جودة هواء خطيرة (US AQI ${String(aqiVal)}): ابقَ في الداخل واحمِ الفئات الحساسة`,
    },
    actions: {
      en: [
        'Move all outdoor play, sports, and morning walks indoors until levels drop.',
        'Keep windows sealed and run HEPA / Corsi-Rosenthal filtration in sleeping rooms.',
        'Wear a snug, fitted N95/FFP2 respirator for any unavoidable travel.',
      ],
      hi: [
        'बाहरी खेल, व्यायाम और सुबह की सैर को स्तर गिरने तक घर के अंदर ही रखें।',
        'खिड़कियाँ बंद रखें और सोने के कमरे में HEPA या Corsi-Rosenthal फ़िल्टर चलाएं।',
        'आवश्यक यात्रा पर अच्छी फिटिंग वाला N95/FFP2 मास्क पहनें।',
      ],
      es: [
        'Traslade juegos, deportes y caminatas al interior hasta que mejore el aire.',
        'Mantenga ventanas selladas y use filtración HEPA o Corsi-Rosenthal.',
        'Use mascarilla N95/FFP2 bien ajustada para salidas imprescindibles.',
      ],
      ar: [
        'انقل الأنشطة الرياضية واللعب والمشي الصباحي إلى الداخل حتى تتحسن جودة الهواء.',
        'أغلق النوافذ بإحكام وشغّل فلاتر HEPA أو صندوق Corsi-Rosenthal في غرف النوم.',
        'ارتدِ كمامة N95/FFP2 محكمة الإغلاق عند الضرورة القصوى للخروج.',
      ],
    },
    disclaimer: {
      en: 'If anyone experiences wheezing, chest tightness, or persistent coughing, seek medical care promptly.',
      hi: 'यदि किसी को सांस फूलने, सीने में जकड़न या लगातार खांसी की शिकायत हो, तो तुरंत डॉक्टर से संपर्क करें।',
      es: 'Si alguien presenta sibilancias, opresión en el pecho o tos persistente, consulte a un médico de inmediato.',
      ar: 'إذا ظهرت أعراض صفير أو ضيق في الصدر أو سعال مستمر، اطلب الرعاية الطبية فوراً.',
    },
  };
}
