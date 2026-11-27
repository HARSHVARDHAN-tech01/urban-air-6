export type Locale = 'en' | 'hi' | 'es' | 'ar';

export type HouseholdType =
  | 'family_with_kids'
  | 'elderly_members'
  | 'students'
  | 'working_professionals'
  | 'community_rwa';

export type HealthSensitivity = 'asthma' | 'allergies' | 'respiratory_heart' | 'none';

export type CommuteMode = 'walk' | 'bike' | 'bus' | 'metro' | 'car' | 'two_wheeler';

export type DwellingType = 'apartment' | 'independent_house';

export type VentilationType =
  | 'well_ventilated'
  | 'cross_breeze'
  | 'drafty_gaps'
  | 'sealed_ac';

export type BudgetLevel = 'zero_cost' | 'low' | 'flexible';

export interface UserProfile {
  householdType: HouseholdType;
  healthSensitivities: HealthSensitivity[];
  commuteMode: CommuteMode;
  commuteDistanceKm: number;
  homeType: {
    dwelling: DwellingType;
    ventilation: VentilationType;
    hasAirPurifier: boolean;
  };
  budgetLevel: BudgetLevel;
  locale: Locale;
}

export interface LocationResult {
  id?: number;
  name: string;
  admin1?: string;
  country: string;
  countryCode?: string;
  latitude: number;
  longitude: number;
  timezone?: string;
}

export interface AirQualityCurrent {
  usAqi: number | null;
  europeanAqi: number | null;
  pm25: number | null;
  pm10: number | null;
  no2: number | null;
  o3: number | null;
  temperatureC: number | null;
  humidityPct: number | null;
  windSpeedKmh: number | null;
}

export interface HourlyPoint {
  time: string;
  pm25: number | null;
  usAqi: number | null;
  temperatureC?: number | null;
  windSpeedKmh?: number | null;
}

export interface BestOutdoorWindow {
  startHour: string;
  endHour: string;
  avgPm25: number | null;
  avgAqi: number | null;
  note: string;
}

export interface AirQualityData {
  location: LocationResult;
  fetchedAt: string;
  isLive: boolean;
  isSimulated?: boolean;
  simulationKind?: 'severe_smog' | 'clear_day';
  sourceNote: string;
  current: AirQualityCurrent;
  hourly: HourlyPoint[];
  bestOutdoorWindow: BestOutdoorWindow | null;
}

export type CostLevel = 'free' | 'under_500_inr' | 'purifier_level';
export type EffortLevel = 'low' | 'medium' | 'high';
export type ImpactTier = 'high' | 'medium' | 'low';

export type ImpactActionKey =
  | 'n95_mask'
  | 'avoid_peak_outdoor'
  | 'seal_drafts'
  | 'wet_mop'
  | 'corsi_rosenthal_or_purifier'
  | 'kitchen_exhaust'
  | 'commute_shift_metro_bus'
  | 'commute_shift_active'
  | 'carpool_or_wfh'
  | 'stop_open_burning'
  | 'general';

export interface ActionTip {
  id: string;
  title: string;
  action: string;
  why_it_matters: string;
  estimated_impact: string;
  cost_level: CostLevel;
  effort_level: EffortLevel;
  impact_tier: ImpactTier;
  impact_action_key: ImpactActionKey;
  priority_score?: number;
}

export type OutdoorSafety = 'safe' | 'caution' | 'limit' | 'avoid';

export interface RoutinePeriod {
  period: 'morning' | 'afternoon' | 'evening';
  time_window: string;
  outdoor_safety: OutdoorSafety;
  mask_guidance: string;
  route_and_commute: string;
  tips: ActionTip[];
}

export interface TodaySnapshot {
  aqi_category: string;
  plain_language_meaning: string;
  who_is_most_at_risk: string[];
  key_pollutant_driver: string;
  medical_disclaimer: string;
}

export interface GeminiPlanPayload {
  today_snapshot: TodaySnapshot;
  daily_routine: {
    morning: RoutinePeriod;
    afternoon: RoutinePeriod;
    evening: RoutinePeriod;
  };
  indoor_hacks: ActionTip[];
  sustainable_alternatives: ActionTip[];
  community_actions: ActionTip[];
}

export interface AirWisePlan extends GeminiPlanPayload {
  generatedAt: string;
  locale: Locale;
  source: 'gemini' | 'fallback';
  model: string;
  notice: string | null;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  source?: 'gemini' | 'fallback';
}

export interface ChatRequest {
  message: string;
  locale: Locale;
  profile: UserProfile;
  airQuality: AirQualityData;
  planSummary?: string;
  history: ChatMessage[];
  previousInteractionId?: string;
}

export interface ChatResponse {
  reply: string;
  interactionId?: string;
  source: 'gemini' | 'fallback';
  disclaimer: string;
}

export type AqiBandKey =
  | 'good'
  | 'moderate'
  | 'sensitive'
  | 'unhealthy'
  | 'very_unhealthy'
  | 'hazardous';

export interface AqiCategoryInfo {
  band: AqiBandKey;
  levelNumber: 1 | 2 | 3 | 4 | 5 | 6;
  rangeLabel: string;
  label: Record<Locale, string>;
  summary: Record<Locale, string>;
  hexColor: string;
  textHexLight: string;
  textHexDark: string;
  badgeBgLight: string;
  badgeBgDark: string;
  symbol: string;
}

export interface ImpactBreakdown {
  isEstimate: true;
  impactScore: number;
  adoptedCount: number;
  totalActionCount: number;
  baselineExposureUgDay: number;
  projectedExposureUgDay: number;
  exposureAvoidedUgDay: number;
  exposureReductionPct: number;
  baselineCo2GramsDay: number;
  projectedCo2GramsDay: number;
  co2SavedGramsDay: number;
  tailpipePollutantsAvoidedGramsDay: number;
  assumptions: Record<Locale, string[]>;
}

export interface DemoScenario {
  id: string;
  title: Record<Locale, string>;
  subtitle: Record<Locale, string>;
  badge: Record<Locale, string>;
  profile: UserProfile;
  fallbackAirQuality: AirQualityData;
  suggestedQuestion: Record<Locale, string>;
}

