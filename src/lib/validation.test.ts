import { describe, expect, it } from 'vitest';
import { catalogIssues, checkUploadFile, colorInputSchema, itemInputSchema, MSG, profileSchema, UPLOAD_MSG } from './validation';

const base = { styleId: 1, colorId: 2, tags: [] as string[] };

describe('item input (US-04)', () => {
  it('US-04 AC2: only style and primary color are required; pattern/material default to plain/fabric', () => {
    const r = itemInputSchema.parse(base);
    expect(r).toMatchObject({ styleId: 1, colorId: 2, fitId: null, secondaryColorId: null, pattern: 'plain', material: 'fabric', name: null, note: null, tags: [] });
  });
  it('US-04 AC2: missing style or color is rejected with a Thai message', () => {
    const r = itemInputSchema.safeParse({ tags: [] });
    expect(r.success).toBe(false);
    const msgs = r.success ? [] : r.error.issues.map((i) => i.message);
    expect(msgs).toContain(MSG.style);
    expect(msgs).toContain(MSG.color);
  });
  it('US-04 AC5: name ≤ 60, note ≤ 500, ≤ 10 tags of ≤ 20 chars', () => {
    expect(itemInputSchema.safeParse({ ...base, name: 'ก'.repeat(60) }).success).toBe(true);
    expect(itemInputSchema.safeParse({ ...base, name: 'ก'.repeat(61) }).success).toBe(false);
    expect(itemInputSchema.safeParse({ ...base, note: 'x'.repeat(501) }).success).toBe(false);
    expect(itemInputSchema.safeParse({ ...base, tags: Array.from({ length: 11 }, (_, i) => `t${i}`) }).success).toBe(false);
    expect(itemInputSchema.safeParse({ ...base, tags: ['ก'.repeat(21)] }).success).toBe(false);
  });
  it('US-04 AC5: duplicate tags (case-insensitive) collapse; blank name becomes null', () => {
    const r = itemInputSchema.parse({ ...base, tags: ['Work', 'work', 'หน้าร้อน'], name: '  ' });
    expect(r.tags).toEqual(['work', 'หน้าร้อน']);
    expect(r.name).toBeNull();
  });
  it('US-04 AC6: secondary color equal to primary is rejected', () => {
    const r = itemInputSchema.safeParse({ ...base, secondaryColorId: 2 });
    expect(r.success).toBe(false);
    expect(r.success ? '' : r.error.issues[0].message).toBe(MSG.secondarySame);
  });
});

describe('catalog rules (US-04 AC3, US-04 AC4, US-34 AC1)', () => {
  it('US-04 AC3: long trousers need a fit; shorts do not', () => {
    expect(catalogIssues({ fitId: null, material: 'fabric' }, { categoryKey: 'bottom', isShorts: false }, ['top', 'outer', 'bottom', 'shoes'])).toEqual({ fitId: MSG.fit });
    expect(catalogIssues({ fitId: null, material: 'fabric' }, { categoryKey: 'bottom', isShorts: true }, ['bottom'])).toEqual({});
  });
  it('US-04 AC4: non-bottom categories may not carry a fit', () => {
    expect(catalogIssues({ fitId: 3, material: 'fabric' }, { categoryKey: 'top', isShorts: false }, ['top']).fitId).toBeTruthy();
  });
  it('US-34 AC1: material must be allowed for the category', () => {
    expect(catalogIssues({ fitId: null, material: 'mesh' }, { categoryKey: 'top', isShorts: false }, ['shoes']).material).toBeTruthy();
  });
});

describe('profile (US-03)', () => {
  it('US-03 AC3: height 140–210 and weight 35–150 inclusive', () => {
    expect(profileSchema.safeParse({ heightCm: 140, weightKg: 35 }).success).toBe(true);
    expect(profileSchema.safeParse({ heightCm: 210, weightKg: 150 }).success).toBe(true);
    const lo = profileSchema.safeParse({ heightCm: 139, weightKg: 70 });
    expect(lo.success ? '' : lo.error.issues[0].message).toBe(MSG.height);
    const hi = profileSchema.safeParse({ heightCm: 175, weightKg: 151 });
    expect(hi.success ? '' : hi.error.issues[0].message).toBe(MSG.weight);
  });
});

describe('custom color (US-06)', () => {
  it('US-06 AC1: hex is normalised to upper case; Thai name required; neutral defaults to false', () => {
    expect(colorInputSchema.parse({ nameTh: 'มิ้นต์', hex: '#a8d5ba' })).toMatchObject({ hex: '#A8D5BA', isNeutral: false, nameEn: null });
    expect(colorInputSchema.safeParse({ nameTh: '', hex: '#A8D5BA' }).success).toBe(false);
    expect(colorInputSchema.safeParse({ nameTh: 'x', hex: 'red' }).success).toBe(false);
  });
});

describe('upload pre-check (US-05)', () => {
  it('US-05 AC2: accepts jpg/png/webp/heic ≤ 10 MB, rejects others with the PRD message', () => {
    expect(checkUploadFile({ name: 'a.HEIC', size: 3_000_000 })).toBeNull();
    expect(checkUploadFile({ name: 'a.jpg', size: 10 * 1024 * 1024 })).toBeNull();
    expect(checkUploadFile({ name: 'a.jpg', size: 10 * 1024 * 1024 + 1 })).toBe(UPLOAD_MSG);
    expect(checkUploadFile({ name: 'a.gif', size: 100 })).toBe(UPLOAD_MSG);
  });
});
