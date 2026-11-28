import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { bodyScale, figureBox, regionTransforms, VIEW } from './bodyScale';
import { BODY, FALLBACK, resolveLayers } from './layers';
import type { Piece } from '@/features/match/types';

const P = (slot: Piece['slot'], styleKey: string, extra: Partial<Piece> = {}): Piece =>
  ({ slot, styleKey, isShorts: false, formality: 2, label: styleKey, primary: { hex: '#FFFFFF', isNeutral: true }, pattern: 'plain', material: 'fabric', trial: false, ...extra });

describe('US-15 body scale', () => {
  it('US-15 AC1, US-15 AC2: 175 cm / 70 kg → every factor 1.00', () => {
    expect(Object.values(bodyScale(175, 70)).every((v) => v === 1)).toBe(true);
    expect(regionTransforms(bodyScale(175, 70)).torso).toBe('');
  });
  it('US-15 AC3: height changes lengths only; weight changes widths only', () => {
    const tall = bodyScale(190, 70), heavy = bodyScale(175, 95);
    expect([tall.chest, tall.waist, tall.hips, tall.shoulders]).toEqual([1, 1, 1, 1]);
    expect(tall.legs).toBeGreaterThan(1);
    expect([heavy.torso, heavy.legs, heavy.arms]).toEqual([1, 1, 1]);
    expect(heavy.chest).toBeGreaterThan(1); expect(heavy.waist).toBeGreaterThan(heavy.chest); expect(heavy.hips).toBeGreaterThan(1);
  });
  it('US-15 AC4: garments share the region transform of the body part they cover', () => {
    const t = regionTransforms(bodyScale(175, 100));
    expect(t.torso).toMatch(/scale\(1\.195 1\)/);
    expect(t.head).toBe('');
  });
  it('US-15 AC5: the figure stays inside the viewBox at the range limits', () => {
    for (const [h, w] of [[140, 35], [210, 150], [210, 35], [140, 150]]) {
      const b = figureBox(bodyScale(h, w));
      expect(b.top).toBeGreaterThanOrEqual(0);
      expect(b.left).toBeGreaterThanOrEqual(0);
      expect(b.right).toBeLessThanOrEqual(VIEW.width);
    }
  });
});

describe('US-14 / US-16 / US-34 layers', () => {
  const outfit = { outer: P('outer', 'blazer'), top: P('top', 'tshirt_crew'), shoes: P('shoes', 'loafer'), bottom: P('bottom', 'jeans', { fitKey: 'straight' }) };
  it('US-14 AC1: body → shoes → bottom → top → outer', () => {
    expect(resolveLayers(outfit, { mode: 'all' }).map((l) => l.slot)).toEqual(['body', 'shoes', 'bottom', 'top', 'outer']);
  });
  it('US-14 AC2, US-14 AC3: a jacket layer sits above the top layer; one outer slot only', () => {
    const l = resolveLayers(outfit, { mode: 'all' });
    expect(l.findIndex((x) => x.slot === 'outer')).toBeGreaterThan(l.findIndex((x) => x.slot === 'top'));
    expect(l.filter((x) => x.slot === 'outer')).toHaveLength(1);
  });
  it('US-16 AC1, US-16 AC2: solo view keeps the body and only the chosen slot', () => {
    expect(resolveLayers(outfit, { mode: 'solo', soloSlot: 'bottom' }).map((l) => l.slot)).toEqual(['body', 'bottom']);
    expect(resolveLayers(outfit, { mode: 'all', soloSlot: 'bottom' })).toHaveLength(5);
  });
  it('US-34 AC2: long trousers = fit silhouette + style detail; shorts use their own shape', () => {
    expect(resolveLayers({ bottom: P('bottom', 'jeans', { fitKey: 'wide' }) }, { mode: 'all' })[1].assetKeys).toEqual(['bottom/fits/wide.svg', 'bottom/styles/jeans.svg']);
    expect(resolveLayers({ bottom: P('bottom', 'shorts_chino', { isShorts: true }) }, { mode: 'all' })[1].assetKeys).toEqual(['bottom/styles/shorts_chino.svg']);
  });
  it('US-28 AC4: a style without an SVG falls back to the category shape', () => {
    const l = resolveLayers({ top: P('top', 'turtleneck') }, { mode: 'all' }, (k) => k !== 'top/turtleneck.svg');
    expect(l[1]).toMatchObject({ assetKeys: [FALLBACK.top], fallback: true });
  });
});

describe('US-13 AC3 base body', () => {
  it('US-13 AC3: base body asset exists and has grey boxers [amend A2]', () => {
    const svg = fs.readFileSync(path.resolve('public/avatar', BODY), 'utf8');
    expect(svg).toMatch(/class="[^"]*fill-boxers/);
  });
});

describe('US-28 SVG conventions', () => {
  const ALLOWED = new Set(['fill-body', 'fill-boxers', 'fill-primary', 'fill-secondary', 'fill-sole', 'fill-stitch', 'av-line', 'clip']);
  const files: string[] = [];
  const walk = (d: string) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (p.endsWith('.svg')) files.push(p); } };
  walk(path.resolve('public/avatar'));
  it('US-28 AC3: only the agreed class names (no Tailwind utility collisions such as "outline") and no hard-coded colors', () => {
    for (const f of files) {
      const src = fs.readFileSync(f, 'utf8');
      for (const m of src.matchAll(/class="([^"]+)"/g)) for (const c of m[1].split(/\s+/)) expect(ALLOWED.has(c), `${path.basename(f)}: class "${c}"`).toBe(true);
      expect(src, path.basename(f)).not.toMatch(/fill="#|stroke="#|fill:\s*#/);
      expect(src).toContain('viewBox="0 0 400 900"');
    }
  });
});

describe('US-44 AC2 (2D): fallback secondary colour', () => {
  it('US-44 AC2 (2D): Avatar uses shade for missing secondary on patterned pieces', async () => {
    const { pieceVars } = await import('./layers');
    const { shade } = await import('@/features/avatar3d/color');
    const striped = P('top', 'tshirt_crew', { primary: { hex: '#808080', isNeutral: true }, pattern: 'stripe' });
    expect(pieceVars(striped)['--c-secondary']).toBe(shade('#808080', -0.25));
    const plain = P('top', 'tshirt_crew', { primary: { hex: '#808080', isNeutral: true } });
    expect(pieceVars(plain)['--c-secondary']).toBe('#808080');
    const two = P('top', 'tshirt_crew', { pattern: 'stripe', secondary: { hex: '#112233', isNeutral: false } });
    expect(pieceVars(two)['--c-secondary']).toBe('#112233');
  });
});
