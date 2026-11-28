import type { GeminiPlanPayload } from '@airwise/shared';
import {
  buildFallbackPayloadFromCopy,
  type FallbackContext,
  type FallbackLocaleCopy,
} from './builder.js';

export type { FallbackContext };

const EN_COPY: FallbackLocaleCopy = {
  snapshot: {
    liveMeaning:
      'In {locationLabel}, live US AQI is {aqiText} with PM2.5 at {pmText} and wind at {windText}. {categorySummary}',
    offlineMeaning:
      'Live telemetry was unavailable for {locationLabel}, so this guidance uses fallback readings (US AQI {aqiText}). {categorySummary}',
    whoIsMostAtRisk: [
      'People with asthma, COPD, allergies, or cardiovascular conditions',
      'Young children and older adults (65+)',
      'Outdoor commuters on two-wheelers, bicycles, or foot',
    ],
    driverPmWithWind:
      'Fine particulate matter PM2.5 ({pmText}) trapped near ground level by calm wind and winter inversion',
    driverPmOnly: 'Fine particulate matter PM2.5 ({pmText})',
    driverDefault: 'Urban vehicle exhaust, road dust, and seasonal stagnation',
    medicalDisclaimer:
      'Informational guidance only, not a medical diagnosis. Consult a qualified doctor for asthma, heart/lung conditions, or persistent symptoms.',
  },
  routine: {
    morningWindow: '06:00–10:30 AM',
    eveningWindow: '05:30–10:00 PM',
    morningMaskSevere:
      'Avoid non-essential outdoor activity; wear a snug, well-sealed N95/FFP2 mask when commuting.',
    morningMaskDefault: 'Carry an N95/FFP2 mask near busy traffic corridors and intersections.',
    routeTwoWheelerOrWalk:
      'Choose quiet residential streets over arterial roads and avoid idling behind diesel vehicles.',
    routeVehicle: 'Keep windows rolled up and switch cabin AC to recirculate mode.',
    afternoonMaskSensitiveOrSevere:
      'Sensitive groups should keep trips brief and wear a fitted N95 even during midday dispersion.',
    afternoonMaskDefault: 'Schedule low-exertion errands here; wear N95 in dusty corridors.',
    afternoonRoute:
      'Complete essential errands and brief controlled ventilation during this lowest-PM2.5 window.',
    eveningMask:
      'Cooling air and evening traffic spike PM2.5 rapidly after sunset; wear N95 outdoors.',
    eveningRoute:
      'Avoid congested intersections after dusk; consolidate errands or ride enclosed metro.',
    morningTip: {
      id: 'morning-shift-window',
      title: 'Shift morning errands & exercise to the cleaner afternoon window',
      action:
        'Early cold air traps smoke near the ground. Move outdoor play or errands to {bestWindowText}.',
      why_it_matters:
        'Winter thermal inversions lock overnight smoke close to breathing height until midday sun warms the surface.',
      estimated_impact:
        'Estimate: shifting outdoor time out of morning inversion cuts peak outdoor PM2.5 inhaled by ~25–30%.',
    },
    afternoonTip: {
      id: 'afternoon-n95-mask',
      title: 'Upgrade from cloth/surgical masks to a sealed N95/FFP2',
      action: 'Press the nose bridge clip firmly and check for cheek leaks before stepping out.',
      why_it_matters:
        'Cloth and loose surgical masks let fine PM2.5 bypass around gaps into deep lung airways.',
      estimated_impact:
        'Estimate: a fitted N95 filters ~75% of real-world ambient PM2.5 during outdoor commutes.',
    },
    eveningTip: {
      id: 'evening-seal-gaps',
      title: 'Close windows by dusk and seal door/window drafts',
      action:
        'Shut windows by 5:30 PM and place a damp rolled towel or weatherstrip under leaky door gaps.',
      why_it_matters:
        'Calm night air concentrates smog right outside walls and seeps through small gaps.',
      estimated_impact:
        'Estimate: sealing perimeter gaps cuts overnight indoor smog infiltration by ~20–25%.',
    },
  },
  indoorHacks: {
    wetMop: {
      id: 'hack-wet-mop',
      title: 'Wet-mop floors instead of dry sweeping or dusting',
      action: 'Use a damp microfiber mop and wet wipe-downs instead of dry brooms.',
      why_it_matters: 'Dry sweeping kicks settled soot and dust back into breathing height.',
      estimated_impact: 'Estimate: reduces indoor resuspended dust spikes by ~15%.',
    },
    kitchenExhaust: {
      id: 'hack-cooking-exhaust',
      title: 'Run kitchen exhaust while cooking & eliminate indoor smoke',
      action:
        'Switch on exhaust/chimney while frying, cover pans, and avoid incense sticks or coils.',
      why_it_matters:
        'Indoor cooking smoke can push kitchen PM2.5 above severe outdoor smog levels.',
      estimated_impact: 'Estimate: cuts cooking-related indoor PM2.5 spikes by ~18%.',
    },
    purifierOptimize: {
      id: 'hack-purifier-or-crbox',
      title: 'Optimize existing HEPA purifier placement & pre-filter',
      action:
        'Place purifier 30 cm from walls in the bedroom, keep doors closed, and clean the pre-filter biweekly.',
      why_it_matters:
        'Active mechanical filtration removes ultra-fine PM2.5 that sealing alone misses.',
      estimated_impact: 'Estimate: lowers closed-room PM2.5 by ~45–50% depending on room volume.',
    },
    purifierDiy: {
      id: 'hack-purifier-or-crbox',
      title: 'Build a low-cost DIY Corsi-Rosenthal box fan filter',
      action:
        'Tape 4 MERV-13 filters to a 20-inch box fan with a cardboard shroud to filter a closed bedroom.',
      why_it_matters:
        'Active mechanical filtration removes ultra-fine PM2.5 that sealing alone misses.',
      estimated_impact: 'Estimate: lowers closed-room PM2.5 by ~45–50% depending on room volume.',
    },
    plantsCaveat: {
      id: 'hack-plants-caveat',
      title: 'Use indoor plants for comfort—not as a smog filter',
      action:
        'Keep hardy greenery if desired, avoid overwatering mold, and rely on sealing/HEPA for PM2.5.',
      why_it_matters: 'Chamber studies confirm houseplants remove negligible PM2.5 in real rooms.',
      estimated_impact:
        'Estimate: near-0% direct PM2.5 filtration; prioritize sealing and mechanical filters.',
    },
  },
  sustainable: {
    metroCarpool: {
      id: 'sustain-metro-carpool',
      title: 'Shift private vehicle trips to metro, bus, or carpool',
      action:
        'Swap your {distanceKm} km {commuteMode} trip to metro/bus or carpool 3+ days a week.',
      why_it_matters:
        'Tailpipe exhaust emits NO₂ and fine particulates directly at street breathing height.',
      estimated_impact:
        'Estimate: switching a {roundTripKm} km round-trip from car to metro saves ~{co2Saved} g CO₂e/day.',
    },
    cleanFuelNoBurn: {
      id: 'sustain-clean-fuel-no-burn',
      title: 'Use clean cooking fuels (LPG/induction) & stop open waste burning',
      action:
        'Compost dry leaves instead of burning trash, and use LPG/induction/electric heating.',
      why_it_matters:
        'Open biomass burning creates dense toxic smoke that lingers all night under inversions.',
      estimated_impact:
        'Estimate: preventing one burn event avoids ~180 g CO₂e & ~4.5 g fine PM/day.',
    },
  },
  community: {
    guardHeaters: {
      id: 'comm-guard-heaters',
      title: 'Provide electric heaters for RWA security guards',
      action:
        'Coordinate with your RWA to replace night wood bonfires at gates with electric heaters.',
      why_it_matters: 'Gate bonfires send thick smoke straight into ground-floor homes overnight.',
      estimated_impact:
        'Estimate: eliminates hyper-local nighttime smoke plumes across the residential block.',
    },
    sweepingAssemblies: {
      id: 'comm-school-sweeping',
      title: 'Adopt damp sweeping & indoor school assemblies on high-AQI days',
      action:
        'Dampen society pathways before sweeping and move school assemblies indoors above AQI 200.',
      why_it_matters:
        'Re-suspended dust spikes PM10 while active children breathe more air per kg body weight.',
      estimated_impact:
        'Estimate: significantly lowers neighborhood dust clouds and children’s peak exposure.',
    },
  },
};

/** Builds the deterministic English fallback action plan from live or offline context. */
export function buildEnFallbackPayload(ctx: FallbackContext): GeminiPlanPayload {
  return buildFallbackPayloadFromCopy(ctx, EN_COPY);
}
