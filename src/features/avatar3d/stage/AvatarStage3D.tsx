'use client';
// The 3D avatar scene (US-38, US-41 – US-45, US-51). Loaded only through next/dynamic({ ssr: false }) from
// features/avatar3d/index.ts — the only folder allowed to import three / @react-three (importGuard.test.ts).
import * as React from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, OrbitControls, useProgress } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { RotateCcw, RotateCw, UserRound } from 'lucide-react';
import { Button } from '@/components/ui';
import { Loader } from '@/components/Loading';
import { useT } from '@/lib/i18n/client';
import { cn } from '@/lib/utils';
import type { Slot } from '@/features/match/types';
import { CAMERA_LIMITS, stepAzimuth } from '../camera';
import { heightAt, morphInfluences, type Morphs } from '../morph';
import { medianFps, shouldAutoFallback } from '../mode';
import type { Manifest3D } from '../manifest';
import type { Scene3DPlan } from '../scene';
import { Body, Cloth, Shoe } from './meshes';

export interface AvatarStage3DProps {
  plan: Scene3DPlan; manifest: Manifest3D; heightCm: number; weightKg: number; label: string;
  onFail: (slot: Slot | 'base' | 'body') => void; onLost: () => void; onSlow: () => void; probeFps: boolean; className?: string;
}

const REF_HEIGHT_M = 1.75;
const deg = (d: number) => (d * Math.PI) / 180;

/** Per-layer error boundary: a failed .glb/texture removes that layer and reports it (US-40 AC5). */
class LayerBoundary extends React.Component<{ onError: () => void; children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onError(); }
  render() { return this.state.failed ? null : this.props.children; }
}

/** WebGL context: dispose on unmount (US-50 AC4), report a lost context (PRD §6). */
function ContextGuard({ onLost }: { onLost: () => void }) {
  const gl = useThree((s) => s.gl);
  const cb = React.useRef(onLost);
  React.useEffect(() => { cb.current = onLost; }, [onLost]);
  React.useEffect(() => {
    const el = gl.domElement;
    let leaving = false;
    const lost = (e: Event) => { e.preventDefault(); if (!leaving) cb.current(); };
    el.addEventListener('webglcontextlost', lost);
    // only on unmount: release the context (a callback change must never kill a live renderer)
    return () => { leaving = true; el.removeEventListener('webglcontextlost', lost); gl.dispose(); gl.forceContextLoss(); };
  }, [gl]);
  return null;
}

/** Mounted once the scene has loaded (loading and decoding frames would make any device look slow). Collects frame times for 3 s, then asks the parent to fall back if the median is above 50 ms (US-39 AC3). */
function FpsProbe({ onDone }: { onDone: (slow: boolean) => void }) {
  const times = React.useRef<number[]>([]);
  const start = React.useRef<number | null>(null);
  const done = React.useRef(false);
  useFrame((_, delta) => {
    if (done.current) return;
    const now = performance.now();
    start.current ??= now;
    times.current.push(delta * 1000);
    if (now - start.current > 3000) { done.current = true; onDone(shouldAutoFallback(times.current.slice(5), false)); }
  });
  return null;
}

/** `?fps=1` (SA_BLUEPRINT §11): median fps of the last 60 frames, reported once a second. */
function FpsMeter({ onFps }: { onFps: (fps: number) => void }) {
  const times = React.useRef<number[]>([]);
  const last = React.useRef(0);
  useFrame((_, delta) => {
    times.current.push(delta * 1000);
    if (times.current.length > 60) times.current.shift();
    const now = performance.now();
    if (now - last.current >= 1000) { last.current = now; onFps(Math.round(medianFps(times.current))); }
  });
  return null;
}

/** Mounted inside the Suspense boundary: runs once everything above it has loaded. */
function Loaded({ onLoaded }: { onLoaded: () => void }) {
  const invalidate = useThree((s) => s.invalidate);
  React.useEffect(() => { onLoaded(); invalidate(); }, [onLoaded, invalidate]);
  return null;
}

function Avatar({ plan, manifest, morphs, onFail }: { plan: Scene3DPlan; manifest: Manifest3D; morphs: Morphs; onFail: AvatarStage3DProps['onFail'] }) {
  const s = morphs.height_up - morphs.height_down;
  const heightFactor = heightAt(manifest.heights, s) / heightAt(manifest.heights, 0);
  const scale = { girth: manifest.girth, heightFactor };
  // the avatar stands on its soles: raise it by the worn shoe's lift (scripts/blender/lib/shoes.py floor_lift)
  const lift = plan.lift ? plan.lift.base + (Object.keys(morphs) as (keyof Morphs)[]).reduce((a, k) => a + morphs[k] * plan.lift![k], 0) : 0;
  return (
    <group position={[0, lift, 0]}>
      <LayerBoundary onError={() => onFail('body')}><Body file={plan.body.file} morphs={morphs} showFeet={!plan.hideFeet} /></LayerBoundary>
      {plan.layers.map((l) => (
        <LayerBoundary key={`${l.slot}:${l.file}:${l.detail?.tone ?? ''}:${l.material}`} onError={() => onFail(l.slot)}>
          {l.slot === 'shoes' ? <Shoe layer={l} morphs={morphs} manifest={manifest} /> : <Cloth layer={l} morphs={morphs} scale={scale} />}
        </LayerBoundary>
      ))}
    </group>
  );
}

