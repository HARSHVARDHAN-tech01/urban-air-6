import { z } from 'zod';
import { AirQualityDataSchema } from './airQuality.js';
import { UserProfileSchema } from './profile.js';

/** Strict Zod validator for POST `/api/plan` request payloads. */
export const PlanRequestSchema = z
  .object({
    profile: UserProfileSchema,
    airQuality: AirQualityDataSchema,
  })
  .strict();

/** Zod enum for tip monetary cost categories. */
export const CostLevelSchema = z.enum(['free', 'under_500_inr', 'purifier_level']);
/** Zod enum for behavioral effort levels. */
export const EffortLevelSchema = z.enum(['low', 'medium', 'high']);
/** Zod enum for relative exposure-reduction tiers. */
export const ImpactTierSchema = z.enum(['high', 'medium', 'low']);
/** Zod enum mapping recommended actions to deterministic impact model keys. */
export const ImpactActionKeySchema = z.enum([
  'n95_mask',
  'avoid_peak_outdoor',
  'seal_drafts',
  'wet_mop',
  'corsi_rosenthal_or_purifier',
  'kitchen_exhaust',
  'commute_shift_metro_bus',
  'commute_shift_active',
  'carpool_or_wfh',
  'stop_open_burning',
  'general',
]);

/** Zod schema for an actionable exposure or emission reduction tip. */
export const ActionTipSchema = z.object({
  id: z.string().min(1).max(80),
  title: z.string().min(2).max(160),
  action: z.string().min(5).max(600),
  why_it_matters: z.string().min(5).max(500),
  estimated_impact: z.string().min(3).max(320),
  cost_level: CostLevelSchema,
  effort_level: EffortLevelSchema,
  impact_tier: ImpactTierSchema.default('medium'),
  impact_action_key: ImpactActionKeySchema.default('general'),
});

/** Zod schema for one period (morning/afternoon/evening) in the daily routine. */
export const RoutinePeriodSchema = z.object({
  period: z.enum(['morning', 'afternoon', 'evening']),
  time_window: z.string().min(2).max(120),
  outdoor_safety: z.enum(['safe', 'caution', 'limit', 'avoid']),
  mask_guidance: z.string().min(3).max(400),
  route_and_commute: z.string().min(3).max(400),
  tips: z.array(ActionTipSchema).min(1).max(4),
});

/** Strict Zod schema validating structured Gemini plan generation JSON output. */
export const GeminiPlanOutputSchema = z.object({
  today_snapshot: z.object({
    aqi_category: z.string().min(2).max(120),
    plain_language_meaning: z.string().min(10).max(700),
    who_is_most_at_risk: z.array(z.string().min(2).max(140)).min(1).max(6),
    key_pollutant_driver: z.string().min(2).max(200),
    medical_disclaimer: z.string().min(10).max(400),
  }),
  daily_routine: z.object({
    morning: RoutinePeriodSchema,
    afternoon: RoutinePeriodSchema,
    evening: RoutinePeriodSchema,
  }),
  indoor_hacks: z.array(ActionTipSchema).min(3).max(8),
  sustainable_alternatives: z.array(ActionTipSchema).min(2).max(6),
  community_actions: z.array(ActionTipSchema).min(2).max(6),
});

const TIP_JSON_SCHEMA = {
  type: 'object',
  properties: {
    id: { type: 'string', description: 'Unique short slug ID for the tip, e.g. seal-window-gaps' },
    title: { type: 'string', description: 'Short actionable headline' },
    action: { type: 'string', description: 'Concrete step-by-step recommendation' },
    why_it_matters: {
      type: 'string',
      description: 'Scientific or practical explanation of why it helps',
    },
    estimated_impact: {
      type: 'string',
      description: 'Explicitly labeled estimate of exposure reduction or emissions avoided',
    },
    cost_level: { type: 'string', enum: ['free', 'under_500_inr', 'purifier_level'] },
    effort_level: { type: 'string', enum: ['low', 'medium', 'high'] },
    impact_tier: { type: 'string', enum: ['high', 'medium', 'low'] },
    impact_action_key: {
      type: 'string',
      enum: ImpactActionKeySchema.options,
    },
  },
  required: [
    'id',
    'title',
    'action',
    'why_it_matters',
    'estimated_impact',
    'cost_level',
    'effort_level',
    'impact_tier',
    'impact_action_key',
  ],
};

function routinePeriodJsonSchema(period: 'morning' | 'afternoon' | 'evening') {
  return {
    type: 'object',
    properties: {
      period: { type: 'string', enum: [period] },
      time_window: { type: 'string' },
      outdoor_safety: { type: 'string', enum: ['safe', 'caution', 'limit', 'avoid'] },
      mask_guidance: { type: 'string' },
      route_and_commute: { type: 'string' },
      tips: { type: 'array', items: TIP_JSON_SCHEMA },
    },
    required: [
      'period',
      'time_window',
      'outdoor_safety',
      'mask_guidance',
      'route_and_commute',
      'tips',
    ],
  };
}

/**
 * JSON Schema passed directly to Gemini Interactions API `response_format`.
 */
export const GEMINI_PLAN_JSON_SCHEMA = {
  type: 'object',
  properties: {
    today_snapshot: {
      type: 'object',
      properties: {
        aqi_category: { type: 'string' },
        plain_language_meaning: { type: 'string' },
        who_is_most_at_risk: { type: 'array', items: { type: 'string' } },
        key_pollutant_driver: { type: 'string' },
        medical_disclaimer: { type: 'string' },
      },
      required: [
        'aqi_category',
        'plain_language_meaning',
        'who_is_most_at_risk',
        'key_pollutant_driver',
        'medical_disclaimer',
      ],
    },
    daily_routine: {
      type: 'object',
      properties: {
        morning: routinePeriodJsonSchema('morning'),
        afternoon: routinePeriodJsonSchema('afternoon'),
        evening: routinePeriodJsonSchema('evening'),
      },
      required: ['morning', 'afternoon', 'evening'],
    },
    indoor_hacks: { type: 'array', items: TIP_JSON_SCHEMA },
    sustainable_alternatives: { type: 'array', items: TIP_JSON_SCHEMA },
    community_actions: { type: 'array', items: TIP_JSON_SCHEMA },
  },
  required: [
    'today_snapshot',
    'daily_routine',
    'indoor_hacks',
    'sustainable_alternatives',
    'community_actions',
  ],
};
