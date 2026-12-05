import { describe, expect, test } from 'vitest';
import { hexToLinear, shade } from './color';
import { patternUniforms } from './pattern';

const NONE = { height_up: 0, height_down: 0, weight_up: 0, weight_down: 0 };
const SCALE = { girth: { up: 1.3, down: 0.9 }, heightFactor: 1 };
const L = (pattern: string, secondary: string | null = '#FFFFFF') => ({ pattern: pattern as never, primary: '#1F3A5F', secondary });

describe('pattern uniforms', () => {
  test('US-44 AC1: periods', () => {
    expect(patternUniforms(L('stripe'), NONE, SCALE)).toMatchObject({ uPattern: 1, uPeriod: 0.03 });
    expect(patternUniforms(L('check'), NONE, SCALE)).toMatchObject({ uPattern: 2, uPeriod: 0.06 });
    expect(patternUniforms(L('print'), NONE, SCALE)).toMatchObject({ uPattern: 3, uPeriod: 0.04 });
    expect(patternUniforms(L('plain'), NONE, SCALE).uPattern).toBe(0);
    expect(patternUniforms(L('other'), NONE, SCALE).uPattern).toBe(0);
  });

  test('US-44 AC2: missing secondary uses shade', () => {
    const u = patternUniforms(L('stripe', null), NONE, SCALE);
    expect(u.uC2).toEqual(hexToLinear(shade('#1F3A5F', -0.25)));
    expect(u.uC1).toEqual(hexToLinear('#1F3A5F'));
  });

  test('US-44 AC4: scale compensation keeps period within ±20%', () => {
    const heavy = { ...NONE, weight_up: 2 };
    const u = patternUniforms(L('check'), heavy, { girth: { up: 1.3, down: 0.9 }, heightFactor: 1.25 });
    const width = 1 + 2 * (1.3 - 1);
    expect(u.uPeriod * width * u.uScale[0]).toBeCloseTo(u.uPeriod, 6);
    expect(u.uPeriod * 1.25 * u.uScale[1]).toBeCloseTo(u.uPeriod, 6);
  });
});
