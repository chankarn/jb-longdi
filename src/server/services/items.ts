// Wardrobe item operations (US-04 – US-11). Every query is scoped by owner_id (ADR-3).
import { and, desc, eq, inArray, isNotNull, isNull, sql } from 'drizzle-orm';
import type { Db } from '@/db/client';
import * as s from '@/db/schema';
import { catalogIssues, fieldErrors, itemInputSchema, type ItemInput } from '@/lib/validation';
import { matchesFilter, type ItemFilter } from '@/features/wardrobe/filter';
import { AppFailure } from '../result';
import { commitUpload, discardUpload, removeStored, type PendingImage } from '../images';

export interface ItemView {
  id: number; styleId: number; styleKey: string; styleNameTh: string; groupTh: string; categoryKey: string; isShorts: boolean;
  fitId: number | null; fitKey: string | null; fitNameTh: string | null;
  color: { id: number; nameTh: string; hex: string; isNeutral: boolean };
  secondary: { id: number; nameTh: string; hex: string; isNeutral: boolean } | null;
  pattern: string; material: string; name: string | null; note: string | null; tags: string[];
  photoPath: string | null; photoThumbPath: string | null; createdAt: string; updatedAt: string; deletedAt: string | null;
  label: string;
}

/** Display label (also stored as outfit_items.label_snapshot): name, else "<style> · <color>". */
export const itemLabel = (v: { name: string | null; styleNameTh: string; colorNameTh: string }) => (v.name?.trim() ? v.name.trim() : `${v.styleNameTh} · ${v.colorNameTh}`);

const c2 = { id: sql<number>`c2.id`, nameTh: sql<string>`c2.name_th`, hex: sql<string>`c2.hex`, isNeutral: sql<boolean>`c2.is_neutral` };

async function loadItems(db: Db, ownerId: number, where: 'active' | 'deleted' | { id: number }): Promise<ItemView[]> {
  const cond = where === 'active' ? isNull(s.items.deletedAt) : where === 'deleted' ? isNotNull(s.items.deletedAt) : eq(s.items.id, where.id);
  const rows = await db.select({
    it: s.items, styleKey: s.styles.key, styleNameTh: s.styles.nameTh, groupTh: s.styles.groupTh, isShorts: s.styles.isShorts, categoryKey: s.categories.key,
    fitKey: s.fits.key, fitNameTh: s.fits.nameTh,
    cId: s.colors.id, cName: s.colors.nameTh, cHex: s.colors.hex, cNeutral: s.colors.isNeutral,
    c2Id: c2.id, c2Name: c2.nameTh, c2Hex: c2.hex, c2Neutral: c2.isNeutral,
  }).from(s.items)
    .innerJoin(s.styles, eq(s.styles.id, s.items.styleId))
    .innerJoin(s.categories, eq(s.categories.id, s.styles.categoryId))
    .innerJoin(s.colors, eq(s.colors.id, s.items.colorId))
    .leftJoin(sql`colors c2`, sql`c2.id = ${s.items.secondaryColorId}`)
    .leftJoin(s.fits, eq(s.fits.id, s.items.fitId))
    .where(and(eq(s.items.ownerId, ownerId), cond))
    .orderBy(where === 'deleted' ? desc(s.items.deletedAt) : desc(s.items.createdAt), desc(s.items.id));
  const ids = rows.map((r) => r.it.id);
  const tagRows = ids.length ? await db.select({ itemId: s.itemTags.itemId, name: s.tags.name }).from(s.itemTags).innerJoin(s.tags, eq(s.tags.id, s.itemTags.tagId)).where(inArray(s.itemTags.itemId, ids)) : [];
  const tagsBy = new Map<number, string[]>();
  for (const t of tagRows) tagsBy.set(t.itemId, [...(tagsBy.get(t.itemId) ?? []), t.name]);
  return rows.map((r) => ({
    id: r.it.id, styleId: r.it.styleId, styleKey: r.styleKey, styleNameTh: r.styleNameTh, groupTh: r.groupTh, categoryKey: r.categoryKey, isShorts: r.isShorts,
    fitId: r.it.fitId, fitKey: r.fitKey, fitNameTh: r.fitNameTh,
    color: { id: r.cId, nameTh: r.cName, hex: r.cHex, isNeutral: r.cNeutral },
    secondary: r.c2Id ? { id: r.c2Id, nameTh: r.c2Name, hex: r.c2Hex, isNeutral: r.c2Neutral } : null,
    pattern: r.it.patternKey, material: r.it.materialKey, name: r.it.name, note: r.it.note, tags: (tagsBy.get(r.it.id) ?? []).sort(),
    photoPath: r.it.photoPath, photoThumbPath: r.it.photoThumbPath,
    createdAt: r.it.createdAt.toISOString(), updatedAt: r.it.updatedAt.toISOString(), deletedAt: r.it.deletedAt?.toISOString() ?? null,
    label: itemLabel({ name: r.it.name, styleNameTh: r.styleNameTh, colorNameTh: r.cName }),
  }));
}

