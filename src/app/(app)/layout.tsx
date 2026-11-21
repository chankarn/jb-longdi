import { sql } from 'drizzle-orm';
import { db } from '@/db';
import { AppFrame } from '../AppFrame';
import { DbDown } from '../DbDown';

export const dynamic = 'force-dynamic';

async function dbUp() {
  try { await db.execute(sql`select 1`); return true; } catch { return false; }
}

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  if (!(await dbUp())) return <DbDown />;
  return <AppFrame>{children}</AppFrame>;
}
