// Small 3D catalog + manifest for scene tests (keys follow seed-data ASSET_3D; pants-jogger is a fixture-only shape).
import type { Catalog3D, Manifest3D } from '@/features/avatar3d/manifest';
import type { Piece } from '@/features/match/types';

export const CATALOG3D: Catalog3D = {
  styles: [
    { key: 'tshirt_crew', nameTh: 'เสื้อยืดคอกลม', asset3d: 'tee-crew' },
    { key: 'tshirt_henley', nameTh: 'เฮนลีย์', asset3d: 'tee-henley' },
    { key: 'shorts_cargo', nameTh: 'คาร์โก้ขาสั้น', asset3d: 'shorts-cargo' },
    { key: 'jeans', nameTh: 'ยีนส์', asset3d: 'detail-jeans' },
    { key: 'slacks_pleated', nameTh: 'สแล็คจีบหน้า', asset3d: null },
    { key: 'jogger', nameTh: 'จ็อกเกอร์', asset3d: 'pants-jogger' },
    { key: 'shorts_chino', nameTh: 'ชิโน่สั้น', asset3d: null },
    { key: 'blazer', nameTh: 'เบลเซอร์', asset3d: null },
    { key: 'canvas_low', nameTh: 'ผ้าใบหุ้มส้นเตี้ย (low-top)', asset3d: 'shoe-canvas-low' },
    { key: 'slide', nameTh: 'รองเท้าแตะ', asset3d: 'shoe-not-built-yet' },
  ],
  fits: [
    { key: 'straight', nameTh: 'ทรงตรง', asset3d: 'pants-straight' },
    { key: 'skinny', nameTh: 'สกินนี่', asset3d: 'pants-skinny' },
    { key: 'wide', nameTh: 'ขากว้าง', asset3d: null },
  ],
};

const LIFT = { base: 0.016, height_up: 0.007, height_down: -0.002, weight_up: -0.001, weight_down: -0.001 };
export const MANIFEST3D: Manifest3D = {
  version: 1, generatedBy: 'scripts/blender/build.py@test', morphs: ['height_down', 'height_up', 'weight_down', 'weight_up'],
  heights: [[-1, 127.3], [0, 162.87], [1, 233.04]], girth: { up: 1.01, down: 0.99 },
  body: { file: 'body.glb', vertices: 1, bytes: 1 },
  shapes: {
    boxers: { file: 'garments/boxers.glb', slot: 'base', kind: 'shape' },
    'tee-crew': { file: 'garments/tee-crew.glb', slot: 'top', kind: 'shape' },
    'tee-henley': { file: 'garments/tee-henley.glb', slot: 'top', kind: 'shape', detail: { tone: 'details/henley/tone.webp', normal: 'details/henley/normal.webp' } },
    'shorts-cargo': { file: 'garments/shorts-cargo.glb', slot: 'bottom', kind: 'shape', detail: { tone: 'details/shorts-cargo/tone.webp', normal: 'details/shorts-cargo/normal.webp' } },
    'pants-straight': { file: 'garments/pants-straight.glb', slot: 'bottom', kind: 'shape' },
    'pants-skinny': { file: 'garments/pants-skinny.glb', slot: 'bottom', kind: 'shape' },
    'pants-jogger': { file: 'garments/pants-jogger.glb', slot: 'bottom', kind: 'shape' },
    'detail-jeans': {
      slot: 'bottom', kind: 'detail',
      maps: { 'pants-straight': { tone: 'details/jeans/tone.webp', normal: 'details/jeans/normal.webp' }, 'pants-skinny': { tone: 'details/jeans/tone.webp', normal: 'details/jeans/normal.webp' } },
    },
    'shoe-canvas-low': { file: 'shoes/shoe-canvas-low.glb', slot: 'shoes', kind: 'shape', hidesFeet: true, soleHex: '#F2F0EA', lift: LIFT },
  },
};

export const piece = (slot: Piece['slot'], styleKey: string, extra: Partial<Piece> = {}): Piece => ({
  slot, styleKey, isShorts: false, fitKey: null, formality: 2, label: styleKey,
  primary: { hex: '#1F3A5F', isNeutral: false }, secondary: null, pattern: 'plain', material: 'fabric', trial: false, ...extra,
});