/** Active items matching the filter (US-07, US-08). In-memory filter: a single owner has at most a few thousand rows (§9). */
export async function listItems(db: Db, ownerId: number, f: ItemFilter): Promise<ItemView[]> {
  const all = await loadItems(db, ownerId, 'active');
  return all.filter((v) => matchesFilter({
    cat: v.categoryKey, styleId: v.styleId, colorIds: [v.color.id, ...(v.secondary ? [v.secondary.id] : [])], tags: v.tags,
    text: [v.name ?? '', v.styleNameTh, v.note ?? '', v.label],
  }, f));
}

export async function listDeletedItems(db: Db, ownerId: number) { return loadItems(db, ownerId, 'deleted'); }
export async function getItem(db: Db, ownerId: number, id: number) { return (await loadItems(db, ownerId, { id }))[0] ?? null; }

/** Validate input against zod + catalog rules; returns clean data. */
async function validate(db: Db, ownerId: number, raw: ItemInput) {
  const parsed = itemInputSchema.safeParse(raw);
  if (!parsed.success) throw new AppFailure('VALIDATION', 'ข้อมูลไม่ครบหรือไม่ถูกต้อง', fieldErrors(parsed.error));
  const v = parsed.data;
  const [style] = await db.select({ categoryKey: s.categories.key, isShorts: s.styles.isShorts }).from(s.styles).innerJoin(s.categories, eq(s.categories.id, s.styles.categoryId)).where(eq(s.styles.id, v.styleId));
  if (!style) throw new AppFailure('VALIDATION', 'ไม่พบทรงนี้', { styleId: 'ไม่พบทรงนี้' });
  const [mat] = await db.select({ categoryKeys: s.materials.categoryKeys }).from(s.materials).where(eq(s.materials.key, v.material));
  const issues = catalogIssues(v, style, mat?.categoryKeys);
  const colorIds = [v.colorId, ...(v.secondaryColorId ? [v.secondaryColorId] : [])];
  const okColors = await db.select({ id: s.colors.id }).from(s.colors).where(and(inArray(s.colors.id, colorIds), sql`(${s.colors.ownerId} IS NULL OR ${s.colors.ownerId} = ${ownerId})`));
  if (!okColors.some((c) => c.id === v.colorId)) issues.colorId = 'ไม่พบสีนี้';
  if (v.secondaryColorId && !okColors.some((c) => c.id === v.secondaryColorId)) issues.secondaryColorId = 'ไม่พบสีนี้';
  if (Object.keys(issues).length) throw new AppFailure('VALIDATION', 'ข้อมูลไม่ครบหรือไม่ถูกต้อง', issues);
  return v;
}

async function syncTags(tx: Parameters<Parameters<Db['transaction']>[0]>[0], ownerId: number, itemId: number, names: string[]) {
  await tx.delete(s.itemTags).where(eq(s.itemTags.itemId, itemId));
  if (!names.length) return;
  for (const n of names) await tx.insert(s.tags).values({ ownerId, name: n }).onConflictDoNothing();
  const rows = await tx.select({ id: s.tags.id }).from(s.tags).where(and(eq(s.tags.ownerId, ownerId), inArray(sql`lower(${s.tags.name})`, names.map((n) => n.toLowerCase()))));
  await tx.insert(s.itemTags).values(rows.map((r) => ({ itemId, tagId: r.id }))).onConflictDoNothing();
}

/** US-04/US-05: insert, then move the photo in; on any failure the tmp photo is discarded (no orphan files). */
export async function createItem(db: Db, ownerId: number, raw: ItemInput, photo?: PendingImage | null): Promise<{ id: number }> {
  try {
    const v = await validate(db, ownerId, raw);
    return await db.transaction(async (tx) => {
      const [row] = await tx.insert(s.items).values({
        ownerId, styleId: v.styleId, fitId: v.fitId, colorId: v.colorId, secondaryColorId: v.secondaryColorId,
        patternKey: v.pattern, materialKey: v.material, name: v.name, note: v.note,
      }).returning({ id: s.items.id });
      await syncTags(tx, ownerId, row.id, v.tags);
      if (photo) {
        const paths = await commitUpload(row.id, photo);
        await tx.update(s.items).set(paths).where(eq(s.items.id, row.id));
      }
      return { id: row.id };
    });
  } catch (e) {
    if (photo) await discardUpload(photo);
    throw e;
  }
}

