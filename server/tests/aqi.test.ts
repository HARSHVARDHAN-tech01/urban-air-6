import { describe, expect, it } from 'vitest';
import {
  AQI_CATEGORIES,
  getAqiCategory,
  pm25ToUsAqi,
  resolveEffectiveAqi,
} from '@airwise/shared';

describe('AQI category and breakpoint logic', () => {
  it('maps US AQI values across all 6 EPA bands accurately', () => {
    expect(getAqiCategory(25).band).toBe('good');
    expect(getAqiCategory(50).band).toBe('good');
    expect(getAqiCategory(51).band).toBe('moderate');
    expect(getAqiCategory(100).band).toBe('moderate');
    expect(getAqiCategory(125).band).toBe('sensitive');
    expect(getAqiCategory(175).band).toBe('unhealthy');
    expect(getAqiCategory(250).band).toBe('very_unhealthy');
    expect(getAqiCategory(350).band).toBe('hazardous');
  });

  it('includes non-color accessibility metadata (levelNumber, symbol, bilingual labels) on every band', () => {
    expect(AQI_CATEGORIES).toHaveLength(6);
    AQI_CATEGORIES.forEach((cat, idx) => {
      expect(cat.levelNumber).toBe(idx + 1);
      expect(cat.symbol.length).toBeGreaterThan(0);
      expect(cat.label.en.length).toBeGreaterThan(0);
      expect(cat.label.hi.length).toBeGreaterThan(0);
    });
  });

  it('estimates US AQI from PM2.5 when upstream usAqi is null', () => {
    expect(pm25ToUsAqi(8.5)).toBeLessThanOrEqual(50);
    expect(pm25ToUsAqi(35.0)).toBeLessThanOrEqual(100);
    expect(pm25ToUsAqi(150)).toBeGreaterThanOrEqual(201);
    expect(resolveEffectiveAqi(null, 150)).toBeGreaterThanOrEqual(201);
    expect(resolveEffectiveAqi(180, 150)).toBe(180);
    expect(resolveEffectiveAqi(null, null)).toBeNull();
  });
});

