import type { GeminiPlanPayload, UserProfile } from '@airwise/shared';

export interface FallbackContext {
  locationLabel: string;
  aqiText: string;
  pmText: string;
  windText: string;
  categoryLabel: string;
  categorySummary: string;
  bestWindowText: string;
  isLive: boolean;
  isSevere: boolean;
  isModerateOrBetter: boolean;
  hasSensitiveMember: boolean;
  profile: UserProfile;
  pm25: number | null;
  wind: number | null;
}

export function buildEnFallbackPayload(ctx: FallbackContext): GeminiPlanPayload {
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
        ? `In ${locationLabel}, live US AQI is ${aqiText} with PM2.5 at ${pmText} and wind at ${windText}. ${categorySummary}`
        : `Live telemetry was unavailable for ${locationLabel}, so this guidance uses fallback readings (US AQI ${aqiText}). ${categorySummary}`,
      who_is_most_at_risk: [
        'People with asthma, COPD, allergies, or cardiovascular conditions',
        'Young children and older adults (65+)',
        'Outdoor commuters on two-wheelers, bicycles, or foot',
      ],
      key_pollutant_driver:
        pm25 !== null
          ? `Fine particulate matter PM2.5 (${pmText})${wind !== null && wind < 8 ? ' trapped near ground level by calm wind and winter inversion' : ''}`
          : 'Urban vehicle exhaust, road dust, and seasonal stagnation',
      medical_disclaimer:
        'Informational guidance only, not a medical diagnosis. Consult a qualified doctor for asthma, heart/lung conditions, or persistent symptoms.',
    },
    daily_routine: {
      morning: {
        period: 'morning',
        time_window: '06:00–10:30 AM',
        outdoor_safety: isModerateOrBetter ? 'caution' : 'avoid',
        mask_guidance: isSevere
          ? 'Avoid non-essential outdoor activity; wear a snug, well-sealed N95/FFP2 mask when commuting.'
          : 'Carry an N95/FFP2 mask near busy traffic corridors and intersections.',
        route_and_commute:
          profile.commuteMode === 'two_wheeler' || profile.commuteMode === 'walk'
            ? 'Choose quiet residential streets over arterial roads and avoid idling behind diesel vehicles.'
            : 'Keep windows rolled up and switch cabin AC to recirculate mode.',
        tips: [
          {
            id: 'morning-shift-window',
            title: 'Shift morning errands & exercise to the cleaner afternoon window',
            action: `Early cold air traps smoke near the ground. Move outdoor play or errands to ${bestWindowText}.`,
            why_it_matters:
              'Winter thermal inversions lock overnight smoke close to breathing height until midday sun warms the surface.',
            estimated_impact:
              'Estimate: shifting outdoor time out of morning inversion cuts peak outdoor PM2.5 inhaled by ~25–30%.',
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
            ? 'Sensitive groups should keep trips brief and wear a fitted N95 even during midday dispersion.'
            : 'Schedule low-exertion errands here; wear N95 in dusty corridors.',
        route_and_commute:
          'Complete essential errands and brief controlled ventilation during this lowest-PM2.5 window.',
        tips: [
          {
            id: 'afternoon-n95-mask',
            title: 'Upgrade from cloth/surgical masks to a sealed N95/FFP2',
            action:
              'Press the nose bridge clip firmly and check for cheek leaks before stepping out.',
            why_it_matters:
              'Cloth and loose surgical masks let fine PM2.5 bypass around gaps into deep lung airways.',
            estimated_impact:
              'Estimate: a fitted N95 filters ~75% of real-world ambient PM2.5 during outdoor commutes.',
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
        mask_guidance:
          'Cooling air and evening traffic spike PM2.5 rapidly after sunset; wear N95 outdoors.',
        route_and_commute:
          'Avoid congested intersections after dusk; consolidate errands or ride enclosed metro.',
        tips: [
          {
            id: 'evening-seal-gaps',
            title: 'Close windows by dusk and seal door/window drafts',
            action:
              'Shut windows by 5:30 PM and place a damp rolled towel or weatherstrip under leaky door gaps.',
            why_it_matters:
              'Calm night air concentrates smog right outside walls and seeps through small gaps.',
            estimated_impact:
              'Estimate: sealing perimeter gaps cuts overnight indoor smog infiltration by ~20–25%.',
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
        title: 'Wet-mop floors instead of dry sweeping or dusting',
        action: 'Use a damp microfiber mop and wet wipe-downs instead of dry brooms.',
        why_it_matters: 'Dry sweeping kicks settled soot and dust back into breathing height.',
        estimated_impact: 'Estimate: reduces indoor resuspended dust spikes by ~15%.',
        cost_level: 'free',
        effort_level: 'low',
        impact_tier: 'high',
        impact_action_key: 'wet_mop',
      },
      {
        id: 'hack-cooking-exhaust',
        title: 'Run kitchen exhaust while cooking & eliminate indoor smoke',
        action:
          'Switch on exhaust/chimney while frying, cover pans, and avoid incense sticks or coils.',
        why_it_matters:
          'Indoor cooking smoke can push kitchen PM2.5 above severe outdoor smog levels.',
        estimated_impact: 'Estimate: cuts cooking-related indoor PM2.5 spikes by ~18%.',
        cost_level: 'free',
        effort_level: 'low',
        impact_tier: 'high',
        impact_action_key: 'kitchen_exhaust',
      },
      {
        id: 'hack-purifier-or-crbox',
        title: profile.homeType.hasAirPurifier
          ? 'Optimize existing HEPA purifier placement & pre-filter'
          : 'Build a low-cost DIY Corsi-Rosenthal box fan filter',
        action: profile.homeType.hasAirPurifier
          ? 'Place purifier 30 cm from walls in the bedroom, keep doors closed, and clean the pre-filter biweekly.'
          : 'Tape 4 MERV-13 filters to a 20-inch box fan with a cardboard shroud to filter a closed bedroom.',
        why_it_matters:
          'Active mechanical filtration removes ultra-fine PM2.5 that sealing alone misses.',
        estimated_impact: 'Estimate: lowers closed-room PM2.5 by ~45–50% depending on room volume.',
        cost_level: profile.homeType.hasAirPurifier ? 'free' : 'purifier_level',
        effort_level: 'medium',
        impact_tier: 'high',
        impact_action_key: 'corsi_rosenthal_or_purifier',
      },
      {
        id: 'hack-plants-caveat',
        title: 'Use indoor plants for comfort—not as a smog filter',
        action:
          'Keep hardy greenery if desired, avoid overwatering mold, and rely on sealing/HEPA for PM2.5.',
        why_it_matters:
          'Chamber studies confirm houseplants remove negligible PM2.5 in real rooms.',
        estimated_impact:
          'Estimate: near-0% direct PM2.5 filtration; prioritize sealing and mechanical filters.',
        cost_level: 'under_500_inr',
        effort_level: 'low',
        impact_tier: 'low',
        impact_action_key: 'general',
      },
    ],
    sustainable_alternatives: [
      {
        id: 'sustain-metro-carpool',
        title: 'Shift private vehicle trips to metro, bus, or carpool',
        action: `Swap your ${profile.commuteDistanceKm} km ${profile.commuteMode.replace('_', '-')} trip to metro/bus or carpool 3+ days a week.`,
        why_it_matters:
          'Tailpipe exhaust emits NO₂ and fine particulates directly at street breathing height.',
        estimated_impact: `Estimate: switching a ${profile.commuteDistanceKm * 2} km round-trip from car to metro saves ~${Math.round(profile.commuteDistanceKm * 2 * 146)} g CO₂e/day.`,
        cost_level: 'free',
        effort_level: 'medium',
        impact_tier: 'high',
        impact_action_key: 'commute_shift_metro_bus',
      },
      {
        id: 'sustain-clean-fuel-no-burn',
        title: 'Use clean cooking fuels (LPG/induction) & stop open waste burning',
        action:
          'Compost dry leaves instead of burning trash, and use LPG/induction/electric heating.',
        why_it_matters:
          'Open biomass burning creates dense toxic smoke that lingers all night under inversions.',
        estimated_impact:
          'Estimate: preventing one burn event avoids ~180 g CO₂e & ~4.5 g fine PM/day.',
        cost_level: 'free',
        effort_level: 'low',
        impact_tier: 'high',
        impact_action_key: 'stop_open_burning',
      },
    ],
    community_actions: [
      {
        id: 'comm-guard-heaters',
        title: 'Provide electric heaters for RWA security guards',
        action:
          'Coordinate with your RWA to replace night wood bonfires at gates with electric heaters.',
        why_it_matters:
          'Gate bonfires send thick smoke straight into ground-floor homes overnight.',
        estimated_impact:
          'Estimate: eliminates hyper-local nighttime smoke plumes across the residential block.',
        cost_level: 'under_500_inr',
        effort_level: 'medium',
        impact_tier: 'high',
        impact_action_key: 'stop_open_burning',
      },
      {
        id: 'comm-school-sweeping',
        title: 'Adopt damp sweeping & indoor school assemblies on high-AQI days',
        action:
          'Dampen society pathways before sweeping and move school assemblies indoors above AQI 200.',
        why_it_matters:
          'Re-suspended dust spikes PM10 while active children breathe more air per kg body weight.',
        estimated_impact:
          'Estimate: significantly lowers neighborhood dust clouds and children’s peak exposure.',
        cost_level: 'free',
        effort_level: 'medium',
        impact_tier: 'medium',
        impact_action_key: 'wet_mop',
      },
    ],
  };
}
