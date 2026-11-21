// Random outfit (US-17). The caller passes the RNG (Math.random in the click handler; a seeded one in tests).
import type { Slot } from '@/features/match/types';

const NAMES: Record<Slot, string> = { top: 'เสื้อ', outer: 'ตัวนอก', bottom: 'กางเกง', shoes: 'รองเท้า' };

export function pickRandomOutfit(items: { id: number; slot: Slot }[], rng: () => number): { picked: Partial<Record<Slot, number>>; missing: string[] } {
  const by = (s: Slot) => items.filter((i) => i.slot === s);
  const pick = (list: { id: number }[]) => list[Math.min(list.length - 1, Math.floor(rng() * list.length))].id;
  const picked: Partial<Record<Slot, number>> = {};
  const missing: string[] = [];
  for (const s of ['top', 'bottom', 'shoes'] as Slot[]) {
    const list = by(s);
    if (list.length) picked[s] = pick(list);
    else missing.push(NAMES[s]);
  }
  const outers = by('outer');
  if (outers.length && rng() < 0.5) picked.outer = pick(outers);
  return { picked, missing };
}

/** Deterministic RNG for tests (mulberry32). */
export function seededRng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
