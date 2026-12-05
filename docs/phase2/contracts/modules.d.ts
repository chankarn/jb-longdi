// ลองดิ Phase 2 — module contracts for the 3D avatar. Phase 1 contracts (docs/contracts/*) still apply.
// See docs/phase2/SA_BLUEPRINT.md §4.

import type { Outfit, Slot, PatternKey, MaterialKey } from '../../contracts/modules';

// ---------- Data ----------
export interface ManifestShape {
  file?: string; slot: Slot | 'base'; kind: 'shape' | 'detail'; vertices?: number; bytes?: number;
  hidesFeet?: boolean; soleHex?: string;
  /** shoes: how far the avatar is raised while worn (m): base + Σ influence × per-morph delta */
  lift?: Lift;
  /** detail styles: tone/normal per leg-fit shape (LEG_FITS) */
  maps?: Record<string, { tone: string; normal: string }>;
  /** a shape's own detail map in its detail UV (henley/polo placket, cargo-shorts pockets) */
  detail?: { tone: string; normal: string };
}
export interface Manifest3D {
  version: 1; generatedBy: string; morphs: MorphName[];
  /** [s, cm]: s = height_up − height_down influence (−1…1), cm measured on the blended mesh */
  heights: [number, number][];
  /** waist girth ratio vs base at weight_up = 1 and weight_down = 1 (pattern scale compensation) */
  girth: { up: number; down: number };
  shoeTextures?: Record<string, { diffuse: string; normal: string | null }>;
  body: { file: string; vertices: number; bytes: number };
  shapes: Record<string, ManifestShape>;
}
export interface Lift { base: number; height_up: number; height_down: number; weight_up: number; weight_down: number }
export type MorphName = 'height_up' | 'height_down' | 'weight_up' | 'weight_down';
export type Morphs = Record<MorphName, number>;
export interface Catalog3D {
  styles: { key: string; asset3d: string | null; nameTh: string }[];
  fits: { key: string; asset3d: string | null; nameTh: string }[];
}
export interface Layer3D {
  /** base = the grey boxers, drawn when no bottom is visible (US-38 AC6) */
  slot: Slot | 'base'; order: number; file: string; detail?: { tone: string; normal: string };
  primary: string; secondary: string | null; pattern: PatternKey; material: MaterialKey; soleHex?: string; label: string;
}
export interface Scene3DPlan {
  body: { file: string }; layers: Layer3D[]; hideFeet: boolean; lift: Lift | null;
  missing: { slot: Slot; label: string }[]; bmiCapped: boolean;
}
export type AvatarMode = '2d' | '3d';

// ---------- Server query (changed) ----------
/** getCatalog() from Phase 1 now also returns asset3d on styles and fits; this picks the 3D view of it.
 *  @stories US-37 */
export declare function toCatalog3D(catalog: unknown): Catalog3D;

// ---------- Pure modules (src/features/avatar3d/*) ----------
/** zod-validated parse; rejects absolute or parent paths.
 *  @stories US-35, US-37 */
export declare function parseManifest(json: unknown): Manifest3D;
/** fetch('/3d/manifest.json') once per page load (module cache).
 *  @stories US-35, US-37, US-40 */
export declare function loadManifest(): Promise<Manifest3D>;
/** Outfit (Phase 1) → what the 3D stage draws; missing lists slots without a 3D shape.
 *  @stories US-37, US-40, US-41, US-42, US-46, US-47, US-48, US-49, US-50, US-53, US-54 */
export declare function toScene3D(
  outfit: Outfit, catalog: Catalog3D, manifest: Manifest3D,
  view: { mode: 'all' | 'solo'; soloSlot?: Slot },
  opts: { ignoreMissing: boolean; heightCm: number; weightKg: number },
): Scene3DPlan;
/** Height/weight → morph influences; piecewise-linear over manifest.heights; BMI 15–32 real, 32–45 extrapolated to 2.
 *  @stories US-38 */
export declare function morphInfluences(heightCm: number, weightKg: number, heights: [number, number][]): Morphs;
/** true when BMI > 45 (show "หุ่นแสดงได้ถึง BMI 45").
 *  @stories US-38 */
export declare function bmiNotice(heightCm: number, weightKg: number): boolean;
/** '#RRGGBB' (sRGB) → linear RGB 0–1 for the shader, converted once.
 *  @stories US-43 */
export declare function hexToLinear(hex: string): [number, number, number];
/** Lower HSL lightness by `amount` of its value (−0.25 = 25% darker).
 *  @stories US-44 */
export declare function shade(hex: string, amount: number): string;
/** Shader uniforms for a layer's pattern, with morph scale compensation.
 *  @stories US-44 */
