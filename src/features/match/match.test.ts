import { describe, expect, it } from 'vitest';
import { checkClashes, checkColorCount, checkFormality, classifyHarmony, hexToHue, hueDistance, runMatch, type Outfit, type Piece } from './index';

const C = {
  white: { hex: '#F5F5F2', isNeutral: true }, navy: { hex: '#1F2A44', isNeutral: true }, black: { hex: '#1C1C1C', isNeutral: true },
  red: { hex: '#C0392B', isNeutral: false }, green: { hex: '#2E7D4F', isNeutral: false }, blue: { hex: '#2F5DA8', isNeutral: false },
  yellow: { hex: '#E8C547', isNeutral: false }, orange: { hex: '#E07B39', isNeutral: false },
};
const P = (slot: Piece['slot'], styleKey: string, primary: Piece['primary'], extra: Partial<Piece> = {}): Piece =>
  ({ slot, styleKey, isShorts: false, formality: 2, label: styleKey, primary, pattern: 'plain', material: 'fabric', trial: false, ...extra });
const hsl = (h: number) => { // hex for a saturated color at hue h
  const f = (n: number) => { const k = (n + h / 30) % 12; const c = 0.5 - 0.5 * Math.max(-1, Math.min(k - 3, 9 - k, 1)); return Math.round(c * 255).toString(16).padStart(2, '0'); };
  return { hex: `#${f(0)}${f(8)}${f(4)}`.toUpperCase(), isNeutral: false };
};

describe('US-22 color count', () => {
  it('US-22 AC1: counts distinct primary + secondary colors, split neutral / accent', () => {
    const o: Outfit = { top: P('top', 'tshirt_crew', C.white, { secondary: C.navy }), bottom: P('bottom', 'jeans', C.navy) };
    expect(checkColorCount(o)).toMatchObject({ neutral: 2, accent: 0 });
  });
  it('US-22 AC2: 0–2 accents ok, 3+ warns', () => {
    const o: Outfit = { top: P('top', 't', C.red), bottom: P('bottom', 'b', C.green), shoes: P('shoes', 's', C.blue) };
    expect(checkColorCount(o)).toMatchObject({ accent: 3, level: 'warn', message: 'สีเด่น 3 สี ลองลดเหลือ 1–2 สี' });
  });
  it('US-22 AC3: white + navy + red + green → neutral 2, accent 2, "กำลังดี"', () => {
    const o: Outfit = { top: P('top', 't', C.white), bottom: P('bottom', 'b', C.navy), shoes: P('shoes', 's', C.red), outer: P('outer', 'o', C.green) };
    expect(checkColorCount(o)).toEqual({ neutral: 2, accent: 2, level: 'ok', message: 'สีเด่น 2 สี กำลังดี' });
  });
});

describe('US-23 harmony', () => {
  it('US-23 AC1: hue comes from HSL', () => { expect(Math.round(hexToHue('#FF0000'))).toBe(0); expect(Math.round(hexToHue('#00FF00'))).toBe(120); });
  it('US-23 AC2: no accent → neutral', () => { expect(classifyHarmony({ top: P('top', 't', C.white) }).kind).toBe('neutral'); });
  it('US-23 AC3: one accent, or all within 15°, → monochrome', () => {
    expect(classifyHarmony({ top: P('top', 't', C.red) }).kind).toBe('monochrome');
    expect(classifyHarmony({ top: P('top', 't', hsl(200)), bottom: P('bottom', 'b', hsl(212)) }).kind).toBe('monochrome');
  });
  it('US-23 AC4: span ≤ 60° → analogous', () => {
    expect(classifyHarmony({ top: P('top', 't', hsl(100)), bottom: P('bottom', 'b', hsl(130)), shoes: P('shoes', 's', hsl(160)) }).kind).toBe('analogous');
  });
  it('US-23 AC5: two accents 150–210° apart → complementary', () => {
    const r = classifyHarmony({ top: P('top', 't', hsl(30)), bottom: P('bottom', 'b', hsl(210)) });
    expect(r).toEqual({ kind: 'complementary', message: 'สีตรงข้าม (complementary)' });
  });
  it('US-23 AC6: anything else → none (info only)', () => {
    expect(classifyHarmony({ top: P('top', 't', hsl(0)), bottom: P('bottom', 'b', hsl(100)) }).kind).toBe('none');
  });
  it('US-23 AC7: hue distance is circular (350° vs 10° = 20°) and the first matching rule wins', () => {
    expect(hueDistance(350, 10)).toBe(20);
    expect(classifyHarmony({ top: P('top', 't', hsl(350)), bottom: P('bottom', 'b', hsl(30)) }).kind).toBe('analogous');
  });
});

