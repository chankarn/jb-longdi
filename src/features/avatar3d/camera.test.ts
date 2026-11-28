import { describe, expect, test } from 'vitest';
import { CAMERA_LIMITS, stepAzimuth } from './camera';

describe('camera', () => {
  test('US-45 AC2: stepAzimuth moves 45° and wraps at ±π', () => {
    expect(stepAzimuth(0, 1)).toBeCloseTo(Math.PI / 4);
    expect(stepAzimuth(0, -1)).toBeCloseTo(-Math.PI / 4);
    expect(stepAzimuth(Math.PI * 7 / 8, 1)).toBeCloseTo(-Math.PI * 7 / 8);
    expect(stepAzimuth(-Math.PI, -1)).toBeCloseTo(Math.PI * 3 / 4);
  });
  test('US-45 AC1: polar limits 10°–100°', () => {
    expect(CAMERA_LIMITS.minPolarDeg).toBe(10);
    expect(CAMERA_LIMITS.maxPolarDeg).toBe(100);
    expect(CAMERA_LIMITS.minDistance).toBeLessThan(CAMERA_LIMITS.maxDistance);
  });
});
