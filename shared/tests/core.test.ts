import { describe, expect, it } from 'vitest';
import {
  DEMO_SCENARIOS,
  DEFAULT_AIR_QUALITY,
  LOCALE_META,
  SUPPORTED_LOCALES,
  calculateImpactMetrics,
  collectPlanTips,
  getLocaleMeta,
  getTranslations,
  loadTranslations,
  type ActionTip,
  type AirWisePlan,
  type UserProfile,
} from '../src/index.js';
import {
  ChatRequestSchema,
  GeminiPlanOutputSchema,
  PlanRequestSchema,
  parseAndValidatePlanJson,
  prioritizeTipsByEfficiency,
  sanitizePlainText,
} from '../src/schemas.js';

const TEST_PROFILE: UserProfile = {
  householdType: 'family_with_kids',
  healthSensitivities: ['asthma'],
  commuteMode: 'car',
  commuteDistanceKm: 10,
  homeType: {
    dwelling: 'apartment',
    ventilation: 'drafty_gaps',
    hasAirPurifier: false,
  },
  budgetLevel: 'low',
  locale: 'en',
};

const SAMPLE_TIPS: ActionTip[] = [
  {
    id: 'tip-metro',
    title: 'Take metro',
    action: 'Use metro',
    why_it_matters: 'Cuts exposure',
    estimated_impact: 'Estimate: ~3 kg CO2 saved',
    cost_level: 'under_500_inr',
    effort_level: 'medium',
    impact_tier: 'high',
    impact_action_key: 'commute_shift_metro_bus',
  },
  {
    id: 'tip-seal',
    title: 'Seal doors',
    action: 'Seal door gaps',
    why_it_matters: 'Reduces smog entry',
    estimated_impact: 'Estimate: ~22% less indoor PM2.5',
    cost_level: 'free',
    effort_level: 'low',
    impact_tier: 'high',
    impact_action_key: 'seal_drafts',
  },
  {
    id: 'tip-mop',
    title: 'Wet mop',
    action: 'Mop daily',
    why_it_matters: 'Avoids dust',
    estimated_impact: 'Estimate: ~15% less dust',
    cost_level: 'free',
    effort_level: 'low',
    impact_tier: 'medium',
    impact_action_key: 'wet_mop',
  },
  {
    id: 'tip-plant',
    title: 'Low ROI',
    action: 'Keep plant',
    why_it_matters: 'Calm mood',
    estimated_impact: 'Estimate: negligible CADR',
    cost_level: 'free',
    effort_level: 'high',
    impact_tier: 'low',
    impact_action_key: 'kitchen_exhaust',
  },
];

