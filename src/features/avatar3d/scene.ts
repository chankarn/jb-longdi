// Outfit (Phase 1 model) → what the 3D stage draws (US-37, US-40 – US-42, SA_BLUEPRINT §4). Pure, no three.
import type { Outfit, Piece, Slot } from '@/features/match/types';
import type { MaterialKey, PatternKey } from '@/lib/validation';
import type { Catalog3D, Lift, Manifest3D } from './manifest';
import { bmiNotice } from './morph';

export type LayerSlot = Slot | 'base';
export const LAYER_ORDER: Record<LayerSlot, number> = { base: 5, shoes: 10, bottom: 20, top: 30, outer: 40 };
const SLOTS: Slot[] = ['shoes', 'bottom', 'top', 'outer'];
const BOXERS = 'boxers';

export interface Layer3D {
  slot: LayerSlot; order: number; file: string; detail?: { tone: string; normal: string };
  primary: string; secondary: string | null; pattern: PatternKey; material: MaterialKey; soleHex?: string; label: string;
}
export interface Scene3DPlan {
  body: { file: string }; layers: Layer3D[]; hideFeet: boolean; lift: Lift | null;
  missing: { slot: Slot; label: string }[]; bmiCapped: boolean;
}
export interface View3D { mode: 'all' | 'solo'; soloSlot?: Slot }
export interface Scene3DOptions { ignoreMissing: boolean; heightCm: number; weightKg: number }

type Resolved = { file: string; detail?: { tone: string; normal: string } } | { missing: string };

function resolve(p: Piece, c: Catalog3D, m: Manifest3D): Resolved {
  const style = c.styles.find((s) => s.key === p.styleKey);
  const styleName = style?.nameTh ?? p.label;
  const shape = (key: string | null | undefined) => {
    const s = key ? m.shapes[key] : undefined;
    return s && s.kind === 'shape' && s.file ? s : null;
  };
  const own = (s: NonNullable<ReturnType<typeof shape>>): Resolved => ({ file: s.file!, ...(s.detail ? { detail: s.detail } : {}) });
  if (p.slot === 'bottom' && !p.isShorts) {
    const st = style?.asset3d ? m.shapes[style.asset3d] : undefined;
    if (!st) return { missing: styleName };                 // long pants need a 3D style (detail or own shape)
    const self = shape(style!.asset3d);
    if (self) return own(self);                             // e.g. jogger: own leg shape, fit ignored
    const fit = c.fits.find((f) => f.key === (p.fitKey ?? 'straight'));
    const legs = shape(fit?.asset3d);
    if (!fit || !legs) return { missing: fit?.nameTh ?? styleName };
    const detail = st.maps?.[fit.asset3d!] ?? legs.detail;  // the style's map for this fit, else the leg shape's own
    return { file: legs.file!, ...(detail ? { detail } : {}) };
  }
  // tops, outer, shoes and shorts: the style's own shape (shorts ignore a fitKey left over from 2D data)
  const s = shape(style?.asset3d);
  return s ? own(s) : { missing: styleName };
}

export function toScene3D(outfit: Outfit, catalog: Catalog3D, manifest: Manifest3D, view: View3D, opts: Scene3DOptions): Scene3DPlan {
  const layers: Layer3D[] = [];
  const missing: Scene3DPlan['missing'] = [];
  let hideFeet = false, lift: Lift | null = null;
  for (const slot of SLOTS) {
    const p = outfit[slot];
    if (!p || (view.mode === 'solo' && view.soloSlot !== slot)) continue;
    const r = resolve(p, catalog, manifest);
    if ('missing' in r) { missing.push({ slot, label: r.missing }); continue; }
    const spec = Object.values(manifest.shapes).find((s) => s.file === r.file);
    layers.push({
      slot, order: LAYER_ORDER[slot], file: r.file, ...(r.detail ? { detail: r.detail } : {}),
      primary: p.primary.hex, secondary: p.secondary?.hex ?? null, pattern: p.pattern as PatternKey, material: p.material as MaterialKey,
      ...(spec?.soleHex ? { soleHex: spec.soleHex } : {}), label: p.label,
    });
    if (slot === 'shoes') { hideFeet = !!spec?.hidesFeet; lift = spec?.lift ?? null; }
  }
  const boxers = manifest.shapes[BOXERS];
  if (!layers.some((l) => l.slot === 'bottom') && boxers?.file) {
    layers.push({ slot: 'base', order: LAYER_ORDER.base, file: boxers.file, primary: '#8C8C8C', secondary: null, pattern: 'plain', material: 'fabric', label: 'boxers' });
  }
  layers.sort((a, b) => a.order - b.order);
  return { body: { file: manifest.body.file }, layers, hideFeet, lift, missing, bmiCapped: bmiNotice(opts.heightCm, opts.weightKg) };
}
