import { describe, expect, it } from 'vitest';
import { testDb } from '@/test/db-setup';
import { getOwnerId } from '../owner';
import { getCatalog } from './catalog';
import { createItem, softDeleteItem } from './items';
import { saveOutfit } from './outfits';
import { getStats } from './stats';

describe('stats', () => {
  it('US-29 AC1, US-29 AC2, US-29 AC3: shares by category and primary color, usage ranks, deleted items excluded', async () => {
    const db = testDb();
    const owner = await getOwnerId(db);
    expect((await getStats(db, owner)).items).toBe(0);
    const c = await getCatalog(db, owner);
    const st = (k: string) => c.styles.find((x) => x.key === k)!.id;
    const col = (n: string) => c.colors.find((x) => x.nameTh === n)!.id;
    const a = (await createItem(db, owner, { styleId: st('tshirt_crew'), colorId: col('ขาว'), tags: [] })).id;
    const b = (await createItem(db, owner, { styleId: st('polo_short'), colorId: col('ขาว'), tags: [] })).id;
    const gone = (await createItem(db, owner, { styleId: st('hoodie'), colorId: col('เทา'), tags: [] })).id;
    await saveOutfit(db, owner, { name: '1', tags: [], slots: { top: { kind: 'item', itemId: a } } });
    await saveOutfit(db, owner, { name: '2', tags: [], slots: { top: { kind: 'item', itemId: a } } });
    await softDeleteItem(db, owner, gone);
    const s = await getStats(db, owner);
    expect(s).toMatchObject({ items: 2, outfits: 2, unused: 1 });
    expect(s.byCategory.find((x) => x.key === 'top')!.value).toBe(2);
    expect(s.byCategory.find((x) => x.key === 'outer')!.value).toBe(0);
    expect(s.byColor).toEqual([expect.objectContaining({ label: 'ขาว', value: 2 })]);
    expect(s.mostUsed).toEqual([{ id: a, label: 'เสื้อยืดคอกลม · ขาว', value: 2 }]);
    expect(s.leastUsed[0]).toEqual({ id: b, label: 'โปโลแขนสั้น · ขาว', value: 0 });
  });
});
