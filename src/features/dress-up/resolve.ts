// SlotPiece (what the store / an outfit row holds) → Piece (what the renderer and match check need). Pure.
import type { Outfit, Piece, Slot } from '@/features/match/types';
import type { SlotPiece } from './store';

export interface ResolveCatalog {
  styles: { id: number; key: string; categoryKey: string; nameTh: string; isShorts: boolean; formality: number }[];
  fits: { id: number; key: string; nameTh: string }[];
  colors: { id: number; nameTh: string; hex: string; isNeutral: boolean }[];
}
export interface ResolveItem {
  id: number; styleId: number; styleKey: string; categoryKey: string; isShorts: boolean; fitKey: string | null; label: string;
  color: { hex: string; isNeutral: boolean; nameTh: string }; secondary: { hex: string; isNeutral: boolean; nameTh: string } | null;
  pattern: string; material: string;
}

export function resolvePiece(slot: Slot, sp: SlotPiece, items: Map<number, ResolveItem>, cat: ResolveCatalog): Piece | null {
  if (sp.kind === 'item') {
    const it = items.get(sp.itemId);
    if (!it) return null;
    const formality = cat.styles.find((s) => s.id === it.styleId)?.formality ?? 3;
    return { slot, styleKey: it.styleKey, isShorts: it.isShorts, fitKey: it.fitKey, formality, label: it.label, primary: it.color, secondary: it.secondary, pattern: it.pattern, material: it.material, trial: false };
  }
  const st = cat.styles.find((s) => s.id === sp.styleId);
  const c1 = cat.colors.find((c) => c.id === sp.colorId);
  if (!st || !c1) return null;
  const c2 = sp.secondaryColorId ? cat.colors.find((c) => c.id === sp.secondaryColorId) ?? null : null;
  const fit = sp.fitId ? cat.fits.find((f) => f.id === sp.fitId) : undefined;
  return {
    slot, styleKey: st.key, isShorts: st.isShorts, fitKey: fit?.key ?? null, formality: st.formality, label: `${st.nameTh} · ${c1.nameTh} (ทดลอง)`,
    primary: c1, secondary: c2, pattern: sp.pattern, material: sp.material, trial: true,
  };
}

export function resolveOutfit(slots: Partial<Record<Slot, SlotPiece>>, items: ResolveItem[] | Map<number, ResolveItem>, cat: ResolveCatalog): Outfit {
  const map = items instanceof Map ? items : new Map(items.map((i) => [i.id, i]));
  const out: Outfit = {};
  for (const [slot, sp] of Object.entries(slots) as [Slot, SlotPiece | undefined][]) {
    if (!sp) continue;
    const p = resolvePiece(slot, sp, map, cat);
    if (p) out[slot] = p;
  }
  return out;
}
