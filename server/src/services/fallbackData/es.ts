import type { GeminiPlanPayload } from '@airwise/shared';
import {
  buildFallbackPayloadFromCopy,
  type FallbackContext,
  type FallbackLocaleCopy,
} from './builder.js';

const ES_COPY: FallbackLocaleCopy = {
  snapshot: {
    liveMeaning:
      'En {locationLabel}, el US AQI en vivo es {aqiText} con PM2.5 en {pmText} y viento de {windText}. {categorySummary}',
    offlineMeaning:
      'Los datos en vivo no estuvieron disponibles para {locationLabel}; se usan lecturas estimadas ({aqiText}). {categorySummary}',
    whoIsMostAtRisk: [
      'Personas con asma, EPOC, alergias o afecciones cardíacas',
      'Niños pequeños y adultos mayores (65+)',
      'Personas que caminan o viajan en moto o bicicleta',
    ],
    driverPmWithWind:
      'Partículas finas PM2.5 ({pmText}) retenidas por viento en calma e inversión térmica',
    driverPmOnly: 'Partículas finas PM2.5 ({pmText})',
    driverDefault: 'Tráfico urbano y estancamiento invernal',
    medicalDisclaimer:
      'Guía informativa únicamente, no es diagnóstico médico. Consulte a un médico por asma o síntomas persistentes.',
  },
  routine: {
    morningWindow: '06:00–10:30 AM',
    eveningWindow: '05:30–10:00 PM',
    morningMaskSevere:
      'Evite salidas innecesarias; use mascarilla N95/FFP2 bien sellada si debe viajar.',
    morningMaskDefault: 'Lleve mascarilla N95/FFP2 en vías de tráfico intenso.',
    routeTwoWheelerOrWalk:
      'Elija calles residenciales tranquilas y evite detenerse tras autobuses diésel.',
    routeVehicle: 'Mantenga ventanillas cerradas con recirculación de aire en cabina.',
    afternoonMaskSensitiveOrSevere:
      'Grupos sensibles deben hacer salidas breves con N95 bien ajustada.',
    afternoonMaskDefault: 'Programe diligencias aquí; use N95 en zonas polvorientas.',
    afternoonRoute: 'Aproveche estas horas de menor PM2.5 para recados y ventilación breve.',
    eveningMask: 'El enfriamiento nocturno dispara PM2.5 tras el atardecer; use N95 afuera.',
    eveningRoute: 'Evite cruces congestionados; prefiera metro o viaje compartido.',
    morningTip: {
      id: 'morning-shift-window',
      title: 'Traslade ejercicio y recados a la ventana más limpia de la tarde',
      action:
        'La inversión matutina atrapa el humo. Mueva actividades exteriores a {bestWindowText}.',
      why_it_matters: 'El aire frío bloquea las emisiones cerca del suelo hasta el mediodía.',
      estimated_impact:
        'Estimación: evita la inversión matutina y reduce ~25–30% la exposición PM2.5 exterior.',
    },
    afternoonTip: {
      id: 'afternoon-n95-mask',
      title: 'Cambie mascarillas de tela por una N95/FFP2 bien sellada',
      action: 'Ajuste el clip nasal y verifique que no entren fugas laterales.',
      why_it_matters: 'Las mascarillas de tela dejan pasar partículas finas PM2.5.',
      estimated_impact: 'Estimación: una N95 ajustada filtra ~75% de las PM2.5 ambientales.',
    },
    eveningTip: {
      id: 'evening-seal-gaps',
      title: 'Cierre ventanas al anochecer y selle rendijas de puertas',
      action: 'Cierre antes de las 5:30 PM y coloque burletes o toallas húmedas en rendijas.',
      why_it_matters: 'El smog nocturno se filtra continuamente por huecos perimetrales.',
      estimated_impact: 'Estimación: reduce la infiltración nocturna interior en ~20–25%.',
    },
  },
  indoorHacks: {
    wetMop: {
      id: 'hack-wet-mop',
      title: 'Trapear con paño húmedo en vez de barrer en seco',
      action: 'Reemplace la escoba seca por mopa húmeda y limpieza con trapo húmedo.',
      why_it_matters: 'Barrer en seco vuelve a suspender hollín y polvo fino en el aire.',
      estimated_impact: 'Estimación: reduce picos de polvo resuspendido en ~15%.',
    },
    kitchenExhaust: {
      id: 'hack-cooking-exhaust',
      title: 'Encienda el extractor de cocina y evite humo interior',
      action: 'Use campana extractora al freír, tape ollas y evite incienso o espirales.',
      why_it_matters: 'Cocinar sin extracción eleva PM2.5 por encima del smog exterior.',
      estimated_impact: 'Estimación: reduce picos de PM2.5 al cocinar en ~18%.',
    },
    purifierOptimize: {
      id: 'hack-purifier-or-crbox',
      title: 'Optimizar ubicación del purificador HEPA y prefiltro',
      action:
        'Colóquelo a 30 cm de paredes en el dormitorio con puertas cerradas y limpie el prefiltro.',
      why_it_matters:
        'Solo la filtración mecánica captura eficazmente partículas ultrafinas PM2.5.',
      estimated_impact: 'Estimación: reduce PM2.5 en habitación cerrada entre ~45–50%.',
    },
    purifierDiy: {
      id: 'hack-purifier-or-crbox',
      title: 'Construir filtro DIY económico tipo Corsi-Rosenthal',
      action:
        'Una 4 filtros MERV-13 a un ventilador de caja con cinta ancha para limpiar una habitación.',
      why_it_matters:
        'Solo la filtración mecánica captura eficazmente partículas ultrafinas PM2.5.',
      estimated_impact: 'Estimación: reduce PM2.5 en habitación cerrada entre ~45–50%.',
    },
    plantsCaveat: {
      id: 'hack-plants-caveat',
      title: 'Plantas de interior: bienestar sí, filtro de smog no',
      action: 'Disfrute plantas sin exceso de riego (moho) y confíe en sellado y filtros HEPA.',
      why_it_matters:
        'Estudios confirman que las macetas eliminan una fracción insignificante de PM2.5.',
      estimated_impact: 'Estimación: ~0% de reducción directa de PM2.5.',
    },
  },
  sustainable: {
    metroCarpool: {
      id: 'sustain-metro-carpool',
      title: 'Cambiar viajes en vehículo privado a metro, bus o coche compartido',
      action: 'Cambie su trayecto de {distanceKm} km a metro/bus o carpool 3+ días/semana.',
      why_it_matters: 'Reduce NO₂ y partículas emitidas justo a la altura de peatones.',
      estimated_impact:
        'Estimación: cambiar {roundTripKm} km ida/vuelta de coche a metro ahorra ~{co2Saved} g CO₂e/día.',
    },
    cleanFuelNoBurn: {
      id: 'sustain-clean-fuel-no-burn',
      title: 'Cocina limpia (GLP/inducción) y cero quema de residuos',
      action: 'Composte hojas secas en vez de quemarlas y use energía limpia en casa.',
      why_it_matters: 'La quema abierta produce humo tóxico concentrado durante toda la noche.',
      estimated_impact: 'Estimación: evita ~180 g CO₂e y ~4.5 g de PM fino localizado/día.',
    },
  },
  community: {
    guardHeaters: {
      id: 'comm-guard-heaters',
      title: 'Calefactores eléctricos para vigilantes vecinales',
      action:
        'Pida a su asociación sustituir fogatas nocturnas de madera por calefactores eléctricos.',
      why_it_matters: 'Las hogueras en portería llenan de humo los pisos bajos.',
      estimated_impact: 'Estimación: elimina columnas locales de humo nocturno.',
    },
    sweepingAssemblies: {
      id: 'comm-school-sweeping',
      title: 'Barrido húmedo y actividades escolares bajo techo en días críticos',
      action: 'Humedezca aceras antes de barrer y traslade actos escolares adentro si AQI > 200.',
      why_it_matters: 'El polvo resuspendido eleva PM10 y los niños inhalan más aire por kg.',
      estimated_impact: 'Estimación: reduce nubes de polvo diurnas y exposición infantil.',
    },
  },
};

/** Builds the deterministic Spanish fallback action plan from live or offline context. */
export function buildEsFallbackPayload(ctx: FallbackContext): GeminiPlanPayload {
  return buildFallbackPayloadFromCopy(ctx, ES_COPY);
}
