import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { eq, sql } from 'drizzle-orm';
import * as s from '@/db/schema';
import { counts, seedCatalog } from '@/db/seed-lib';
import { testDb } from '@/test/db-setup';
import { getOwnerId } from '../owner';
import { AppFailure } from '../result';
import { processUpload, uploadRoot } from '../images';
import { getCatalog } from './catalog';
import { createItem, getItem, listDeletedItems, listItems, purgeItem, restoreItem, softDeleteItem, updateItem } from './items';
import { createColor, deleteColor, getProfile, updateProfile } from './colors';

const ALL = { cat: [], style: [], color: [], tag: [], q: '' };
const ids = async () => {
  const db = testDb();
  const c = await getCatalog(db, await getOwnerId(db));
  const st = (k: string) => c.styles.find((x) => x.key === k)!.id;
  const col = (n: string) => c.colors.find((x) => x.nameTh === n)!.id;
  const fit = (k: string) => c.fits.find((x) => x.key === k)!.id;
  return { db, owner: await getOwnerId(db), st, col, fit, c };
};
const fail = async (p: Promise<unknown>) => { try { await p; } catch (e) { return e as AppFailure; } throw new Error('expected failure'); };
const jpegFile = async (name = 'a.jpg') => new File([await sharp({ create: { width: 2400, height: 1200, channels: 3, background: '#336699' } }).jpeg().toBuffer()], name, { type: 'image/jpeg' });

describe('seed', () => {
  it('US-02 AC1: 4 categories, 49 styles, 8 fits, 19 colors (7 neutral), 5 patterns, 11 materials, 1 owner', async () => {
    const db = testDb();
    expect(await counts(db)).toEqual({ categories: 4, styles: 49, fits: 8, patterns: 5, materials: 11, colors: 19, users: 1 });
    const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(s.colors).where(eq(s.colors.isNeutral, true));
    expect(n).toBe(7);
  });
  it('US-02 AC2: re-seeding is idempotent and keeps owner data', async () => {
    const { db, owner, st, col } = await ids();
    await createItem(db, owner, { styleId: st('tshirt_crew'), colorId: col('ขาว'), tags: [] });
    await seedCatalog(db);
    expect((await counts(db)).styles).toBe(49);
    expect(await listItems(db, owner, ALL)).toHaveLength(1);
  });
  it('US-02 AC3: shirts have 5 styles (flannel moved to the check pattern)', async () => {
    const { c } = await ids();
    expect(c.styles.filter((x) => x.groupTh === 'เชิ้ต')).toHaveLength(5);
    expect(c.patterns.map((p) => p.key)).toContain('check');
  });
  it('US-02 AC4: every style has formality 1–5 and an asset_2d', async () => {
    const { c } = await ids();
    for (const st of c.styles) { expect(st.formality).toBeGreaterThanOrEqual(1); expect(st.formality).toBeLessThanOrEqual(5); expect(st.asset2d).toMatch(/\.svg$/); }
  });
});

describe('profile', () => {
  it('US-03 AC1: seeded owner is 175 cm / 70 kg', async () => {
    const { db, owner } = await ids();
    expect(await getProfile(db, owner)).toEqual({ heightCm: 175, weightKg: 70 });
  });
  it('US-03 AC2, US-03 AC3: saves valid values, rejects out-of-range ones', async () => {
    const { db, owner } = await ids();
    await updateProfile(db, owner, { heightCm: 180, weightKg: 85 });
    expect(await getProfile(db, owner)).toEqual({ heightCm: 180, weightKg: 85 });
    expect((await fail(updateProfile(db, owner, { heightCm: 211, weightKg: 85 }))).fields?.heightCm).toBe('ส่วนสูงต้องอยู่ระหว่าง 140–210 ซม.');
  });
});

