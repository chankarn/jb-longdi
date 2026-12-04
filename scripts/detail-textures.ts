// Detail maps (US-46 AC4, US-47, US-48), drawn as SVG in the garment detail UV (TEXCOORD_1, see
// scripts/blender/lib/export.py detail_uv): x = angle around the body (front centre in the middle, sides at ¼ and ¾,
// back centre at the edges), y = base-state height (pants: manifest.detailFrame.v, tops: detailFrame.topV; top row =
// the upper bound). Style maps (detail-* shapes, every leg fit) and shape maps (a shape's own `detail`) share DRAW.
// Outputs public/3d/details/<style>/{tone,normal}.webp — tone multiplies the fabric colour (white = unchanged),
// normal is derived from a height map (stitches and pocket edges slightly raised).
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const W = 1024, H = 1024;
interface Frame { v: [number, number]; topV: [number, number]; neck: number; waist: number; pelvis: number; crotch: number }

/** Angle (deg, 0 = front centre, ±90 = sides, ±180 = back centre) → x px. */
const X = (deg: number) => ((deg / 180 + 1) / 2) * W;
const yOf = (v: [number, number]) => (z: number) => ((v[1] - z) / (v[1] - v[0])) * H;
const stitch = (d: string) => `<path d="${d}" class="st"/>`;
const edge = (d: string) => `<path d="${d}" class="ed"/>`;

/** Placket at the front centre of a top, from the front neckline down `depth` m, with `buttons` buttons (US-47 AC1). */
function placket(f: Frame, depth: number, buttons: number) {
  const Y = yOf(f.topV);
  const top = f.neck - 0.05, bot = top - depth, hw = 6; // front neckline ≈ neck joint − 4.7 cm (cuts.py _crew_neck); ±6° ≈ 1.5 cm
  const parts = [edge(`M${X(-hw)} ${Y(top)} V${Y(bot)} H${X(hw)} V${Y(top)}`),
    stitch(`M${X(-hw + 1.2)} ${Y(top)} V${Y(bot) - 4} H${X(hw - 1.2)} V${Y(top)}`)];
  for (let i = 0; i < buttons; i++) {
    const z = top - 0.022 - (i * (depth - 0.035)) / Math.max(1, buttons - 1);
    parts.push(`<ellipse cx="${X(0)}" cy="${Y(z)}" rx="8" ry="7" class="bt"/>`);
  }
  return parts.join('');
}

function pants(style: 'jeans' | 'chino', f: Frame) {
  const Y = yOf(f.v);
  const band = f.waist - 0.04; // waistband bottom edge
  const both = (deg: number, fn: (s: number) => string) => fn(deg) + fn(-deg);
  const parts: string[] = [];
  // waistband (both edges stitched) + side seams + belt loops
  parts.push(edge(`M0 ${Y(band)} H${W}`), stitch(`M0 ${Y(band) - 4} H${W}`), stitch(`M0 ${Y(f.waist) + 4} H${W}`));
  parts.push(both(90, (a) => edge(`M${X(a)} ${Y(band)} V${H}`)));
  for (const a of [20, 90, 150, 180]) parts.push(both(a, (s) => `<rect x="${X(s) - 6}" y="${Y(f.waist)}" width="12" height="${Y(band) - Y(f.waist) + 8}" class="loop"/>`));
  // fly (J stitch, left of the front centre) + centre back seam
  const flyBottom = f.crotch + 0.06;
  parts.push(stitch(`M${X(-7)} ${Y(band)} V${Y(flyBottom + 0.02)} Q${X(-7)} ${Y(flyBottom)} ${X(0)} ${Y(flyBottom)}`), edge(`M${X(0)} ${Y(band)} V${Y(f.crotch)}`));
  parts.push(both(180, (a) => edge(`M${X(a)} ${Y(band)} V${Y(f.crotch)}`)));
  if (style === 'jeans') {
    // scooped front pockets, back yoke, back patch pockets (pentagon), double stitching
    parts.push(both(1, (s) => {
      const a = (d: number) => X(s * d);
      return edge(`M${a(25)} ${Y(band)} Q${a(30)} ${Y(band - 0.075)} ${a(78)} ${Y(band - 0.08)}`)
        + stitch(`M${a(28)} ${Y(band)} Q${a(33)} ${Y(band - 0.07)} ${a(78)} ${Y(band - 0.075)}`);
    }));
    parts.push(both(1, (s) => edge(`M${X(s * 112)} ${Y(band - 0.05)} L${X(s * 180)} ${Y(band - 0.09)}`) + stitch(`M${X(s * 112)} ${Y(band - 0.057)} L${X(s * 180)} ${Y(band - 0.097)}`)));
    parts.push(both(1, (s) => {
      const c = 148 * s, top = band - 0.1, bot = top - 0.15, w = 16;
      const pts = `M${X(c - w)} ${Y(top)} L${X(c + w)} ${Y(top)} L${X(c + w)} ${Y(bot + 0.025)} L${X(c)} ${Y(bot)} L${X(c - w)} ${Y(bot + 0.025)} Z`;
      return `<path d="${pts}" class="pk"/>` + edge(pts) + stitch(`M${X(c - w + 1.2)} ${Y(top - 0.006)} L${X(c + w - 1.2)} ${Y(top - 0.006)}`);
    }));
  } else {
    // slanted front pockets, back welt pockets
    parts.push(both(1, (s) => edge(`M${X(s * 40)} ${Y(band)} L${X(s * 84)} ${Y(band - 0.15)}`) + stitch(`M${X(s * 42.5)} ${Y(band)} L${X(s * 86)} ${Y(band - 0.145)}`)));
    parts.push(both(1, (s) => {
      const c = 150 * s, z = band - 0.07, w = 13;
      return `<rect x="${X(c - w)}" y="${Y(z)}" width="${X(c + w) - X(c - w)}" height="${Y(z - 0.012) - Y(z)}" class="welt"/>`;
    }));
  }
  return parts.join('');
}

