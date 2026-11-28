import type {
  CostLevel,
  EffortLevel,
  ImpactActionKey,
  ImpactTier,
  UserProfile,
} from '@airwise/shared';

/** Normalized telemetry and household context consumed by offline plan builders. */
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

/** Unscored localized tip template copy before metadata and prioritization. */
export interface LocalizedTipCopy {
  id: string;
  title: string;
  action: string;
  why_it_matters: string;
  estimated_impact: string;
}

/** Complete localized offline plan template strings for one supported language. */
export interface FallbackLocaleCopy {
  snapshot: {
    liveMeaning: string;
    offlineMeaning: string;
    whoIsMostAtRisk: string[];
    driverPmWithWind: string;
    driverPmOnly: string;
    driverDefault: string;
    medicalDisclaimer: string;
  };
  routine: {
    morningWindow: string;
    eveningWindow: string;
    morningMaskSevere: string;
    morningMaskDefault: string;
    routeTwoWheelerOrWalk: string;
    routeVehicle: string;
    afternoonMaskSensitiveOrSevere: string;
    afternoonMaskDefault: string;
    afternoonRoute: string;
    eveningMask: string;
    eveningRoute: string;
    morningTip: LocalizedTipCopy;
    afternoonTip: LocalizedTipCopy;
    eveningTip: LocalizedTipCopy;
  };
  indoorHacks: {
    wetMop: LocalizedTipCopy;
    kitchenExhaust: LocalizedTipCopy;
    purifierOptimize: LocalizedTipCopy;
    purifierDiy: LocalizedTipCopy;
    plantsCaveat: LocalizedTipCopy;
  };
  sustainable: {
    metroCarpool: LocalizedTipCopy;
    cleanFuelNoBurn: LocalizedTipCopy;
  };
  community: {
    guardHeaters: LocalizedTipCopy;
    sweepingAssemblies: LocalizedTipCopy;
  };
}

/** Non-textual effort, cost, and impact classification fields for a tip. */
export interface TipMeta {
  cost_level: CostLevel;
  effort_level: EffortLevel;
  impact_tier: ImpactTier;
  impact_action_key: ImpactActionKey;
}
