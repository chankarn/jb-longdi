'use client';
// AvatarStage (new, UXUI §3/§4.1): inline SVG paper doll. Garment colors come from data (CSS variables), body
// proportions from bodyScale (US-15), layer order from resolveLayers (US-14/16), texture + pattern overlays (US-34).
import * as React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { cn } from '@/lib/utils';
import type { Outfit, Slot } from '@/features/match/types';
import { AVATAR_REGISTRY } from './generated/registry';
import { bodyScale, figureTransform, regionTransforms, VIEW } from './bodyScale';
import { resolveLayers } from './layers';
import { SwatchDefs } from './Swatch';

const has = (k: string) => k in AVATAR_REGISTRY;
const MATERIAL_FILL: Record<string, string> = {
  denim: 'denim', knit: 'knit', corduroy: 'corduroy', linen: 'linen', nylon: 'nylon', leather: 'leather', canvas: 'canvas', mesh: 'mesh',
};
const NOISE = new Set(['fleece', 'suede']);

function inject(markup: string, transforms: Record<string, string>) {
  return markup.replace(/data-region="(\w+)"/g, (m, r: string) => (transforms[r] ? `${m} transform="${transforms[r]}"` : m));
}

export interface AvatarProps {
  outfit: Outfit;
  heightCm: number; weightKg: number;
  view?: { mode: 'all' | 'solo'; soloSlot?: Slot };
  size?: 'stage' | 'thumb';
  className?: string;
  /** accessible description; defaults to the list of piece labels */
  label?: string;
}

export function Avatar({ outfit, heightCm, weightKg, view = { mode: 'all' }, size = 'stage', className, label }: AvatarProps) {
  const reduce = useReducedMotion();
  const raw = React.useId();
  const uid = `av${raw.replace(/[^a-zA-Z0-9]/g, '')}`;
  const scale = bodyScale(heightCm, weightKg);
  const transforms = regionTransforms(scale);
  const layers = resolveLayers(outfit, view, has);
  const desc = label ?? (layers.length > 1 ? `หุ่นสวม: ${layers.filter((l) => l.piece).map((l) => l.piece!.label).join(', ')}` : 'หุ่นฐาน ยังไม่ได้สวมอะไร');

  const css = `
.${uid} .fill-body{fill:rgb(var(--ink)/0.13)}
.${uid} .fill-boxers{fill:rgb(var(--ink-mute))}
.${uid} .fill-primary{fill:var(--c-primary)}
.${uid} .fill-secondary{fill:var(--c-secondary)}
.${uid} .fill-sole{fill:rgb(255 255 255/0.92)}
.${uid} .fill-stitch{display:none;fill:rgb(214 150 60/0.9)}
.${uid} .mat-denim .fill-stitch{display:inline}
.${uid} .fill-body,.${uid} .fill-boxers,.${uid} .fill-primary,.${uid} .fill-secondary,.${uid} .fill-sole,.${uid} .av-line{stroke:rgb(var(--ink-soft));stroke-width:1.6;stroke-linejoin:round;vector-effect:non-scaling-stroke}
.${uid} .fill-body{stroke:rgb(var(--ink)/0.25)}
.${uid} .av-line{fill:none;stroke-width:1.2;opacity:.75}
.${uid} .ov .fill-primary,.${uid} .ov .fill-secondary{stroke:none}
.${uid} .ov .av-line,.${uid} .ov .fill-sole,.${uid} .ov .fill-stitch,.${uid} .ov circle{display:none}
${Object.entries(MATERIAL_FILL).map(([k, v]) => `.${uid} .ov-${k} .fill-primary,.${uid} .ov-${k} .fill-secondary{fill:url(#${uid}-${v})}`).join('\n')}
${[...NOISE].map((k) => `.${uid} .ov-${k} .fill-primary,.${uid} .ov-${k} .fill-secondary{fill:rgb(255 255 255);filter:url(#${uid}-noise)}`).join('\n')}
${['stripe', 'check', 'print', 'other'].map((k) => `.${uid} .pat-${k} .fill-primary{fill:url(#${uid}-${k})}.${uid} .pat-${k} .fill-secondary{fill:none}`).join('\n')}
`;

  return (
    <svg
      viewBox={size === 'thumb' ? '50 130 300 750' : `0 0 ${VIEW.width} ${VIEW.height}`} role="img" aria-label={desc}
      className={cn(uid, 'block h-full w-auto max-w-full', size === 'thumb' && 'pointer-events-none', className)}
    >
      <style>{css}</style>
      <SwatchDefs id={uid} />
      <ellipse cx="200" cy="862" rx="150" ry="22" className="fill-ink/[0.08]" />
      <g transform={figureTransform(scale)}>
        {layers.map((l) => {
          const p = l.piece;
          const vars = p ? ({ '--c-primary': p.primary.hex, '--c-secondary': (p.secondary ?? p.primary).hex } as React.CSSProperties) : undefined;
          const markup = l.assetKeys.map((k) => inject(AVATAR_REGISTRY[k] ?? '', transforms)).join('');
          const key = `${l.slot}:${l.assetKeys.join('+')}:${p?.primary.hex ?? ''}:${p?.secondary?.hex ?? ''}:${p?.material ?? ''}:${p?.pattern ?? ''}`;
          return (
            <motion.g key={key} data-slot={l.slot} style={vars} className={p ? `mat-${p.material}` : undefined}
              initial={reduce || size === 'thumb' ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.15 }}>
              <g dangerouslySetInnerHTML={{ __html: markup }} />
              {p && p.material !== 'fabric' && <g className={`ov ov-${p.material}`} dangerouslySetInnerHTML={{ __html: markup }} />}
              {p && p.pattern !== 'plain' && <g className={`ov pat-${p.pattern}`} dangerouslySetInnerHTML={{ __html: markup }} />}
            </motion.g>
          );
        })}
      </g>
    </svg>
  );
}
