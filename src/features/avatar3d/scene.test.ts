import { describe, expect, test } from 'vitest';
import { CATALOG3D as C, MANIFEST3D as M, piece } from '@/test/fixtures3d';
import { toScene3D } from './scene';
import { resolveOutfit } from '@/features/dress-up/resolve';

const ALL = { mode: 'all' as const };
const OPTS = { ignoreMissing: false, heightCm: 175, weightKg: 70 };
const files = (p: ReturnType<typeof toScene3D>) => p.layers.map((l) => l.file);

describe('toScene3D', () => {
  test('US-37 AC2: jeans + straight → pants-straight file with jeans detail maps', () => {
    const p = toScene3D({ bottom: piece('bottom', 'jeans', { fitKey: 'straight' }) }, C, M, ALL, OPTS);
    const bottom = p.layers.find((l) => l.slot === 'bottom')!;
    expect(bottom.file).toBe('garments/pants-straight.glb');
    expect(bottom.detail).toEqual({ tone: 'details/jeans/tone.webp', normal: 'details/jeans/normal.webp' });
  });

  test('US-47: shape-level detail map reaches the layer (henley placket)', () => {
    const p = toScene3D({ top: piece('top', 'tshirt_henley') }, C, M, ALL, OPTS);
    const top = p.layers.find((l) => l.slot === 'top')!;
    expect(top.file).toBe('garments/tee-henley.glb');
    expect(top.detail).toEqual(M.shapes['tee-henley'].detail);
  });

  test('Review 3: shorts with a stale fitKey use the style shape', () => {
    const p = toScene3D({ bottom: piece('bottom', 'shorts_cargo', { isShorts: true, fitKey: 'wide' }) }, C, M, ALL, OPTS);
    expect(p.missing).toEqual([]);
    const bottom = p.layers.find((l) => l.slot === 'bottom')!;
    expect(bottom.file).toBe('garments/shorts-cargo.glb');
    expect(bottom.detail).toEqual(M.shapes['shorts-cargo'].detail);
  });

  test('US-37 AC2: shape-kind style (jogger fixture) ignores fit', () => {
    const p = toScene3D({ bottom: piece('bottom', 'jogger', { fitKey: 'wide' }) }, C, M, ALL, OPTS);
    expect(p.missing).toEqual([]);
    expect(p.layers.find((l) => l.slot === 'bottom')!.file).toBe('garments/pants-jogger.glb');
  });

  test('US-40 AC1: blazer (no asset3d) → missing [{slot:"outer", label:"เบลเซอร์"}]', () => {
    const p = toScene3D({ top: piece('top', 'tshirt_crew'), outer: piece('outer', 'blazer') }, C, M, ALL, OPTS);
    expect(p.missing).toEqual([{ slot: 'outer', label: 'เบลเซอร์' }]);
  });

  test('US-40 AC1: wide fit (no asset3d) → missing label = fit nameTh', () => {
    const p = toScene3D({ bottom: piece('bottom', 'jeans', { fitKey: 'wide' }) }, C, M, ALL, OPTS);
    expect(p.missing).toEqual([{ slot: 'bottom', label: 'ขากว้าง' }]);
  });

  test('US-40 AC1: long-pants style without asset3d is missing even when the fit has one', () => {
    const p = toScene3D({ bottom: piece('bottom', 'slacks_pleated', { fitKey: 'straight' }) }, C, M, ALL, OPTS);
    expect(p.missing).toEqual([{ slot: 'bottom', label: 'สแล็คจีบหน้า' }]);
  });

  test('US-40 AC2: ignoreMissing → layers without the missing slot, missing still listed', () => {
    const o = { top: piece('top', 'tshirt_crew'), outer: piece('outer', 'blazer') };
    const p = toScene3D(o, C, M, ALL, { ...OPTS, ignoreMissing: true });
    expect(p.layers.map((l) => l.slot)).not.toContain('outer');
    expect(p.layers.map((l) => l.slot)).toContain('top');
    expect(p.missing).toHaveLength(1);
  });

  test('US-41 AC4: solo view keeps only the solo slot', () => {
    const o = { top: piece('top', 'tshirt_crew'), bottom: piece('bottom', 'jeans', { fitKey: 'skinny' }), shoes: piece('shoes', 'canvas_low') };
    const p = toScene3D(o, C, M, { mode: 'solo', soloSlot: 'shoes' }, OPTS);
    expect(p.layers.map((l) => l.slot).sort()).toEqual(['base', 'shoes']);
  });

  test('US-42 AC3: hideFeet and floor lift from manifest when shoes worn; none without shoes', () => {
    const on = toScene3D({ shoes: piece('shoes', 'canvas_low') }, C, M, ALL, OPTS);
    expect(on.hideFeet).toBe(true);
    expect(on.lift).toEqual(M.shapes['shoe-canvas-low'].lift);
    expect(on.layers.find((l) => l.slot === 'shoes')!.soleHex).toBe('#F2F0EA');
    const off = toScene3D({ top: piece('top', 'tshirt_crew') }, C, M, ALL, OPTS);
    expect(off.hideFeet).toBe(false);
    expect(off.lift).toBeNull();
  });

  test('US-42 AC1: layer order base<shoes<bottom<top<outer', () => {
    const o = { top: piece('top', 'tshirt_crew'), bottom: piece('bottom', 'jeans', { fitKey: 'skinny' }), shoes: piece('shoes', 'canvas_low') };
    const p = toScene3D(o, C, M, ALL, OPTS);
    const order = Object.fromEntries(p.layers.map((l) => [l.slot, l.order]));
    expect(order.shoes).toBeLessThan(order.bottom); expect(order.bottom).toBeLessThan(order.top);
  });

  test('US-38 AC6: boxers shown when no bottom is visible, hidden under pants', () => {
    expect(files(toScene3D({}, C, M, ALL, OPTS))).toEqual(['garments/boxers.glb']);
    expect(files(toScene3D({ bottom: piece('bottom', 'jeans', { fitKey: 'skinny' }) }, C, M, ALL, OPTS))).not.toContain('garments/boxers.glb');
  });

  test('US-38 AC4: bmiCapped above BMI 45', () => {
    expect(toScene3D({}, C, M, ALL, { ...OPTS, weightKg: 140 }).bmiCapped).toBe(true);
    expect(toScene3D({}, C, M, ALL, OPTS).bmiCapped).toBe(false);
  });

  test('US-43/44: colours and pattern carried to the layer', () => {
    const p = toScene3D({ top: piece('top', 'tshirt_crew', { pattern: 'stripe', material: 'linen', secondary: { hex: '#FFFFFF', isNeutral: true } }) }, C, M, ALL, OPTS);
    expect(p.layers.find((l) => l.slot === 'top')).toMatchObject({ primary: '#1F3A5F', secondary: '#FFFFFF', pattern: 'stripe', material: 'linen' });
  });

  test('Review 1: asset3d key not in manifest → missing, no throw', () => {
    const p = toScene3D({ shoes: piece('shoes', 'slide') }, C, M, ALL, OPTS);
    expect(p.missing).toEqual([{ slot: 'shoes', label: 'รองเท้าแตะ' }]);
  });

  test('Review 4: preview long pants without fitKey → pants-straight', () => {
    const p = toScene3D({ bottom: piece('bottom', 'jeans', { fitKey: null, trial: true }) }, C, M, ALL, OPTS);
    expect(p.layers.find((l) => l.slot === 'bottom')!.file).toBe('garments/pants-straight.glb');
  });

  test('Review 5: solo top while outer has no 3D → missing empty', () => {
    const o = { top: piece('top', 'tshirt_crew'), outer: piece('outer', 'blazer') };
    expect(toScene3D(o, C, M, { mode: 'solo', soloSlot: 'top' }, OPTS).missing).toEqual([]);
  });

  test('shorts use the style shape only (no fit)', () => {
    const p = toScene3D({ bottom: piece('bottom', 'shorts_chino', { isShorts: true }) }, C, M, ALL, OPTS);
    expect(p.missing).toEqual([{ slot: 'bottom', label: 'ชิโน่สั้น' }]);
  });
});

