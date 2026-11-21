// Outfits (US-19 – US-21) and per-owner formality overrides (US-27).
import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import type { Db } from '@/db/client';
import * as s from '@/db/schema';
import { fieldErrors, formalitySchema, outfitInputSchema, type OutfitInput } from '@/lib/validation';
import type { Slot } from '@/features/match/types';
import type { SlotPiece } from '@/features/dress-up/store';
import { AppFailure } from '../result';
import { itemLabel } from './items';

type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];

export interface MissingPiece { slot: Slot; label: string; itemId: number | null; canRestore: boolean }
export interface OutfitView {
  id: number; name: string; note: string | null; tags: string[]; createdAt: string; updatedAt: string;
  slots: Partial<Record<Slot, SlotPiece>>; missing: MissingPiece[];
}

async function labelFor(tx: Tx | Db, ownerId: number, slot: Slot, sp: SlotPiece): Promise<string> {
  if (sp.kind === 'item') {
    const [r] = await tx.select({ name: s.items.name, styleNameTh: s.styles.nameTh, colorNameTh: s.colors.nameTh, cat: s.categories.key, deletedAt: s.items.deletedAt })
      .from(s.items).innerJoin(s.styles, eq(s.styles.id, s.items.styleId)).innerJoin(s.categories, eq(s.categories.id, s.styles.categoryId)).innerJoin(s.colors, eq(s.colors.id, s.items.colorId))
      .where(and(eq(s.items.id, sp.itemId), eq(s.items.ownerId, ownerId)));
    if (!r || r.deletedAt) throw new AppFailure('VALIDATION', 'ชิ้นงานบางชิ้นถูกลบไปแล้ว', { slots: 'ชิ้นงานบางชิ้นถูกลบไปแล้ว' });
    if (r.cat !== slot) throw new AppFailure('VALIDATION', 'ชิ้นงานไม่ตรงกับหมวด');
    return itemLabel(r).slice(0, 120);
  }
  const [st] = await tx.select({ nameTh: s.styles.nameTh, cat: s.categories.key }).from(s.styles).innerJoin(s.categories, eq(s.categories.id, s.styles.categoryId)).where(eq(s.styles.id, sp.styleId));
  const [c] = await tx.select({ nameTh: s.colors.nameTh }).from(s.colors).where(and(eq(s.colors.id, sp.colorId), sql`(${s.colors.ownerId} IS NULL OR ${s.colors.ownerId} = ${ownerId})`));
  if (!st || !c || st.cat !== slot) throw new AppFailure('VALIDATION', 'ชิ้นทดลองไม่ถูกต้อง');
  return `${st.nameTh} · ${c.nameTh} (ทดลอง)`.slice(0, 120);
}

/** US-19: create, overwrite (id) or save as new (asNew). Trial pieces are stored as preview_* columns (AC3). */
export async function saveOutfit(db: Db, ownerId: number, raw: OutfitInput): Promise<{ id: number }> {
  const parsed = outfitInputSchema.safeParse(raw);
  if (!parsed.success) throw new AppFailure('VALIDATION', parsed.error.issues[0].message, fieldErrors(parsed.error));
  const v = parsed.data;
  return db.transaction(async (tx) => {
    let id = v.id && !v.asNew ? v.id : null;
    if (id) {
      const [own] = await tx.select({ id: s.outfits.id }).from(s.outfits).where(and(eq(s.outfits.id, id), eq(s.outfits.ownerId, ownerId)));
      if (!own) throw new AppFailure('NOT_FOUND', 'ไม่พบลุคนี้');
      await tx.update(s.outfits).set({ name: v.name, note: v.note, updatedAt: new Date() }).where(eq(s.outfits.id, id));
      await tx.delete(s.outfitItems).where(eq(s.outfitItems.outfitId, id));
      await tx.delete(s.outfitTags).where(eq(s.outfitTags.outfitId, id));
    } else {
      [{ id }] = await tx.insert(s.outfits).values({ ownerId, name: v.name, note: v.note }).returning({ id: s.outfits.id });
    }
    for (const [slot, sp] of Object.entries(v.slots) as [Slot, SlotPiece | undefined][]) {
      if (!sp) continue;
      const labelSnapshot = await labelFor(tx, ownerId, slot, sp);
      await tx.insert(s.outfitItems).values(sp.kind === 'item'
        ? { outfitId: id!, slot, kind: 'item', itemId: sp.itemId, labelSnapshot }
        : { outfitId: id!, slot, kind: 'preview', previewStyleId: sp.styleId, previewFitId: sp.fitId ?? null, previewColorId: sp.colorId, previewSecondaryColorId: sp.secondaryColorId ?? null, previewPatternKey: sp.pattern, previewMaterialKey: sp.material, labelSnapshot });
    }
    if (v.tags.length) {
      for (const n of v.tags) await tx.insert(s.tags).values({ ownerId, name: n }).onConflictDoNothing();
      const rows = await tx.select({ id: s.tags.id }).from(s.tags).where(and(eq(s.tags.ownerId, ownerId), inArray(sql`lower(${s.tags.name})`, v.tags.map((t) => t.toLowerCase()))));
      await tx.insert(s.outfitTags).values(rows.map((r) => ({ outfitId: id!, tagId: r.id }))).onConflictDoNothing();
    }
    return { id: id! };
  });
}

