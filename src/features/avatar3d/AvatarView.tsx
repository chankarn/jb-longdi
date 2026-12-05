'use client';
// Chooses the 2D or 3D avatar (US-39, US-40) and handles load failures; the 3D stage is loaded lazily (index.ts).
import * as React from 'react';
import dynamic from 'next/dynamic';
import { toast } from '@/components/feedback';
import { Loader } from '@/components/Loading';
import { Avatar } from '@/features/avatar/Avatar';
import type { Outfit, Slot } from '@/features/match/types';
import { useLang, useT } from '@/lib/i18n/client';
import { cn } from '@/lib/utils';
import { sceneLabel } from './a11y';
import type { Catalog3D } from './manifest';
import { Missing3DBar } from './Missing3DBar';
import { useAvatarMode } from './mode';
import { toScene3D, type View3D } from './scene';
import { useManifest } from './useManifest';

const AvatarStage3D = dynamic(() => import('./stage/AvatarStage3D'), { ssr: false });

export interface AvatarViewProps {
  outfit: Outfit; catalog: Catalog3D; heightCm: number; weightKg: number; view: View3D;
  /** Outfit dialog (chunk 5): always 3D when possible, no switch. */
  force3D?: boolean; className?: string;
}

export function AvatarView({ outfit, catalog, heightCm, weightKg, view, force3D, className }: AvatarViewProps) {
  const t = useT();
  const { lang } = useLang();
  const { hydrated, mode, canUse3D, auto, ignoreMissing, hydrate, fallback2d, markSlow, setIgnoreMissing } = useAvatarMode();
  React.useEffect(() => hydrate(), [hydrate]);
  const want3D = hydrated && canUse3D && (force3D || mode === '3d');
  const { manifest, error } = useManifest(want3D);
  const [failed, setFailed] = React.useState<Partial<Record<Slot, string>>>({});

  // react to the error turning on only: switching back to 3D retries (useManifest clears the old error first)
  const want3DRef = React.useRef(want3D);
  want3DRef.current = want3D;
  React.useEffect(() => {
    if (error && want3DRef.current) { fallback2d(); toast.error(t('avatar3d.loadFailed')); }
  }, [error, fallback2d, t]);

  // a piece whose file failed to load counts as missing until the outfit changes that slot
  const shown: Outfit = React.useMemo(() => {
    const o: Outfit = { ...outfit };
    for (const s of Object.keys(failed) as Slot[]) if (o[s]?.styleKey === failed[s]) delete o[s];
    return o;
  }, [outfit, failed]);
  const plan = React.useMemo(
    () => (manifest ? toScene3D(shown, catalog, manifest, view, { ignoreMissing, heightCm, weightKg }) : null),
    [manifest, shown, catalog, view, ignoreMissing, heightCm, weightKg],
  );
  const missing = React.useMemo(() => {
    const extra = (Object.keys(failed) as Slot[]).filter((s) => outfit[s]?.styleKey === failed[s] && (view.mode === 'all' || view.soloSlot === s))
      .map((s) => ({ slot: s, label: outfit[s]!.label }));
    return [...(plan?.missing ?? []), ...extra];
  }, [plan, failed, outfit, view]);

  React.useEffect(() => { if (ignoreMissing && plan && !missing.length) setIgnoreMissing(false); }, [ignoreMissing, plan, missing.length, setIgnoreMissing]);

  const onFail = React.useCallback((slot: Slot | 'base' | 'body') => {
    if (slot === 'body' || slot === 'base') { fallback2d(); toast.error(t('avatar3d.loadFailed')); return; }
    const p = outfit[slot];
    if (!p) return;
    setFailed((f) => ({ ...f, [slot]: p.styleKey }));
    toast.error(t('avatar3d.shapeFailed', { name: p.label }));
  }, [outfit, fallback2d, t]);
  const onLost = React.useCallback(() => { fallback2d(); toast.error(t('avatar3d.contextLost')); }, [fallback2d, t]);
  const onSlow = React.useCallback(() => { markSlow(); toast.info(t('avatar3d.slow')); }, [markSlow, t]);

  // what the 3D scene actually shows (hidden / failed pieces left out) for its aria-label
  const visibleOutfit: Outfit = React.useMemo(() => {
    const o: Outfit = {};
    for (const s of ['top', 'outer', 'bottom', 'shoes'] as Slot[]) if (shown[s] && plan?.layers.some((l) => l.slot === s)) o[s] = shown[s];
    return o;
  }, [shown, plan]);
  const show3D = want3D && !!manifest && !!plan && (missing.length === 0 || ignoreMissing);
  const bar = want3D && manifest && missing.length > 0 && (
    <Missing3DBar names={missing.map((m) => m.label)} hiding={ignoreMissing} onToggle={() => setIgnoreMissing(!ignoreMissing)}
      className="mx-2 mt-2 shrink-0 text-xs" />
  );
  return (
    <div className={cn('flex h-full w-full flex-col', className)}>
      {bar /* in the flow above the scene: never covers the head */}
      <div className="relative min-h-0 flex-1">
      {show3D ? (
        <AvatarStage3D plan={plan} manifest={manifest} heightCm={heightCm} weightKg={weightKg} label={sceneLabel(visibleOutfit, lang)}
          onFail={onFail} onLost={onLost} onSlow={onSlow} probeFps={!auto && !force3D} />
      ) : want3D && !manifest && !error ? (
        <div className="absolute inset-0 flex items-center justify-center"><Loader size={32} label={t('common.loading')} /></div>
      ) : (
        <Avatar outfit={outfit} heightCm={heightCm} weightKg={weightKg} view={view} className="mx-auto" />
      )}
      {show3D && plan.bmiCapped && <p className="pointer-events-none absolute inset-x-0 bottom-1 text-center text-xs text-ink-mute">{t('avatar3d.bmiCap')}</p>}
      </div>
    </div>
  );
}
