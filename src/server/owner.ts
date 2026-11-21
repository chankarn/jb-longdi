import { asc } from 'drizzle-orm';
import type { Db } from '@/db/client';
import { users } from '@/db/schema';

const cache = new WeakMap<object, number>();

/**
 * The current owner. Phase 1: the single seeded owner (first row of `users`).
 * Phase 3 replaces this with the signed-in user — the only place that changes (ADR-3).
 */
export async function getOwnerId(db: Db): Promise<number> {
  const hit = cache.get(db);
  if (hit) return hit;
  const [u] = await db.select({ id: users.id }).from(users).orderBy(asc(users.id)).limit(1);
  if (!u) throw new Error('No owner: run `npm run db:seed`');
  cache.set(db, u.id);
  return u.id;
}
