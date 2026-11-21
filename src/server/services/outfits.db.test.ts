import { describe, expect, it } from 'vitest';
import { seedCatalog } from '@/db/seed-lib';
import { testDb } from '@/test/db-setup';
import { getOwnerId } from '../owner';
import { AppFailure } from '../result';
import { getCatalog } from './catalog';
import { createItem, listItems, purgeItem, restoreItem, softDeleteItem, updateItem } from './items';
import { deleteOutfit, getOutfit, listOutfits, saveOutfit, setStyleFormality } from './outfits';

const fail = async (p: Promise<unknown>) => { try { await p; } catch (e) { return e as AppFailure; } throw new Error('expected failure'); };
async function setup() {
  const db = testDb();
  const owner = await getOwnerId(db);
  const c = await getCatalog(db, owner);
  const st = (k: string) => c.styles.find((x) => x.key === k)!.id;
  const col = (n: string) => c.colors.find((x) => x.nameTh === n)!.id;
  const fit = (k: string) => c.fits.find((x) => x.key === k)!.id;
  const shirt = (await createItem(db, owner, { styleId: st('shirt_oxford'), colorId: col('ขาว'), tags: [] })).id;
  const jeans = (await createItem(db, owner, { styleId: st('jeans'), fitId: fit('straight'), colorId: col('กรมท่า'), tags: [] })).id;
  return { db, owner, st, col, fit, shirt, jeans };
}

