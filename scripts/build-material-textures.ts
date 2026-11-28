// Web textures for 3D garments: art/materials/<key>/{color,normal,rough}.jpg → public/3d/materials/<key>/{tone,normal,rough}.webp
// tone = grayscale brightness centred at 0.9 (linear) so `material.color = DB color` stays close to the chosen color.
// Run after `npm run materials:fetch`.
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { buildDetails } from './detail-textures';

const SRC = path.resolve('art/materials');
const OUT = path.resolve('public/3d/materials');
const SIZE = Number(process.env.TEX_SIZE ?? 512);
const CONTRAST = 0.6; // keep the weave visible without muddying the DB color

async function main() {
  const manifest = JSON.parse(await fs.readFile(path.join(SRC, 'manifest.json'), 'utf8')) as { materials: Record<string, unknown> };
  for (const key of Object.keys(manifest.materials)) {
    const dir = path.join(SRC, key);
    try { await fs.access(path.join(dir, 'rough.jpg')); } catch { console.log(`skip  ${key} (not fetched)`); continue; }
    const out = path.join(OUT, key);
    await fs.mkdir(out, { recursive: true });
    const gray = sharp(path.join(dir, 'color.jpg')).resize(SIZE, SIZE).grayscale();
    const { channels } = await gray.clone().stats();
    const mean = channels[0].mean;
    await gray.linear(CONTRAST, 230 - mean * CONTRAST).webp({ quality: 82 }).toFile(path.join(out, 'tone.webp'));
    await sharp(path.join(dir, 'normal.jpg')).resize(SIZE, SIZE).webp({ quality: 90 }).toFile(path.join(out, 'normal.webp'));
    await sharp(path.join(dir, 'rough.jpg')).resize(SIZE, SIZE).grayscale().webp({ quality: 82 }).toFile(path.join(out, 'rough.webp'));
    console.log(`ok    ${key}`);
  }
  await shoes();
  await buildDetails();
}

/** Shoe uppers: the MakeHuman shoe texture → grayscale tone (same centring as fabrics) + normal map, 1024 px,
 *  written to public/3d/shoes/<key>/. Paths come from `shoeTextures` in public/3d/manifest.json (scripts/blender/build.py). */
async function shoes() {
  const metaPath = path.resolve('public/3d/manifest.json');
  let meta: { shoeTextures?: Record<string, { diffuse: string; normal: string | null }> };
  try { meta = JSON.parse(await fs.readFile(metaPath, 'utf8')); } catch { console.log('skip  shoes (no manifest.json)'); return; }
  // texture paths in the meta are relative to MPFB's user data folder (override with MPFB_DATA)
  const mpfb = process.env.MPFB_DATA
    ?? path.join(process.env.APPDATA ?? '', 'Blender Foundation', 'Blender', '5.2', 'extensions', '.user', 'blender_org', 'mpfb', 'data');
  for (const [key, rel] of Object.entries(meta.shoeTextures ?? {})) {
    const s = { diffuse: path.join(mpfb, rel.diffuse), normal: rel.normal ? path.join(mpfb, rel.normal) : null };
    try { await fs.access(s.diffuse); } catch { console.log(`skip  shoe ${key} (texture not found under ${mpfb}; set MPFB_DATA)`); continue; }
    const out = path.resolve('public/3d/shoes', key);
    await fs.mkdir(out, { recursive: true });
    const gray = sharp(s.diffuse).resize(1024, 1024).grayscale();
    const { channels } = await gray.clone().stats();
    await gray.linear(0.8, 230 - channels[0].mean * 0.8).webp({ quality: 85 }).toFile(path.join(out, 'tone.webp'));
    if (s.normal) await sharp(s.normal).resize(1024, 1024).webp({ quality: 90 }).toFile(path.join(out, 'normal.webp'));
    console.log(`ok    shoe ${key}${s.normal ? '' : ' (no normal map)'}`);
  }
}
main();
