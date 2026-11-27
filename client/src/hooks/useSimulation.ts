import { useMemo, useState } from 'react';
import {
  applySimulationMode,
  type AirQualityData,
  type SimulationMode,
} from '@airwise/shared';

/**
 * Controls demo smog/clear-day simulation overlays without discarding the underlying live feed.
 */
export function useSimulation(baseAirQuality: AirQualityData | null) {
  const [simulationMode, setSimulationMode] = useState<SimulationMode>('live');

  const displayedAirQuality = useMemo(() => {
    if (!baseAirQuality) return null;
    return applySimulationMode(baseAirQuality, simulationMode);
  }, [baseAirQuality, simulationMode]);

  return {
    simulationMode,
    setSimulationMode,
    displayedAirQuality,
  };
}

