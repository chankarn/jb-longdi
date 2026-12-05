// Colour helpers shared by the 3D shader and the 2D avatar (US-43 AC1, US-44 AC2 / amend A4). Pure, no three.

const channel = (hex: string, i: number) => parseInt(hex.replace('#', '').slice(i * 2, i * 2 + 2), 16) / 255;

/** '#RRGGBB' (sRGB, as stored in the DB) → linear RGB 0–1, converted once for the shader. */
export function hexToLinear(hex: string): [number, number, number] {
  const lin = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return [0, 1, 2].map((i) => lin(channel(hex, i))) as [number, number, number];
}

/** Changes HSL lightness by `amount` of its own value (−0.25 = 25 % darker). Returns '#RRGGBB' upper-case. */
export function shade(hex: string, amount: number): string {
  const [r, g, b] = [0, 1, 2].map((i) => channel(hex, i));
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  const h = d === 0 ? 0 : max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  const l2 = Math.min(1, Math.max(0, l * (1 + amount)));
  const c = (1 - Math.abs(2 * l2 - 1)) * s, x = c * (1 - Math.abs((h % 2) - 1)), m = l2 - c / 2;
  const hh = ((h % 6) + 6) % 6;
  const [r1, g1, b1] = hh < 1 ? [c, x, 0] : hh < 2 ? [x, c, 0] : hh < 3 ? [0, c, x] : hh < 4 ? [0, x, c] : hh < 5 ? [x, 0, c] : [c, 0, x];
  return '#' + [r1, g1, b1].map((v) => Math.round((v + m) * 255).toString(16).padStart(2, '0')).join('').toUpperCase();
}

/** Patterns that draw the secondary colour (stripe, check, dots). */
export const TWO_COLOUR_PATTERNS = new Set(['stripe', 'check', 'print']);

/** Secondary colour a piece shows: its own, else the primary 25 % darker for two-colour patterns (A4), else the primary. */
export function secondaryHex(primary: string, secondary: string | null | undefined, pattern: string): string {
  if (secondary) return secondary;
  return TWO_COLOUR_PATTERNS.has(pattern) ? shade(primary, -0.25) : primary;
}