describe('outfits', () => {
  it('US-19 AC1: saves a named outfit with tags and note', async () => {
    const { db, owner, shirt, jeans } = await setup();
    const { id } = await saveOutfit(db, owner, { name: 'ไปทำงาน', tags: ['ใส่ทำงาน'], note: 'วันจันทร์', slots: { top: { kind: 'item', itemId: shirt }, bottom: { kind: 'item', itemId: jeans } } });
    const o = (await getOutfit(db, owner, id))!;
    expect(o).toMatchObject({ name: 'ไปทำงาน', note: 'วันจันทร์', tags: ['ใส่ทำงาน'], missing: [] });
    expect(o.slots.top).toEqual({ kind: 'item', itemId: shirt });
  });
  it('US-19 AC1, US-19 AC2: name required (≤ 60) and at least one slot', async () => {
    const { db, owner, shirt } = await setup();
    expect((await fail(saveOutfit(db, owner, { name: ' ', tags: [], slots: { top: { kind: 'item', itemId: shirt } } }))).message).toBe('ใส่ชื่อลุค');
    expect((await fail(saveOutfit(db, owner, { name: 'ก'.repeat(61), tags: [], slots: { top: { kind: 'item', itemId: shirt } } }))).message).toBe('ชื่อยาวไม่เกิน 60 ตัวอักษร');
    expect((await fail(saveOutfit(db, owner, { name: 'ว่าง', tags: [], slots: {} }))).message).toBe('ใส่อย่างน้อย 1 ชิ้นก่อน');
  });
  it('US-19 AC3, US-18 AC2: trial pieces are stored as preview columns and never added to the wardrobe', async () => {
    const { db, owner, st, col } = await setup();
    const before = (await listItems(db, owner, { cat: [], style: [], color: [], tag: [], q: '' })).length;
    const { id } = await saveOutfit(db, owner, { name: 'ลอง', tags: [], slots: { outer: { kind: 'preview', styleId: st('bomber'), colorId: col('เขียวขี้ม้า'), pattern: 'plain', material: 'nylon' } } });
    expect((await getOutfit(db, owner, id))!.slots.outer).toMatchObject({ kind: 'preview', styleId: st('bomber'), material: 'nylon' });
    expect((await listItems(db, owner, { cat: [], style: [], color: [], tag: [], q: '' })).length).toBe(before);
  });
  it('US-19 AC4: save overwrites the opened outfit; "save as new" creates another', async () => {
    const { db, owner, shirt, jeans } = await setup();
    const { id } = await saveOutfit(db, owner, { name: 'เดิม', tags: [], slots: { top: { kind: 'item', itemId: shirt } } });
    await saveOutfit(db, owner, { id, name: 'แก้แล้ว', tags: [], slots: { bottom: { kind: 'item', itemId: jeans } } });
    const o = (await getOutfit(db, owner, id))!;
    expect(o.name).toBe('แก้แล้ว');
    expect(o.slots.top).toBeUndefined();
    const copy = await saveOutfit(db, owner, { id, asNew: true, name: 'สำเนา', tags: [], slots: { top: { kind: 'item', itemId: shirt } } });
    expect(copy.id).not.toBe(id);
    expect(await listOutfits(db, owner)).toHaveLength(2);
  });
  it('US-20 AC1: list is newest-edited first and filterable by tag', async () => {
    const { db, owner, shirt } = await setup();
    const a = await saveOutfit(db, owner, { name: 'A', tags: ['เที่ยว'], slots: { top: { kind: 'item', itemId: shirt } } });
    const b = await saveOutfit(db, owner, { name: 'B', tags: [], slots: { top: { kind: 'item', itemId: shirt } } });
    expect((await listOutfits(db, owner)).map((o) => o.id)).toEqual([b.id, a.id]);
    expect((await listOutfits(db, owner, { tag: 'เที่ยว' })).map((o) => o.name)).toEqual(['A']);
  });
  it('US-20 AC3: deleting an outfit leaves the wardrobe untouched', async () => {
    const { db, owner, shirt } = await setup();
    const { id } = await saveOutfit(db, owner, { name: 'ลบ', tags: [], slots: { top: { kind: 'item', itemId: shirt } } });
    await deleteOutfit(db, owner, id);
    expect(await getOutfit(db, owner, id)).toBeNull();
    expect((await listItems(db, owner, { cat: [], style: [], color: [], tag: [], q: '' })).some((i) => i.id === shirt)).toBe(true);
  });
  it('US-21 AC1, US-21 AC2, US-21 AC3: a deleted piece marks the outfit incomplete with its name; restore clears it', async () => {
    const { db, owner, shirt, jeans } = await setup();
    const { id } = await saveOutfit(db, owner, { name: 'ครบไหม', tags: [], slots: { top: { kind: 'item', itemId: shirt }, bottom: { kind: 'item', itemId: jeans } } });
    await softDeleteItem(db, owner, shirt);
    let o = (await getOutfit(db, owner, id))!;
    expect(o.missing).toEqual([{ slot: 'top', label: 'เชิ้ต Oxford/button-down · ขาว', itemId: shirt, canRestore: true }]);
    expect(o.slots.top).toBeUndefined();
    await restoreItem(db, owner, shirt);
    o = (await getOutfit(db, owner, id))!;
    expect(o.missing).toEqual([]);
  });
  it('US-21 AC1, US-11 AC3: after a purge the snapshot still names the piece; renames refresh the snapshot', async () => {
    const { db, owner, st, col, shirt } = await setup();
    const { id } = await saveOutfit(db, owner, { name: 'x', tags: [], slots: { top: { kind: 'item', itemId: shirt } } });
    await updateItem(db, owner, shirt, { styleId: st('shirt_oxford'), colorId: col('ขาว'), name: 'เชิ้ตขาวตัวโปรด', tags: [] });
    await softDeleteItem(db, owner, shirt);
    await purgeItem(db, owner, shirt);
    expect((await getOutfit(db, owner, id))!.missing).toEqual([{ slot: 'top', label: 'เชิ้ตขาวตัวโปรด', itemId: null, canRestore: false }]);
  });
});

describe('formality overrides', () => {
  it('US-27 AC1: override changes the effective formality; null resets', async () => {
    const { db, owner, st } = await setup();
    await setStyleFormality(db, owner, st('hoodie'), 3);
    expect((await getCatalog(db, owner)).styles.find((s) => s.key === 'hoodie')!.formality).toBe(3);
    await setStyleFormality(db, owner, st('hoodie'), null);
    expect((await getCatalog(db, owner)).styles.find((s) => s.key === 'hoodie')!.formality).toBe(1);
    expect((await fail(setStyleFormality(db, owner, st('hoodie'), 6))).code).toBe('VALIDATION');
  });
  it('US-27 AC2: re-running the seed keeps owner overrides', async () => {
    const { db, owner, st } = await setup();
    await setStyleFormality(db, owner, st('blazer'), 4);
    await seedCatalog(db);
    expect((await getCatalog(db, owner)).styles.find((s) => s.key === 'blazer')!.formality).toBe(4);
  });
});
