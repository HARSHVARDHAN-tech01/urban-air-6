import { useRef, useState } from 'react';
import {
  collectPlanTips,
  type AirQualityData,
  type AirWisePlan,
  type UserProfile,
} from '@airwise/shared';
import { generatePlan } from '../lib/api.js';

/**
 * Coordinates personalized AI plan generation and adopted action state.
 */
export function usePlan(initialPlan: AirWisePlan | null, initialAdoptedIds: string[]) {
  const [plan, setPlan] = useState<AirWisePlan | null>(initialPlan);
  const [adoptedTipIds, setAdoptedTipIds] = useState<string[]>(initialAdoptedIds);
  const [isGeneratingPlan, setIsGeneratingPlan] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  async function runPlanGeneration(
    targetAq: AirQualityData,
    targetProfile: UserProfile,
    onError?: (msg: string) => void,
    onStatus?: (msg: string) => void,
  ): Promise<AirWisePlan | null> {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsGeneratingPlan(true);
    try {
      const nextPlan = await generatePlan(targetProfile, targetAq, controller.signal);
      setPlan(nextPlan);
      const starterIds = collectPlanTips(nextPlan)
        .slice(0, 3)
        .map((tip) => tip.id);
      setAdoptedTipIds(starterIds);
      onStatus?.(`Generated personalized plan for ${targetAq.location.name}`);
      return nextPlan;
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return null;
      }
      onError?.(err instanceof Error ? err.message : 'Unable to generate personalized plan.');
      return null;
    } finally {
      setIsGeneratingPlan(false);
    }
  }

  function toggleAdoptTip(tipId: string) {
    setAdoptedTipIds((prev) =>
      prev.includes(tipId) ? prev.filter((id) => id !== tipId) : [...prev, tipId],
    );
  }

  return {
    plan,
    setPlan,
    adoptedTipIds,
    isGeneratingPlan,
    runPlanGeneration,
    toggleAdoptTip,
  };
}

