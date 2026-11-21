// Phase 2 spike: profile height/weight → glTF morph target influences (names exported by scripts/blender/spike_build.py).
// Heights measured from the MPFB states in public/3d/spike-meta.json (base / height_down / height_up).
export const MORPH_HEIGHT_CM = { base: 162.87, down: 127.3, up: 233.04 } as const;
/** Assumed BMI at MPFB weight macro 0 / 0.5 / 1 (MakeHuman: 50 % / 100 % / 150 % of average weight).
 *  MakeHuman tops out around BMI 32; above that weight_up is extrapolated linearly up to WEIGHT_UP_MAX at BMI `extreme`. */
export const MORPH_BMI = { min: 15, mid: 22, max: 32, extreme: 45 } as const;
/** Spike finding: > 2 makes thighs pass through the pants (skin shows at the crotch). */
export const WEIGHT_UP_MAX = 2;

export type MorphName = 'height_up' | 'height_down' | 'weight_up' | 'weight_down';
export type Morphs = Record<MorphName, number>;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** MPFB weight macro (0..1) for a BMI, piecewise linear through MORPH_BMI. */
export function weightMacro(heightCm: number, weightKg: number): number {
  const bmi = weightKg / (heightCm / 100) ** 2;
  const { min, mid, max } = MORPH_BMI;
  return bmi <= mid ? clamp01(((bmi - min) / (mid - min)) * 0.5) : clamp01(0.5 + ((bmi - mid) / (max - mid)) * 0.5);
}

function weightUp(heightCm: number, weightKg: number, w: number): number {
  const bmi = weightKg / (heightCm / 100) ** 2;
  const { max, extreme } = MORPH_BMI;
  if (bmi <= max) return clamp01((w - 0.5) * 2);
  return Math.min(WEIGHT_UP_MAX, 1 + ((bmi - max) / (extreme - max)) * (WEIGHT_UP_MAX - 1));
}

export function morphInfluences(heightCm: number, weightKg: number): Morphs {
  const { base, down, up } = MORPH_HEIGHT_CM;
  const w = weightMacro(heightCm, weightKg);
  return {
    height_up: heightCm > base ? clamp01((heightCm - base) / (up - base)) : 0,
    height_down: heightCm < base ? clamp01((base - heightCm) / (base - down)) : 0,
    weight_up: weightUp(heightCm, weightKg, w),
    weight_down: clamp01((0.5 - w) * 2),
  };
}

/** Real-world size (m) of one texture tile per material; garment UVs are in metres. */
export const TILE_M: Record<string, number> = {
  fabric: 0.2, denim: 0.25, knit: 0.18, corduroy: 0.12, linen: 0.25, nylon: 0.4,
  fleece: 0.25, leather: 0.35, suede: 0.25, canvas: 0.25, mesh: 0.12,
};
