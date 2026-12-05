// public/3d/manifest.json (written by scripts/blender/build.py) — schema v1, SA_BLUEPRINT §3.2. Pure, no three.
import { z } from 'zod';

/** Relative path inside public/3d: no drive letter, no leading slash, no parent segments. */
const relPath = (ext: RegExp) => z.string().regex(ext).refine((p) => !/^[\\/]|^[A-Za-z]:|(^|[\\/])\.\.([\\/]|$)|:/.test(p), 'relative path inside public/3d');
const glb = relPath(/\.glb$/);
const webp = relPath(/\.webp$/);
const morphDelta = z.object({ base: z.number(), height_up: z.number(), height_down: z.number(), weight_up: z.number(), weight_down: z.number() });

const shape = z.object({
  file: glb.optional(), slot: z.enum(['top', 'outer', 'bottom', 'shoes', 'base']), kind: z.enum(['shape', 'detail']),
  vertices: z.number().optional(), bytes: z.number().optional(), hidesFeet: z.boolean().optional(),
  soleHex: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(), lift: morphDelta.optional(),
  maps: z.record(z.object({ tone: webp, normal: webp })).optional(),
  /** the shape's own detail map (henley placket, cargo-shorts pockets) in its detail UV */
  detail: z.object({ tone: webp, normal: webp }).optional(),
}).refine((s) => (s.kind === 'shape' ? !!s.file : !!s.maps), 'shape needs file, detail needs maps');

export const Manifest3DSchema = z.object({
  version: z.literal(1), generatedBy: z.string(), morphs: z.array(z.string()),
  heights: z.array(z.tuple([z.number(), z.number()])).min(2),
  girth: z.object({ up: z.number(), down: z.number() }),
  body: z.object({ file: glb, vertices: z.number(), bytes: z.number() }),
  shapes: z.record(shape),
  shoeTextures: z.record(z.object({ diffuse: z.string(), normal: z.string().nullable() })).optional(),
});
export type Manifest3D = z.infer<typeof Manifest3DSchema>;
export type ManifestShape = Manifest3D['shapes'][string];
export type Lift = z.infer<typeof morphDelta>;

/** What the 3D view needs from the catalog (getCatalog() + asset3d). */
export interface Catalog3D {
  styles: { key: string; nameTh: string; asset3d: string | null }[];
  fits: { key: string; nameTh: string; asset3d: string | null }[];
}
export const toCatalog3D = (c: { styles: Catalog3D['styles']; fits: Catalog3D['fits'] }): Catalog3D => ({
  styles: c.styles.map(({ key, nameTh, asset3d }) => ({ key, nameTh, asset3d })),
  fits: c.fits.map(({ key, nameTh, asset3d }) => ({ key, nameTh, asset3d })),
});

export function parseManifest(json: unknown): Manifest3D {
  return Manifest3DSchema.parse(json);
}

let cached: Promise<Manifest3D> | null = null;
/** fetch('/3d/manifest.json') once per page load. A failed load is not cached, so a retry can succeed. */
export function loadManifest(): Promise<Manifest3D> {
  cached ??= fetch('/3d/manifest.json').then(async (r) => {
    if (!r.ok) throw new Error(`manifest ${r.status}`);
    return parseManifest(await r.json());
  }).catch((e) => { cached = null; throw e; });
  return cached;
}
