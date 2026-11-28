import { describe, expect, test } from 'vitest';
import { hexToLinear, shade } from './color';

describe('color conversion', () => {
  test('US-43 AC1: hexToLinear', () => {
    expect(hexToLinear('#FFFFFF')).toEqual([1, 1, 1]);
    expect(hexToLinear('#808080')[0]).toBeCloseTo(0.21586, 4);
    expect(hexToLinear('#000000')).toEqual([0, 0, 0]);
    expect(hexToLinear('#ff0000')).toEqual([1, 0, 0]);
  });

  test('US-44 AC2: shade 25% darker', () => {
    expect(shade('#808080', -0.25)).toBe('#606060');
    expect(shade('#000000', -0.25)).toBe('#000000');
    expect(shade('#1f3a5f', 0)).toBe('#1F3A5F');
  });
});
