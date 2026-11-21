// DB test setup: ensure wardrobe_test exists, migrate + seed once per file, truncate owner data after each test.
import 'dotenv/config';
import postgres from 'postgres';
import { afterAll, afterEach, beforeAll } from 'vitest';
import { sql } from 'drizzle-orm';
import { makeDb, type Db } from '@/db/client';
import { runMigrations } from '@/db/migrate';
import { seedCatalog } from '@/db/seed-lib';

const url = process.env.DATABASE_URL_TEST ?? 'postgres://wardrobe:wardrobe@localhost:5432/wardrobe_test';
const g = globalThis as unknown as { testDb: Db; testEnd: () => Promise<void> };

async function ensureDb() {
  const u = new URL(url);
  const name = u.pathname.slice(1);
  u.pathname = '/postgres';
  const admin = postgres(u.toString(), { max: 1, onnotice: () => {} });
  try {
    const rows = await admin`select 1 from pg_database where datname = ${name}`;
    if (!rows.length) await admin.unsafe(`create database "${name}"`);
  } finally { await admin.end(); }
}

beforeAll(async () => {
  process.env.UPLOAD_DIR = process.env.UPLOAD_DIR_TEST ?? './uploads-test';
  await ensureDb();
  await runMigrations(url);
  const { db, client } = makeDb(url);
  await seedCatalog(db);
  g.testDb = db;
  g.testEnd = () => client.end();
});

afterEach(async () => {
  await g.testDb.execute(sql`truncate outfit_tags, outfit_items, outfits, item_tags, items, tags, style_prefs restart identity cascade`);
  await g.testDb.execute(sql`delete from colors where owner_id is not null`);
  await g.testDb.execute(sql`update users set height_cm = 175, weight_kg = 70`);
});

afterAll(async () => { await g.testEnd?.(); });

export const testDb = () => g.testDb;
