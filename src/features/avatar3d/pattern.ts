// Shader uniforms for stripe / check / dots drawn from the primary + secondary colour (US-44). Pure, no three.
import type { PatternKey } from '@/lib/validation';
import { hexToLinear, secondaryHex } from './color';
import type { Morphs } from './morph';

export interface PatternUniforms {
  uPattern: 0 | 1 | 2 | 3; uC1: [number, number, number]; uC2: [number, number, number]; uPeriod: number; uScale: [number, number];
}

/** stripe: 1.5 cm bands (period 3 cm) · check: 3 cm cells (period 6 cm) · print: dots every 4 cm · plain/other: none. */
const PATTERNS: Record<string, { id: 0 | 1 | 2 | 3; period: number }> = {
  plain: { id: 0, period: 0 }, other: { id: 0, period: 0 }, stripe: { id: 1, period: 0.03 }, check: { id: 2, period: 0.06 }, print: { id: 3, period: 0.04 },
};

/** `scale.girth` = manifest.girth (waist girth ratio at weight_up / weight_down = 1); `scale.heightFactor` = shown height
 *  ÷ height at s = 0. uScale undoes the morph's stretch so the pattern keeps its real size (US-44 AC4). */
export function patternUniforms(
  layer: { pattern: PatternKey; primary: string; secondary: string | null },
  morphs: Morphs,
  scale: { girth: { up: number; down: number }; heightFactor: number },
): PatternUniforms {
  const p = PATTERNS[layer.pattern] ?? PATTERNS.plain;
  const width = 1 + morphs.weight_up * (scale.girth.up - 1) + morphs.weight_down * (scale.girth.down - 1);
  return {
    uPattern: p.id, uPeriod: p.period,
    uC1: hexToLinear(layer.primary), uC2: hexToLinear(secondaryHex(layer.primary, layer.secondary, layer.pattern)),
    uScale: [1 / width, 1 / scale.heightFactor],
  };
}
