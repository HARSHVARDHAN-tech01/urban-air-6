import { useCallback, useRef, useState } from 'react';
import type { AirQualityData, AirWisePlan, UserProfile } from '@airwise/shared';
import { generatePlan } from '../lib/api.js';

/**
 * Coordinates personalized AI plan generation and adopted action state.
 */
export function usePlan(initialPlan: AirWisePlan | null, initialAdoptedIds: string[]) {
  const [plan, setPlan] = useState<AirWisePlan | null>(initialPlan);
  const [adoptedTipIds, setAdoptedTipIds] = useState<string[]>(initialAdoptedIds);
  const [isGeneratingPlan, setIsGeneratingPlan] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const runPlanGeneration = useCallback(
    async (
      targetAq: AirQualityData,
      targetProfile: UserProfile,
      onError?: (msg: string) => void,
      onStatus?: (msg: string) => void,
    ): Promise<AirWisePlan | null> => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setIsGeneratingPlan(true);
      try {
        const nextPlan = await generatePlan(targetProfile, targetAq, controller.signal);
        setPlan(nextPlan);
        const allTips = [
          ...nextPlan.daily_routine.morning.tips,
          ...nextPlan.daily_routine.afternoon.tips,
          ...nextPlan.daily_routine.evening.tips,
          ...nextPlan.indoor_hacks,
          ...nextPlan.sustainable_alternatives,
          ...nextPlan.community_actions,
        ];
        const starterIds = Array.from(new Set(allTips.map((tip) => tip.id))).slice(0, 3);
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
    },
    [],
  );

  const toggleAdoptTip = useCallback((tipId: string) => {
    setAdoptedTipIds((prev) =>
      prev.includes(tipId) ? prev.filter((id) => id !== tipId) : [...prev, tipId],
    );
  }, []);

  return {
    plan,
    setPlan,
    adoptedTipIds,
    isGeneratingPlan,
    runPlanGeneration,
    toggleAdoptTip,
  };
}
