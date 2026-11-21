// npm run restore -- backups/<file>.zip → replaces the DB and ./uploads with the backup (US-33).
import 'dotenv/config';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import AdmZip from 'adm-zip';
import postgres from 'postgres';

const portBusy = (port: number) => new Promise<boolean>((res) => {
  const s = net.connect({ port, host: '127.0.0.1' }, () => { s.destroy(); res(true); });
  s.on('error', () => res(false));
});

async function main() {
  const file = process.argv[2];
  if (!file || !fs.existsSync(file)) { console.error('ใช้: npm run restore -- backups/longdi-YYYYMMDD-HHmm.zip'); process.exit(1); }
  if (await portBusy(3500)) { console.error('ปิดแอป (npm run dev) ก่อน restore — พอร์ต 3500 ยังถูกใช้อยู่'); process.exit(1); }
  const zip = new AdmZip(file);
  const manifest = JSON.parse(zip.readAsText('manifest.json'));
  const dump = zip.getEntry('db.dump')?.getData();
  if (!dump) { console.error('ไฟล์ backup ไม่มี db.dump'); process.exit(1); }

  const r = spawnSync('docker', ['compose', 'exec', '-T', 'db', 'pg_restore', '-U', 'wardrobe', '-d', 'wardrobe', '--clean', '--if-exists', '--no-owner'], { input: dump, maxBuffer: 64 * 1024 * 1024, shell: process.platform === 'win32' });
  if (r.status !== 0) { console.error('pg_restore ไม่สำเร็จ\n' + r.stderr?.toString()); process.exit(1); }

  const uploads = path.resolve(process.env.UPLOAD_DIR ?? './uploads');
  fs.rmSync(path.join(uploads, 'items'), { recursive: true, force: true });
  for (const e of zip.getEntries()) {
    if (e.isDirectory || !e.entryName.startsWith('uploads/')) continue;
    const dest = path.resolve(uploads, e.entryName.slice('uploads/'.length));
    if (!dest.startsWith(uploads + path.sep)) continue; // zip-slip guard
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, e.getData());
  }

  const sql = postgres(process.env.DATABASE_URL!, { max: 1 });
  const [{ items, outfits }] = await sql`select (select count(*)::int from items) as items, (select count(*)::int from outfits) as outfits`;
  await sql.end();
  const ok = items === manifest.items && outfits === manifest.outfits;
  console.log(`restore: items ${items}/${manifest.items}, outfits ${outfits}/${manifest.outfits} — ${ok ? 'ครบ' : 'ไม่ตรงกับ manifest!'}`);
  process.exit(ok ? 0 : 1);
}
main().catch((e) => { console.error(e); process.exit(1); });
