import { describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import * as s from '@/db/schema';
import { ASSET_3D } from '@/db/seed-data';
import { seedCatalog } from '@/db/seed-lib';
import { testDb } from '@/test/db-setup';
import { getOwnerId } from '../owner';
import { getCatalog } from './catalog';

describe('asset_3d (Phase 2)', () => {
  it('US-37 AC3: seed sets asset_3d and keeps style_prefs', async () => {
    const db = testDb();
    const owner = await getOwnerId(db);
    const [crew] = await db.select().from(s.styles).where(eq(s.styles.key, 'tshirt_crew'));
    await db.insert(s.stylePrefs).values({ ownerId: owner, styleId: crew.id, formality: 5 });
    await seedCatalog(db);
    const [again] = await db.select().from(s.styles).where(eq(s.styles.key, 'tshirt_crew'));
    expect(again.asset3d).toBe(ASSET_3D.tshirt_crew);
    const [blazer] = await db.select().from(s.styles).where(eq(s.styles.key, 'blazer'));
    expect(blazer.asset3d).toBeNull();
    const [straight] = await db.select().from(s.fits).where(eq(s.fits.key, 'straight'));
    expect(straight.asset3d).toBe('pants-straight');
    const [pref] = await db.select().from(s.stylePrefs).where(eq(s.stylePrefs.styleId, crew.id));
    expect(pref.formality).toBe(5);
  });

  it('US-37: getCatalog returns asset3d', async () => {
    const db = testDb();
    const c = await getCatalog(db, await getOwnerId(db));
    expect(c.styles.find((x) => x.key === 'jeans')!.asset3d).toBe('detail-jeans');
    expect(c.fits.find((x) => x.key === 'wide')!.asset3d).toBeNull();
  });
});
