import { describe, expect, test } from 'vitest';
import { piece } from '@/test/fixtures3d';
import { sceneLabel } from './a11y';

describe('scene label', () => {
  test('US-45: sceneLabel lists pieces in slot order top, outer, bottom, shoes', () => {
    const o = { shoes: piece('shoes', 'x', { label: 'ผ้าใบสีขาว' }), top: piece('top', 'x', { label: 'เสื้อยืดคอกลมสีขาว' }), bottom: piece('bottom', 'x', { label: 'ยีนส์สีกรมท่า' }) };
    expect(sceneLabel(o, 'th')).toBe('หุ่น 3D ใส่ เสื้อยืดคอกลมสีขาว, ยีนส์สีกรมท่า, ผ้าใบสีขาว');
    expect(sceneLabel(o, 'en')).toBe('3D avatar wearing เสื้อยืดคอกลมสีขาว, ยีนส์สีกรมท่า, ผ้าใบสีขาว');
  });
  test('US-45: empty outfit', () => {
    expect(sceneLabel({}, 'th')).toBe('หุ่น 3D ไม่ได้ใส่เสื้อผ้า');
    expect(sceneLabel({}, 'en')).toBe('3D avatar, no clothes');
  });
});
