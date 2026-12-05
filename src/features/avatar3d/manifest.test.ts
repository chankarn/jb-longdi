import { describe, expect, test } from 'vitest';
import fs from 'node:fs';
import { MANIFEST3D } from '@/test/fixtures3d';
import { parseManifest } from './manifest';

const withFile = (file: string) => ({ ...MANIFEST3D, shapes: { ...MANIFEST3D.shapes, x: { file, slot: 'top', kind: 'shape' } } });

describe('parseManifest', () => {
  test('US-35 AC4: parseManifest rejects "C:/x.glb", "/x.glb", "../x.glb"', () => {
    for (const f of ['C:/x.glb', '/x.glb', '../x.glb', 'garments/x.png']) expect(() => parseManifest(withFile(f)), f).toThrow();
    expect(() => parseManifest({ ...MANIFEST3D, body: { ...MANIFEST3D.body, file: 'C:\\body.glb' } })).toThrow();
  });

  test('US-35: accepts the fixture and the generated public/3d/manifest.json', () => {
    expect(parseManifest(MANIFEST3D).shapes['tee-crew'].file).toBe('garments/tee-crew.glb');
    const real = parseManifest(JSON.parse(fs.readFileSync('public/3d/manifest.json', 'utf8')));
    expect(real.version).toBe(1);
    expect(Object.keys(real.shapes)).toContain('boxers');
  });

  test('US-35: rejects another version', () => {
    expect(() => parseManifest({ ...MANIFEST3D, version: 2 })).toThrow();
  });
});
