// Render order and asset mapping (US-14, US-16, US-28 AC4 fallback, US-34). Pure: unit-tested.
import type { Outfit, Piece, Slot } from '@/features/match/types';
import { secondaryHex } from '@/features/avatar3d/color';

/** Bottom-to-top draw order: body → shoes → bottom → top → outer (layer_order 10/20/30/40). */
export const DRAW_ORDER: Slot[] = ['shoes', 'bottom', 'top', 'outer'];

/** Shape used when a style has no SVG yet (chunk 2 ships a starter set; chunk 3 draws the rest). */
export const FALLBACK: Record<Slot, string> = {
  top: 'top/tshirt_crew.svg', outer: 'outer/hoodie.svg', shoes: 'shoes/canvas_low.svg', bottom: 'bottom/fits/straight.svg',
};
export const SHORTS_FALLBACK = 'bottom/styles/shorts_chino.svg';
export const BODY = 'body/base.svg';

export interface Layer { slot: Slot | 'body'; assetKeys: string[]; piece?: Piece; fallback: boolean }

export function assetKeysFor(p: Piece, has: (k: string) => boolean): { keys: string[]; fallback: boolean } {
  if (p.slot === 'bottom') {
    if (p.isShorts) {
      const k = `bottom/styles/${p.styleKey}.svg`;
      return has(k) ? { keys: [k], fallback: false } : { keys: [SHORTS_FALLBACK], fallback: true };
    }
    const fit = `bottom/fits/${p.fitKey ?? 'straight'}.svg`;
    const detail = `bottom/styles/${p.styleKey}.svg`;
    const keys = [has(fit) ? fit : FALLBACK.bottom, ...(has(detail) ? [detail] : [])];
    return { keys, fallback: !has(fit) || !has(detail) };
  }
  const k = `${p.slot}/${p.styleKey}.svg`;
  return has(k) ? { keys: [k], fallback: false } : { keys: [FALLBACK[p.slot]], fallback: true };
}

/** Ordered layers for the avatar. Solo view shows only the chosen slot on the base body (US-16 AC1). */
export function resolveLayers(o: Outfit, view: { mode: 'all' | 'solo'; soloSlot?: Slot }, has: (k: string) => boolean = () => true): Layer[] {
  const out: Layer[] = [{ slot: 'body', assetKeys: [BODY], fallback: false }];
  for (const slot of DRAW_ORDER) {
    const p = o[slot];
    if (!p) continue;
    if (view.mode === 'solo' && view.soloSlot !== slot) continue;
    const { keys, fallback } = assetKeysFor(p, has);
    out.push({ slot, assetKeys: keys, piece: p, fallback });
  }
  return out;
}

/** CSS colour variables of a piece. A two-colour pattern without a secondary colour uses the primary 25 % darker
 *  (amend A4, same rule as the 3D shader). */
export function pieceVars(p: Piece): { '--c-primary': string; '--c-secondary': string } {
  return { '--c-primary': p.primary.hex, '--c-secondary': secondaryHex(p.primary.hex, p.secondary?.hex, p.pattern) };
}
