// Custom colors (US-06) and profile (US-03).
import { and, asc, eq, isNull, or, sql } from 'drizzle-orm';
import type { Db } from '@/db/client';
import * as s from '@/db/schema';
import { colorInputSchema, fieldErrors, profileSchema, type ColorInput } from '@/lib/validation';
import { AppFailure } from '../result';

/** US-06 AC1/AC2: create an owner color; a hex that already exists (seed or own) is a CONFLICT naming the existing color. */
export async function createColor(db: Db, ownerId: number, raw: ColorInput) {
  const parsed = colorInputSchema.safeParse(raw);
  if (!parsed.success) throw new AppFailure('VALIDATION', 'ข้อมูลสีไม่ถูกต้อง', fieldErrors(parsed.error));
  const v = parsed.data;
  const [dup] = await db.select({ id: s.colors.id, nameTh: s.colors.nameTh }).from(s.colors)
    .where(and(eq(s.colors.hex, v.hex), or(isNull(s.colors.ownerId), eq(s.colors.ownerId, ownerId))));
  if (dup) throw new AppFailure('CONFLICT', `มีสีนี้แล้ว: ${dup.nameTh}`, { hex: `มีสีนี้แล้ว: ${dup.nameTh}`, existingId: String(dup.id) });
  const [row] = await db.insert(s.colors).values({ ownerId, nameTh: v.nameTh, nameEn: v.nameEn, hex: v.hex, isNeutral: v.isNeutral, isCustom: true, sort: 1000 }).returning({ id: s.colors.id });
  return { id: row.id };
}

/** US-06 AC3: seed colors cannot be deleted; a color still used by an item (incl. soft-deleted) is IN_USE. */
export async function deleteColor(db: Db, ownerId: number, id: number) {
  const [c] = await db.select({ ownerId: s.colors.ownerId }).from(s.colors).where(eq(s.colors.id, id));
  if (!c) throw new AppFailure('NOT_FOUND', 'ไม่พบสีนี้');
  if (c.ownerId == null) throw new AppFailure('IN_USE', 'สีตั้งต้นลบไม่ได้');
  if (c.ownerId !== ownerId) throw new AppFailure('NOT_FOUND', 'ไม่พบสีนี้');
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(s.items).where(and(eq(s.items.ownerId, ownerId), or(eq(s.items.colorId, id), eq(s.items.secondaryColorId, id))));
  if (n > 0) throw new AppFailure('IN_USE', `สีนี้ยังใช้อยู่ ${n} ชิ้น`);
  // trial pieces in saved outfits reference the color too (FK) → would otherwise fail with a DB error
  const [{ m }] = await db.select({ m: sql<number>`count(distinct ${s.outfitItems.outfitId})::int` }).from(s.outfitItems).innerJoin(s.outfits, eq(s.outfits.id, s.outfitItems.outfitId))
    .where(and(eq(s.outfits.ownerId, ownerId), or(eq(s.outfitItems.previewColorId, id), eq(s.outfitItems.previewSecondaryColorId, id))));
  if (m > 0) throw new AppFailure('IN_USE', `สีนี้ยังใช้อยู่ในชิ้นทดลองของ ${m} ลุค`);
  await db.delete(s.colors).where(eq(s.colors.id, id));
  return { id };
}

export async function listOwnColors(db: Db, ownerId: number) {
  return db.select().from(s.colors).where(eq(s.colors.ownerId, ownerId)).orderBy(asc(s.colors.id));
}

export async function getProfile(db: Db, ownerId: number) {
  const [u] = await db.select({ heightCm: s.users.heightCm, weightKg: s.users.weightKg }).from(s.users).where(eq(s.users.id, ownerId));
  if (!u) throw new AppFailure('NOT_FOUND', 'ไม่พบโปรไฟล์');
  return u;
}

/** US-03 AC2/AC3 */
export async function updateProfile(db: Db, ownerId: number, raw: { heightCm: number; weightKg: number }) {
  const parsed = profileSchema.safeParse(raw);
  if (!parsed.success) throw new AppFailure('VALIDATION', 'ข้อมูลไม่ถูกต้อง', fieldErrors(parsed.error));
  await db.update(s.users).set(parsed.data).where(eq(s.users.id, ownerId));
  return parsed.data;
}
