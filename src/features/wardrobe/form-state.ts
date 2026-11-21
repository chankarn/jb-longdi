// Pure form rules for the item form (US-04 AC3/AC4/AC7/AC8) — unit-tested, shared by the UI.
import type { MaterialKey, PatternKey } from '@/lib/validation';
import type { Slot } from './filter';

export interface CatalogLike {
  styles: { id: number; categoryKey: string; isShorts: boolean }[];
  materials: { key: string; categoryKeys: string[] }[];
}
export interface FormState {
  category: Slot; styleId: number | null; fitId: number | null; colorId: number | null; secondaryColorId: number | null;
  pattern: PatternKey; material: MaterialKey; name: string | null; note: string | null; tags: string[];
}

export const needsFit = (style: { categoryKey: string; isShorts: boolean }) => style.categoryKey === 'bottom' && !style.isShorts;
export const materialsFor = <C extends CatalogLike>(c: C, category: string) => c.materials.filter((m) => m.categoryKeys.includes(category)) as C['materials'];

/** Keep the form consistent after any change: wrong-category style → cleared (AC7), fit only for long trousers (AC3/AC4), material reset (AC8). */
export function reconcile<C extends CatalogLike>(c: C, f: FormState): FormState {
  const next = { ...f };
  const style = c.styles.find((s) => s.id === next.styleId);
  if (style && style.categoryKey !== next.category) next.styleId = null;
  const st = c.styles.find((s) => s.id === next.styleId);
  if (!st || !needsFit(st)) next.fitId = null;
  if (!materialsFor(c, next.category).some((m) => m.key === next.material)) next.material = 'fabric';
  if (next.secondaryColorId != null && next.secondaryColorId === next.colorId) next.secondaryColorId = null;
  return next;
}

export function formDefaults<C extends CatalogLike>(c: C, item?: {
  categoryKey: string; styleId: number; fitId: number | null; color: { id: number }; secondary: { id: number } | null;
  pattern: string; material: string; name: string | null; note: string | null; tags: string[];
} | null): FormState {
  if (!item) return { category: 'top', styleId: null, fitId: null, colorId: null, secondaryColorId: null, pattern: 'plain', material: 'fabric', name: null, note: null, tags: [] };
  return reconcile(c, {
    category: item.categoryKey as Slot, styleId: item.styleId, fitId: item.fitId, colorId: item.color.id, secondaryColorId: item.secondary?.id ?? null,
    pattern: item.pattern as PatternKey, material: item.material as MaterialKey, name: item.name, note: item.note, tags: item.tags,
  });
}
