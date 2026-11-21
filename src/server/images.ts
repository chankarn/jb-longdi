// Image pipeline (US-05, SA_BLUEPRINT §5): HEIC → JPEG (heic-convert) → sharp → webp 1600 px + thumb 400 px.
// Files are written to uploads/tmp first and only moved into uploads/items/<id>/ after the DB write succeeds.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import sharp from 'sharp';
import { AppFailure } from './result';
import { MAX_UPLOAD_BYTES, UPLOAD_MSG } from '@/lib/validation';

// Windows keeps files open while they sit in sharp's input cache → later unlink fails with EBUSY.
sharp.cache(false);

export const uploadRoot = () => path.resolve(process.env.UPLOAD_DIR ?? './uploads');

type Kind = 'jpeg' | 'png' | 'webp' | 'heic' | 'avif';

/** Detect the real type from magic bytes (never trust the extension). */
export function sniff(buf: Buffer): Kind | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpeg';
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return 'webp';
  if (buf.toString('ascii', 4, 8) === 'ftyp' && /^(avif|avis)$/.test(buf.toString('ascii', 8, 12))) return 'avif'; // sharp decodes AVIF natively
  if (buf.toString('ascii', 4, 8) === 'ftyp' && /^(heic|heix|hevc|hevx|mif1|msf1|heim|heis)$/.test(buf.toString('ascii', 8, 12))) return 'heic';
  return null;
}

export interface PendingImage { tmpFull: string; tmpThumb: string }

async function heicToJpeg(buf: Buffer): Promise<Buffer> {
  // heic-convert ships no types; it is a pure JS/wasm decoder (sharp's prebuilt libvips has no HEVC)
  const convert = (await import('heic-convert')).default;
  return Buffer.from(await convert({ buffer: buf, format: 'JPEG', quality: 0.92 }));
}

/** Decode, strip metadata (incl. GPS), resize and write to uploads/tmp. Throws AppFailure with a Thai message. */
export async function processUpload(file: File): Promise<PendingImage> {
  if (file.size === 0 || file.size > MAX_UPLOAD_BYTES) throw new AppFailure('IMAGE_TOO_LARGE', UPLOAD_MSG, { photo: UPLOAD_MSG });
  let buf: Buffer = Buffer.from(await file.arrayBuffer());
  const kind = sniff(buf);
  if (!kind) throw new AppFailure('VALIDATION', UPLOAD_MSG, { photo: UPLOAD_MSG });
  if (kind === 'heic') {
    try { buf = await heicToJpeg(buf); } catch {
      throw new AppFailure('IMAGE_DECODE', 'แปลงไฟล์ HEIC ไม่ได้ ลองส่งเป็น jpg', { photo: 'แปลงไฟล์ HEIC ไม่ได้ ลองส่งเป็น jpg' });
    }
  }
  const tmpDir = path.join(uploadRoot(), 'tmp');
  await fs.mkdir(tmpDir, { recursive: true });
  const id = crypto.randomBytes(8).toString('hex');
  const tmpFull = path.join(tmpDir, `${id}.webp`);
  const tmpThumb = path.join(tmpDir, `${id}.thumb.webp`);
  try {
    const base = sharp(buf, { failOn: 'error' }).rotate(); // apply EXIF orientation, then metadata is dropped
    await base.clone().resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true }).webp({ quality: 82 }).toFile(tmpFull);
    await base.clone().resize({ width: 400, height: 400, fit: 'inside', withoutEnlargement: true }).webp({ quality: 78 }).toFile(tmpThumb);
  } catch {
    await discardUpload({ tmpFull, tmpThumb });
    throw new AppFailure('IMAGE_DECODE', 'อ่านไฟล์รูปไม่ได้ ลองไฟล์อื่น', { photo: 'อ่านไฟล์รูปไม่ได้ ลองไฟล์อื่น' });
  }
  return { tmpFull, tmpThumb };
}

/** Move a pending image into uploads/items/<itemId>/ and return the relative paths stored in the DB. */
export async function commitUpload(itemId: number, p: PendingImage): Promise<{ photoPath: string; photoThumbPath: string }> {
  const dir = path.join(uploadRoot(), 'items', String(itemId));
  await fs.mkdir(dir, { recursive: true });
  const name = path.basename(p.tmpFull, '.webp');
  await fs.rename(p.tmpFull, path.join(dir, `${name}.webp`));
  await fs.rename(p.tmpThumb, path.join(dir, `${name}.thumb.webp`));
  return { photoPath: `items/${itemId}/${name}.webp`, photoThumbPath: `items/${itemId}/${name}.thumb.webp` };
}

export async function discardUpload(p: PendingImage) {
  await Promise.all([fs.rm(p.tmpFull, { force: true }), fs.rm(p.tmpThumb, { force: true })]);
}

export async function removeStored(...rels: (string | null | undefined)[]) {
  await Promise.all(rels.filter(Boolean).map((r) => fs.rm(safeJoin(r!) ?? '', { force: true })));
}

/** Resolve a relative upload path; null when it escapes UPLOAD_DIR (path traversal guard). */
export function safeJoin(rel: string): string | null {
  const root = uploadRoot();
  const abs = path.resolve(root, rel);
  return abs.startsWith(root + path.sep) ? abs : null;
}

/** Remove tmp files older than 1 hour (called lazily before each upload). */
export async function sweepTmp(now = Date.now()) {
  const dir = path.join(uploadRoot(), 'tmp');
  const names = await fs.readdir(dir).catch(() => [] as string[]);
  await Promise.all(names.map(async (n) => {
    const f = path.join(dir, n);
    const st = await fs.stat(f).catch(() => null);
    if (st && now - st.mtimeMs > 3600_000) await fs.rm(f, { force: true });
  }));
}
