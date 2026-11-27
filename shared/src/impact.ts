import type {
  ActionTip,
  AirQualityData,
  AirWisePlan,
  CommuteMode,
  ImpactActionKey,
  ImpactBreakdown,
  UserProfile,
} from './types.js';

const COMMUTE_EMISSION_FACTORS: Record<
  CommuteMode,
  { co2PerKm: number; tailpipePollutantPerKm: number; roadsideExposureMultiplier: number }
> = {
  car: { co2PerKm: 170, tailpipePollutantPerKm: 0.42, roadsideExposureMultiplier: 0.85 },
  two_wheeler: { co2PerKm: 65, tailpipePollutantPerKm: 0.34, roadsideExposureMultiplier: 1.35 },
  bus: { co2PerKm: 38, tailpipePollutantPerKm: 0.09, roadsideExposureMultiplier: 0.95 },
  metro: { co2PerKm: 24, tailpipePollutantPerKm: 0.01, roadsideExposureMultiplier: 0.55 },
  bike: { co2PerKm: 0, tailpipePollutantPerKm: 0, roadsideExposureMultiplier: 1.25 },
  walk: { co2PerKm: 0, tailpipePollutantPerKm: 0, roadsideExposureMultiplier: 1.1 },
};

const VENTILATION_INFILTRATION: Record<UserProfile['homeType']['ventilation'], number> = {
  drafty_gaps: 0.8,
  well_ventilated: 0.68,
  cross_breeze: 0.65,
  sealed_ac: 0.45,
};