describe('items', () => {
  it('US-04 AC1: a new item appears first in the wardrobe', async () => {
    const { db, owner, st, col } = await ids();
    await createItem(db, owner, { styleId: st('jeans'), fitId: (await ids()).fit('straight'), colorId: col('กรมท่า'), tags: [] });
    const { id } = await createItem(db, owner, { styleId: st('tshirt_crew'), colorId: col('ขาว'), tags: ['ใส่ทำงาน'] });
    const list = await listItems(db, owner, ALL);
    expect(list[0].id).toBe(id);
    expect(list[0].label).toBe('เสื้อยืดคอกลม · ขาว');
    expect(list[0].tags).toEqual(['ใส่ทำงาน']);
  });
  it('US-04 AC3: long trousers without fit are rejected; shorts are fine without', async () => {
    const { db, owner, st, col } = await ids();
    expect((await fail(createItem(db, owner, { styleId: st('jeans'), colorId: col('กรมท่า'), tags: [] }))).fields?.fitId).toBe('เลือกทรงขา');
    await expect(createItem(db, owner, { styleId: st('shorts_chino'), colorId: col('เบจ'), tags: [] })).resolves.toHaveProperty('id');
  });
  it('US-04 AC6: secondary = primary is rejected', async () => {
    const { db, owner, st, col } = await ids();
    expect((await fail(createItem(db, owner, { styleId: st('tank'), colorId: col('ดำ'), secondaryColorId: col('ดำ'), tags: [] }))).fields?.secondaryColorId).toBeTruthy();
  });
  it('US-34 AC1: material outside the category is rejected', async () => {
    const { db, owner, st, col } = await ids();
    expect((await fail(createItem(db, owner, { styleId: st('tshirt_crew'), colorId: col('ขาว'), material: 'mesh', tags: [] }))).fields?.material).toBeTruthy();
  });
  it('US-05 AC1, US-05 AC4: photo becomes webp (≤1600 px) + thumb (≤400 px); replacing removes the old files', async () => {
    const { db, owner, st, col } = await ids();
    const { id } = await createItem(db, owner, { styleId: st('hoodie'), colorId: col('เทา'), tags: [] }, await processUpload(await jpegFile()));
    const it1 = (await getItem(db, owner, id))!;
    expect(it1.photoPath).toMatch(new RegExp(`^items/${id}/[0-9a-f]+\\.webp$`));
    const full = path.join(uploadRoot(), it1.photoPath!);
    const meta = await sharp(fs.readFileSync(full)).metadata();
    expect(meta.format).toBe('webp');
    expect(Math.max(meta.width!, meta.height!)).toBe(1600);
    expect(Math.max((await sharp(fs.readFileSync(path.join(uploadRoot(), it1.photoThumbPath!))).metadata()).width!, 0)).toBe(400);
    await updateItem(db, owner, id, { styleId: st('hoodie'), colorId: col('เทา'), tags: [] }, { photo: await processUpload(await jpegFile('b.jpg')) });
    expect(fs.existsSync(full)).toBe(false);
    await updateItem(db, owner, id, { styleId: st('hoodie'), colorId: col('เทา'), tags: [] }, { removePhoto: true });
    expect((await getItem(db, owner, id))!.photoPath).toBeNull();
  });
  it('US-05 AC2, US-05 AC3: non-image bytes are rejected; nothing is left in uploads/tmp', async () => {
    const e = await fail(processUpload(new File([Buffer.from('not an image at all')], 'x.jpg')));
    expect(e.message).toBe('รองรับ jpg, png, webp, heic, avif ไม่เกิน 10 MB');
    const fake = Buffer.concat([Buffer.from('\0\0\0\x18ftypheic', 'binary'), Buffer.alloc(64)]);
    expect((await fail(processUpload(new File([fake], 'x.heic')))).message).toBe('แปลงไฟล์ HEIC ไม่ได้ ลองส่งเป็น jpg');
    const tmp = path.join(uploadRoot(), 'tmp');
    expect(fs.existsSync(tmp) ? fs.readdirSync(tmp) : []).toEqual([]);
  });
  it('US-10 AC1: editing the primary color updates the item and updated_at', async () => {
    const { db, owner, st, col } = await ids();
    const { id } = await createItem(db, owner, { styleId: st('polo_short'), colorId: col('ขาว'), tags: [] });
    const before = (await getItem(db, owner, id))!;
    await new Promise((r) => setTimeout(r, 15));
    await updateItem(db, owner, id, { styleId: st('polo_short'), colorId: col('เขียว'), tags: [] });
    const after = (await getItem(db, owner, id))!;
    expect(after.color.nameTh).toBe('เขียว');
    expect(after.updatedAt > before.updatedAt).toBe(true);
  });
  it('US-11 AC1, US-11 AC2: soft delete hides the item; restore brings it back', async () => {
    const { db, owner, st, col } = await ids();
    const { id } = await createItem(db, owner, { styleId: st('blazer'), colorId: col('กรมท่า'), tags: [] });
    await softDeleteItem(db, owner, id);
    expect(await listItems(db, owner, ALL)).toHaveLength(0);
    expect((await listDeletedItems(db, owner)).map((i) => i.id)).toEqual([id]);
    await restoreItem(db, owner, id);
    expect(await listItems(db, owner, ALL)).toHaveLength(1);
  });
  it('US-11 AC3: purge deletes the row and its photo files', async () => {
    const { db, owner, st, col } = await ids();
    const { id } = await createItem(db, owner, { styleId: st('loafer'), colorId: col('น้ำตาล'), material: 'leather', tags: [] }, await processUpload(await jpegFile()));
    const p = path.join(uploadRoot(), (await getItem(db, owner, id))!.photoPath!);
    await softDeleteItem(db, owner, id);
    await purgeItem(db, owner, id);
    expect(await getItem(db, owner, id)).toBeNull();
    expect(fs.existsSync(p)).toBe(false);
  });
  it('US-08 AC1, US-08 AC4: DB-backed filter by category and color (primary or secondary)', async () => {
    const { db, owner, st, col, fit } = await ids();
    await createItem(db, owner, { styleId: st('tshirt_crew'), colorId: col('ขาว'), secondaryColorId: col('กรมท่า'), pattern: 'stripe', tags: [] });
    await createItem(db, owner, { styleId: st('chino'), fitId: fit('tapered'), colorId: col('กากี'), tags: [] });
    expect(await listItems(db, owner, { ...ALL, cat: ['bottom'] })).toHaveLength(1);
    expect(await listItems(db, owner, { ...ALL, color: [col('กรมท่า')] })).toHaveLength(1);
    expect(await listItems(db, owner, { ...ALL, q: 'ชิโน่' })).toHaveLength(1);
  });
});

