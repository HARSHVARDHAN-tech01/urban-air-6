import { describe, expect, it } from 'vitest';
import {
  DEMO_SCENARIOS,
  calculateImpactMetrics,
  type ActionTip,
} from '@airwise/shared';

const N95_TIP: ActionTip = {
  id: 'n95',
  title: 'Wear fitted N95',
  action: 'Wear N95 outdoors',
  why_it_matters: 'Filters fine PM2.5',
  estimated_impact: 'Estimate: ~75% outdoor filtration',
  cost_level: 'under_500_inr',
  effort_level: 'low',
  impact_tier: 'high',
  impact_action_key: 'n95_mask',
};

const METRO_TIP: ActionTip = {
  id: 'metro',
  title: 'Switch car to metro',
  action: 'Take metro 3+ days',
  why_it_matters: 'Cuts tailpipe emissions',
  estimated_impact: 'Estimate: saves CO2e',
  cost_level: 'free',
  effort_level: 'medium',
  impact_tier: 'high',
  impact_action_key: 'commute_shift_metro_bus',
};

const PURIFIER_TIP: ActionTip = {
  id: 'cr-box',
  title: 'Run Corsi-Rosenthal box',
  action: 'Filter bedroom air',
  why_it_matters: 'Lowers indoor PM2.5',
  estimated_impact: 'Estimate: ~48% indoor PM2.5 cut',
  cost_level: 'purifier_level',
  effort_level: 'medium',
  impact_tier: 'high',
  impact_action_key: 'corsi_rosenthal_or_purifier',
};

describe('Impact explainer calculations', () => {
  const delhiScenario = DEMO_SCENARIOS[0];

  it('returns zero savings and zero score when no actions are adopted', () => {
    const result = calculateImpactMetrics(
      delhiScenario.fallbackAirQuality,
      delhiScenario.profile,
      [],
      8,
    );

    expect(result.isEstimate).toBe(true);
    expect(result.impactScore).toBe(0);
    expect(result.exposureAvoidedUgDay).toBe(0);
    expect(result.co2SavedGramsDay).toBe(0);
    expect(result.projectedExposureUgDay).toBe(result.baselineExposureUgDay);
  });

  it('calculates meaningful PM2.5 exposure and CO2e reductions when actions are adopted', () => {
    const result = calculateImpactMetrics(
      delhiScenario.fallbackAirQuality,
      delhiScenario.profile,
      [N95_TIP, METRO_TIP, PURIFIER_TIP],
      8,
    );

    expect(result.isEstimate).toBe(true);
    expect(result.impactScore).toBeGreaterThan(35);
    expect(result.impactScore).toBeLessThanOrEqual(100);
    expect(result.projectedExposureUgDay).toBeLessThan(result.baselineExposureUgDay);
    expect(result.exposureReductionPct).toBeGreaterThan(20);
    expect(result.exposureReductionPct).toBeLessThanOrEqual(85);
    expect(result.co2SavedGramsDay).toBeGreaterThan(2000); // 20 km round-trip car -> metro
    expect(result.tailpipePollutantsAvoidedGramsDay).toBeGreaterThan(5);
    expect(result.assumptions.en.length).toBeGreaterThanOrEqual(4);
    expect(result.assumptions.hi.length).toBeGreaterThanOrEqual(4);
  });
});

