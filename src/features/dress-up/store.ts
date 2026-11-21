// Dress-up state (US-13, US-16, US-18, US-20): Zustand, persisted at localStorage "longdi:dressup:v1".
// Persist hydration is manual (skipHydration) and happens in useEffect → no SSR mismatch (kit hydration rule).
import { createStore, useStore } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { MaterialKey, PatternKey } from '@/lib/validation';
import type { Slot } from '@/features/match/types';

export type SlotPiece =
  | { kind: 'item'; itemId: number }
  | { kind: 'preview'; styleId: number; fitId?: number | null; colorId: number; secondaryColorId?: number | null; pattern: PatternKey; material: MaterialKey };

export interface DressUpData {
  v: 1;
  outfitId: number | null;
  outfitName: string | null;
  dirty: boolean;
  view: 'all' | 'solo';
  soloSlot: Slot;
  trial: boolean;
  slots: Partial<Record<Slot, SlotPiece>>;
}
export interface DressUpState extends DressUpData {
  toggle(slot: Slot, piece: SlotPiece): void;
  set(slot: Slot, piece: SlotPiece | null): void;
  clear(slot: Slot): void;
  setView(v: 'all' | 'solo'): void;
  setSoloSlot(s: Slot): void;
  setTrial(on: boolean): void;
  load(outfit: { id: number | null; name: string | null; slots: Partial<Record<Slot, SlotPiece>> }): void;
  markSaved(id: number, name: string): void;
  replaceAll(slots: Partial<Record<Slot, SlotPiece>>): void;
  /** Drop item pieces that left the wardrobe; with a Map (id → category) also drop pieces now in the wrong slot. */
  pruneMissing(existing: Set<number> | Map<number, Slot>): number;
}

export const STORAGE_KEY = 'longdi:dressup:v1';
const initial: DressUpData = { v: 1, outfitId: null, outfitName: null, dirty: false, view: 'all', soloSlot: 'top', trial: false, slots: {} };

export const samePiece = (a?: SlotPiece | null, b?: SlotPiece | null) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

export function createDressUpStore(storage?: Storage) {
  return createStore<DressUpState>()(persist((setState, get) => ({
    ...initial,
    toggle: (slot, piece) => setState((s) => ({ slots: { ...s.slots, [slot]: samePiece(s.slots[slot], piece) ? undefined : piece }, dirty: true })),
    set: (slot, piece) => setState((s) => ({ slots: { ...s.slots, [slot]: piece ?? undefined }, dirty: true })),
    clear: (slot) => setState((s) => ({ slots: { ...s.slots, [slot]: undefined }, dirty: true })),
    setView: (view) => setState({ view }),
    setSoloSlot: (soloSlot) => setState({ soloSlot }),
    setTrial: (trial) => setState({ trial }),
    load: (o) => setState({ outfitId: o.id, outfitName: o.name, slots: { ...o.slots }, dirty: false }),
    markSaved: (id, name) => setState({ outfitId: id, outfitName: name, dirty: false }),
    replaceAll: (slots) => setState({ slots: { ...slots }, dirty: true }),
    pruneMissing: (ids) => {
      const s = get().slots;
      let removed = 0;
      const next: Partial<Record<Slot, SlotPiece>> = {};
      for (const [k, p] of Object.entries(s) as [Slot, SlotPiece | undefined][]) {
        if (!p) continue;
        if (p.kind === 'item' && (!ids.has(p.itemId) || (ids instanceof Map && ids.get(p.itemId) !== k))) { removed++; continue; }
        next[k] = p;
      }
      if (removed) setState({ slots: next });
      return removed;
    },
  }), {
    name: STORAGE_KEY,
    version: 1,
    skipHydration: true,
    storage: createJSONStorage(() => storage ?? localStorage),
    partialize: (s): DressUpData => ({ v: 1, outfitId: s.outfitId, outfitName: s.outfitName, dirty: s.dirty, view: s.view, soloSlot: s.soloSlot, trial: s.trial, slots: s.slots }),
    // unreadable / other-version data is dropped (PRD §6)
    migrate: () => ({ ...initial }),
  }));
}

let singleton: ReturnType<typeof createDressUpStore> | null = null;
export const dressUpStore = () => (singleton ??= createDressUpStore());
export function useDressUp<T>(sel: (s: DressUpState) => T): T { return useStore(dressUpStore(), sel); }