/** US-10/US-05: update fields, replace or remove the photo, refresh label snapshots of outfits using it. */
export async function updateItem(db: Db, ownerId: number, id: number, raw: ItemInput, opts: { photo?: PendingImage | null; removePhoto?: boolean } = {}): Promise<{ id: number }> {
  const old = await getItem(db, ownerId, id);
  if (!old || old.deletedAt) { if (opts.photo) await discardUpload(opts.photo); throw new AppFailure('NOT_FOUND', 'ไม่พบชิ้นงานนี้'); }
  const done: { paths?: { photoPath: string; photoThumbPath: string } } = {};
  try {
    const v = await validate(db, ownerId, raw);
    await db.transaction(async (tx) => {
      const photoSet = opts.photo ? (done.paths = await commitUpload(id, opts.photo)) : opts.removePhoto ? { photoPath: null, photoThumbPath: null } : {};
      await tx.update(s.items).set({
        styleId: v.styleId, fitId: v.fitId, colorId: v.colorId, secondaryColorId: v.secondaryColorId, patternKey: v.pattern, materialKey: v.material,
        name: v.name, note: v.note, updatedAt: new Date(), ...photoSet,
      }).where(and(eq(s.items.id, id), eq(s.items.ownerId, ownerId)));
      await syncTags(tx, ownerId, id, v.tags);
      const [lbl] = await tx.select({ styleNameTh: s.styles.nameTh, colorNameTh: s.colors.nameTh }).from(s.styles).innerJoin(s.colors, eq(s.colors.id, v.colorId)).where(eq(s.styles.id, v.styleId));
      await tx.update(s.outfitItems).set({ labelSnapshot: itemLabel({ name: v.name, ...lbl }).slice(0, 120) }).where(eq(s.outfitItems.itemId, id));
    });
  } catch (e) {
    if (done.paths) await removeStored(done.paths.photoPath, done.paths.photoThumbPath);
    else if (opts.photo) await discardUpload(opts.photo);
    throw e;
  }
  if (opts.photo || opts.removePhoto) await removeStored(old.photoPath, old.photoThumbPath);
  return { id };
}

async function ownedOrFail(db: Db, ownerId: number, id: number) {
  const [row] = await db.select({ id: s.items.id, deletedAt: s.items.deletedAt, photoPath: s.items.photoPath, photoThumbPath: s.items.photoThumbPath })
    .from(s.items).where(and(eq(s.items.id, id), eq(s.items.ownerId, ownerId)));
  if (!row) throw new AppFailure('NOT_FOUND', 'ไม่พบชิ้นงานนี้');
  return row;
}

/** US-11 AC1: soft delete (photo stays on disk so restore is lossless). */
export async function softDeleteItem(db: Db, ownerId: number, id: number) {
  await ownedOrFail(db, ownerId, id);
  await db.update(s.items).set({ deletedAt: new Date() }).where(eq(s.items.id, id));
  return { id };
}

/** US-11 AC2 / US-21 AC3 */
export async function restoreItem(db: Db, ownerId: number, id: number) {
  await ownedOrFail(db, ownerId, id);
  await db.update(s.items).set({ deletedAt: null, updatedAt: new Date() }).where(eq(s.items.id, id));
  return { id };
}

/** US-11 AC3: hard delete — outfit_items.item_id becomes NULL (label_snapshot keeps the name) and the photo files go. */
export async function purgeItem(db: Db, ownerId: number, id: number) {
  const row = await ownedOrFail(db, ownerId, id);
  await db.delete(s.items).where(eq(s.items.id, id));
  await removeStored(row.photoPath, row.photoThumbPath);
  return { id };
}

/** Number of outfits each item appears in (for the deleted-items list). */
export async function outfitCounts(db: Db, ids: number[]) {
  if (!ids.length) return new Map<number, number>();
  const rows = await db.select({ itemId: s.outfitItems.itemId, n: sql<number>`count(*)::int` }).from(s.outfitItems).where(inArray(s.outfitItems.itemId, ids)).groupBy(s.outfitItems.itemId);
  return new Map(rows.map((r) => [r.itemId!, r.n]));
}

/** Owner's tags (for filters / TagInput suggestions). */
export async function listTags(db: Db, ownerId: number) {
  return db.select({ id: s.tags.id, name: s.tags.name }).from(s.tags).where(eq(s.tags.ownerId, ownerId)).orderBy(s.tags.name);
}

/** PRD §6: deleting a tag removes it from every item and outfit; items and outfits stay. */
export async function deleteTag(db: Db, ownerId: number, id: number) {
  const r = await db.delete(s.tags).where(and(eq(s.tags.id, id), eq(s.tags.ownerId, ownerId))).returning({ id: s.tags.id });
  if (!r.length) throw new AppFailure('NOT_FOUND', 'ไม่พบแท็กนี้');
  return { id };
}
