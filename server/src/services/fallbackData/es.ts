import type { GeminiPlanPayload } from '@airwise/shared';
import type { FallbackContext } from './en.js';

export function buildEsFallbackPayload(ctx: FallbackContext): GeminiPlanPayload {
  const {
    locationLabel,
    aqiText,
    pmText,
    windText,
    categoryLabel,
    categorySummary,
    bestWindowText,
    isLive,
    isSevere,
    isModerateOrBetter,
    hasSensitiveMember,
    profile,
    pm25,
    wind,
  } = ctx;

  return {
    today_snapshot: {
      aqi_category: `${categoryLabel} (US AQI ${aqiText})`,
      plain_language_meaning: isLive
        ? `En ${locationLabel}, el US AQI en vivo es ${aqiText} con PM2.5 en ${pmText} y viento de ${windText}. ${categorySummary}`
        : `Los datos en vivo no estuvieron disponibles para ${locationLabel}; se usan lecturas estimadas (${aqiText}). ${categorySummary}`,
      who_is_most_at_risk: [
        'Personas con asma, EPOC, alergias o afecciones cardíacas',
        'Niños pequeños y adultos mayores (65+)',
        'Personas que caminan o viajan en moto o bicicleta',
      ],
      key_pollutant_driver:
        pm25 !== null
          ? `Partículas finas PM2.5 (${pmText})${wind !== null && wind < 8 ? ' retenidas por viento en calma e inversión térmica' : ''}`
          : 'Tráfico urbano y estancamiento invernal',
      medical_disclaimer:
        'Guía informativa únicamente, no es diagnóstico médico. Consulte a un médico por asma o síntomas persistentes.',
    },
    daily_routine: {
      morning: {
        period: 'morning',
        time_window: '06:00–10:30 AM',
        outdoor_safety: isModerateOrBetter ? 'caution' : 'avoid',
        mask_guidance: isSevere
          ? 'Evite salidas innecesarias; use mascarilla N95/FFP2 bien sellada si debe viajar.'
          : 'Lleve mascarilla N95/FFP2 en vías de tráfico intenso.',
        route_and_commute:
          profile.commuteMode === 'two_wheeler' || profile.commuteMode === 'walk'
            ? 'Elija calles residenciales tranquilas y evite detenerse tras autobuses diésel.'
            : 'Mantenga ventanillas cerradas con recirculación de aire en cabina.',
        tips: [
          {
            id: 'morning-shift-window',
            title: 'Traslade ejercicio y recados a la ventana más limpia de la tarde',
            action: `La inversión matutina atrapa el humo. Mueva actividades exteriores a ${bestWindowText}.`,
            why_it_matters: 'El aire frío bloquea las emisiones cerca del suelo hasta el mediodía.',
            estimated_impact:
              'Estimación: evita la inversión matutina y reduce ~25–30% la exposición PM2.5 exterior.',
            cost_level: 'free',
            effort_level: 'low',
            impact_tier: 'high',
            impact_action_key: 'avoid_peak_outdoor',
          },
        ],
      },
      afternoon: {
        period: 'afternoon',
        time_window: bestWindowText,
        outdoor_safety: isSevere ? 'limit' : 'safe',
        mask_guidance:
          hasSensitiveMember || isSevere
            ? 'Grupos sensibles deben hacer salidas breves con N95 bien ajustada.'
            : 'Programe diligencias aquí; use N95 en zonas polvorientas.',
        route_and_commute: 'Aproveche estas horas de menor PM2.5 para recados y ventilación breve.',
        tips: [
          {
            id: 'afternoon-n95-mask',
            title: 'Cambie mascarillas de tela por una N95/FFP2 bien sellada',
            action: 'Ajuste el clip nasal y verifique que no entren fugas laterales.',
            why_it_matters: 'Las mascarillas de tela dejan pasar partículas finas PM2.5.',
            estimated_impact: 'Estimación: una N95 ajustada filtra ~75% de las PM2.5 ambientales.',
            cost_level: 'under_500_inr',
            effort_level: 'low',
            impact_tier: 'high',
            impact_action_key: 'n95_mask',
          },
        ],
      },
      evening: {
        period: 'evening',
        time_window: '05:30–10:00 PM',
        outdoor_safety: isModerateOrBetter ? 'caution' : 'avoid',
        mask_guidance: 'El enfriamiento nocturno dispara PM2.5 tras el atardecer; use N95 afuera.',
        route_and_commute: 'Evite cruces congestionados; prefiera metro o viaje compartido.',
        tips: [
          {
            id: 'evening-seal-gaps',
            title: 'Cierre ventanas al anochecer y selle rendijas de puertas',
            action: 'Cierre antes de las 5:30 PM y coloque burletes o toallas húmedas en rendijas.',
            why_it_matters: 'El smog nocturno se filtra continuamente por huecos perimetrales.',
            estimated_impact: 'Estimación: reduce la infiltración nocturna interior en ~20–25%.',
            cost_level: 'free',
            effort_level: 'low',
            impact_tier: 'high',
            impact_action_key: 'seal_drafts',
          },
        ],
      },
    },
    indoor_hacks: [
      {
        id: 'hack-wet-mop',
        title: 'Trapear con paño húmedo en vez de barrer en seco',
        action: 'Reemplace la escoba seca por mopa húmeda y limpieza con trapo húmedo.',
        why_it_matters: 'Barrer en seco vuelve a suspender hollín y polvo fino en el aire.',
        estimated_impact: 'Estimación: reduce picos de polvo resuspendido en ~15%.',
        cost_level: 'free',
        effort_level: 'low',
        impact_tier: 'high',
        impact_action_key: 'wet_mop',
      },
      {
        id: 'hack-cooking-exhaust',
        title: 'Encienda el extractor de cocina y evite humo interior',
        action: 'Use campana extractora al freír, tape ollas y evite incienso o espirales.',
        why_it_matters: 'Cocinar sin extracción eleva PM2.5 por encima del smog exterior.',
        estimated_impact: 'Estimación: reduce picos de PM2.5 al cocinar en ~18%.',
        cost_level: 'free',
        effort_level: 'low',
        impact_tier: 'high',
        impact_action_key: 'kitchen_exhaust',
      },
      {
        id: 'hack-purifier-or-crbox',
        title: profile.homeType.hasAirPurifier
          ? 'Optimizar ubicación del purificador HEPA y prefiltro'
          : 'Construir filtro DIY económico tipo Corsi-Rosenthal',
        action: profile.homeType.hasAirPurifier
          ? 'Colóquelo a 30 cm de paredes en el dormitorio con puertas cerradas y limpie el prefiltro.'
          : 'Una 4 filtros MERV-13 a un ventilador de caja con cinta ancha para limpiar una habitación.',
        why_it_matters:
          'Solo la filtración mecánica captura eficazmente partículas ultrafinas PM2.5.',
        estimated_impact: 'Estimación: reduce PM2.5 en habitación cerrada entre ~45–50%.',
        cost_level: profile.homeType.hasAirPurifier ? 'free' : 'purifier_level',
        effort_level: 'medium',
        impact_tier: 'high',
        impact_action_key: 'corsi_rosenthal_or_purifier',
      },
      {
        id: 'hack-plants-caveat',
        title: 'Plantas de interior: bienestar sí, filtro de smog no',
        action: 'Disfrute plantas sin exceso de riego (moho) y confíe en sellado y filtros HEPA.',
        why_it_matters:
          'Estudios confirman que las macetas eliminan una fracción insignificante de PM2.5.',
        estimated_impact: 'Estimación: ~0% de reducción directa de PM2.5.',
        cost_level: 'under_500_inr',
        effort_level: 'low',
        impact_tier: 'low',
        impact_action_key: 'general',
      },
    ],
    sustainable_alternatives: [
      {
        id: 'sustain-metro-carpool',
        title: 'Cambiar viajes en vehículo privado a metro, bus o coche compartido',
        action: `Cambie su trayecto de ${profile.commuteDistanceKm} km a metro/bus o carpool 3+ días/semana.`,
        why_it_matters: 'Reduce NO₂ y partículas emitidas justo a la altura de peatones.',
        estimated_impact: `Estimación: cambiar ${profile.commuteDistanceKm * 2} km ida/vuelta de coche a metro ahorra ~${Math.round(profile.commuteDistanceKm * 2 * 146)} g CO₂e/día.`,
        cost_level: 'free',
        effort_level: 'medium',
        impact_tier: 'high',
        impact_action_key: 'commute_shift_metro_bus',
      },
      {
        id: 'sustain-clean-fuel-no-burn',
        title: 'Cocina limpia (GLP/inducción) y cero quema de residuos',
        action: 'Composte hojas secas en vez de quemarlas y use energía limpia en casa.',
        why_it_matters: 'La quema abierta produce humo tóxico concentrado durante toda la noche.',
        estimated_impact: 'Estimación: evita ~180 g CO₂e y ~4.5 g de PM fino localizado/día.',
        cost_level: 'free',
        effort_level: 'low',
        impact_tier: 'high',
        impact_action_key: 'stop_open_burning',
      },
    ],
    community_actions: [
      {
        id: 'comm-guard-heaters',
        title: 'Calefactores eléctricos para vigilantes vecinales',
        action:
          'Pida a su asociación sustituir fogatas nocturnas de madera por calefactores eléctricos.',
        why_it_matters: 'Las hogueras en portería llenan de humo los pisos bajos.',
        estimated_impact: 'Estimación: elimina columnas locales de humo nocturno.',
        cost_level: 'under_500_inr',
        effort_level: 'medium',
        impact_tier: 'high',
        impact_action_key: 'stop_open_burning',
      },
      {
        id: 'comm-school-sweeping',
        title: 'Barrido húmedo y actividades escolares bajo techo en días críticos',
        action: 'Humedezca aceras antes de barrer y traslade actos escolares adentro si AQI > 200.',
        why_it_matters: 'El polvo resuspendido eleva PM10 y los niños inhalan más aire por kg.',
        estimated_impact: 'Estimación: reduce nubes de polvo diurnas y exposición infantil.',
        cost_level: 'free',
        effort_level: 'medium',
        impact_tier: 'medium',
        impact_action_key: 'wet_mop',
      },
    ],
  };
}
