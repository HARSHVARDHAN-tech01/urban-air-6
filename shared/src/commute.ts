import type { CommuteMode } from './types.js';

/** Exertion-adjusted commute comparison metrics for a single transport mode. */
export interface CommuteComparisonRow {
  mode: CommuteMode;
  tripMinutes: number;
  inhaledPm25Ug: number;
  co2Grams: number;
  tailpipeGrams: number;
}

interface ModePhysics {
  speedKmh: number;
  inhalationM3PerHr: number;
  exposureFactor: number;
  co2PerKm: number;
  tailpipePerKm: number;
}

const MODE_PHYSICS: Record<CommuteMode, ModePhysics> = {
  walk: {
    speedKmh: 4.8,
    inhalationM3PerHr: 1.35,
    exposureFactor: 1.1,
    co2PerKm: 0,
    tailpipePerKm: 0,
  },
  bike: {
    speedKmh: 15,
    inhalationM3PerHr: 2.0,
    exposureFactor: 1.25,
    co2PerKm: 0,
    tailpipePerKm: 0,
  },
  bus: {
    speedKmh: 18,
    inhalationM3PerHr: 0.72,
    exposureFactor: 0.95,
    co2PerKm: 38,
    tailpipePerKm: 0.09,
  },
  metro: {
    speedKmh: 32,
    inhalationM3PerHr: 0.68,
    exposureFactor: 0.55,
    co2PerKm: 24,
    tailpipePerKm: 0.01,
  },
  car: {
    speedKmh: 22,
    inhalationM3PerHr: 0.65,
    exposureFactor: 0.85,
    co2PerKm: 170,
    tailpipePerKm: 0.42,
  },
  two_wheeler: {
    speedKmh: 25,
    inhalationM3PerHr: 0.95,
    exposureFactor: 1.35,
    co2PerKm: 65,
    tailpipePerKm: 0.34,
  },
};

const ALL_MODES: readonly CommuteMode[] = ['metro', 'bus', 'car', 'two_wheeler', 'bike', 'walk'];

/**
 * Compares all 6 commute options for a user's round-trip daily distance
 * on travel time, exertion-adjusted inhaled PM2.5 dose, and tailpipe CO2e.
 */
export function compareCommuteModes(
  oneWayDistanceKm: number,
  outdoorPm25: number | null,
): CommuteComparisonRow[] {
  const roundTripKm = Math.max(0.5, Math.min(200, oneWayDistanceKm)) * 2;
  const effectivePm25 = Math.max(5, outdoorPm25 ?? 95);

  return ALL_MODES.map((mode) => {
    const physics = MODE_PHYSICS[mode];
    const hours = roundTripKm / physics.speedKmh;
    const tripMinutes = Math.max(1, Math.round(hours * 60));
    const inhaledPm25Ug = Math.round(
      effectivePm25 * physics.exposureFactor * physics.inhalationM3PerHr * hours,
    );
    const co2Grams = Math.round(roundTripKm * physics.co2PerKm);
    const tailpipeGrams = Number((roundTripKm * physics.tailpipePerKm).toFixed(1));

    return {
      mode,
      tripMinutes,
      inhaledPm25Ug,
      co2Grams,
      tailpipeGrams,
    };
  });
}
