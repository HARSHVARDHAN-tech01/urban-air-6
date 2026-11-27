import { describe, expect, it } from 'vitest';
import {
  AQI_CATEGORIES,
  DEFAULT_AIR_QUALITY,
  applySimulationMode,
  buildEmergencyAdvisory,
  detectInversionRisk,
  getAqiCategory,
  pm25ToUsAqi,
  resolveEffectiveAqi,
} from '../src/index.js';

describe('AQI category and PM2.5 breakpoint logic', () => {
  it.each([
    [0, 'good'],
    [50, 'good'],
    [51, 'moderate'],
    [100, 'moderate'],
    [101, 'sensitive'],
    [150, 'sensitive'],
    [151, 'unhealthy'],
    [200, 'unhealthy'],
    [201, 'very_unhealthy'],
    [300, 'very_unhealthy'],
    [301, 'hazardous'],
    [450, 'hazardous'],
  ] as const)('maps US AQI %s accurately to EPA band %s', (aqiVal, expectedBand) => {
    expect(getAqiCategory(aqiVal).band).toBe(expectedBand);
  });

  it('falls back to PM2.5 estimation when AQI is null or non-finite', () => {
    expect(getAqiCategory(null, 8).band).toBe('good');
    expect(getAqiCategory(null, 180).band).toBe('very_unhealthy');
    expect(getAqiCategory(null, null).band).toBe('moderate');
    expect(getAqiCategory(Number.NaN, 260).band).toBe('hazardous');
  });

  it('converts PM2.5 concentrations accurately across EPA breakpoints', () => {
    expect(pm25ToUsAqi(-5)).toBe(0);
    expect(pm25ToUsAqi(8.5)).toBeLessThanOrEqual(50);
    expect(pm25ToUsAqi(24)).toBeGreaterThan(50);
    expect(pm25ToUsAqi(45)).toBeGreaterThan(100);
    expect(pm25ToUsAqi(100)).toBeGreaterThan(150);
    expect(pm25ToUsAqi(180)).toBeGreaterThanOrEqual(201);
    expect(pm25ToUsAqi(280)).toBeGreaterThanOrEqual(301);
    expect(pm25ToUsAqi(600)).toBe(500);
  });

  it('resolves effective AQI while clamping negative upstream values cleanly', () => {
    expect(resolveEffectiveAqi(180, 150)).toBe(180);
    expect(resolveEffectiveAqi(-10, 150)).toBe(0);
    expect(resolveEffectiveAqi(null, 150)).toBeGreaterThanOrEqual(200);
    expect(resolveEffectiveAqi(null, 25)).toBeGreaterThan(50);
    expect(resolveEffectiveAqi(null, null)).toBeNull();
  });

  it('includes non-color accessibility metadata and 4-locale copy for every AQI tier', () => {
    expect(AQI_CATEGORIES).toHaveLength(6);
    AQI_CATEGORIES.forEach((cat, idx) => {
      expect(cat.levelNumber).toBe(idx + 1);
      expect(cat.symbol.length).toBeGreaterThan(0);
      expect(cat.label.en.length).toBeGreaterThan(0);
      expect(cat.label.hi.length).toBeGreaterThan(0);
      expect(cat.label.es.length).toBeGreaterThan(0);
      expect(cat.label.ar.length).toBeGreaterThan(0);
    });
  });
});

describe('Thermal inversion risk detector', () => {
  it('flags severe winter inversion on calm wind, cold night/morning, high PM2.5, and high humidity', () => {
    const res = detectInversionRisk({
      pm25: 190,
      windSpeedKmh: 3.0,
      temperatureC: 10,
      humidityPct: 82,
      localHour: 7,
    });
    expect(res.level).toBe('severe');
    expect(res.score).toBeGreaterThanOrEqual(75);
    expect(res.factors.length).toBe(4);
    expect(res.explanation.en).toContain('lid');
    expect(res.explanation.ar.length).toBeGreaterThan(10);
  });

  it('flags moderate stagnation on light wind and mild evening cooling', () => {
    const res = detectInversionRisk({
      pm25: 42,
      windSpeedKmh: 8,
      temperatureC: 18,
      humidityPct: 50,
      localHour: 19,
    });
    expect(res.level).toBe('moderate');
    expect(res.score).toBeGreaterThanOrEqual(25);
    expect(res.score).toBeLessThan(50);
  });

  it('returns low risk for breezy afternoon dispersion or missing inputs', () => {
    const clear = detectInversionRisk({
      pm25: 12,
      windSpeedKmh: 18,
      temperatureC: 26,
      humidityPct: 40,
      localHour: 14,
    });
    expect(clear.level).toBe('low');
    expect(clear.score).toBe(0);

    const empty = detectInversionRisk({
      pm25: null,
      windSpeedKmh: null,
      temperatureC: null,
      humidityPct: null,
    });
    expect(empty.level).toBe('low');
    expect(empty.factors).toHaveLength(0);
  });
});

describe('Emergency advisory and demo simulation modes', () => {
  it('returns null when air quality is null or below severe threshold', () => {
    expect(buildEmergencyAdvisory(null)).toBeNull();
    const clear = applySimulationMode(DEFAULT_AIR_QUALITY, 'clear_day');
    expect(buildEmergencyAdvisory(clear)).toBeNull();
  });

  it('produces very_unhealthy and hazardous advisories across all 4 locales', () => {
    const veryUnhealthy = buildEmergencyAdvisory(DEFAULT_AIR_QUALITY);
    expect(veryUnhealthy).not.toBeNull();
    expect(veryUnhealthy?.severity).toBe('very_unhealthy');
    expect(veryUnhealthy?.actions.hi).toHaveLength(3);
    expect(veryUnhealthy?.actions.es).toHaveLength(3);
    expect(veryUnhealthy?.actions.ar).toHaveLength(3);

    const spike = applySimulationMode(DEFAULT_AIR_QUALITY, 'severe_smog');
    const hazardous = buildEmergencyAdvisory(spike);
    expect(hazardous?.severity).toBe('hazardous');
    expect(hazardous?.aqi).toBe(365);
  });

  it('triggers emergency advisory on elevated PM2.5 even if upstream usAqi is null', () => {
    const highPmOnly = {
      ...DEFAULT_AIR_QUALITY,
      current: { ...DEFAULT_AIR_QUALITY.current, usAqi: null, pm25: 140 },
    };
    const advisory = buildEmergencyAdvisory(highPmOnly);
    expect(advisory).not.toBeNull();
    expect(advisory?.active).toBe(true);
  });

  it('returns base snapshot unchanged for live simulation mode and flags simulated modes clearly', () => {
    expect(applySimulationMode(DEFAULT_AIR_QUALITY, 'live')).toBe(DEFAULT_AIR_QUALITY);

    const smog = applySimulationMode(DEFAULT_AIR_QUALITY, 'severe_smog');
    expect(smog.isSimulated).toBe(true);
    expect(smog.isLive).toBe(false);
    expect(smog.simulationKind).toBe('severe_smog');
    expect(smog.current.usAqi).toBeGreaterThan(300);

    const clear = applySimulationMode(DEFAULT_AIR_QUALITY, 'clear_day');
    expect(clear.isSimulated).toBe(true);
    expect(clear.simulationKind).toBe('clear_day');
    expect(clear.current.usAqi).toBeLessThan(50);
  });
});
