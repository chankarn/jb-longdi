// Download the CC0 garment textures listed in art/materials/manifest.json (Phase 2, 3D).
// Writes art/materials/<key>/{color,normal,rough}.jpg. Skips files that already exist; `--force` re-downloads.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import AdmZip from 'adm-zip';

type Entry = { source: 'polyhaven' | 'ambientcg'; id: string };
const ROOT = path.resolve('art/materials');
const force = process.argv.includes('--force');
const only = process.argv.slice(2).filter((a) => !a.startsWith('--'));

async function get(url: string): Promise<Buffer> {
  const res = await fetch(url, { redirect: 'follow', headers: { 'User-Agent': 'longdi-asset-fetch' } });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return Buffer.from(await res.arrayBuffer());
}
const exists = (p: string) => fs.access(p).then(() => true, () => false);

async function polyhaven(id: string, res: string, dir: string) {
  const files = JSON.parse((await get(`https://api.polyhaven.com/files/${id}`)).toString());
  const maps: Record<string, string> = { Diffuse: 'color.jpg', nor_gl: 'normal.jpg', Rough: 'rough.jpg' };
  for (const [k, out] of Object.entries(maps)) {
    const f = files[k]?.[res]?.jpg;
    if (!f) throw new Error(`${id}: no ${k} ${res} jpg`);
    const buf = await get(f.url);
    if (crypto.createHash('md5').update(buf).digest('hex') !== f.md5) throw new Error(`${id}: md5 mismatch for ${k}`);
    await fs.writeFile(path.join(dir, out), buf);
  }
}

async function ambientcg(id: string, res: string, dir: string) {
  const zip = new AdmZip(await get(`https://ambientcg.com/get?file=${id}_${res.toUpperCase()}-JPG.zip`));
  const pick: [RegExp, string][] = [[/_Color\.jpg$/, 'color.jpg'], [/_NormalGL\.jpg$/, 'normal.jpg'], [/_Roughness\.jpg$/, 'rough.jpg']];
  for (const [re, out] of pick) {
    const e = zip.getEntries().find((x) => re.test(x.entryName) && !x.entryName.includes('/'));
    if (!e) throw new Error(`${id}: zip has no ${re}`);
    await fs.writeFile(path.join(dir, out), e.getData()); // fixed output name: no zip-slip
  }
}

async function main() {
  const manifest = JSON.parse(await fs.readFile(path.join(ROOT, 'manifest.json'), 'utf8')) as { resolution: string; materials: Record<string, Entry> };
  let failed = 0;
  for (const [key, m] of Object.entries(manifest.materials)) {
    if (only.length && !only.includes(key)) continue;
    const dir = path.join(ROOT, key);
    if (!force && (await exists(path.join(dir, 'rough.jpg')))) { console.log(`skip  ${key}`); continue; }
    await fs.mkdir(dir, { recursive: true });
    try {
      await (m.source === 'polyhaven' ? polyhaven : ambientcg)(m.id, manifest.resolution, dir);
      console.log(`ok    ${key} ← ${m.source}/${m.id}`);
    } catch (e) { failed++; console.error(`fail  ${key}: ${(e as Error).message}`); }
  }
  if (failed) process.exit(1);
}
main();
