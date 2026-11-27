import {
  pm25ToUsAqi,
  resolveEffectiveAqi,
  type BestOutdoorWindow,
  type HourlyPoint,
} from '@airwise/shared';

interface WindowCandidate {
  startIdx: number;
  weightedScore: number;
  avgAqi: number;
  avgPm25: number;
}

function evaluateWindowSlice(slice: HourlyPoint[], startIdx: number): WindowCandidate | null {
  const pmValues = slice.map((p) => p.pm25).filter((v): v is number => v !== null);
  if (pmValues.length === 0) return null;

  const avgPm25 = pmValues.reduce((sum, v) => sum + v, 0) / pmValues.length;
  const hourNum = Number(slice[0]?.time.slice(11, 13));
  const isDaytime = Number.isFinite(hourNum) && hourNum >= 8 && hourNum <= 18;
  const aqiValues = slice
    .map((p) => resolveEffectiveAqi(p.usAqi, p.pm25))
    .filter((v): v is number => v !== null);
  const avgAqi =
    aqiValues.length > 0
      ? Math.round(aqiValues.reduce((sum, v) => sum + v, 0) / aqiValues.length)
      : pm25ToUsAqi(avgPm25);

  return {
    startIdx,
    weightedScore: isDaytime ? avgPm25 : avgPm25 + 15,
    avgAqi,
    avgPm25: Math.round(avgPm25),
  };
}

function findBestWindowCandidate(hourly: HourlyPoint[]): WindowCandidate | null {
  let best: WindowCandidate | null = null;
  for (let i = 0; i <= hourly.length - 3; i++) {
    const candidate = evaluateWindowSlice(hourly.slice(i, i + 3), i);
    if (candidate && (!best || candidate.weightedScore < best.weightedScore)) {
      best = candidate;
    }
  }
  return best;
}

function buildWindowNote(avgPm25: number, avgAqi: number): string {
  const polluted = avgPm25 > 55 || avgAqi > 150;
  return polluted
    ? 'Lowest relative dip in the 24h cycle, though air remains polluted — keep outdoor trips brief and wear a fitted N95.'
    : 'Lowest forecasted PM2.5 window in the next 24 hours; safest time for short errands or brief cross-ventilation.';
}

function formatWindowHour(isoTime: string): string {
  return isoTime.slice(11, 16) || isoTime;
}

/** Finds the cleanest 3-hour window in the 24h forecast, favoring daytime 08:00–18:00. */
export function computeBestOutdoorWindow(hourly: HourlyPoint[]): BestOutdoorWindow | null {
  if (hourly.length < 3) return null;
  const best = findBestWindowCandidate(hourly);
  if (!best) return null;
  const startPt = hourly[best.startIdx];
  const endPt = hourly[best.startIdx + 2];
  if (!startPt || !endPt) return null;

  return {
    startHour: formatWindowHour(startPt.time),
    endHour: formatWindowHour(endPt.time),
    avgPm25: best.avgPm25,
    avgAqi: best.avgAqi,
    note: buildWindowNote(best.avgPm25, best.avgAqi),
  };
}
