// GET /uploads/{path} — serve stored images (openapi: getUpload). Path traversal → 404.
import fs from 'node:fs/promises';
import { safeJoin } from '@/server/images';

export const runtime = 'nodejs';

const err = (status: number, code: string, message: string) => Response.json({ code, message }, { status });

export async function GET(_req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  const { path: parts } = await ctx.params;
  const rel = parts.join('/');
  if (rel.includes('..') || !/\.webp$/.test(rel)) return err(404, 'NOT_FOUND', 'ไม่พบไฟล์');
  const abs = safeJoin(rel);
  if (!abs) return err(404, 'NOT_FOUND', 'ไม่พบไฟล์');
  try {
    const buf = await fs.readFile(abs);
    return new Response(new Uint8Array(buf), { headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'public, max-age=31536000, immutable' } });
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return err(404, 'NOT_FOUND', 'ไม่พบไฟล์');
    return err(500, 'INTERNAL', 'อ่านไฟล์ไม่ได้');
  }
}
