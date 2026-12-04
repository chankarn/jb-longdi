// Checks the generated 3D files in public/3d (US-35, NFR sizes). Reads the glb JSON chunk with node:fs, no three/WebGL.
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, test } from 'vitest';
import { ASSET_3D } from '@/db/seed-data';

const DIR = path.resolve('public/3d');
const MORPHS = ['height_up', 'height_down', 'weight_up', 'weight_down'];
const MACHINE_PATH = /[A-Za-z]:\\|\/Users\/|\\Users\\/;

interface Gltf {
  meshes?: { extras?: { targetNames?: string[] }; primitives: { attributes: Record<string, number>; targets?: Record<string, number>[] }[] }[];
  accessors: { count: number }[];
}
function readGlbJson(file: string): { json: Gltf; text: string } {
  const buf = fs.readFileSync(file);
  if (buf.readUInt32LE(0) !== 0x46546c67) throw new Error(`${file}: not a glb`);
  const len = buf.readUInt32LE(12);
  const text = buf.subarray(20, 20 + len).toString('utf8');
  return { json: JSON.parse(text) as Gltf, text };
}
const manifestPath = path.join(DIR, 'manifest.json');
const readManifest = () => JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as {
  body: { file: string; bytes: number };
  shapes: Record<string, { file?: string; kind: string; bytes?: number }>;
};
const shapeFiles = () => {
  const m = readManifest();
  return Object.entries(m.shapes).filter(([, s]) => s.kind === 'shape').map(([k, s]) => [k, s.file!, s.bytes!] as const);
};

describe('generated 3D assets', () => {
  test('US-35 AC1: manifest lists body + every file under public/3d/{garments,shoes}', () => {
    const m = readManifest();
    const listed = new Set([m.body.file, ...Object.values(m.shapes).flatMap((s) => (s.file ? [s.file] : []))]);
    const onDisk = ['garments', 'shoes'].flatMap((d) => (fs.existsSync(path.join(DIR, d)) ? fs.readdirSync(path.join(DIR, d)).filter((f) => f.endsWith('.glb')).map((f) => `${d}/${f}`) : []));
    for (const f of onDisk) expect(listed, f).toContain(f);
    for (const f of listed) expect(fs.existsSync(path.join(DIR, f)), f).toBe(true);
  });

  test('US-35 AC1: every manifest shape is still defined in SHAPES', () => {
    const cuts = fs.readFileSync(path.resolve('scripts/blender/lib/cuts.py'), 'utf8');
    const defined = new Set([...cuts.matchAll(/^\s+"([a-z0-9-]+)": dict\(/gm)].map((m) => m[1]));
    for (const k of Object.keys(readManifest().shapes)) expect(defined, k).toContain(k);
  });

  test('US-35 AC2: every shape has the 4 morphs with as many vertices as the base mesh', () => {
    for (const file of [readManifest().body.file, ...shapeFiles().map(([, f]) => f)]) {
      const { json } = readGlbJson(path.join(DIR, file));
      for (const mesh of json.meshes ?? []) {
        expect([...(mesh.extras?.targetNames ?? [])].sort(), file).toEqual([...MORPHS].sort());
        for (const p of mesh.primitives) {
          expect(p.targets?.length, file).toBe(4);
          for (const t of p.targets!) expect(json.accessors[t.POSITION].count, file).toBe(json.accessors[p.attributes.POSITION].count);
        }
      }
    }
  });

  test('US-35 AC4: no machine paths in manifest or glb JSON', () => {
    expect(fs.readFileSync(manifestPath, 'utf8')).not.toMatch(MACHINE_PATH);
    for (const file of [readManifest().body.file, ...shapeFiles().map(([, f]) => f)]) {
      expect(readGlbJson(path.join(DIR, file)).text, file).not.toMatch(MACHINE_PATH);
    }
  });

  test('US-37 AC4: every detail has maps for every leg-fit shape and the files exist', () => {
    const m = readManifest() as unknown as { shapes: Record<string, { kind: string; maps?: Record<string, { tone: string; normal: string }> }> };
    const pants = ['skinny', 'slim', 'straight', 'tapered'].map((fit) => ASSET_3D[fit]);
    const details = Object.entries(m.shapes).filter(([, s]) => s.kind === 'detail');
    expect(details.map(([k]) => k).sort()).toEqual(['detail-cargo', 'detail-chino', 'detail-jeans', 'detail-slacks']);
    for (const [k, s] of details) {
      for (const p of pants) {
        const map = s.maps?.[p];
        expect(map, `${k} → ${p}`).toBeDefined();
        for (const f of [map!.tone, map!.normal]) expect(fs.existsSync(path.join(DIR, f)), f).toBe(true);
      }
    }
  });

  test('US-46 AC4, US-47: every top and pants shape has TEXCOORD_1 (detail UV)', () => {
    const m = readManifest() as unknown as { shapes: Record<string, { slot: string }> };
    for (const [k, f] of shapeFiles().filter(([k]) => ['top', 'bottom'].includes(m.shapes[k].slot))) {
      const { json } = readGlbJson(path.join(DIR, f));
      for (const mesh of json.meshes ?? []) for (const p of mesh.primitives) expect(p.attributes.TEXCOORD_1, k).toBeDefined();
    }
  });

  test('US-37 AC4: every ASSET_3D value exists in manifest', () => {
    const m = readManifest();
    for (const [k, v] of Object.entries(ASSET_3D)) expect(m.shapes[v], `${k} → ${v}`).toBeDefined();
  });

  test('US-46 AC1: chunk 4 styles all have ASSET_3D', () => {
    const chunk4 = ['tshirt_crew', 'tshirt_vneck', 'tshirt_scoop', 'tshirt_longsleeve', 'tank', 'jeans', 'chino', 'canvas_low', 'court', 'derby', 'skinny', 'slim', 'straight', 'tapered'];
    for (const k of chunk4) expect(ASSET_3D[k], k).toBeTruthy();
  });

  test('US-47 AC1, US-48 AC1/AC2, US-49 AC1: chunk 5 styles all have ASSET_3D', () => {
    const chunk5 = ['tshirt_henley', 'turtleneck', 'mockneck', 'polo_short', 'polo_long', 'polo_knit', 'slacks_pleated', 'cargo', 'jogger', 'sweatpants',
      'shorts_chino', 'shorts_cargo', 'shorts_sport', 'canvas_high', 'slipon', 'running', 'loafer', 'oxford_shoe'];
    for (const k of chunk5) expect(ASSET_3D[k], k).toBeTruthy();
  });

  test('Review 4: polo_short and polo_knit share the polo-short shape', () => {
    expect(ASSET_3D.polo_short).toBe('polo-short');
    expect(ASSET_3D.polo_knit).toBe('polo-short');
  });

  test('US-36 AC3: CHECK_3D.md reports PASS and covers every shape in the manifest', () => {
    const report = fs.readFileSync(path.resolve('docs/phase2/CHECK_3D.md'), 'utf8');
    expect(report).toMatch(/## Result\s+PASS/);
    for (const k of shapeFiles().map(([key]) => key)) expect(report, k).toContain(k);
  });

  test('NFR: file sizes', () => {
    const m = readManifest();
    const bodySize = fs.statSync(path.join(DIR, m.body.file)).size;
    expect(bodySize).toBeLessThanOrEqual(1_500_000);
    expect(m.body.bytes).toBe(bodySize);
    for (const [k, f, bytes] of shapeFiles()) {
      const size = fs.statSync(path.join(DIR, f)).size;
      expect(size, k).toBeLessThanOrEqual(250_000);
      expect(bytes, k).toBe(size);
    }
  });
});
