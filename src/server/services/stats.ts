// Wardrobe stats (US-29). Deleted items are excluded everywhere.
import { and, eq, isNull, sql } from 'drizzle-orm';
import type { Db } from '@/db/client';
import * as s from '@/db/schema';

export interface Stats {
  items: number; outfits: number; unused: number;
  byCategory: { key: string; label: string; value: number }[];
  byColor: { id: number; label: string; hex: string; value: number }[];
  mostUsed: { id: number; label: string; value: number }[];
  leastUsed: { id: number; label: string; value: number }[];
}

export async function getStats(db: Db, ownerId: number): Promise<Stats> {
  const active = and(eq(s.items.ownerId, ownerId), isNull(s.items.deletedAt));
  const [byCategory, byColor, usage, [{ outfits }]] = await Promise.all([
    db.select({ key: s.categories.key, label: s.categories.nameTh, value: sql<number>`count(${s.items.id})::int` })
      .from(s.categories).leftJoin(s.styles, eq(s.styles.categoryId, s.categories.id)).leftJoin(s.items, and(eq(s.items.styleId, s.styles.id), active))
      .groupBy(s.categories.key, s.categories.nameTh, s.categories.id).orderBy(s.categories.id),
    db.select({ id: s.colors.id, label: s.colors.nameTh, hex: s.colors.hex, value: sql<number>`count(*)::int` })
      .from(s.items).innerJoin(s.colors, eq(s.colors.id, s.items.colorId)).where(active)
      .groupBy(s.colors.id, s.colors.nameTh, s.colors.hex).orderBy(sql`count(*) desc`, s.colors.id),
    db.select({
      id: s.items.id, name: s.items.name, styleNameTh: s.styles.nameTh, colorNameTh: s.colors.nameTh,
      value: sql<number>`(select count(*)::int from outfit_items oi where oi.item_id = ${s.items.id})`,
    }).from(s.items).innerJoin(s.styles, eq(s.styles.id, s.items.styleId)).innerJoin(s.colors, eq(s.colors.id, s.items.colorId)).where(active),
    db.select({ outfits: sql<number>`count(*)::int` }).from(s.outfits).where(eq(s.outfits.ownerId, ownerId)),
  ]);
  const ranked = usage.map((u) => ({ id: u.id, label: u.name?.trim() || `${u.styleNameTh} · ${u.colorNameTh}`, value: u.value }));
  const most = [...ranked].filter((r) => r.value > 0).sort((a, b) => b.value - a.value || a.id - b.id).slice(0, 5);
  const least = [...ranked].sort((a, b) => a.value - b.value || a.id - b.id).slice(0, 5);
  return {
    items: ranked.length, outfits, unused: ranked.filter((r) => r.value === 0).length,
    byCategory, byColor, mostUsed: most, leastUsed: least,
  };
}
