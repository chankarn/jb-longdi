import { describe, expect, it } from 'vitest';
import { MORPH_HEIGHT_CM, WEIGHT_UP_MAX, morphInfluences, weightMacro } from './morph';

describe('3D spike: morph influences', () => {
  it('base height and average BMI → no morph', () => {
    const h = MORPH_HEIGHT_CM.base;
    const m = morphInfluences(h, 22 * (h / 100) ** 2);
    expect(m.height_up).toBe(0);
    expect(m.height_down).toBe(0);
    expect(m.weight_up).toBeCloseTo(0, 6);
    expect(m.weight_down).toBeCloseTo(0, 6);
  });

  it('only one height morph is active at a time and grows with distance from base', () => {
    const tall = morphInfluences(190, 75);
    const taller = morphInfluences(210, 75);
    expect(tall.height_down).toBe(0);
    expect(taller.height_up).toBeGreaterThan(tall.height_up);
    const short = morphInfluences(140, 50);
    expect(short.height_up).toBe(0);
    expect(short.height_down).toBeGreaterThan(0);
  });

  it('profile range 140–210 cm / 35–150 kg: height/thin morphs in 0..1, weight_up capped at WEIGHT_UP_MAX', () => {
    for (const h of [140, 175, 210]) for (const w of [35, 80, 150]) {
      const m = morphInfluences(h, w);
      for (const k of ['height_up', 'height_down', 'weight_down'] as const) { expect(m[k]).toBeGreaterThanOrEqual(0); expect(m[k]).toBeLessThanOrEqual(1); }
      expect(m.weight_up).toBeGreaterThanOrEqual(0);
      expect(m.weight_up).toBeLessThanOrEqual(WEIGHT_UP_MAX);
    }
  });

  it('weight_up extrapolates past MakeHuman max (BMI 32) and caps at BMI 45', () => {
    expect(morphInfluences(100, 32).weight_up).toBeCloseTo(1);
    expect(morphInfluences(100, 38.5).weight_up).toBeCloseTo(1.5);
    expect(morphInfluences(100, 60).weight_up).toBe(WEIGHT_UP_MAX);
  });

  it('weight macro: BMI 15 → 0, 22 → 0.5, 32+ → 1', () => {
    expect(weightMacro(100, 15)).toBeCloseTo(0);
    expect(weightMacro(100, 22)).toBeCloseTo(0.5);
    expect(weightMacro(100, 40)).toBe(1);
  });
});
