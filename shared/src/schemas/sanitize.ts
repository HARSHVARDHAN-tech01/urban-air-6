import type { ActionTip, GeminiPlanPayload, RoutinePeriod } from '../types.js';
import { GeminiPlanOutputSchema } from './plan.js';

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

function isStrippedControlCode(code: number, preserveNewlines: boolean): boolean {
  const isBreak = code === 10 || code === 13 || code === 9;
  if (code === 127) return true;
  return code < 32 && !(preserveNewlines && isBreak);
}

function stripControlChars(input: string, preserveNewlines: boolean): string {
  let out = '';
  for (let i = 0; i < input.length; i++) {
    const code = input.charCodeAt(i);
    if (isStrippedControlCode(code, preserveNewlines)) {
      out += preserveNewlines ? '' : ' ';
    } else {
      out += input[i] ?? '';
    }
  }
  return out;
}

/**
 * Strips HTML brackets, zero-width/bidi overrides, and unsafe ASCII control characters
 * so untrusted LLM or user text renders safely across all surfaces.
 */
export function sanitizePlainText(value: string, preserveNewlines = false): string {
  const withoutControls = stripControlChars(value, preserveNewlines);
  const withoutBidi = withoutControls.replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069]/g, '');
  const withoutBrackets = withoutBidi.replace(/[<>]/g, '');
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
          .replace(/[^a-z0-9-_]/g, '-') || `tip-${String(idx)}`;
      const uniqueId = seenIds.has(cleanId) ? `${cleanId}-${String(idx)}` : cleanId;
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
      const scoreDiff = b.priority_score - a.priority_score;
      return Math.abs(scoreDiff) > 0.05
        ? scoreDiff
        : COST_RANK[a.cost_level] - COST_RANK[b.cost_level];
    });
}

function extractCandidateJson(rawText: string): unknown {
  const trimmed = rawText.trim();
  const fenceMatch = /```(?:json)?\s*([\s\S]*?)\s*```/i.exec(trimmed);
  const candidate = fenceMatch?.[1] ? fenceMatch[1].trim() : trimmed;
  const firstBrace = candidate.indexOf('{');
  const lastBrace = candidate.lastIndexOf('}');
  const jsonSlice =
    firstBrace !== -1 && lastBrace > firstBrace
      ? candidate.slice(firstBrace, lastBrace + 1)
      : candidate;
  return JSON.parse(jsonSlice);
}

function sanitizePeriod(
  period: RoutinePeriod,
  prefix: string,
  usedIds: Set<string>,
): RoutinePeriod {
  const ranked = prioritizeTipsByEfficiency(period.tips);
  return {
    ...period,
    time_window: sanitizeText(period.time_window),
    mask_guidance: sanitizeText(period.mask_guidance),
    route_and_commute: sanitizeText(period.route_and_commute),
    tips: dedupeSectionTips(ranked, prefix, usedIds),
  };
}

function dedupeSectionTips(tips: ActionTip[], prefix: string, usedIds: Set<string>): ActionTip[] {
  return tips.map((tip, idx) => {
    const id = usedIds.has(tip.id) ? `${prefix}-${tip.id}-${String(idx)}` : tip.id;
    usedIds.add(id);
    return { ...tip, id };
  });
}

/**
 * Extracts JSON from raw model output, validates against Zod schema, and sanitizes/sorts tips.
 */
export function parseAndValidatePlanJson(rawText: string): GeminiPlanPayload {
  const validated = GeminiPlanOutputSchema.parse(extractCandidateJson(rawText));
  const usedIds = new Set<string>();
  const snap = validated.today_snapshot;

  return {
    today_snapshot: {
      aqi_category: sanitizeText(snap.aqi_category),
      plain_language_meaning: sanitizeText(snap.plain_language_meaning),
      who_is_most_at_risk: snap.who_is_most_at_risk.map(sanitizeText),
      key_pollutant_driver: sanitizeText(snap.key_pollutant_driver),
      medical_disclaimer: sanitizeText(snap.medical_disclaimer),
    },
    daily_routine: {
      morning: sanitizePeriod(validated.daily_routine.morning, 'morning', usedIds),
      afternoon: sanitizePeriod(validated.daily_routine.afternoon, 'afternoon', usedIds),
      evening: sanitizePeriod(validated.daily_routine.evening, 'evening', usedIds),
    },
    indoor_hacks: dedupeSectionTips(
      prioritizeTipsByEfficiency(validated.indoor_hacks),
      'indoor',
      usedIds,
    ),
    sustainable_alternatives: dedupeSectionTips(
      prioritizeTipsByEfficiency(validated.sustainable_alternatives),
      'sustain',
      usedIds,
    ),
    community_actions: dedupeSectionTips(
      prioritizeTipsByEfficiency(validated.community_actions),
      'community',
      usedIds,
    ),
  };
}
