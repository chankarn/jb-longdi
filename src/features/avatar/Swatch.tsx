'use client';
// Swatch (new, UXUI §3): primary 2/3 + secondary 1/3, then material texture, then pattern (US-07 AC1, US-34 AC5).
// Garment colors are DB data → set through style (kit rule exception). Overlays are black/white with opacity only.
import * as React from 'react';
import { cn } from '@/lib/utils';

export interface SwatchProps {
  primary: string; secondary?: string | null; pattern?: string; material?: string;
  /** accessible name, e.g. "ขาว ลายทาง เดนิม" */
  label: string; className?: string; rounded?: boolean;
}

const HEX = /^#[0-9A-Fa-f]{6}$/;

/** Texture/pattern tiles shared by the swatch and (later) the avatar renderer. Unknown keys render nothing. */
export function SwatchDefs({ id }: { id: string }) {
  const ink = 'rgb(0 0 0 / 0.22)';
  const light = 'rgb(255 255 255 / 0.28)';
  return (
    <defs>
      <pattern id={`${id}-stripe`} width="10" height="10" patternUnits="userSpaceOnUse"><rect width="10" height="4" fill={ink} /></pattern>
      <pattern id={`${id}-check`} width="16" height="16" patternUnits="userSpaceOnUse"><rect width="16" height="6" fill={ink} /><rect width="6" height="16" fill={ink} /><rect x="10" width="1.5" height="16" fill={light} /></pattern>
      <pattern id={`${id}-print`} width="18" height="18" patternUnits="userSpaceOnUse"><circle cx="5" cy="5" r="2.6" fill={light} /><circle cx="13" cy="13" r="2" fill={ink} /></pattern>
      <pattern id={`${id}-other`} width="12" height="12" patternUnits="userSpaceOnUse"><path d="M0 12 L12 0" stroke={ink} strokeWidth="2" /></pattern>
      <pattern id={`${id}-denim`} width="4" height="4" patternUnits="userSpaceOnUse"><path d="M0 4 L4 0" stroke={light} strokeWidth="0.8" /></pattern>
      <pattern id={`${id}-knit`} width="6" height="8" patternUnits="userSpaceOnUse"><path d="M0 0 L3 4 L6 0 M0 4 L3 8 L6 4" fill="none" stroke={ink} strokeWidth="0.8" /></pattern>
      <pattern id={`${id}-corduroy`} width="4" height="4" patternUnits="userSpaceOnUse"><rect width="1.4" height="4" fill={ink} /></pattern>
      <pattern id={`${id}-linen`} width="5" height="5" patternUnits="userSpaceOnUse"><path d="M0 2 H5 M2 0 V5" stroke={light} strokeWidth="0.5" /></pattern>
      <linearGradient id={`${id}-nylon`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="rgb(255 255 255 / 0.30)" /><stop offset="0.45" stopColor="rgb(255 255 255 / 0)" /><stop offset="1" stopColor="rgb(0 0 0 / 0.15)" /></linearGradient>
      <filter id={`${id}-noise`}><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" /><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0.18 0" /><feComposite in2="SourceGraphic" operator="in" /></filter>
      <linearGradient id={`${id}-leather`} x1="0" y1="0" x2="0.6" y2="1"><stop offset="0" stopColor="rgb(255 255 255 / 0.35)" /><stop offset="0.3" stopColor="rgb(255 255 255 / 0)" /><stop offset="1" stopColor="rgb(0 0 0 / 0.25)" /></linearGradient>
      <pattern id={`${id}-canvas`} width="3" height="3" patternUnits="userSpaceOnUse"><rect width="1.5" height="1.5" fill={ink} /><rect x="1.5" y="1.5" width="1.5" height="1.5" fill={light} /></pattern>
      <pattern id={`${id}-mesh`} width="5" height="5" patternUnits="userSpaceOnUse"><circle cx="2.5" cy="2.5" r="1" fill={ink} /></pattern>
    </defs>
  );
}

const TEXTURE_FILL: Record<string, (id: string) => React.SVGProps<SVGRectElement>> = {
  denim: (id) => ({ fill: `url(#${id}-denim)` }),
  knit: (id) => ({ fill: `url(#${id}-knit)` }),
  corduroy: (id) => ({ fill: `url(#${id}-corduroy)` }),
  linen: (id) => ({ fill: `url(#${id}-linen)` }),
  nylon: (id) => ({ fill: `url(#${id}-nylon)` }),
  fleece: (id) => ({ filter: `url(#${id}-noise)`, fill: 'rgb(255 255 255 / 1)' }),
  leather: (id) => ({ fill: `url(#${id}-leather)` }),
  suede: (id) => ({ filter: `url(#${id}-noise)`, fill: 'rgb(255 255 255 / 1)' }),
  canvas: (id) => ({ fill: `url(#${id}-canvas)` }),
  mesh: (id) => ({ fill: `url(#${id}-mesh)` }),
};

export function Swatch({ primary, secondary, pattern = 'plain', material = 'fabric', label, className, rounded = true }: SwatchProps) {
  const raw = React.useId();
  const id = `sw${raw.replace(/[^a-zA-Z0-9]/g, '')}`;
  const p = HEX.test(primary) ? primary : null;
  const s2 = secondary && HEX.test(secondary) ? secondary : null;
  const tex = TEXTURE_FILL[material];
  return (
    <svg viewBox="0 0 100 125" preserveAspectRatio="none" role="img" aria-label={label} className={cn('block h-full w-full', rounded && 'rounded-xl', className)}>
      <SwatchDefs id={id} />
      {p ? <rect width="100" height="125" style={{ fill: p }} /> : <rect width="100" height="125" fill={`url(#${id}-other)`} className="fill-ink/10" />}
      {s2 && <rect x="66.7" width="33.3" height="125" style={{ fill: s2 }} />}
      {tex && <rect width="100" height="125" {...tex(id)} />}
      {pattern !== 'plain' && <rect width="100" height="125" fill={`url(#${id}-${pattern})`} />}
      <rect width="100" height="125" fill="none" className="stroke-ink/10" strokeWidth="2" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** "ขาว + กรมท่า · ลายทาง · เดนิม" — text alternative so color is never the only signal. */
export function swatchLabel(o: { primary: string; secondary?: string | null; pattern?: string | null; material?: string | null }) {
  return [o.secondary ? `${o.primary} + ${o.secondary}` : o.primary, o.pattern, o.material].filter(Boolean).join(' · ');
}
