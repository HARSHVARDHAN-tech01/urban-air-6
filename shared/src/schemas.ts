import { z } from 'zod';
import type { ActionTip, GeminiPlanPayload } from './types.js';

export const LocaleSchema = z.enum(['en', 'hi', 'es', 'ar']);

export const HouseholdTypeSchema = z.enum([
  'family_with_kids',
  'elderly_members',
  'students',
  'working_professionals',
  'community_rwa',
]);

export const HealthSensitivitySchema = z.enum(['asthma', 'allergies', 'respiratory_heart', 'none']);

export const CommuteModeSchema = z.enum(['walk', 'bike', 'bus', 'metro', 'car', 'two_wheeler']);

export const DwellingTypeSchema = z.enum(['apartment', 'independent_house']);

export const VentilationTypeSchema = z.enum([
  'well_ventilated',
  'cross_breeze',
  'drafty_gaps',
  'sealed_ac',
]);

export const BudgetLevelSchema = z.enum(['zero_cost', 'low', 'flexible']);

export const UserProfileSchema = z.object({
  householdType: HouseholdTypeSchema,
  healthSensitivities: z.array(HealthSensitivitySchema).min(1).max(4),
  commuteMode: CommuteModeSchema,
  commuteDistanceKm: z.number().min(0).max(150).default(8),
  homeType: z.object({
    dwelling: DwellingTypeSchema,
    ventilation: VentilationTypeSchema,
    hasAirPurifier: z.boolean(),
  }),
  budgetLevel: BudgetLevelSchema,
  locale: LocaleSchema.default('en'),
});

export const LocationResultSchema = z.object({
  id: z.number().optional(),
  name: z.string().min(1).max(160),
  admin1: z.string().max(160).optional(),
  country: z.string().min(1).max(120),
  countryCode: z.string().max(10).optional(),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  timezone: z.string().max(100).optional(),
});

export const AirQualityDataSchema = z.object({
  location: LocationResultSchema,
  fetchedAt: z.string().min(1),
  isLive: z.boolean(),
  isSimulated: z.boolean().optional(),
  simulationKind: z.enum(['severe_smog', 'clear_day']).optional(),
  sourceNote: z.string().min(1).max(300),
  current: z.object({
    usAqi: z.number().min(0).max(1000).nullable(),
    europeanAqi: z.number().min(0).max(1000).nullable(),
    pm25: z.number().min(0).max(2000).nullable(),
    pm10: z.number().min(0).max(3000).nullable(),
    no2: z.number().min(0).max(2000).nullable(),
    o3: z.number().min(0).max(2000).nullable(),
    temperatureC: z.number().min(-60).max(65).nullable(),
    humidityPct: z.number().min(0).max(100).nullable(),
    windSpeedKmh: z.number().min(0).max(300).nullable(),
  }),
  hourly: z
    .array(
      z.object({
        time: z.string(),
        pm25: z.number().nullable(),
        usAqi: z.number().nullable(),
        temperatureC: z.number().nullable().optional(),
        windSpeedKmh: z.number().nullable().optional(),
      }),
    )
    .max(48)
    .default([]),
  bestOutdoorWindow: z
    .object({
      startHour: z.string(),
      endHour: z.string(),
      avgPm25: z.number().nullable(),
      avgAqi: z.number().nullable(),
      note: z.string(),
    })
    .nullable(),
});

export const PlanRequestSchema = z
  .object({
    profile: UserProfileSchema,
    airQuality: AirQualityDataSchema,
  })
  .strict();

export const ChatMessageSchema = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string().min(1).max(4000),
  timestamp: z.string(),
  source: z.enum(['gemini', 'fallback']).optional(),
});

export const ChatRequestSchema = z
  .object({
    message: z.string().trim().min(1).max(1200),
    locale: LocaleSchema.default('en'),
    profile: UserProfileSchema,
    airQuality: AirQualityDataSchema,
    planSummary: z.string().max(4000).optional(),
    history: z.array(ChatMessageSchema).max(20).default([]),
  })
  .strict();