describe('US-24 clashes', () => {
  it('US-24 AC1: rule 1 oversized tee + wide/baggy', () => {
    expect(checkClashes({ top: P('top', 'tshirt_oversized', C.black), bottom: P('bottom', 'cargo', C.black, { fitKey: 'baggy' }) })[0].message).toBe('หลวมทั้งบนและล่าง อาจดูตัวจม');
  });
  it('US-24 AC1: rule 2 formal shirt or blazer + running/chunky', () => {
    expect(checkClashes({ top: P('top', 'shirt_point', C.white), shoes: P('shoes', 'running', C.red) })).toHaveLength(1);
    expect(checkClashes({ outer: P('outer', 'blazer', C.navy), shoes: P('shoes', 'chunky', C.white) })).toHaveLength(1);
  });
  it('US-24 AC1: rule 3 pleated slacks + sport shoes or sandals', () => {
    expect(checkClashes({ bottom: P('bottom', 'slacks_pleated', C.navy, { fitKey: 'wide' }), shoes: P('shoes', 'slide', C.black) })[0].ruleId).toBe('slacks-casual-shoes');
  });
  it('US-24 AC1: rule 4 shorts + blazer/leather jacket', () => {
    expect(checkClashes({ bottom: P('bottom', 'shorts_chino', C.white, { isShorts: true }), outer: P('outer', 'jacket_leather', C.black) })[0].ruleId).toBe('shorts-formal-outer');
  });
  it('US-24 AC2: no matching rule → empty list', () => {
    expect(checkClashes({ top: P('top', 'tshirt_crew', C.white), bottom: P('bottom', 'jeans', C.navy, { fitKey: 'straight' }), shoes: P('shoes', 'canvas_low', C.white) })).toEqual([]);
  });
});

describe('US-25 formality', () => {
  it('US-25 AC1: max − min ≥ 3 warns and names both pieces', () => {
    const o: Outfit = { outer: P('outer', 'blazer', C.navy, { formality: 5, label: 'เบลเซอร์' }), shoes: P('shoes', 'slide', C.black, { formality: 1, label: 'แตะ' }) };
    expect(checkFormality(o)).toEqual({ level: 'warn', message: 'ระดับความทางการต่างกันมาก (เบลเซอร์ กับ แตะ)' });
    expect(checkFormality({ top: P('top', 'a', C.white, { formality: 2 }), shoes: P('shoes', 'b', C.black, { formality: 4 }) }).level).toBe('ok');
  });
  it('US-25 AC2: fewer than 2 pieces → skip', () => { expect(checkFormality({ top: P('top', 'a', C.white) }).level).toBe('skip'); });
});

describe('US-26 panel result', () => {
  it('US-26 AC1, US-26 AC4: one call returns all four checks for the current outfit', () => {
    const r = runMatch({ top: P('top', 'tshirt_crew', C.white), bottom: P('bottom', 'jeans', C.navy, { fitKey: 'straight' }) });
    expect(Object.keys(r)).toEqual(['empty', 'allGood', 'color', 'harmony', 'clashes', 'formality']);
  });
  it('US-26 AC3: no warnings → allGood ("ชุดนี้ดูเข้ากันดี")', () => {
    expect(runMatch({ top: P('top', 'tshirt_crew', C.white), bottom: P('bottom', 'jeans', C.navy) }).allGood).toBe(true);
    expect(runMatch({}).allGood).toBe(false);
  });
  it('US-26 AC2: warnings never block (pure advice object, no throw)', () => {
    const r = runMatch({ top: P('top', 't', C.red), bottom: P('bottom', 'b', C.green), shoes: P('shoes', 's', C.yellow), outer: P('outer', 'o', C.orange) });
    expect(r.allGood).toBe(false);
    expect(r.color.level).toBe('warn');
  });
});