/** Every detail map by name (= its folder under public/3d/details). */
const DRAW: Record<string, (f: Frame) => string> = {
  jeans: (f) => pants('jeans', f),
  chino: (f) => pants('chino', f),
  henley: (f) => placket(f, 0.12, 3),
  polo: (f) => placket(f, 0.09, 2),
};

function svg(name: string, f: Frame, layer: 'tone' | 'height') {
  const css = layer === 'tone'
    ? '.st{fill:none;stroke:#8a8a8a;stroke-width:2.2;stroke-dasharray:5 3}.ed{fill:none;stroke:#9c9c9c;stroke-width:2.5}.loop{fill:#d8d8d8;stroke:#9c9c9c;stroke-width:1.5}.pk{fill:#f2f2f2}.welt{fill:#7d7d7d}.bt{fill:#ececec;stroke:#7a7a7a;stroke-width:2}'
    : '.st{fill:none;stroke:#fff;stroke-width:2.5;stroke-dasharray:5 3}.ed{fill:none;stroke:#fff;stroke-width:3}.loop{fill:#fff}.pk{fill:#5a5a5a}.welt{fill:#000;stroke:#fff;stroke-width:2}.bt{fill:#fff}';
  const bg = layer === 'tone' ? '#fff' : '#000';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><style>${css}</style><rect width="100%" height="100%" fill="${bg}"/>${DRAW[name](f)}</svg>`;
}

/** Tangent-space normal map (OpenGL / glTF: green = +v up) from a grayscale height map. */
async function normalFromHeight(height: Buffer, strength = 2.5) {
  const h = await sharp(height).greyscale().blur(1.2).raw().toBuffer({ resolveWithObject: true });
  const { width, height: ht } = h.info; const px = h.data;
  const out = Buffer.alloc(width * ht * 3);
  const at = (x: number, y: number) => px[Math.min(ht - 1, Math.max(0, y)) * width + ((x + width) % width)] / 255;
  for (let y = 0; y < ht; y++) for (let x = 0; x < width; x++) {
    const dx = (at(x + 1, y) - at(x - 1, y)) * strength, dy = (at(x, y - 1) - at(x, y + 1)) * strength;
    const len = Math.hypot(dx, dy, 1), i = (y * width + x) * 3;
    out[i] = Math.round(((-dx / len) * 0.5 + 0.5) * 255); out[i + 1] = Math.round(((-dy / len) * 0.5 + 0.5) * 255); out[i + 2] = Math.round(((1 / len) * 0.5 + 0.5) * 255);
  }
  return sharp(out, { raw: { width, height: ht, channels: 3 } });
}

export async function buildDetails(manifestPath = path.resolve('public/3d/manifest.json')) {
  let m: { detailFrame?: Frame; shapes: Record<string, { kind: string; detail?: { tone: string } }> };
  try { m = JSON.parse(await fs.readFile(manifestPath, 'utf8')); } catch { console.log('skip  details (no manifest.json)'); return; }
  if (!m.detailFrame) { console.log('skip  details (no detailFrame in manifest)'); return; }
  const names = new Set<string>();
  for (const [key, s] of Object.entries(m.shapes)) {
    if (s.kind === 'detail') names.add(key.replace(/^detail-/, ''));
    if (s.detail) names.add(s.detail.tone.split('/')[1]); // details/<name>/tone.webp
  }
  for (const style of names) {
    if (!DRAW[style]) throw new Error(`no detail drawing for "${style}" (scripts/detail-textures.ts DRAW)`);
    const out = path.resolve('public/3d/details', style);
    await fs.mkdir(out, { recursive: true });
    await sharp(Buffer.from(svg(style, m.detailFrame, 'tone'))).greyscale().webp({ quality: 85 }).toFile(path.join(out, 'tone.webp'));
    const height = await sharp(Buffer.from(svg(style, m.detailFrame, 'height'))).png().toBuffer();
    await (await normalFromHeight(height)).webp({ quality: 90 }).toFile(path.join(out, 'normal.webp'));
    console.log(`ok    detail ${style}`);
  }
}