export const CostLevelSchema = z.enum(['free', 'under_500_inr', 'purifier_level']);
export const EffortLevelSchema = z.enum(['low', 'medium', 'high']);
export const ImpactTierSchema = z.enum(['high', 'medium', 'low']);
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

export const RoutinePeriodSchema = z.object({
  period: z.enum(['morning', 'afternoon', 'evening']),
  time_window: z.string().min(2).max(120),
  outdoor_safety: z.enum(['safe', 'caution', 'limit', 'avoid']),
  mask_guidance: z.string().min(3).max(400),
  route_and_commute: z.string().min(3).max(400),
  tips: z.array(ActionTipSchema).min(1).max(4),
});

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

/**
 * JSON Schema passed directly to Gemini Interactions API `response_format`.
 * Uses standard JSON Schema subset supported by Gemini Structured Outputs.
 */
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
      enum: [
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
      ],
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

const IMPACT_WEIGHT: Record<ActionTip['impact_tier'], number> = {
  high: 3,
  medium: 2,
  low: 1,
};

const EFFORT_DIVISOR: Record<ActionTip['effort_level'], number> = {
  low: 1,
  medium: 1.5,
  high: 2.2,
};

const COST_RANK: Record<ActionTip['cost_level'], number> = {
  free: 0,
  under_500_inr: 1,
  purifier_level: 2,
};

function stripControlChars(input: string, preserveNewlines: boolean): string {
  let out = '';
  for (let i = 0; i < input.length; i++) {
    const code = input.charCodeAt(i);
    const isLineBreak = code === 10 || code === 13 || code === 9;
    if ((code < 32 && !(preserveNewlines && isLineBreak)) || code === 127) {
      out += preserveNewlines ? '' : ' ';
    } else {
      out += input[i] ?? '';
    }
  }
  return out;
}

/**
 * Strips HTML brackets and unsafe ASCII control characters so untrusted
 * LLM or user text renders safely across all surfaces.
 */
export function sanitizePlainText(value: string, preserveNewlines = false): string {
  const withoutControls = stripControlChars(value, preserveNewlines);
  const withoutBrackets = withoutControls.replace(/[<>]/g, '');
  return preserveNewlines
    ? withoutBrackets
        .replace(/[ \t]+/g, ' ')
        .replace(/\n{3,}/g, '\n\n')
        .trim()
    : withoutBrackets.replace(/\s+/g, ' ').trim();
}

function sanitizeText(value: string): string {
  return sanitizePlainText(value, false);
}

/**
 * Ranks tips by impact relative to effort (highest ROI first), breaking ties by lower cost.
 */
export function prioritizeTipsByEfficiency(tips: ActionTip[]): ActionTip[] {
  const seenIds = new Set<string>();
  return tips
    .map((tip, idx) => {
      const cleanId =
        sanitizeText(tip.id)
          .toLowerCase()
          .replace(/[^a-z0-9-_]/g, '-') || `tip-${idx}`;
      const uniqueId = seenIds.has(cleanId) ? `${cleanId}-${idx}` : cleanId;
      seenIds.add(uniqueId);
      const score = Number(
        (IMPACT_WEIGHT[tip.impact_tier] / EFFORT_DIVISOR[tip.effort_level]).toFixed(2),
      );
      return {
        ...tip,
        id: uniqueId,
        title: sanitizeText(tip.title),
        action: sanitizeText(tip.action),
        why_it_matters: sanitizeText(tip.why_it_matters),
        estimated_impact: sanitizeText(tip.estimated_impact),
        priority_score: score,
      };
    })
    .sort((a, b) => {
      const scoreDiff = (b.priority_score ?? 0) - (a.priority_score ?? 0);
      if (Math.abs(scoreDiff) > 0.05) return scoreDiff;
      return COST_RANK[a.cost_level] - COST_RANK[b.cost_level];
    });
}

