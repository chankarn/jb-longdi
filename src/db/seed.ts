import 'dotenv/config';
import sharp from 'sharp';
import { sql } from 'drizzle-orm';
import { makeDb, type Db } from './client';
import { counts, seedCatalog } from './seed-lib';
import { getOwnerId } from '@/server/owner';
import { getCatalog } from '@/server/services/catalog';
import { createItem } from '@/server/services/items';
import { createColor } from '@/server/services/colors';
import { processUpload } from '@/server/images';
import type { ItemInput } from '@/lib/validation';

/** `npm run db:seed -- --demo`: sample wardrobe for screenshots/checkpoints (UXUI §7). Only runs on an empty wardrobe. */
async function seedDemo(db: Db) {
  const owner = await getOwnerId(db);
  const [{ n }] = (await db.execute(sql`select count(*)::int as n from items where owner_id = ${owner}`)) as unknown as { n: number }[];
  if (n > 0) { console.log(`demo: skipped (wardrobe already has ${n} item(s))`); return; }
  const c = await getCatalog(db, owner);
  const st = (k: string) => c.styles.find((x) => x.key === k)!.id;
  const col = (name: string) => c.colors.find((x) => x.nameTh === name)!.id;
  const fit = (k: string) => c.fits.find((x) => x.key === k)!.id;
  if (!c.colors.some((x) => x.hex === '#A8D5BA')) { await createColor(db, owner, { nameTh: 'เขียวมิ้นต์', nameEn: 'Mint', hex: '#A8D5BA', isNeutral: false }); c.colors.push(...(await getCatalog(db, owner)).colors.filter((x) => x.hex === '#A8D5BA')); }
  const photo = async (hex: string, w: number, h: number) =>
    processUpload(new File([await sharp({ create: { width: w, height: h, channels: 3, background: hex } }).jpeg().toBuffer()], 'demo.jpg', { type: 'image/jpeg' }));

  const list: [ItemInput, (() => ReturnType<typeof photo>)?][] = [
    [{ styleId: st('shirt_oxford'), colorId: col('ขาว'), name: 'เชิ้ตขาวตัวโปรด', tags: ['ใส่ทำงาน'] }, () => photo('#F5F5F2', 1200, 1500)],
    [{ styleId: st('tshirt_crew'), colorId: col('ขาว'), secondaryColorId: col('กรมท่า'), pattern: 'stripe', tags: ['หน้าร้อน'] }],
    [{ styleId: st('shirt_point'), colorId: col('แดง'), secondaryColorId: col('ดำ'), pattern: 'check', tags: ['เที่ยว'] }],
    [{ styleId: st('shirt_denim'), colorId: col('น้ำเงิน'), material: 'denim', tags: [] }],
    [{ styleId: st('polo_knit'), colorId: col('ครีม'), material: 'knit', tags: ['ใส่ทำงาน'] }],
    [{ styleId: st('blazer'), colorId: col('กรมท่า'), name: 'เบลเซอร์งานแต่ง', tags: ['ใส่ทำงาน'] }, () => photo('#1F2A44', 1500, 2000)],
    [{ styleId: st('jacket_leather'), colorId: col('ดำ'), material: 'leather', tags: ['เที่ยว'] }],
    [{ styleId: st('hoodie'), colorId: col('เทา'), material: 'fleece', tags: [] }],
    [{ styleId: st('bomber'), colorId: col('เขียวขี้ม้า'), material: 'nylon', tags: [] }],
    [{ styleId: st('cardigan'), colorId: col('ครีม'), material: 'knit', tags: [] }],
    [{ styleId: st('jeans'), fitId: fit('straight'), colorId: col('กรมท่า'), material: 'denim', tags: [] }],
    [{ styleId: st('chino'), fitId: fit('tapered'), colorId: col('กากี'), tags: ['ใส่ทำงาน'] }],
    [{ styleId: st('slacks_pleated'), fitId: fit('wide'), colorId: col('เทา'), tags: ['ใส่ทำงาน'] }],
    [{ styleId: st('cargo'), fitId: fit('baggy'), colorId: col('เขียวขี้ม้า'), tags: [] }],
    [{ styleId: st('shorts_chino'), colorId: col('เบจ'), tags: ['หน้าร้อน'] }],
    [{ styleId: st('jogger'), fitId: fit('tapered'), colorId: col('ดำ'), material: 'fleece', tags: ['ออกกำลัง'] }],
    [{ styleId: st('canvas_low'), colorId: col('ขาว'), material: 'canvas', tags: [] }],
    [{ styleId: st('running'), colorId: col('แดง'), material: 'mesh', tags: ['ออกกำลัง'] }],
    [{ styleId: st('loafer'), colorId: col('น้ำตาล'), material: 'leather', tags: ['ใส่ทำงาน'] }],
    [{ styleId: st('chelsea'), colorId: col('ดำ'), material: 'suede', tags: [] }],
    [{ styleId: st('slide'), colorId: col('ดำ'), tags: ['หน้าร้อน'] }],
    [{ styleId: st('tank'), colorId: c.colors.find((x) => x.hex === '#A8D5BA')!.id, tags: ['ออกกำลัง'] }],
  ];
  for (const [input, pic] of list) await createItem(db, owner, input, pic ? await pic() : null);
  console.log(`demo: added ${list.length} item(s)`);
}

async function main() {
  const { db, client } = makeDb(process.env.DATABASE_URL!);
  try {
    await seedCatalog(db);
    console.log('seeded', await counts(db));
    if (process.argv.includes('--demo')) await seedDemo(db);
  } finally { await client.end(); }
}
main().catch((e) => { console.error(e); process.exit(1); });
