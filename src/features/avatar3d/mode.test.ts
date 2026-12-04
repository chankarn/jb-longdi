import { describe, expect, test } from 'vitest';
import { initialMode, medianFps, shouldAutoFallback } from './mode';

describe('avatar mode', () => {
  test('US-39 AC2: no stored value → 3d with WebGL2, 2d without', () => {
    expect(initialMode(null, true)).toEqual({ mode: '3d', canUse3D: true });
    expect(initialMode(null, false)).toEqual({ mode: '2d', canUse3D: false });
  });
  test('US-39 AC1: stored choice wins when 3D is possible', () => {
    expect(initialMode('2d', true)).toEqual({ mode: '2d', canUse3D: true });
    expect(initialMode('3d', true)).toEqual({ mode: '3d', canUse3D: true });
  });
  test('US-39 AC2: stored 3d without WebGL2 → 2d, canUse3D false', () => {
    expect(initialMode('3d', false)).toEqual({ mode: '2d', canUse3D: false });
  });
  test('Review 3: "banana", "3D", "" → treated as no value', () => {
    for (const v of ['banana', '3D', '']) expect(initialMode(v, true)).toEqual({ mode: '3d', canUse3D: true });
  });
  test('US-39 AC3: median 60 ms → fallback; 30 ms → no; alreadyAuto → never; [] → no', () => {
    expect(shouldAutoFallback([60, 61, 59, 10, 70], false)).toBe(true);
    expect(shouldAutoFallback([30, 31, 29, 90], false)).toBe(false);
    expect(shouldAutoFallback([60, 61, 59], true)).toBe(false);
    expect(shouldAutoFallback([], false)).toBe(false);
    expect(shouldAutoFallback([50, 50, 50], false)).toBe(false); // > 50 ms, not ≥
  });

  test('US-51: medianFps of 16.7 ms frames ≈ 60', () => {
    expect(medianFps(Array(60).fill(16.7))).toBeCloseTo(60, 0);
    expect(medianFps([16.7, 16.7, 100, 16.7, 33.4])).toBeCloseTo(60, 0); // median ignores a spike
    expect(medianFps([])).toBe(0);
  });
});
