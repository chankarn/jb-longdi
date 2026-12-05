import { and, asc, eq, isNull, or, sql } from 'drizzle-orm';
import type { Db } from '@/db/client';
import * as s from '@/db/schema';

export interface CatalogStyle {
  id: number; key: string; categoryKey: string; nameTh: string; nameEn: string; groupTh: string; groupEn: string;
  isShorts: boolean; formality: number; defaultFormality: number; asset2d: string; asset3d: string | null;
}
export interface CatalogColor { id: number; nameTh: string; nameEn: string | null; hex: string; isNeutral: boolean; isCustom: boolean }
export interface Catalog {
  categories: { key: string; nameTh: string; nameEn: string; layerOrder: number }[];
  styles: CatalogStyle[];
  fits: { id: number; key: string; nameTh: string; nameEn: string; asset2d: string; asset3d: string | null }[];
  patterns: { key: string; nameTh: string; nameEn: string; asset2d: string | null }[];
  materials: { key: string; nameTh: string; nameEn: string; categoryKeys: string[]; asset2d: string | null }[];
  colors: CatalogColor[];
}

/** Whole catalog for one owner: effective formality = coalesce(style_prefs, styles) (US-27). */
export async function getCatalog(db: Db, ownerId: number): Promise<Catalog> {
  const [categories, styles, fits, patterns, materials, colors] = await Promise.all([
    db.select({ key: s.categories.key, nameTh: s.categories.nameTh, nameEn: s.categories.nameEn, layerOrder: s.categories.layerOrder }).from(s.categories).orderBy(asc(s.categories.id)),
    db.select({
      id: s.styles.id, key: s.styles.key, categoryKey: s.categories.key, nameTh: s.styles.nameTh, nameEn: s.styles.nameEn,
      groupTh: s.styles.groupTh, groupEn: s.styles.groupEn, isShorts: s.styles.isShorts,
      formality: sql<number>`coalesce(${s.stylePrefs.formality}, ${s.styles.formality})::int`, defaultFormality: s.styles.formality, asset2d: s.styles.asset2d, asset3d: s.styles.asset3d,
    }).from(s.styles)
      .innerJoin(s.categories, eq(s.categories.id, s.styles.categoryId))
      .leftJoin(s.stylePrefs, and(eq(s.stylePrefs.styleId, s.styles.id), eq(s.stylePrefs.ownerId, ownerId)))
      .orderBy(asc(s.styles.sort)),
    db.select({ id: s.fits.id, key: s.fits.key, nameTh: s.fits.nameTh, nameEn: s.fits.nameEn, asset2d: s.fits.asset2d, asset3d: s.fits.asset3d }).from(s.fits).orderBy(asc(s.fits.sort)),
    db.select({ key: s.patterns.key, nameTh: s.patterns.nameTh, nameEn: s.patterns.nameEn, asset2d: s.patterns.asset2d }).from(s.patterns).orderBy(asc(s.patterns.sort)),
    db.select({ key: s.materials.key, nameTh: s.materials.nameTh, nameEn: s.materials.nameEn, categoryKeys: s.materials.categoryKeys, asset2d: s.materials.asset2d }).from(s.materials).orderBy(asc(s.materials.sort)),
    db.select({ id: s.colors.id, nameTh: s.colors.nameTh, nameEn: s.colors.nameEn, hex: s.colors.hex, isNeutral: s.colors.isNeutral, isCustom: s.colors.isCustom })
      .from(s.colors).where(or(isNull(s.colors.ownerId), eq(s.colors.ownerId, ownerId))).orderBy(asc(s.colors.isCustom), asc(s.colors.sort), asc(s.colors.id)),
  ]);
  return { categories, styles, fits, patterns, materials, colors };
}