describe('colors', () => {
  it('US-06 AC1: a custom color joins the owner palette', async () => {
    const { db, owner } = await ids();
    const { id } = await createColor(db, owner, { nameTh: 'เขียวมิ้นต์', hex: '#a8d5ba' });
    const c = (await getCatalog(db, owner)).colors.find((x) => x.id === id)!;
    expect(c).toMatchObject({ hex: '#A8D5BA', isCustom: true, isNeutral: false });
  });
  it('US-06 AC2: an existing hex is a conflict naming the existing color', async () => {
    const { db, owner } = await ids();
    expect((await fail(createColor(db, owner, { nameTh: 'ขาวอีกที', hex: '#F5F5F2' }))).message).toBe('มีสีนี้แล้ว: ขาว');
  });
  it('US-06 AC3: seed colors and colors in use cannot be deleted', async () => {
    const { db, owner, st, col } = await ids();
    expect((await fail(deleteColor(db, owner, col('ขาว')))).code).toBe('IN_USE');
    const { id } = await createColor(db, owner, { nameTh: 'มิ้นต์', hex: '#A8D5BA' });
    await createItem(db, owner, { styleId: st('tank'), colorId: id, tags: [] });
    expect((await fail(deleteColor(db, owner, id))).message).toBe('สีนี้ยังใช้อยู่ 1 ชิ้น');
  });
});