/**
 * Extracts all unique actionable tips across a generated plan.
 */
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
  const outdoorPm25 =
    airQuality?.current.pm25 != null && Number.isFinite(airQuality.current.pm25)
      ? Math.max(5, airQuality.current.pm25)
      : airQuality?.current.usAqi != null && Number.isFinite(airQuality.current.usAqi)
        ? Math.max(10, Math.round(airQuality.current.usAqi * 0.65))
        : 95;

  const baseInfiltration = VENTILATION_INFILTRATION[profile.homeType.ventilation];
  const purifierFactor = profile.homeType.hasAirPurifier ? 0.55 : 1.0;
  const indoorPm25 = outdoorPm25 * baseInfiltration * purifierFactor;

  // Breathing volumes: ~21h indoor (0.45 m³/h = 9.45 m³), ~3h outdoor/commute (0.95 m³/h or 1.15 m³/h active)
  const indoorAirVolumeM3 = 9.45;
  const outdoorRate =
    profile.commuteMode === 'walk' || profile.commuteMode === 'bike' ? 1.15 : 0.95;
  const outdoorAirVolumeM3 = 3 * outdoorRate;

  const commuteMeta = COMMUTE_EMISSION_FACTORS[profile.commuteMode];
  const baselineIndoorExposure = indoorPm25 * indoorAirVolumeM3;
  const baselineOutdoorExposure =
    outdoorPm25 * commuteMeta.roadsideExposureMultiplier * outdoorAirVolumeM3;
  const baselineExposureUgDay = Math.max(
    1,
    Math.round(baselineIndoorExposure + baselineOutdoorExposure),
  );

  // Daily round-trip commute emissions
  const roundTripKm = Math.max(0, profile.commuteDistanceKm) * 2;
  const baselineCommuteCo2 = roundTripKm * commuteMeta.co2PerKm;
  const baselineTailpipe = roundTripKm * commuteMeta.tailpipePollutantPerKm;
  // Add small baseline household waste/dust/cooking source placeholder only when avoided
  const baselineCo2GramsDay = Math.round(baselineCommuteCo2);

  // Deduplicate impact action keys so multiple tips in the same domain don't double-count unrealistically
  const activeKeys = new Set<ImpactActionKey>(
    adoptedTips.map((tip) => tip.impact_action_key),
  );

  let indoorRetention = 1.0;
  let outdoorRetention = 1.0;
  let commuteCo2Retention = 1.0;
  let tailpipeRetention = 1.0;
  let bonusCo2Saved = 0;
  let bonusPollutantSaved = 0;

  if (activeKeys.has('n95_mask')) {
    outdoorRetention *= 0.25; // ~75% filtration efficiency with realistic fit factor
  }
  if (activeKeys.has('avoid_peak_outdoor')) {
    outdoorRetention *= 0.72; // ~28% lower ambient PM2.5 during afternoon dispersion window
  }
  if (activeKeys.has('seal_drafts')) {
    indoorRetention *= 0.78;
  }
  if (activeKeys.has('wet_mop')) {
    indoorRetention *= 0.86;
  }
  if (activeKeys.has('kitchen_exhaust')) {
    indoorRetention *= 0.84;
  }
  if (activeKeys.has('corsi_rosenthal_or_purifier')) {
    indoorRetention *= profile.homeType.hasAirPurifier ? 0.78 : 0.52;
  }
  if (activeKeys.has('commute_shift_metro_bus')) {
    if (profile.commuteMode === 'car' || profile.commuteMode === 'two_wheeler') {
      commuteCo2Retention *= 0.26;
      tailpipeRetention *= 0.18;
      outdoorRetention *= profile.commuteMode === 'two_wheeler' ? 0.65 : 0.9;
    } else if (profile.commuteMode === 'bus') {
      commuteCo2Retention *= 0.65;
      tailpipeRetention *= 0.2;
    }
  }
  if (activeKeys.has('commute_shift_active')) {
    if (profile.commuteMode === 'car' || profile.commuteMode === 'two_wheeler' || profile.commuteMode === 'bus') {
      const activeSwapShare = profile.commuteDistanceKm <= 4 ? 1.0 : 0.45;
      commuteCo2Retention *= 1 - activeSwapShare;
      tailpipeRetention *= 1 - activeSwapShare;
    }
  }
  if (activeKeys.has('carpool_or_wfh')) {
    commuteCo2Retention *= 0.55;
    tailpipeRetention *= 0.55;
    outdoorRetention *= 0.82;
  }
  if (activeKeys.has('stop_open_burning')) {
    bonusCo2Saved += 180;
    bonusPollutantSaved += 4.5;
  }
  if (activeKeys.has('general') && adoptedTips.length > 0 && activeKeys.size === 1) {
    indoorRetention *= 0.92;
    outdoorRetention *= 0.92;
  }

  // Realistic safety caps: cannot eliminate >85% of total exposure in urban air
  indoorRetention = Math.max(0.2, indoorRetention);
  outdoorRetention = Math.max(0.15, outdoorRetention);

  const projectedIndoor = baselineIndoorExposure * indoorRetention;
  const projectedOutdoor = baselineOutdoorExposure * outdoorRetention;
  const projectedExposureUgDay = Math.max(1, Math.round(projectedIndoor + projectedOutdoor));
  const exposureAvoidedUgDay = Math.max(0, baselineExposureUgDay - projectedExposureUgDay);
  const exposureReductionPct = Math.min(
    85,
    Math.round((exposureAvoidedUgDay / baselineExposureUgDay) * 100),
  );

  const projectedCo2GramsDay = Math.round(baselineCo2GramsDay * commuteCo2Retention);
  const co2SavedFromCommute = Math.max(0, baselineCo2GramsDay - projectedCo2GramsDay);
  const co2SavedGramsDay = co2SavedFromCommute + bonusCo2Saved;
  const tailpipePollutantsAvoidedGramsDay = Number(
    (Math.max(0, baselineTailpipe * (1 - tailpipeRetention)) + bonusPollutantSaved).toFixed(1),
  );

  const adoptionRatio =
    totalActionCount > 0 ? Math.min(1, adoptedTips.length / Math.min(8, totalActionCount)) : 0;
  const emissionCredit =
    baselineCo2GramsDay > 0
      ? Math.min(1, co2SavedGramsDay / Math.max(300, baselineCo2GramsDay))
      : activeKeys.has('stop_open_burning')
        ? 0.85
        : 0.4;

  const impactScore =
    adoptedTips.length === 0
      ? 0
      : Math.min(
          100,
          Math.round(
            exposureReductionPct * 0.68 + emissionCredit * 24 + adoptionRatio * 18,
          ),
        );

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
    assumptions: {
      en: [
        `All values are planning estimates grounded in current PM2.5 (${Math.round(outdoorPm25)} µg/m³) and a ${roundTripKm} km daily round-trip commute.`,
        'Inhalation assumes ~21 hrs indoors (0.45 m³/hr light/resting rate) and ~3 hrs outdoors/commute (0.95–1.15 m³/hr).',
        'Indoor baseline applies ventilation infiltration factors (0.45 sealed AC to 0.80 drafty gaps) and 45% reduction when an existing purifier is active.',
        'Well-fitted N95/FFP2 masks are modeled at 75% real-world filtration; Corsi-Rosenthal / portable HEPA filtration at 48% indoor PM2.5 reduction.',
        'Commute emission estimates use representative urban averages: petrol car 170 g CO₂e/km, two-wheeler 65 g/km, bus 38 g/km, metro 24 g/km, walk/cycle 0 g/km.',
      ],
      hi: [
        `सभी आंकड़े वर्तमान PM2.5 (${Math.round(outdoorPm25)} µg/m³) और ${roundTripKm} किमी दैनिक आवागमन पर आधारित अनुमान हैं।`,
        'सांस लेने का आकलन: ~21 घंटे घर के अंदर (0.45 m³/घंटा) और ~3 घंटे बाहर/यात्रा में (0.95–1.15 m³/घंटा)।',
        'घर के अंदर की हवा में वेंटिलेशन रिसाव (0.45 से 0.80) और मौजूदा एयर प्यूरीफायर से 45% कमी मानी गई है।',
        'सही फिटिंग वाले N95/FFP2 मास्क से ~75% बचाव और Corsi-Rosenthal/HEPA से घर के अंदर ~48% PM2.5 कमी अनुमानित है।',
        'यात्रा उत्सर्जन औसत: पेट्रोल कार 170g CO₂e/किमी, दोपहिया 65g/किमी, बस 38g/किमी, मेट्रो 24g/किमी, पैदल/साइकिल 0g/किमी।',
      ],
      es: [
        `Todas las cifras son estimaciones basadas en PM2.5 actual (${Math.round(outdoorPm25)} µg/m³) y un trayecto diario ida/vuelta de ${roundTripKm} km.`,
        'La inhalación asume ~21 h en interiores (0.45 m³/h) y ~3 h en exteriores/traslado (0.95–1.15 m³/h).',
        'La línea base interior aplica factores de infiltración (0.45 sellado con AC a 0.80 con rendijas) y 45% menos con purificador activo.',
        'Las mascarillas N95/FFP2 ajustadas se modelan con 75% de filtración real; Corsi-Rosenthal/HEPA con 48% de reducción interior.',
        'Promedios de emisión urbana: coche 170 g CO₂e/km, moto 65 g/km, bus 38 g/km, metro 24 g/km, pie/bici 0 g/km.',
      ],
      ar: [
        `جميع الأرقام تقديرات مبنية على تركيز PM2.5 الحالي (${Math.round(outdoorPm25)} µg/m³) ورحلة يومية ذهاباً وإياباً بطول ${roundTripKm} كم.`,
        'يفترض الاستنشاق ~21 ساعة في الداخل (0.45 م³/ساعة) و~3 ساعات في الخارج/التنقل (0.95–1.15 م³/ساعة).',
        'يطبق الأساس الداخلي معاملات تسرب التهوية (0.45 للمغلق إلى 0.80 للفجوات) وخفض 45% عند تشغيل منقي هواء.',
        'تُقدّر كفاءة كمامة N95/FFP2 المحكمة بنحو 75%، وفلتر Corsi-Rosenthal/HEPA بخفض 48% من PM2.5 الداخلي.',
        'متوسطات الانبعاثات: سيارة بنزين 170 غ CO₂e/كم، دراجة نارية 65 غ/كم، حافلة 38 غ/كم، مترو 24 غ/كم، مشي/دراجة 0 غ/كم.',
      ],
    },
  };
}

