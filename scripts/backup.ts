// npm run backup → backups/longdi-YYYYMMDD-HHmm.zip with a pg_dump of the DB, ./uploads and a manifest (US-33).
import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import AdmZip from 'adm-zip';
import postgres from 'postgres';
import { backupName, includeUpload, toPrune } from './lib/backup-lib';

async function main() {
  const dump = spawnSync('docker', ['compose', 'exec', '-T', 'db', 'pg_dump', '-U', 'wardrobe', '-Fc', 'wardrobe'], { maxBuffer: 1024 * 1024 * 1024, shell: process.platform === 'win32' });
  if (dump.status !== 0) { console.error('pg_dump ไม่สำเร็จ — Docker รันอยู่ไหม (docker compose up -d)?\n' + dump.stderr?.toString()); process.exit(1); }
  const sql = postgres(process.env.DATABASE_URL!, { max: 1 });
  const [{ items, outfits }] = await sql`select (select count(*)::int from items) as items, (select count(*)::int from outfits) as outfits`;
  await sql.end();

  const zip = new AdmZip();
  zip.addFile('db.dump', dump.stdout);
  zip.addFile('manifest.json', Buffer.from(JSON.stringify({ app: 'longdi', createdAt: new Date().toISOString(), items, outfits }, null, 2)));
  const uploads = path.resolve(process.env.UPLOAD_DIR ?? './uploads');
  let files = 0;
  const walk = (dir: string) => {
    if (!fs.existsSync(dir)) return;
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const abs = path.join(dir, e.name);
      const rel = path.relative(uploads, abs);
      if (!includeUpload(rel)) continue;
      if (e.isDirectory()) walk(abs);
      else { zip.addLocalFile(abs, path.join('uploads', path.dirname(rel))); files++; }
    }
  };
  walk(uploads);

  const outDir = path.resolve('backups');
  fs.mkdirSync(outDir, { recursive: true });
  const file = path.join(outDir, backupName(new Date()));
  zip.writeZip(file);
  for (const old of toPrune(fs.readdirSync(outDir))) fs.rmSync(path.join(outDir, old));
  console.log(`backup: ${path.relative(process.cwd(), file)} (items ${items}, outfits ${outfits}, photos ${files})`);
  console.log('แนะนำให้ก๊อปไฟล์นี้ไปเก็บที่อื่นด้วย (ไดรฟ์อื่น / cloud ส่วนตัว)');
}
main().catch((e) => { console.error(e); process.exit(1); });