export default function AvatarStage3D({ plan, manifest, heightCm, weightKg, label, onFail, onLost, onSlow, probeFps, className }: AvatarStage3DProps) {
  const t = useT();
  const morphs = React.useMemo(() => morphInfluences(heightCm, weightKg, manifest.heights), [heightCm, weightKg, manifest.heights]);
  const h = heightAt(manifest.heights, morphs.height_up - morphs.height_down) / 100;
  const k = h / REF_HEIGHT_M;
  // keep the previous outfit on screen while new files load (US-41 AC2)
  const shown = React.useDeferredValue(plan);
  const switching = shown !== plan;
  const { active, progress } = useProgress();
  const [ready, setReady] = React.useState(false);
  const loaded = React.useCallback(() => setReady(true), []);
  const [probing, setProbing] = React.useState(probeFps);
  const [showFps] = React.useState(() => new URLSearchParams(window.location.search).get('fps') === '1');
  const [fps, setFps] = React.useState<number | null>(null);
  const controls = React.useRef<OrbitControlsImpl | null>(null);
  const reduce = React.useSyncExternalStore(
    (cb) => { const m = window.matchMedia('(prefers-reduced-motion: reduce)'); m.addEventListener('change', cb); return () => m.removeEventListener('change', cb); },
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches, () => true,
  );
  const anim = React.useRef<{ frame: number; target: number } | null>(null);

  const rotateTo = (target: number) => {
    const c = controls.current; if (!c) return;
    if (anim.current) cancelAnimationFrame(anim.current.frame);
    const from = c.getAzimuthalAngle();
    let d = target - from; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI;
    if (reduce) { c.setAzimuthalAngle(target); c.update(); anim.current = null; return; }
    const t0 = performance.now();
    const step = (now: number) => {
      const p = Math.min(1, (now - t0) / 200), e = 1 - (1 - p) ** 3;
      c.setAzimuthalAngle(from + d * e); c.update();
      if (p < 1) anim.current = { frame: requestAnimationFrame(step), target }; else anim.current = null;
    };
    anim.current = { frame: requestAnimationFrame(step), target };
  };
  // quick repeated clicks step from the pending target, not from the angle half-way through the animation
  const rotate = (dir: -1 | 1) => { const c = controls.current; if (c) rotateTo(stepAzimuth(anim.current?.target ?? c.getAzimuthalAngle(), dir)); };
  const zoom = (f: number) => {
    const c = controls.current; if (!c) return;
    const cam = c.object, v = cam.position.clone().sub(c.target);
    v.setLength(THREE.MathUtils.clamp(v.length() * f, CAMERA_LIMITS.minDistance * k, CAMERA_LIMITS.maxDistance * k));
    cam.position.copy(c.target).add(v); c.update();
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowLeft') rotate(-1); else if (e.key === 'ArrowRight') rotate(1); else if (e.key === 'Home') rotateTo(0);
    else if (e.key === '+' || e.key === '=') zoom(0.87); else if (e.key === '-') zoom(1.15); else return;
    e.preventDefault();
  };

  return (
    <div className={cn('relative h-full w-full', className)}>
      <div className="absolute inset-0 touch-none" role="img" aria-label={label} tabIndex={0} onKeyDown={onKey}>
        <Canvas
          frameloop={probing || showFps ? 'always' : 'demand'} dpr={[1, 2]} gl={{ antialias: true, alpha: true }}
          camera={{ fov: 35, near: 0.05, far: 20, position: [0, h * 0.5, 3.35 * k] }}
        >
          <ContextGuard onLost={onLost} />
          <hemisphereLight args={[0xffffff, 0xffffff, 0.6]} />
          <directionalLight position={[-2.2, 3.5, 3]} intensity={1.6} />
          <directionalLight position={[0, 2.5, -3.5]} intensity={0.8} />
          <React.Suspense fallback={null}>
            <Avatar plan={shown} manifest={manifest} morphs={morphs} onFail={onFail} />
            <Loaded onLoaded={loaded} />
          </React.Suspense>
          <ContactShadows position={[0, 0, 0]} opacity={0.35} scale={2.4 * k} blur={2.5} far={1.2} />
          <OrbitControls
            ref={controls} makeDefault target={[0, h * 0.44, 0]} enablePan={false} autoRotate={false}
            minPolarAngle={deg(CAMERA_LIMITS.minPolarDeg)} maxPolarAngle={deg(CAMERA_LIMITS.maxPolarDeg)}
            minDistance={CAMERA_LIMITS.minDistance * k} maxDistance={CAMERA_LIMITS.maxDistance * k}
          />
          {showFps && <FpsMeter onFps={setFps} />}
          {probing && ready && <FpsProbe onDone={(slow) => { setProbing(false); if (slow) onSlow(); }} />}
        </Canvas>
      </div>
      {!ready && (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 text-sm text-ink-mute">
          <Loader size={32} />
          <span>{t('avatar3d.loading', { pct: Math.round(progress) })}</span>
        </div>
      )}
      {showFps && fps !== null && <p className="pointer-events-none absolute left-2 top-2 text-xs text-ink-mute" aria-hidden>{fps} fps</p>}
      {ready && (active || switching) && <Loader size={18} className="pointer-events-none absolute right-3 top-3" label={t('common.loading')} />}
      <div className="absolute bottom-2 right-2 flex gap-1">
        {([['rotateLeft', RotateCcw, () => rotate(-1)], ['front', UserRound, () => rotateTo(0)], ['rotateRight', RotateCw, () => rotate(1)]] as const).map(([key, Icon, fn]) => (
          <Button key={key} type="button" variant="outline" size="sm" className="h-11 w-11 bg-surface/90 p-0" aria-label={t(`avatar3d.${key}`)} title={t(`avatar3d.${key}`)} onClick={fn}>
            <Icon className="h-5 w-5" aria-hidden />
          </Button>
        ))}
      </div>
    </div>
  );
}
