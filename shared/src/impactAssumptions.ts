import type { CommuteMode, ImpactActionKey, Locale, VentilationType } from './types.js';

/** Modeled daily indoor resting inhalation volume (21 hours x 0.45 m3/hr). */
export const INDOOR_VOLUME_M3 = 21 * 0.45;
/** Modeled daily outdoor and commute exposure duration in hours. */
export const OUTDOOR_HOURS = 3;
/** Lower bound multiplier capping cumulative indoor filtration reductions. */
export const MIN_INDOOR_RETENTION = 0.28;
/** Lower bound multiplier capping outdoor mask and scheduling reductions. */
export const MIN_OUTDOOR_RETENTION = 0.2;
/** Maximum modeled daily exposure reduction percentage. */
export const MAX_EXPOSURE_REDUCTION_PCT = 85;

/** Outdoor-to-indoor PM2.5 infiltration ratios by home ventilation type. */
export const VENTILATION_INFILTRATION: Record<VentilationType, number> = {
  well_ventilated: 0.72,
  cross_breeze: 0.68,
  drafty_gaps: 0.8,
  sealed_ac: 0.45,
};

/** Per-kilometer CO2e, tailpipe pollutant, and roadside exposure factors per transport mode. */
export interface CommuteEmissionFactor {
  co2PerKm: number;
  tailpipePollutantPerKm: number;
  roadsideExposureMultiplier: number;
}

/** Modeled emission and roadside intake table indexed by commute mode. */
export const COMMUTE_EMISSION_FACTORS: Record<CommuteMode, CommuteEmissionFactor> = {
  car: { co2PerKm: 170, tailpipePollutantPerKm: 0.9, roadsideExposureMultiplier: 0.85 },
  two_wheeler: { co2PerKm: 65, tailpipePollutantPerKm: 0.65, roadsideExposureMultiplier: 1.45 },
  bus: { co2PerKm: 38, tailpipePollutantPerKm: 0.25, roadsideExposureMultiplier: 0.9 },
  metro: { co2PerKm: 24, tailpipePollutantPerKm: 0.08, roadsideExposureMultiplier: 0.55 },
  bike: { co2PerKm: 0, tailpipePollutantPerKm: 0, roadsideExposureMultiplier: 1.35 },
  walk: { co2PerKm: 0, tailpipePollutantPerKm: 0, roadsideExposureMultiplier: 1.25 },
};

/** Fractional retention multipliers applied when a user adopts a specific action tip. */
export interface RetentionModifier {
  indoor?: number;
  outdoor?: number;
}

/** Deterministic exposure retention factors mapped from impact action keys. */
export const SIMPLE_RETENTION_MULTIPLIERS: Partial<Record<ImpactActionKey, RetentionModifier>> = {
  n95_mask: { outdoor: 0.28 },
  avoid_peak_outdoor: { outdoor: 0.72 },
  seal_drafts: { indoor: 0.76 },
  wet_mop: { indoor: 0.85 },
  kitchen_exhaust: { indoor: 0.82 },
};

/** Generates transparent localized assumption notes describing the active impact calculation inputs. */
export function buildImpactAssumptions(
  outdoorPm25: number,
  roundTripKm: number,
): Record<Locale, string[]> {
  const roundedPm = Math.round(outdoorPm25);
  const pmStr = String(roundedPm);
  const kmStr = String(roundTripKm);
  return {
    en: [
      `All values are planning estimates grounded in current PM2.5 (${pmStr} µg/m³) and a ${kmStr} km daily round-trip commute.`,
      'Inhalation assumes ~21 hrs indoors (0.45 m³/hr light/resting rate) and ~3 hrs outdoors/commute (0.95–1.15 m³/hr).',
      'Indoor baseline applies ventilation infiltration factors (0.45 sealed AC to 0.80 drafty gaps) and 45% reduction when an existing purifier is active.',
      'Well-fitted N95/FFP2 masks are modeled at 75% real-world filtration; Corsi-Rosenthal / portable HEPA filtration at 48% indoor PM2.5 reduction.',
      'Commute emission estimates use representative urban averages: petrol car 170 g CO₂e/km, two-wheeler 65 g/km, bus 38 g/km, metro 24 g/km, walk/cycle 0 g/km.',
    ],
    hi: [
      `सभी आंकड़े वर्तमान PM2.5 (${pmStr} µg/m³) और ${kmStr} किमी दैनिक आवागमन पर आधारित अनुमान हैं।`,
      'सांस लेने का आकलन: ~21 घंटे घर के अंदर (0.45 m³/घंटा) और ~3 घंटे बाहर/यात्रा में (0.95–1.15 m³/घंटा)।',
      'घर के अंदर की हवा में वेंटिलेशन रिसाव (0.45 से 0.80) और मौजूदा एयर प्यूरीफायर से 45% कमी मानी गई है।',
      'सही फिटिंग वाले N95/FFP2 मास्क से ~75% बचाव और Corsi-Rosenthal/HEPA से घर के अंदर ~48% PM2.5 कमी अनुमानित है।',
      'यात्रा उत्सर्जन औसत: पेट्रोल कार 170g CO₂e/किमी, दोपहिया 65g/किमी, बस 38g/किमी, मेट्रो 24g/किमी, पैदल/साइकिल 0g/किमी।',
    ],
    es: [
      `Todas las cifras son estimaciones basadas en PM2.5 actual (${pmStr} µg/m³) y un trayecto diario ida/vuelta de ${kmStr} km.`,
      'La inhalación asume ~21 h en interiores (0.45 m³/h) y ~3 h en exteriores/traslado (0.95–1.15 m³/h).',
      'La línea base interior aplica factores de infiltración (0.45 sellado con AC a 0.80 con rendijas) y 45% menos con purificador activo.',
      'Las mascarillas N95/FFP2 ajustadas se modelan con 75% de filtración real; Corsi-Rosenthal/HEPA con 48% de reducción interior.',
      'Promedios de emisión urbana: coche 170 g CO₂e/km, moto 65 g/km, bus 38 g/km, metro 24 g/km, pie/bici 0 g/km.',
    ],
    ar: [
      `جميع الأرقام تقديرات مبنية على تركيز PM2.5 الحالي (${pmStr} µg/m³) ورحلة يومية ذهاباً وإياباً بطول ${kmStr} كم.`,
      'يفترض الاستنشاق ~21 ساعة في الداخل (0.45 م³/ساعة) و~3 ساعات في الخارج/التنقل (0.95–1.15 م³/ساعة).',
      'يطبق الأساس الداخلي معاملات تسرب التهوية (0.45 للمغلق إلى 0.80 للفجوات) وخفض 45% عند تشغيل منقي هواء.',
      'تُقدّر كفاءة كمامة N95/FFP2 المحكمة بنحو 75%، وفلتر Corsi-Rosenthal/HEPA بخفض 48% من PM2.5 الداخلي.',
      'متوسطات الانبعاثات: سيارة بنزين 170 غ CO₂e/كم، دراجة نارية 65 غ/كم، حافلة 38 غ/كم، مترو 24 غ/كم، مشي/دراجة 0 غ/كم.',
    ],
  };
}