describe('Impact explainer math and assumptions', () => {
  it('computes meaningful exposure and CO2 reductions when tips are adopted', () => {
    const baseline = calculateImpactMetrics(DEFAULT_AIR_QUALITY, TEST_PROFILE, [], 6);
    const adopted = calculateImpactMetrics(DEFAULT_AIR_QUALITY, TEST_PROFILE, SAMPLE_TIPS, 6);

    expect(baseline.adoptedCount).toBe(0);
    expect(adopted.impactScore).toBeGreaterThan(baseline.impactScore);
    expect(adopted.projectedExposureUgDay).toBeLessThan(baseline.baselineExposureUgDay);
    expect(adopted.co2SavedGramsDay).toBeGreaterThan(2000);
    expect(adopted.assumptions.en.length).toBeGreaterThanOrEqual(3);
    expect(adopted.assumptions.hi.length).toBeGreaterThanOrEqual(3);
    expect(adopted.assumptions.es.length).toBeGreaterThanOrEqual(3);
    expect(adopted.assumptions.ar.length).toBeGreaterThanOrEqual(3);
  });

  it('accounts for air purifiers, EV/active commute, and missing telemetry fallback', () => {
    const cleanHomeProfile: UserProfile = {
      ...TEST_PROFILE,
      commuteMode: 'bike',
      homeType: { dwelling: 'independent_house', ventilation: 'sealed_ac', hasAirPurifier: true },
    };
    const withPurifier = calculateImpactMetrics(null, cleanHomeProfile, SAMPLE_TIPS, 4);
    expect(withPurifier.baselineCo2GramsDay).toBe(0);
    expect(withPurifier.impactScore).toBeLessThanOrEqual(100);
  });

  it('deduplicates tips in collectPlanTips and handles null plans', () => {
    expect(collectPlanTips(null)).toEqual([]);
    const plan: AirWisePlan = {
      generatedAt: '2026-11-27T00:00:00Z',
      locale: 'en',
      source: 'fallback',
      model: 'deterministic-fallback',
      notice: null,
      today_snapshot: {
        aqi_category: 'Severe',
        plain_language_meaning: 'Heavy smog',
        who_is_most_at_risk: ['Kids'],
        key_pollutant_driver: 'PM2.5',
        medical_disclaimer: 'Consult doctor.',
      },
      daily_routine: {
        morning: {
          period: 'morning',
          time_window: '06-10',
          outdoor_safety: 'avoid',
          mask_guidance: 'N95',
          route_and_commute: 'Metro',
          tips: [SAMPLE_TIPS[0]!],
        },
        afternoon: {
          period: 'afternoon',
          time_window: '12-16',
          outdoor_safety: 'caution',
          mask_guidance: 'N95',
          route_and_commute: 'Side lane',
          tips: [SAMPLE_TIPS[0]!, SAMPLE_TIPS[1]!],
        },
        evening: {
          period: 'evening',
          time_window: '17-22',
          outdoor_safety: 'avoid',
          mask_guidance: 'N95',
          route_and_commute: 'Home',
          tips: [SAMPLE_TIPS[2]!],
        },
      },
      indoor_hacks: [SAMPLE_TIPS[1]!],
      sustainable_alternatives: [SAMPLE_TIPS[0]!],
      community_actions: [SAMPLE_TIPS[2]!],
    };
    const collected = collectPlanTips(plan);
    expect(collected.map((t) => t.id)).toEqual(['tip-metro', 'tip-seal', 'tip-mop']);
  });
});

describe('Zod strict schemas, sanitization, and priority ranking', () => {
  it('strips script brackets and control characters while preserving optional newlines', () => {
    const cleaned = sanitizePlainText('Hello\u0000 <script>alert(1)</script>  world', false);
    expect(cleaned).toBe('Hello scriptalert(1)/script world');

    const multiline = sanitizePlainText('Line 1\u0007\n\n\nLine 2\t  end', true);
    expect(multiline).toBe('Line 1\n\nLine 2 end');
  });

  it('ranks high-impact low-effort tips above low-impact high-effort tips and deduplicates IDs', () => {
    const dupes: ActionTip[] = [
      { ...SAMPLE_TIPS[3]!, id: 'dup' },
      { ...SAMPLE_TIPS[1]!, id: 'dup' },
    ];
    const ranked = prioritizeTipsByEfficiency(dupes);
    expect(ranked[0]?.impact_tier).toBe('high');
    expect(new Set(ranked.map((r) => r.id)).size).toBe(2);
  });

  it('rejects unknown strict keys and oversized inputs on PlanRequestSchema and ChatRequestSchema', () => {
    expect(() =>
      PlanRequestSchema.parse({
        profile: TEST_PROFILE,
        airQuality: DEFAULT_AIR_QUALITY,
        extraInjectedKey: true,
      }),
    ).toThrow();

    expect(() =>
      ChatRequestSchema.parse({
        message: 'Safe?',
        locale: 'en',
        profile: TEST_PROFILE,
        airQuality: DEFAULT_AIR_QUALITY,
        history: Array.from({ length: 13 }, () => ({ role: 'user', content: 'hi' })),
      }),
    ).toThrow();
  });

  it('parses markdown-fenced model output and validates schema strictly', () => {
    const validRaw = `Here is the JSON:\n\`\`\`json\n${JSON.stringify({
      today_snapshot: {
        aqi_category: 'Unhealthy <tag>',
        plain_language_meaning: 'Calm cold air traps smog.',
        who_is_most_at_risk: ['Asthmatics'],
        key_pollutant_driver: 'PM2.5',
        medical_disclaimer: 'Consult a doctor.',
      },
      daily_routine: {
        morning: {
          period: 'morning',
          time_window: '06:00-10:00',
          outdoor_safety: 'avoid',
          mask_guidance: 'N95',
          route_and_commute: 'Avoid traffic',
          tips: [SAMPLE_TIPS[1]],
        },
        afternoon: {
          period: 'afternoon',
          time_window: '13:00-16:00',
          outdoor_safety: 'caution',
          mask_guidance: 'N95',
          route_and_commute: 'Brief only',
          tips: [SAMPLE_TIPS[0]],
        },
        evening: {
          period: 'evening',
          time_window: '17:00-22:00',
          outdoor_safety: 'avoid',
          mask_guidance: 'N95',
          route_and_commute: 'Indoor',
          tips: [SAMPLE_TIPS[2]],
        },
      },
      indoor_hacks: [SAMPLE_TIPS[3], SAMPLE_TIPS[1], SAMPLE_TIPS[2]],
      sustainable_alternatives: [SAMPLE_TIPS[0], SAMPLE_TIPS[2]],
      community_actions: [SAMPLE_TIPS[2], SAMPLE_TIPS[1]],
    })}\n\`\`\``;

    const parsed = parseAndValidatePlanJson(validRaw);
    expect(() => GeminiPlanOutputSchema.parse(parsed)).not.toThrow();
    expect(parsed.today_snapshot.aqi_category).toBe('Unhealthy tag');
    expect(parsed.indoor_hacks[0]?.id).toContain('tip-seal');
  });
});

