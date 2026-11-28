// Idempotent seed (US-02 AC2): upsert catalog by key, never touch owner data or style_prefs (US-27 AC2).
import { and, eq, isNull, sql } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import * as s from './schema';
import { ASSET_3D, CATEGORIES, COLORS, DEFAULT_PROFILE, FITS, MATERIALS, PATTERNS, STYLE_GROUPS, styleAsset } from './seed-data';

type AnyDb = PostgresJsDatabase<typeof s>;

export async function seedCatalog(db: AnyDb) {
  await db.transaction(async (tx) => {
    for (const c of CATEGORIES) {
      await tx.insert(s.categories).values(c).onConflictDoUpdate({ target: s.categories.key, set: { nameTh: c.nameTh, nameEn: c.nameEn, layerOrder: c.layerOrder } });
    }
    const cats = await tx.select().from(s.categories);
    const catId = new Map(cats.map((c) => [c.key, c.id]));

    let sort = 0;
    for (const g of STYLE_GROUPS) {
      for (const st of g.styles) {
        const row = {
          categoryId: catId.get(g.category)!, key: st.key, nameTh: st.nameTh, nameEn: st.nameEn, groupTh: g.groupTh, groupEn: g.groupEn,
          isShorts: st.isShorts ?? false, formality: st.formality, asset2d: styleAsset(g.category, st.key), asset3d: ASSET_3D[st.key] ?? null, sort: sort++,
        };
        // formality default may change in seed-data; owner overrides live in style_prefs and are untouched
        await tx.insert(s.styles).values(row).onConflictDoUpdate({ target: s.styles.key, set: { ...row } });
      }
    }
    for (const [i, f] of FITS.entries()) {
      const row = { key: f.key, nameTh: f.nameTh, nameEn: f.nameEn, asset2d: `bottom/fits/${f.key}.svg`, asset3d: ASSET_3D[f.key] ?? null, sort: i };
      await tx.insert(s.fits).values(row).onConflictDoUpdate({ target: s.fits.key, set: row });
    }
    for (const [i, p] of PATTERNS.entries()) {
      const row = { ...p, sort: i };
      await tx.insert(s.patterns).values(row).onConflictDoUpdate({ target: s.patterns.key, set: row });
    }
    for (const [i, m] of MATERIALS.entries()) {
      const row = { ...m, categoryKeys: [...m.categoryKeys], sort: i };
      await tx.insert(s.materials).values(row).onConflictDoUpdate({ target: s.materials.key, set: row });
    }
    for (const [i, c] of COLORS.entries()) {
      const existing = await tx.select({ id: s.colors.id }).from(s.colors).where(and(isNull(s.colors.ownerId), eq(s.colors.hex, c.hex)));
      if (existing.length) await tx.update(s.colors).set({ nameTh: c.nameTh, nameEn: c.nameEn, isNeutral: c.isNeutral, sort: i }).where(eq(s.colors.id, existing[0].id));
      else await tx.insert(s.colors).values({ ...c, ownerId: null, isCustom: false, sort: i });
    }
    const owners = await tx.select({ id: s.users.id }).from(s.users).limit(1);
    if (!owners.length) await tx.insert(s.users).values(DEFAULT_PROFILE);
  });
}

export async function counts(db: AnyDb) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const one = async (t: any): Promise<number> => (await db.select({ n: sql<number>`count(*)::int` }).from(t))[0].n;
  return {
    categories: await one(s.categories), styles: await one(s.styles), fits: await one(s.fits), patterns: await one(s.patterns),
    materials: await one(s.materials), colors: await one(s.colors), users: await one(s.users),
  };
}
