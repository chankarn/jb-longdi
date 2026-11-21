// Match check (US-22 – US-26): pure functions, advice only (never blocks saving).
import { pieces, type Outfit, type Piece } from './types';

export * from './types';

// ---------- colors (US-22) ----------
interface DistinctColor { hex: string; isNeutral: boolean }
export function distinctColors(o: Outfit): DistinctColor[] {
  const map = new Map<string, DistinctColor>();
  for (const p of pieces(o)) for (const c of [p.primary, p.secondary]) if (c) map.set(c.hex.toUpperCase(), { hex: c.hex.toUpperCase(), isNeutral: c.isNeutral });
  return [...map.values()];
}

export function checkColorCount(o: Outfit) {
  const cs = distinctColors(o);
  const neutral = cs.filter((c) => c.isNeutral).length;
  const accent = cs.length - neutral;
  const level = accent <= 2 ? 'ok' as const : 'warn' as const;
  const message = level === 'ok' ? `สีเด่น ${accent} สี กำลังดี` : `สีเด่น ${accent} สี ลองลดเหลือ 1–2 สี`;
  return { neutral, accent, level, message };
}

// ---------- harmony (US-23) ----------
export function hexToHue(hex: string): number {
  const h = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  if (d === 0) return 0;
  let hue = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  hue *= 60;
  return (hue + 360) % 360;
}
/** Circular distance between two hues (350° and 10° → 20°). */
export const hueDistance = (a: number, b: number) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };
/** Smallest arc that contains every hue. */
export function hueSpan(hues: number[]): number {
  if (hues.length < 2) return 0;
  const s = [...hues].sort((a, b) => a - b);
  let gap = 360 - s[s.length - 1] + s[0];
  for (let i = 1; i < s.length; i++) gap = Math.max(gap, s[i] - s[i - 1]);
  return 360 - gap;
}

export type HarmonyKind = 'neutral' | 'monochrome' | 'analogous' | 'complementary' | 'none';
const HARMONY_MSG: Record<HarmonyKind, string> = {
  neutral: 'โทนสีกลางล้วน',
  monochrome: 'โทนเดียวกัน (monochrome)',
  analogous: 'สีข้างเคียง (analogous)',
  complementary: 'สีตรงข้าม (complementary)',
  none: 'ไม่เข้ารูปแบบ color wheel',
};

export function classifyHarmony(o: Outfit): { kind: HarmonyKind; message: string } {
  const hues = distinctColors(o).filter((c) => !c.isNeutral).map((c) => hexToHue(c.hex));
  let kind: HarmonyKind;
  if (hues.length === 0) kind = 'neutral';
  else if (hues.length === 1 || hues.every((a) => hues.every((b) => hueDistance(a, b) <= 15))) kind = 'monochrome';
  else if (hueSpan(hues) <= 60) kind = 'analogous';
  else if (hues.length === 2 && hueDistance(hues[0], hues[1]) >= 150 && hueDistance(hues[0], hues[1]) <= 210) kind = 'complementary';
  else kind = 'none';
  return { kind, message: HARMONY_MSG[kind] };
}

// ---------- shape clashes (US-24) ----------
interface Rule { id: string; message: string; test: (o: Outfit) => boolean }
const isKey = (p: Piece | undefined, keys: string[]) => !!p && keys.includes(p.styleKey);
export const CLASH_RULES: Rule[] = [
  { id: 'loose-on-loose', message: 'หลวมทั้งบนและล่าง อาจดูตัวจม',
    test: (o) => isKey(o.top, ['tshirt_oversized']) && !!o.bottom && !o.bottom.isShorts && ['wide', 'baggy'].includes(o.bottom.fitKey ?? '') },
  { id: 'formal-shirt-sport-shoes', message: 'เชิ้ตทางการกับรองเท้าวิ่ง ดูขัดกัน',
    test: (o) => (isKey(o.top, ['shirt_point', 'shirt_oxford']) || isKey(o.outer, ['blazer'])) && isKey(o.shoes, ['running', 'chunky']) },
  { id: 'slacks-casual-shoes', message: 'สแล็คกับรองเท้าสปอร์ต/แตะ ดูขัดกัน',
    test: (o) => isKey(o.bottom, ['slacks_pleated']) && isKey(o.shoes, ['running', 'chunky', 'slide', 'sandal']) },
  { id: 'shorts-formal-outer', message: 'ขาสั้นกับตัวนอกทางการ ดูขัดกัน',
    test: (o) => !!o.bottom?.isShorts && isKey(o.outer, ['blazer', 'jacket_leather']) },
];
export function checkClashes(o: Outfit) {
  return CLASH_RULES.filter((r) => r.test(o)).map((r) => ({ ruleId: r.id, message: r.message }));
}

// ---------- formality (US-25) ----------
export function checkFormality(o: Outfit): { level: 'ok' | 'warn' | 'skip'; message?: string } {
  const ps = pieces(o);
  if (ps.length < 2) return { level: 'skip' };
  const hi = ps.reduce((a, b) => (b.formality > a.formality ? b : a));
  const lo = ps.reduce((a, b) => (b.formality < a.formality ? b : a));
  if (hi.formality - lo.formality >= 3) return { level: 'warn', message: `ระดับความทางการต่างกันมาก (${hi.label} กับ ${lo.label})` };
  return { level: 'ok' };
}

// ---------- all together (US-26) ----------
export function runMatch(o: Outfit) {
  const color = checkColorCount(o);
  const harmony = classifyHarmony(o);
  const clashes = checkClashes(o);
  const formality = checkFormality(o);
  const empty = pieces(o).length === 0;
  const allGood = !empty && color.level === 'ok' && clashes.length === 0 && formality.level !== 'warn';
  return { empty, allGood, color, harmony, clashes, formality };
}
