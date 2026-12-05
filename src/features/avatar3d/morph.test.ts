import { describe, expect, test } from 'vitest';
import { WEIGHT_UP_MAX, bmiNotice, heightAt, morphInfluences, weightMacro } from './morph';

/** Same shape as manifest.heights: [s, cm], s = height_up − height_down. */
const H: [number, number][] = [[-1, 127.3], [-0.5, 145.0], [0, 162.87], [0.5, 198.0], [1, 233.04]];
const interp = (s: number) => {
  for (let i = 1; i < H.length; i++) if (s <= H[i][0]) {
    const [s0, c0] = H[i - 1], [s1, c1] = H[i];
    return c0 + ((s - s0) / (s1 - s0)) * (c1 - c0);
  }
  return H[H.length - 1][1];
};
const at = (cm: number, bmi: number) => morphInfluences(cm, bmi * (cm / 100) ** 2, H);

describe('morph influences from the manifest height table', () => {
  test('US-38 AC2: inverse of heights table', () => {
    for (const cm of [140, 150, 162.87, 175, 190, 210]) {
      const m = at(cm, 22);
      expect(interp(m.height_up - m.height_down)).toBeCloseTo(cm, 1);
      expect(m.height_up === 0 || m.height_down === 0).toBe(true);
    }
  });

  test('US-38 AC3: BMI mapping', () => {
    const near0 = at(175, 22); expect(near0.weight_up).toBeCloseTo(0, 6); expect(near0.weight_down).toBeCloseTo(0, 6);
    expect(at(175, 15).weight_down).toBeCloseTo(1, 6);
    expect(at(175, 32).weight_up).toBeCloseTo(1, 6);
    expect(at(175, 38.5).weight_up).toBeCloseTo(1.5, 6);
    expect(at(175, 45).weight_up).toBeCloseTo(WEIGHT_UP_MAX, 6);
    expect(at(175, 60).weight_up).toBe(WEIGHT_UP_MAX);
    expect(at(175, 12).weight_down).toBe(1);
  });

  test('US-38 AC3: heights clamp to 140–210', () => {
    const low = morphInfluences(120, 50, H), floor = morphInfluences(140, 50 * (140 / 120) ** 2, H); // same BMI
    for (const k of Object.keys(low) as (keyof typeof low)[]) expect(low[k]).toBeCloseTo(floor[k], 9);
    const tall = morphInfluences(230, 100, H), cap = morphInfluences(210, 100 * (210 / 230) ** 2, H);
    expect(tall.height_up).toBeCloseTo(cap.height_up, 9);
  });

  test('Review 2: 140 cm / 150 kg', () => {
    const m = morphInfluences(140, 150, H);
    expect(m.weight_up).toBe(2);
    expect(bmiNotice(140, 150)).toBe(true);
    expect(Object.values(m).every(Number.isFinite)).toBe(true);
  });

  test('US-38 AC4: bmiNotice only above 45', () => {
    expect(bmiNotice(175, 137.8)).toBe(false); // BMI 44.996
    expect(bmiNotice(175, 140)).toBe(true);
  });

  test('US-38 AC2: heightAt interpolates the table and is the inverse of the height influence', () => {
    expect(heightAt(H, 0)).toBeCloseTo(162.87, 6);
    expect(heightAt(H, 0.25)).toBeCloseTo((162.87 + 198.0) / 2, 6);
    const m = at(181, 22);
    expect(heightAt(H, m.height_up - m.height_down)).toBeCloseTo(181, 6);
  });

  test('weight macro: BMI 15 → 0, 22 → 0.5, 32+ → 1', () => {
    expect(weightMacro(100, 15)).toBeCloseTo(0);
    expect(weightMacro(100, 22)).toBeCloseTo(0.5);
    expect(weightMacro(100, 40)).toBe(1);
  });
});
