import type { ActionTip, GeminiPlanPayload } from '@airwise/shared';
import type { FallbackContext, FallbackLocaleCopy, LocalizedTipCopy, TipMeta } from './types.js';

export type { FallbackContext, FallbackLocaleCopy };

type TemplateVars = Record<string, string>;

/** Substitutes `{key}` placeholders in localized fallback templates with telemetry strings. */
export function interpolateTemplate(template: string, vars: TemplateVars): string {
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (_, key: string) => vars[key] ?? '');
}

function buildTip(copy: LocalizedTipCopy, meta: TipMeta, vars: TemplateVars): ActionTip {
  return {
    id: copy.id,
    title: interpolateTemplate(copy.title, vars),
    action: interpolateTemplate(copy.action, vars),
    why_it_matters: interpolateTemplate(copy.why_it_matters, vars),
    estimated_impact: interpolateTemplate(copy.estimated_impact, vars),
    ...meta,
  };
}

function buildTemplateVars(ctx: FallbackContext): TemplateVars {
  const distanceKm = ctx.profile.commuteDistanceKm;
  const roundTripKm = distanceKm * 2;
  return {
    locationLabel: ctx.locationLabel,
    aqiText: ctx.aqiText,
    pmText: ctx.pmText,
    windText: ctx.windText,
    categorySummary: ctx.categorySummary,
    bestWindowText: ctx.bestWindowText,
    distanceKm: String(distanceKm),
    roundTripKm: String(roundTripKm),
    co2Saved: String(Math.round(roundTripKm * 146)),
    commuteMode: ctx.profile.commuteMode.replace('_', '-'),
  };
}

function resolveKeyPollutantDriver(
  ctx: FallbackContext,
  copy: FallbackLocaleCopy['snapshot'],
  vars: TemplateVars,
): string {
  if (ctx.pm25 === null) return copy.driverDefault;
  const template = ctx.wind !== null && ctx.wind < 8 ? copy.driverPmWithWind : copy.driverPmOnly;
  return interpolateTemplate(template, vars);
}

function buildMorningPeriod(
  ctx: FallbackContext,
  copy: FallbackLocaleCopy['routine'],
  vars: TemplateVars,
) {
  const exposed = ctx.profile.commuteMode === 'two_wheeler' || ctx.profile.commuteMode === 'walk';
  return {
    period: 'morning' as const,
    time_window: copy.morningWindow,
    outdoor_safety: ctx.isModerateOrBetter ? ('caution' as const) : ('avoid' as const),
    mask_guidance: ctx.isSevere ? copy.morningMaskSevere : copy.morningMaskDefault,
    route_and_commute: exposed ? copy.routeTwoWheelerOrWalk : copy.routeVehicle,
    tips: [
      buildTip(
        copy.morningTip,
        {
          cost_level: 'free',
          effort_level: 'low',
          impact_tier: 'high',
          impact_action_key: 'avoid_peak_outdoor',
        },
        vars,
      ),
    ],
  };
}

function buildAfternoonPeriod(
  ctx: FallbackContext,
  copy: FallbackLocaleCopy['routine'],
  vars: TemplateVars,
) {
  return {
    period: 'afternoon' as const,
    time_window: ctx.bestWindowText,
    outdoor_safety: ctx.isSevere ? ('limit' as const) : ('safe' as const),
    mask_guidance:
      ctx.hasSensitiveMember || ctx.isSevere
        ? copy.afternoonMaskSensitiveOrSevere
        : copy.afternoonMaskDefault,
    route_and_commute: copy.afternoonRoute,
    tips: [
      buildTip(
        copy.afternoonTip,
        {
          cost_level: 'under_500_inr',
          effort_level: 'low',
          impact_tier: 'high',
          impact_action_key: 'n95_mask',
        },
        vars,
      ),
    ],
  };
}

