import { describe, expect, it } from 'vitest';
import { createDressUpStore, STORAGE_KEY } from './store';
import { pickRandomOutfit, seededRng } from './random';

class Mem implements Storage {
  m = new Map<string, string>();
  get length() { return this.m.size; }
  clear() { this.m.clear(); } getItem(k: string) { return this.m.get(k) ?? null; } key(i: number) { return [...this.m.keys()][i] ?? null; }
  removeItem(k: string) { this.m.delete(k); } setItem(k: string, v: string) { this.m.set(k, v); }
}

describe('US-13 dress-up store', () => {
  it('US-13 AC1: choosing an item puts it in its slot', () => {
    const s = createDressUpStore(new Mem());
    s.getState().toggle('top', { kind: 'item', itemId: 3 });
    expect(s.getState().slots.top).toEqual({ kind: 'item', itemId: 3 });
  });
  it('US-13 AC2: choosing the same item again takes it off', () => {
    const s = createDressUpStore(new Mem());
    s.getState().toggle('top', { kind: 'item', itemId: 3 });
    s.getState().toggle('top', { kind: 'item', itemId: 3 });
    expect(s.getState().slots.top).toBeUndefined();
  });
  it('US-13 AC4: state persists under longdi:dressup:v1 and deleted items are pruned on load', async () => {
    const mem = new Mem();
    const a = createDressUpStore(mem);
    a.getState().toggle('top', { kind: 'item', itemId: 3 });
    a.getState().toggle('shoes', { kind: 'item', itemId: 9 });
    expect(JSON.parse(mem.getItem(STORAGE_KEY)!).state.slots.top.itemId).toBe(3);
    const b = createDressUpStore(mem);
    await b.persist.rehydrate();
    expect(b.getState().pruneMissing(new Set([3]))).toBe(1);
    expect(Object.keys(b.getState().slots).filter((k) => b.getState().slots[k as 'top']).sort()).toEqual(['top']);
  });
  it('US-13 AC4: unreadable storage is ignored', async () => {
    const mem = new Mem();
    mem.setItem(STORAGE_KEY, '{not json');
    const s = createDressUpStore(mem);
    await s.persist.rehydrate();
    expect(s.getState().slots).toEqual({});
  });
  it('US-16 AC1: view and solo slot are part of the state', () => {
    const s = createDressUpStore(new Mem());
    s.getState().setView('solo'); s.getState().setSoloSlot('bottom');
    expect([s.getState().view, s.getState().soloSlot]).toEqual(['solo', 'bottom']);
  });
  it('US-18 AC3: real and trial pieces can be mixed', () => {
    const s = createDressUpStore(new Mem());
    s.getState().toggle('top', { kind: 'item', itemId: 1 });
    s.getState().set('bottom', { kind: 'preview', styleId: 30, fitId: 3, colorId: 4, pattern: 'plain', material: 'denim' });
    expect([s.getState().slots.top?.kind, s.getState().slots.bottom?.kind]).toEqual(['item', 'preview']);
  });
  it('US-20 AC2: loading an outfit replaces the current one and remembers its id', () => {
    const s = createDressUpStore(new Mem());
    s.getState().toggle('top', { kind: 'item', itemId: 1 });
    s.getState().load({ id: 7, name: 'ไปทำงาน', slots: { shoes: { kind: 'item', itemId: 2 } } });
    expect(s.getState()).toMatchObject({ outfitId: 7, dirty: false, slots: { shoes: { kind: 'item', itemId: 2 } } });
    expect(s.getState().slots.top).toBeUndefined();
  });
});

describe('US-17 random outfit', () => {
  const items = [
    { id: 1, slot: 'top' as const }, { id: 2, slot: 'top' as const }, { id: 3, slot: 'bottom' as const },
    { id: 4, slot: 'shoes' as const }, { id: 5, slot: 'outer' as const },
  ];
  it('US-17 AC1: always top + bottom + shoes; outer about half the time', () => {
    let withOuter = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const { picked } = pickRandomOutfit(items, seededRng(seed));
      expect(picked.top && picked.bottom && picked.shoes).toBeTruthy();
      if (picked.outer) withOuter++;
    }
    expect(withOuter).toBeGreaterThan(70); expect(withOuter).toBeLessThan(130);
  });
  it('US-17 AC2: a category with nothing in the wardrobe stays empty and is reported', () => {
    expect(pickRandomOutfit([{ id: 1, slot: 'top' }], seededRng(1))).toEqual({ picked: { top: 1 }, missing: ['กางเกง', 'รองเท้า'] });
  });
  it('US-17 AC3: same seed → same outfit (RNG is injected)', () => {
    expect(pickRandomOutfit(items, seededRng(42))).toEqual(pickRandomOutfit(items, seededRng(42)));
  });
});

describe('QA regressions (store)', () => {
  it('US-13 AC4: an item whose category changed is taken off the old slot on load', () => {
    const s = createDressUpStore(new Mem());
    s.getState().toggle('top', { kind: 'item', itemId: 5 });
    s.getState().toggle('shoes', { kind: 'item', itemId: 6 });
    expect(s.getState().pruneMissing(new Map([[5, 'outer'], [6, 'shoes']]))).toBe(1);
    expect(s.getState().slots.top).toBeUndefined();
    expect(s.getState().slots.shoes).toEqual({ kind: 'item', itemId: 6 });
  });
});
