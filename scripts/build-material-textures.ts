// Web textures for 3D garments: art/materials/<key>/{color,normal,rough}.jpg → public/3d/materials/<key>/{tone,normal,rough}.webp
// tone = grayscale brightness centred at 0.9 (linear) so `material.color = DB color` stays close to the chosen color.
// Run after `npm run materials:fetch`.
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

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
}
main();