function buildEveningPeriod(
  ctx: FallbackContext,
  copy: FallbackLocaleCopy['routine'],
  vars: TemplateVars,
) {
  return {
    period: 'evening' as const,
    time_window: copy.eveningWindow,
    outdoor_safety: ctx.isModerateOrBetter ? ('caution' as const) : ('avoid' as const),
    mask_guidance: copy.eveningMask,
    route_and_commute: copy.eveningRoute,
    tips: [
      buildTip(
        copy.eveningTip,
        {
          cost_level: 'free',
          effort_level: 'low',
          impact_tier: 'high',
          impact_action_key: 'seal_drafts',
        },
        vars,
      ),
    ],
  };
}

function buildIndoorHacks(
  ctx: FallbackContext,
  copy: FallbackLocaleCopy['indoorHacks'],
  vars: TemplateVars,
): ActionTip[] {
  const hasPurifier = ctx.profile.homeType.hasAirPurifier;
  const purifierCopy = hasPurifier ? copy.purifierOptimize : copy.purifierDiy;
  const purifierCost = hasPurifier ? 'free' : 'purifier_level';
  return [
    buildTip(
      copy.wetMop,
      {
        cost_level: 'free',
        effort_level: 'low',
        impact_tier: 'high',
        impact_action_key: 'wet_mop',
      },
      vars,
    ),
    buildTip(
      copy.kitchenExhaust,
      {
        cost_level: 'free',
        effort_level: 'low',
        impact_tier: 'high',
        impact_action_key: 'kitchen_exhaust',
      },
      vars,
    ),
    buildTip(
      purifierCopy,
      {
        cost_level: purifierCost,
        effort_level: 'medium',
        impact_tier: 'high',
        impact_action_key: 'corsi_rosenthal_or_purifier',
      },
      vars,
    ),
    buildTip(
      copy.plantsCaveat,
      {
        cost_level: 'under_500_inr',
        effort_level: 'low',
        impact_tier: 'low',
        impact_action_key: 'general',
      },
      vars,
    ),
  ];
}

function buildSecondaryActions(copy: FallbackLocaleCopy, vars: TemplateVars) {
  return {
    sustainable_alternatives: [
      buildTip(
        copy.sustainable.metroCarpool,
        {
          cost_level: 'free',
          effort_level: 'medium',
          impact_tier: 'high',
          impact_action_key: 'commute_shift_metro_bus',
        },
        vars,
      ),
      buildTip(
        copy.sustainable.cleanFuelNoBurn,
        {
          cost_level: 'free',
          effort_level: 'low',
          impact_tier: 'high',
          impact_action_key: 'stop_open_burning',
        },
        vars,
      ),
    ],
    community_actions: [
      buildTip(
        copy.community.guardHeaters,
        {
          cost_level: 'under_500_inr',
          effort_level: 'medium',
          impact_tier: 'high',
          impact_action_key: 'stop_open_burning',
        },
        vars,
      ),
      buildTip(
        copy.community.sweepingAssemblies,
        {
          cost_level: 'free',
          effort_level: 'medium',
          impact_tier: 'medium',
          impact_action_key: 'wet_mop',
        },
        vars,
      ),
    ],
  };
}

/** Shared localized payload generator parametrized by static locale copy tables. */
export function buildFallbackPayloadFromCopy(
  ctx: FallbackContext,
  copy: FallbackLocaleCopy,
): GeminiPlanPayload {
  const vars = buildTemplateVars(ctx);
  const meaningTemplate = ctx.isLive ? copy.snapshot.liveMeaning : copy.snapshot.offlineMeaning;
  return {
    today_snapshot: {
      aqi_category: `${ctx.categoryLabel} (US AQI ${ctx.aqiText})`,
      plain_language_meaning: interpolateTemplate(meaningTemplate, vars),
      who_is_most_at_risk: copy.snapshot.whoIsMostAtRisk,
      key_pollutant_driver: resolveKeyPollutantDriver(ctx, copy.snapshot, vars),
      medical_disclaimer: copy.snapshot.medicalDisclaimer,
    },
    daily_routine: {
      morning: buildMorningPeriod(ctx, copy.routine, vars),
      afternoon: buildAfternoonPeriod(ctx, copy.routine, vars),
      evening: buildEveningPeriod(ctx, copy.routine, vars),
    },
    indoor_hacks: buildIndoorHacks(ctx, copy.indoorHacks, vars),
    ...buildSecondaryActions(copy, vars),
  };
}
