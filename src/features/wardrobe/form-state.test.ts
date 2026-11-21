import { describe, expect, it } from 'vitest';
import { formDefaults, reconcile } from './form-state';

const cat = {
  styles: [
    { id: 1, categoryKey: 'top', isShorts: false },
    { id: 2, categoryKey: 'bottom', isShorts: false },
    { id: 3, categoryKey: 'bottom', isShorts: true },
  ],
  materials: [
    { key: 'fabric', categoryKeys: ['top', 'outer', 'bottom', 'shoes'] },
    { key: 'denim', categoryKeys: ['top', 'outer', 'bottom'] },
    { key: 'mesh', categoryKeys: ['shoes'] },
  ],
};

describe('item form state', () => {
  it('US-04 AC7: changing category clears a style from another category', () => {
    const f = { ...formDefaults(cat), styleId: 1 };
    expect(reconcile(cat, { ...f, category: 'bottom' }).styleId).toBeNull();
  });
  it('US-04 AC3, US-04 AC4: fit is kept only for long trousers', () => {
    const f = { ...formDefaults(cat), category: 'bottom' as const, styleId: 2, fitId: 5 };
    expect(reconcile(cat, f).fitId).toBe(5);
    expect(reconcile(cat, { ...f, styleId: 3 }).fitId).toBeNull();
  });
  it('US-04 AC8: material not allowed for the new category resets to fabric', () => {
    const f = { ...formDefaults(cat), category: 'top' as const, material: 'denim' as const };
    expect(reconcile(cat, f).material).toBe('denim');
    expect(reconcile(cat, { ...f, category: 'shoes' }).material).toBe('fabric');
  });
});
