// Profile height/weight → glTF morph target influences (US-38). Target names come from scripts/blender/build.py;
// the height table (`heights` = [s, cm], s = height_up − height_down) is measured on the blended mesh and shipped in
// public/3d/manifest.json, so the shown height matches the profile within 1 cm.
/** Assumed BMI at MPFB weight macro 0 / 0.5 / 1 (MakeHuman: 50 % / 100 % / 150 % of average weight).
 *  MakeHuman tops out around BMI 32; above that weight_up is extrapolated linearly up to WEIGHT_UP_MAX at BMI `extreme`. */
export const MORPH_BMI = { min: 15, mid: 22, max: 32, extreme: 45 } as const;
/** Garments are fitted against the skin at this influence (scripts/blender/lib/common.py EXTRAP). */
export const WEIGHT_UP_MAX = 2;
/** Height range the avatar shows (profile range of the app). */
export const HEIGHT_CM = { min: 140, max: 210 } as const;

export type MorphName = 'height_up' | 'height_down' | 'weight_up' | 'weight_down';
export type Morphs = Record<MorphName, number>;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const bmiOf = (heightCm: number, weightKg: number) => weightKg / (heightCm / 100) ** 2;

/** MPFB weight macro (0..1) for a BMI, piecewise linear through MORPH_BMI. */
export function weightMacro(heightCm: number, weightKg: number): number {
  const bmi = bmiOf(heightCm, weightKg);
  const { min, mid, max } = MORPH_BMI;
  return bmi <= mid ? clamp01(((bmi - min) / (mid - min)) * 0.5) : clamp01(0.5 + ((bmi - mid) / (max - mid)) * 0.5);
}

function weightUp(bmi: number, w: number): number {
  const { max, extreme } = MORPH_BMI;
  if (bmi <= max) return clamp01((w - 0.5) * 2);
  return Math.min(WEIGHT_UP_MAX, 1 + ((bmi - max) / (extreme - max)) * (WEIGHT_UP_MAX - 1));
}

/** Signed height influence s for a height in cm: inverse of the piecewise-linear `heights` table (sorted by s). */
function heightInfluence(cm: number, heights: [number, number][]): number {
  const t = [...heights].sort((a, b) => a[0] - b[0]);
  if (cm <= t[0][1]) return t[0][0];
  for (let i = 1; i < t.length; i++) {
    const [s0, c0] = t[i - 1], [s1, c1] = t[i];
    if (cm <= c1) return s0 + ((cm - c0) / (c1 - c0)) * (s1 - s0);
  }
  return t[t.length - 1][0];
}

/** Height (clamped 140–210 cm) shapes the body; BMI uses the real profile values. */
export function morphInfluences(heightCm: number, weightKg: number, heights: [number, number][]): Morphs {
  const bmi = bmiOf(heightCm, weightKg);
  const s = heightInfluence(Math.min(HEIGHT_CM.max, Math.max(HEIGHT_CM.min, heightCm)), heights);
  const w = weightMacro(heightCm, weightKg);
  return { height_up: Math.max(0, s), height_down: Math.max(0, -s), weight_up: weightUp(bmi, w), weight_down: clamp01((0.5 - w) * 2) };
}

/** True when the profile BMI is above what the avatar can show (US-38 AC4). */
export function bmiNotice(heightCm: number, weightKg: number): boolean {
  return bmiOf(heightCm, weightKg) > MORPH_BMI.extreme;
}

/** Real-world size (m) of one texture tile per material; garment UVs are in metres. */
export const TILE_M: Record<string, number> = {
  fabric: 0.2, denim: 0.25, knit: 0.18, corduroy: 0.12, linen: 0.25, nylon: 0.4,
  fleece: 0.25, leather: 0.35, suede: 0.25, canvas: 0.25, mesh: 0.12,
};

/** Height (cm) the avatar shows at signed height influence s (= height_up − height_down), from the manifest table. */
export function heightAt(heights: [number, number][], s: number): number {
  const t = [...heights].sort((a, b) => a[0] - b[0]);
  if (s <= t[0][0]) return t[0][1];
  for (let i = 1; i < t.length; i++) {
    const [s0, c0] = t[i - 1], [s1, c1] = t[i];
    if (s <= s1) return c0 + ((s - s0) / (s1 - s0)) * (c1 - c0);
  }
  return t[t.length - 1][1];
}
