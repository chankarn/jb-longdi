// GET /api/health (openapi: getHealth, US-01)
import { sql } from 'drizzle-orm';
import { db } from '@/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await db.execute(sql`select 1`);
    return Response.json({ ok: true, db: 'up' });
  } catch {
    return Response.json({ code: 'DB_DOWN', message: 'เชื่อมต่อฐานข้อมูลไม่ได้' }, { status: 503 });
  }
}