/**
 * Extracts JSON from raw model output (handling optional ```json fences),
 * validates against Zod schema, and sanitizes/sorts all tips.
 */
export function parseAndValidatePlanJson(rawText: string): GeminiPlanPayload {
  const trimmed = rawText.trim();
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  const candidate = fenceMatch?.[1] ? fenceMatch[1].trim() : trimmed;
  const firstBrace = candidate.indexOf('{');
  const lastBrace = candidate.lastIndexOf('}');
  const jsonSlice =
    firstBrace !== -1 && lastBrace > firstBrace
      ? candidate.slice(firstBrace, lastBrace + 1)
      : candidate;

  const parsed = JSON.parse(jsonSlice);
  const validated = GeminiPlanOutputSchema.parse(parsed);

  const sanitized: GeminiPlanPayload = {
    today_snapshot: {
      aqi_category: sanitizeText(validated.today_snapshot.aqi_category),
      plain_language_meaning: sanitizeText(validated.today_snapshot.plain_language_meaning),
      who_is_most_at_risk: validated.today_snapshot.who_is_most_at_risk.map(sanitizeText),
      key_pollutant_driver: sanitizeText(validated.today_snapshot.key_pollutant_driver),
      medical_disclaimer: sanitizeText(validated.today_snapshot.medical_disclaimer),
    },
    daily_routine: {
      morning: {
        ...validated.daily_routine.morning,
        time_window: sanitizeText(validated.daily_routine.morning.time_window),
        mask_guidance: sanitizeText(validated.daily_routine.morning.mask_guidance),
        route_and_commute: sanitizeText(validated.daily_routine.morning.route_and_commute),
        tips: prioritizeTipsByEfficiency(validated.daily_routine.morning.tips),
      },
      afternoon: {
        ...validated.daily_routine.afternoon,
        time_window: sanitizeText(validated.daily_routine.afternoon.time_window),
        mask_guidance: sanitizeText(validated.daily_routine.afternoon.mask_guidance),
        route_and_commute: sanitizeText(validated.daily_routine.afternoon.route_and_commute),
        tips: prioritizeTipsByEfficiency(validated.daily_routine.afternoon.tips),
      },
      evening: {
        ...validated.daily_routine.evening,
        time_window: sanitizeText(validated.daily_routine.evening.time_window),
        mask_guidance: sanitizeText(validated.daily_routine.evening.mask_guidance),
        route_and_commute: sanitizeText(validated.daily_routine.evening.route_and_commute),
        tips: prioritizeTipsByEfficiency(validated.daily_routine.evening.tips),
      },
    },
    indoor_hacks: prioritizeTipsByEfficiency(validated.indoor_hacks),
    sustainable_alternatives: prioritizeTipsByEfficiency(validated.sustainable_alternatives),
    community_actions: prioritizeTipsByEfficiency(validated.community_actions),
  };

  // Guarantee globally unique IDs across all sections so adoption checkboxes never collide
  const usedIds = new Set<string>();
  const dedupeSection = (tips: ActionTip[], prefix: string): ActionTip[] =>
    tips.map((tip, idx) => {
      let id = tip.id;
      if (usedIds.has(id)) {
        id = `${prefix}-${tip.id}-${idx}`;
      }
      usedIds.add(id);
      return { ...tip, id };
    });

  sanitized.daily_routine.morning.tips = dedupeSection(
    sanitized.daily_routine.morning.tips,
    'morning',
  );
  sanitized.daily_routine.afternoon.tips = dedupeSection(
    sanitized.daily_routine.afternoon.tips,
    'afternoon',
  );
  sanitized.daily_routine.evening.tips = dedupeSection(
    sanitized.daily_routine.evening.tips,
    'evening',
  );
  sanitized.indoor_hacks = dedupeSection(sanitized.indoor_hacks, 'indoor');
  sanitized.sustainable_alternatives = dedupeSection(sanitized.sustainable_alternatives, 'sustain');
  sanitized.community_actions = dedupeSection(sanitized.community_actions, 'community');

  return sanitized;
}
