/** Supported UI locale code (`en`, `hi`, `es`, or RTL `ar`). */
export type Locale = 'en' | 'hi' | 'es' | 'ar';

/** Household archetype used to tailor respiratory protection and routines. */
export type HouseholdType =
  'family_with_kids' | 'elderly_members' | 'students' | 'working_professionals' | 'community_rwa';

/** Self-reported respiratory or cardiovascular health sensitivity category. */
export type HealthSensitivity = 'asthma' | 'allergies' | 'respiratory_heart' | 'none';

/** Daily commuting transport mode used for exposure and CO2e modeling. */
export type CommuteMode = 'walk' | 'bike' | 'bus' | 'metro' | 'car' | 'two_wheeler';

/** Residential building structure classification. */
export type DwellingType = 'apartment' | 'independent_house';

/** Home envelope tightness and ventilation posture affecting PM2.5 infiltration. */
export type VentilationType = 'well_ventilated' | 'cross_breeze' | 'drafty_gaps' | 'sealed_ac';

/** Household budget constraint for prioritizing low-cost vs hardware solutions. */
export type BudgetLevel = 'zero_cost' | 'low' | 'flexible';

/** User household lifestyle, home ventilation, and language configuration. */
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

/** Geocoded city or reverse-geocoded GPS coordinate result. */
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

/** Current pollutant and weather measurements for a location. */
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

/** Single hourly pollutant and meteorology forecast data point. */
export interface HourlyPoint {
  time: string;
  pm25: number | null;
  usAqi: number | null;
  temperatureC?: number | null;
  windSpeedKmh?: number | null;
}

/** Computed lowest-exposure daylight outdoor and ventilation window. */
export interface BestOutdoorWindow {
  startHour: string;
  endHour: string;
  avgPm25: number | null;
  avgAqi: number | null;
  note: string;
}

/** Complete normalized air quality payload shared between server and client. */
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

/** Monetary cost classification for an action tip. */
export type CostLevel = 'free' | 'under_500_inr' | 'purifier_level';
/** Implementation difficulty tier for an action tip. */
export type EffortLevel = 'low' | 'medium' | 'high';
/** Expected exposure-reduction benefit tier for ROI sorting. */
export type ImpactTier = 'high' | 'medium' | 'low';

/** Canonical key linking generated tips to deterministic exposure and CO2e calculators. */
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

/** Individual prioritized recommendation for health protection or emission reduction. */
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

/** Outdoor safety posture assigned to a daily routine time period. */
export type OutdoorSafety = 'safe' | 'caution' | 'limit' | 'avoid';

/** Morning, afternoon, or evening protection and commute guidance block. */
export interface RoutinePeriod {
  period: 'morning' | 'afternoon' | 'evening';
  time_window: string;
  outdoor_safety: OutdoorSafety;
  mask_guidance: string;
  route_and_commute: string;
  tips: ActionTip[];
}

/** High-level summary of today's air quality risk drivers and medical guardrail. */
export interface TodaySnapshot {
  aqi_category: string;
  plain_language_meaning: string;
  who_is_most_at_risk: string[];
  key_pollutant_driver: string;
  medical_disclaimer: string;
}

/** Structured AI or fallback plan content before server source metadata is attached. */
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

/** Complete personalized plan response including generation source and model attribution. */
export interface AirWisePlan extends GeminiPlanPayload {
  generatedAt: string;
  locale: Locale;
  source: 'gemini' | 'fallback';
  model: string;
  notice: string | null;
}

/** Single message turn stored in follow-up chat history. */
export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  source?: 'gemini' | 'fallback';
}

/** Request payload sent to POST `/api/chat`. */
export interface ChatRequest {
  message: string;
  locale: Locale;
  profile: UserProfile;
  airQuality: AirQualityData;
  planSummary?: string;
  history: ChatMessage[];
}

/** Response payload returned by POST `/api/chat` with grounded disclaimer. */
export interface ChatResponse {
  reply: string;
  source: 'gemini' | 'fallback';
  disclaimer: string;
}

/** US EPA AQI six-band classification key. */
export type AqiBandKey =
  'good' | 'moderate' | 'sensitive' | 'unhealthy' | 'very_unhealthy' | 'hazardous';

/** Accessible color, symbol, and localized copy metadata for one EPA AQI category. */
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

/** Modeled before-vs-after daily inhaled PM2.5 and CO2e savings breakdown. */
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

/** Preset city, household profile, and offline telemetry scenario for instant exploration. */
export interface DemoScenario {
  id: string;
  title: Record<Locale, string>;
  subtitle: Record<Locale, string>;
  badge: Record<Locale, string>;
  profile: UserProfile;
  fallbackAirQuality: AirQualityData;
  suggestedQuestion: Record<Locale, string>;
}