describe('outfit dialog (US-50)', () => {
  const RC = {
    styles: [{ id: 1, key: 'tshirt_crew', categoryKey: 'top', nameTh: 'เสื้อยืดคอกลม', isShorts: false, formality: 2 }],
    fits: [], colors: [],
  };
  const item = (id: number, styleKey: string, fitKey: string | null = null) => ({
    id, styleId: 1, styleKey, categoryKey: 'x', isShorts: false, fitKey, label: styleKey,
    color: { hex: '#1F3A5F', isNeutral: false, nameTh: 'กรม' }, secondary: null, pattern: 'plain', material: 'fabric',
  });

  test('US-50 AC3: outfit with a deleted item resolves without that slot and shows boxers', () => {
    // item 2 (the jeans) was deleted: the outfit row still points at it, the item list no longer has it
    const o = resolveOutfit({ top: { kind: 'item', itemId: 1 }, bottom: { kind: 'item', itemId: 2 } }, [item(1, 'tshirt_crew')], RC);
    expect(Object.keys(o)).toEqual(['top']);
    const p = toScene3D(o, C, M, ALL, { ...OPTS, ignoreMissing: true });
    expect(files(p)).toEqual(['garments/boxers.glb', 'garments/tee-crew.glb']);
    expect(p.missing).toEqual([]);
  });

  test('Review 1: dialog outfit with a wide-fit item lists it as missing', () => {
    const o = resolveOutfit({ top: { kind: 'item', itemId: 1 }, bottom: { kind: 'item', itemId: 3 } }, [item(1, 'tshirt_crew'), item(3, 'jeans', 'wide')], RC);
    const p = toScene3D(o, C, M, ALL, { ...OPTS, ignoreMissing: true });
    expect(p.missing).toEqual([{ slot: 'bottom', label: 'ขากว้าง' }]);
    expect(p.layers.map((l) => l.slot)).not.toContain('bottom');
    expect(files(p)).toContain('garments/boxers.glb');
  });
});