export declare function patternUniforms(
  layer: Pick<Layer3D, 'pattern' | 'primary' | 'secondary'>, morphs: Morphs,
  scale: { girth: { up: number; down: number }; heightFactor: number },
):{ uPattern: 0 | 1 | 2 | 3; uC1: [number, number, number]; uC2: [number, number, number]; uPeriod: number; uScale: [number, number] };
/** Stored value + WebGL2 support → starting mode.
 *  @stories US-39 */
export declare function initialMode(stored: string | null, webgl2: boolean): { mode: AvatarMode; canUse3D: boolean };
/** Median frame time over the first 3 s > 50 ms and not auto-switched before → fall back to 2D.
 *  @stories US-39 */
export declare function shouldAutoFallback(frameMs: number[], alreadyAuto: boolean): boolean;
/** Text description of the outfit for the canvas aria-label.
 *  @stories US-45 */
export declare function sceneLabel(outfit: Outfit, locale: 'th' | 'en'): string;
/** Camera limits (polar 10°–100°, zoom full body ↔ upper half) and 45° steps for the rotate buttons.
 *  @stories US-45 */
export declare const CAMERA_LIMITS: { minPolarDeg: number; maxPolarDeg: number; minDistance: number; maxDistance: number };
/** @stories US-45 */
export declare function stepAzimuth(currentRad: number, dir: -1 | 1): number;

// ---------- Components (client) ----------
/** Loaded only via next/dynamic({ ssr: false }); the only place that imports three / R3F.
 *  @stories US-38, US-41, US-42, US-43, US-44, US-45, US-51 */
export declare function AvatarStage3D(props: {
  plan: Scene3DPlan; manifest: Manifest3D; heightCm: number; weightKg: number;
  onFail: (slot: Slot | 'base' | 'body') => void; onLost: () => void; onSlow: () => void; label: string; probeFps: boolean;
}): unknown;
/** `?fps=1` readout: fps from the median of the given frame times (ms); 0 with none.
 *  @stories US-51 */
export declare function medianFps(frameMs: number[]): number;
/** 2D/3D switch + fallback bar; used by the dress-up page and the outfit dialog.
 *  @stories US-39, US-40 */
export declare function AvatarView(props: {
  outfit: Outfit; catalog: Catalog3D; heightCm: number; weightKg: number; view: { mode: 'all' | 'solo'; soloSlot?: Slot }; force3D?: boolean;
}): unknown;
/** 2D / 3D switch: remembered choice, 3D disabled with a tooltip without WebGL2.
 *  @stories US-39 */
export declare function ModeSwitch(props: { className?: string }): unknown;
/** manifest.json as React state, fetched only when 3D is wanted.
 *  @stories US-39, US-40 */
export declare function useManifest(enabled: boolean): { manifest: Manifest3D | null; error: boolean };
/** Height (cm) the avatar shows at signed height influence s.
 *  @stories US-38 */
export declare function heightAt(heights: [number, number][], s: number): number;
/** Secondary colour a piece shows: its own, else the primary 25 % darker for stripe/check/print (amend A4), else the primary.
 *  @stories US-44 */
export declare function secondaryHex(primary: string, secondary: string | null | undefined, pattern: string): string;
/** "ดู 3D" dialog on the outfits page; releases the WebGL context on close.
 *  @stories US-50 */
export declare function Outfit3DDialog(props: {
  open: boolean; onClose: () => void; outfitId: number; outfit: Outfit; name: string; tags: string[]; missingLabels: string[];
  catalog: Catalog3D; profile: { heightCm: number; weightKg: number };
}): unknown;

// ---------- Offline (scripts/blender, run inside Blender) ----------
/** build.py: body + every SHAPES entry → public/3d/*.glb + manifest.json.
 *  @stories US-35, US-46, US-47, US-48, US-49, US-53, US-54 */
export declare function run3dBuild(args: { out: string; only?: string[] }): void;
/** check.py: poke-through at 6 sizes × layer pairs → docs/phase2/CHECK_3D.md; exit 1 on any poke.
 *  @stories US-36, US-46, US-49, US-53, US-54 */
export declare function run3dCheck(args: { manifest: string }): { pokes: number };
/** Cloth-sim settings per loose shape (lib/cloth.py). */
export interface ClothSpec { frames: number; seed: number; quality: number; pressure?: number }
/** Cloth sim per morph state with fixed frames + seed → 5 morph targets on one mesh.
 *  @stories US-52, US-53, US-54 */
export declare function simulateCloth(key: string, spec: ClothSpec): void;