describe('Modular 4-language i18n and RTL metadata', () => {
  it.each([
    ['en', 'ltr'],
    ['hi', 'ltr'],
    ['es', 'ltr'],
    ['ar', 'rtl'],
  ] as const)(
    'validates direction and full translation bundle keys for locale %s',
    async (loc, expectedDir) => {
      const en = await loadTranslations('en');
      const bundle = await loadTranslations(loc);
      expect(getLocaleMeta(loc).dir).toBe(expectedDir);
      expect(Object.keys(bundle).sort()).toEqual(Object.keys(en).sort());
      expect(getTranslations(loc).appName.length).toBeGreaterThan(0);
    },
  );

  it.each([
    ['en', 'ltr'],
    ['hi', 'ltr'],
    ['es', 'ltr'],
    ['ar', 'rtl'],
  ] as const)(
    'validates direction and full translation bundle keys for locale %s',
    async (loc, expectedDir) => {
      const en = await loadTranslations('en');
      const bundle = await loadTranslations(loc);
      expect(getLocaleMeta(loc).dir).toBe(expectedDir);
      expect(Object.keys(bundle).sort()).toEqual(Object.keys(en).sort());
      expect(getTranslations(loc).appName.length).toBeGreaterThan(0);
    },
  );

  it('loads all 4 locales asynchronously and preserves complete key parity with English', async () => {
    expect(SUPPORTED_LOCALES).toEqual(['en', 'hi', 'es', 'ar']);
    const en = await loadTranslations('en');
    const enKeys = Object.keys(en).sort();

    for (const locale of SUPPORTED_LOCALES) {
      const bundle = await loadTranslations(locale);
      expect(Object.keys(bundle).sort()).toEqual(enKeys);
      expect(getTranslations(locale).appName.length).toBeGreaterThan(0);
      expect(Object.keys(bundle.metrics).sort()).toEqual(Object.keys(en.metrics).sort());
      expect(Object.keys(bundle.commuteOptions).sort()).toEqual(
        Object.keys(en.commuteOptions).sort(),
      );
    }

    expect(LOCALE_META.ar.dir).toBe('rtl');
    expect(getLocaleMeta('ar').dir).toBe('rtl');
    expect(getLocaleMeta('en').dir).toBe('ltr');
  });

  it('provides localized metadata on every demo scenario across all 4 locales', () => {
    expect(DEMO_SCENARIOS.length).toBe(3);
    for (const s of DEMO_SCENARIOS) {
      for (const locale of SUPPORTED_LOCALES) {
        expect(s.title[locale].length).toBeGreaterThan(3);
        expect(s.subtitle[locale].length).toBeGreaterThan(5);
        expect(s.suggestedQuestion[locale].length).toBeGreaterThan(5);
      }
    }
  });
});
