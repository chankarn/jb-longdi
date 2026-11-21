// Body proportions from height/weight (US-15, SA_BLUEPRINT §6). Pure: unit-tested.
// Lengths follow height only, widths follow weight only (US-15 AC3); 175 cm / 70 kg = 1.00 everywhere (AC2).

export interface BodyScale {
  shoulders: number; chest: number; waist: number; hips: number; armWidth: number;
  torso: number; legs: number; arms: number;
}

export const REF_HEIGHT = 175;
export const REF_WEIGHT = 70;

const round = (n: number) => Math.round(n * 1000) / 1000;

export function bodyScale(heightCm: number, weightKg: number): BodyScale {
  const h = heightCm / REF_HEIGHT;
  const w = weightKg / REF_WEIGHT;
  return {
    shoulders: round(w ** 0.25), chest: round(w ** 0.5), waist: round(w ** 0.7), hips: round(w ** 0.55), armWidth: round(w ** 0.5),
    torso: round(h), legs: round(h), arms: round(h),
  };
}

/** Avatar geometry (viewBox 0 0 400 900): reference figure stands on y = GROUND, centred on x = CENTER. */
export const VIEW = { width: 400, height: 900 } as const;
export const GROUND = 860;
export const CENTER = 200;
export const REF_TOP = 260; // top of the head at scale 1.00 (figure 600 units tall)

/** SVG transforms per region: horizontal scale about the centre line; vertical scale about the ground (whole figure). */
export function regionTransforms(s: BodyScale): Record<'head' | 'torso' | 'arms' | 'legs' | 'feet', string> {
  const hx = (sx: number) => (sx === 1 ? '' : `translate(${CENTER} 0) scale(${sx} 1) translate(${-CENTER} 0)`);
  return { head: '', torso: hx(s.chest), arms: hx(s.shoulders), legs: hx(s.hips), feet: '' };
}

/** Vertical scale about the ground plus a fit-to-box shrink if the figure would leave the viewBox (US-15 AC5). */
export function figureTransform(s: BodyScale): string {
  const sy = s.legs;
  const topY = GROUND - (GROUND - REF_TOP) * sy;
  const maxHalfWidth = 110 * Math.max(s.hips, s.chest, s.shoulders) + 12;
  const fit = Math.min(1, (GROUND - 20) / (GROUND - topY), (CENTER - 4) / maxHalfWidth);
  const parts = [`translate(${CENTER} ${GROUND})`, `scale(${round(fit)} ${round(fit * sy)})`, `translate(${-CENTER} ${-GROUND})`];
  return parts.join(' ');
}

/** Bounding box of the scaled figure (used by tests to prove AC5). */
export function figureBox(s: BodyScale) {
  const fit = Number(figureTransform(s).match(/scale\(([\d.]+)/)![1]);
  const sy = s.legs * fit;
  const halfW = 110 * Math.max(s.hips, s.chest, s.shoulders) * fit;
  return { top: GROUND - (GROUND - REF_TOP) * sy, bottom: GROUND, left: CENTER - halfW, right: CENTER + halfW };
}
