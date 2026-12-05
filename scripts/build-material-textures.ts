// Web textures for 3D garments: art/materials/<key>/{color,normal,rough}.jpg → public/3d/materials/<key>/{tone,normal,rough}.webp
// tone = grayscale brightness centred at 0.9 (linear) so `material.color = DB color` stays close to the chosen color.
// Run after `npm run materials:fetch`.
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp, { type Sharp } from 'sharp';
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

/** Areas of a MakeHuman shoe texture (by source asset, px of the 1024² diffuse) painted over before the tone map:
 *  brand-like marks (Global Constraints: no logos) and, for the slip-on, laces and eyelets. Rectangles [x, y, w, h]. */
const SHOE_MASKS: Record<string, [number, number, number, number][]> = {
  // stripes on both sides, sole logo, tongue badge
  shoes05: [[218, 538, 165, 200], [598, 553, 210, 170], [262, 147, 72, 77], [458, 516, 80, 42]],
  // swoosh-like mark at the toe, tongue label
  shoes06: [[470, 812, 58, 40], [450, 390, 132, 87]],
};
/** Extra masks per shoe shape (on top of its source's). */
const SHAPE_MASKS: Record<string, [number, number, number, number][]> = {
  'shoe-slipon': [[383, 493, 225, 275], [300, 488, 60, 50], [640, 488, 60, 50]], // laces + top eyelets → plain upper
};

/** Fills each masked rectangle with the median colour of a 12 px ring around it (a blur of the surroundings pulled in
 *  dark perforations and left grey patches), then softens the patch edges. */
async function paintOver(img: Sharp, rects: [number, number, number, number][]) {
  if (!rects.length) return img;
  const { data, info } = await img.clone().removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h, channels: ch } = info;
  const out = Buffer.from(data);
  const inRect = (i: number, j: number, [x, y, rw, rh]: [number, number, number, number], m = 0) => i >= x - m && i < x + rw + m && j >= y - m && j < y + rh + m;
  for (const r of rects) {
    const ring: number[][] = Array.from({ length: ch }, () => []);
    for (let j = Math.max(0, r[1] - 12); j < Math.min(h, r[1] + r[3] + 12); j++)
      for (let i = Math.max(0, r[0] - 12); i < Math.min(w, r[0] + r[2] + 12); i++)
        if (!rects.some((q) => inRect(i, j, q))) for (let c = 0; c < ch; c++) ring[c].push(data[(j * w + i) * ch + c]);
    const med = ring.map((v) => v.sort((a, b) => a - b)[v.length >> 1] ?? 128);
    for (let j = r[1]; j < r[1] + r[3]; j++) for (let i = r[0]; i < r[0] + r[2]; i++) for (let c = 0; c < ch; c++) out[(j * w + i) * ch + c] = med[c];
  }
  const soft = await sharp(out, { raw: { width: w, height: h, channels: ch } }).blur(3).raw().toBuffer();
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++)
    if (rects.some((q) => inRect(i, j, q, 4) && !inRect(i, j, q, -4))) for (let c = 0; c < ch; c++) out[(j * w + i) * ch + c] = soft[(j * w + i) * ch + c];
  return sharp(out, { raw: { width: w, height: h, channels: ch } });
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
    const src = rel.diffuse.split('/')[1]; // clothes/<src>/<src>_diffuse.png
    const rects = [...(SHOE_MASKS[src] ?? []), ...(SHAPE_MASKS[key] ?? [])];
    const painted = await paintOver(sharp(s.diffuse).resize(1024, 1024), rects);
    const gray = sharp(await painted.png().toBuffer()).grayscale();
    const { channels } = await gray.clone().stats();
    await gray.linear(0.8, 230 - channels[0].mean * 0.8).webp({ quality: 85 }).toFile(path.join(out, 'tone.webp'));
    if (s.normal) await sharp(s.normal).resize(1024, 1024).webp({ quality: 90 }).toFile(path.join(out, 'normal.webp'));
    console.log(`ok    shoe ${key}${s.normal ? '' : ' (no normal map)'}`);
  }
}
main();
