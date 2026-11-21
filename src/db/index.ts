import 'server-only';
import { makeDb, type Db } from './client';

const g = globalThis as unknown as { __longdiDb?: Db };

/** Single pooled connection per process (survives dev hot reload). */
export const db: Db = g.__longdiDb ?? (g.__longdiDb = makeDb(process.env.DATABASE_URL ?? 'postgres://wardrobe:wardrobe@localhost:5432/wardrobe').db);
export type { Db };
