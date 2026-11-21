// QA round 1 regressions (docs/QA_REPORT.md "Bugs").
import { describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import * as s from '@/db/schema';
import { testDb } from '@/test/db-setup';
import { getOwnerId } from '../owner';
import { AppFailure } from '../result';
import { getCatalog } from './catalog';
import { createColor, deleteColor } from './colors';
import { createItem, deleteTag, getItem, listTags } from './items';
import { getOutfit, saveOutfit } from './outfits';

const fail = async (p: Promise<unknown>) => { try { await p; } catch (e) { return e as AppFailure; } throw new Error('expected failure'); };

describe('QA regressions', () => {
  it('US-06 AC3: a custom color used only by a trial piece in an outfit cannot be deleted (was a DB error)', async () => {
    const db = testDb();
    const owner = await getOwnerId(db);
    const c = await getCatalog(db, owner);
    const { id: mint } = await createColor(db, owner, { nameTh: 'มิ้นต์', hex: '#A8D5BA' });
    await saveOutfit(db, owner, { name: 'ลอง', tags: [], slots: { top: { kind: 'preview', styleId: c.styles.find((x) => x.key === 'tank')!.id, colorId: mint, pattern: 'plain', material: 'fabric' } } });
    const e = await fail(deleteColor(db, owner, mint));
    expect(e).toMatchObject({ code: 'IN_USE', message: 'สีนี้ยังใช้อยู่ในชิ้นทดลองของ 1 ลุค' });
  });
  it('US-04 AC5 (PRD §6 delete tag): removes the tag from items and outfits, keeps both', async () => {
    const db = testDb();
    const owner = await getOwnerId(db);
    const c = await getCatalog(db, owner);
    const { id: item } = await createItem(db, owner, { styleId: c.styles.find((x) => x.key === 'tank')!.id, colorId: c.colors[0].id, tags: ['หน้าร้อน', 'เที่ยว'] });
    const { id: outfit } = await saveOutfit(db, owner, { name: 'x', tags: ['หน้าร้อน'], slots: { top: { kind: 'item', itemId: item } } });
    const [tag] = await db.select().from(s.tags).where(eq(s.tags.name, 'หน้าร้อน'));
    await deleteTag(db, owner, tag.id);
    expect((await getItem(db, owner, item))!.tags).toEqual(['เที่ยว']);
    expect((await getOutfit(db, owner, outfit))!.tags).toEqual([]);
    expect((await listTags(db, owner)).map((t) => t.name)).toEqual(['เที่ยว']);
    expect((await fail(deleteTag(db, owner, tag.id))).code).toBe('NOT_FOUND');
  });
});
