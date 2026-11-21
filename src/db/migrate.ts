import 'dotenv/config';
import path from 'node:path';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import { makeDb } from './client';

export async function runMigrations(url: string) {
  const { db, client } = makeDb(url);
  try { await migrate(db, { migrationsFolder: path.resolve('drizzle') }); } finally { await client.end(); }
}

const entry = process.argv[1] ? path.resolve(process.argv[1]) : '';
if (entry === path.resolve('src/db/migrate.ts')) {
  runMigrations(process.env.DATABASE_URL!).then(() => console.log('migrations applied')).catch((e) => { console.error(e); process.exit(1); });
}