/** US-20 / US-21: outfits newest-edited first, each with its slots and the pieces that are no longer in the wardrobe. */
export async function listOutfits(db: Db, ownerId: number, filter: { tag?: string; id?: number } = {}): Promise<OutfitView[]> {
  const conds = [eq(s.outfits.ownerId, ownerId)];
  if (filter.id) conds.push(eq(s.outfits.id, filter.id));
  const outs = await db.select().from(s.outfits).where(and(...conds)).orderBy(desc(s.outfits.updatedAt), desc(s.outfits.id));
  if (!outs.length) return [];
  const ids = outs.map((o) => o.id);
  const rows = await db.select({ oi: s.outfitItems, deletedAt: s.items.deletedAt }).from(s.outfitItems).leftJoin(s.items, eq(s.items.id, s.outfitItems.itemId)).where(inArray(s.outfitItems.outfitId, ids));
  const tagRows = await db.select({ outfitId: s.outfitTags.outfitId, name: s.tags.name }).from(s.outfitTags).innerJoin(s.tags, eq(s.tags.id, s.outfitTags.tagId)).where(inArray(s.outfitTags.outfitId, ids));
  const views: OutfitView[] = outs.map((o) => ({
    id: o.id, name: o.name, note: o.note, tags: tagRows.filter((t) => t.outfitId === o.id).map((t) => t.name).sort(),
    createdAt: o.createdAt.toISOString(), updatedAt: o.updatedAt.toISOString(), slots: {}, missing: [],
  }));
  const byId = new Map(views.map((v) => [v.id, v]));
  for (const { oi, deletedAt } of rows) {
    const v = byId.get(oi.outfitId)!;
    const slot = oi.slot as Slot;
    if (oi.kind === 'preview') {
      v.slots[slot] = { kind: 'preview', styleId: oi.previewStyleId!, fitId: oi.previewFitId, colorId: oi.previewColorId!, secondaryColorId: oi.previewSecondaryColorId, pattern: (oi.previewPatternKey ?? 'plain') as never, material: (oi.previewMaterialKey ?? 'fabric') as never };
    } else if (oi.itemId == null || deletedAt) {
      v.missing.push({ slot, label: oi.labelSnapshot, itemId: oi.itemId, canRestore: oi.itemId != null });
    } else {
      v.slots[slot] = { kind: 'item', itemId: oi.itemId };
    }
  }
  return filter.tag ? views.filter((v) => v.tags.some((t) => t.toLowerCase() === filter.tag!.toLowerCase())) : views;
}

export async function getOutfit(db: Db, ownerId: number, id: number) { return (await listOutfits(db, ownerId, { id }))[0] ?? null; }

/** US-20 AC3: removes the outfit only (items stay). */
export async function deleteOutfit(db: Db, ownerId: number, id: number) {
  const r = await db.delete(s.outfits).where(and(eq(s.outfits.id, id), eq(s.outfits.ownerId, ownerId))).returning({ id: s.outfits.id });
  if (!r.length) throw new AppFailure('NOT_FOUND', 'ไม่พบลุคนี้');
  return { id };
}

/** US-27: owner override of a style's formality; null resets to the catalog default. */
export async function setStyleFormality(db: Db, ownerId: number, styleId: number, formality: number | null) {
  const [st] = await db.select({ id: s.styles.id, def: s.styles.formality }).from(s.styles).where(eq(s.styles.id, styleId));
  if (!st) throw new AppFailure('NOT_FOUND', 'ไม่พบทรงนี้');
  if (formality == null || formality === st.def) {
    await db.delete(s.stylePrefs).where(and(eq(s.stylePrefs.ownerId, ownerId), eq(s.stylePrefs.styleId, styleId)));
    return { styleId, formality: st.def };
  }
  const f = formalitySchema.safeParse(formality);
  if (!f.success) throw new AppFailure('VALIDATION', 'ค่าต้องอยู่ระหว่าง 1–5');
  await db.insert(s.stylePrefs).values({ ownerId, styleId, formality: f.data }).onConflictDoUpdate({ target: [s.stylePrefs.ownerId, s.stylePrefs.styleId], set: { formality: f.data } });
  return { styleId, formality: f.data };
}

