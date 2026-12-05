// Seed catalog (PRD US-02, SA_BLUEPRINT §3.4). Keys are stable: renderers and saved data refer to them (ADR-1).

export const CATEGORIES = [
  { key: 'top', nameTh: 'เสื้อ', nameEn: 'Tops', layerOrder: 30 },
  { key: 'outer', nameTh: 'ตัวนอก', nameEn: 'Outerwear', layerOrder: 40 },
  { key: 'bottom', nameTh: 'กางเกง', nameEn: 'Bottoms', layerOrder: 20 },
  { key: 'shoes', nameTh: 'รองเท้า', nameEn: 'Shoes', layerOrder: 10 },
] as const;

export type CategoryKey = (typeof CATEGORIES)[number]['key'];

type StyleSeed = { key: string; nameTh: string; nameEn: string; formality: number; isShorts?: boolean };
type Group = { category: CategoryKey; groupTh: string; groupEn: string; styles: StyleSeed[] };

export const STYLE_GROUPS: Group[] = [
  { category: 'top', groupTh: 'เสื้อยืด', groupEn: 'T-shirts', styles: [
    { key: 'tshirt_crew', nameTh: 'เสื้อยืดคอกลม', nameEn: 'Crew-neck tee', formality: 1 },
    { key: 'tshirt_vneck', nameTh: 'เสื้อยืดคอวี', nameEn: 'V-neck tee', formality: 1 },
    { key: 'tshirt_scoop', nameTh: 'เสื้อยืดคอยู', nameEn: 'Scoop-neck tee', formality: 1 },
    { key: 'tshirt_henley', nameTh: 'เสื้อเฮนลีย์', nameEn: 'Henley', formality: 2 },
    { key: 'tank', nameTh: 'เสื้อกล้าม/แขนกุด', nameEn: 'Tank top', formality: 1 },
    { key: 'tshirt_oversized', nameTh: 'เสื้อยืด oversized', nameEn: 'Oversized tee', formality: 1 },
    { key: 'tshirt_longsleeve', nameTh: 'เสื้อยืดแขนยาว', nameEn: 'Long-sleeve tee', formality: 2 },
  ] },
  { category: 'top', groupTh: 'เชิ้ต', groupEn: 'Shirts', styles: [
    { key: 'shirt_point', nameTh: 'เชิ้ตคอปกปกติ', nameEn: 'Point-collar shirt', formality: 4 },
    { key: 'shirt_oxford', nameTh: 'เชิ้ต Oxford/button-down', nameEn: 'Oxford button-down', formality: 3 },
    { key: 'shirt_mandarin', nameTh: 'เชิ้ตคอจีน', nameEn: 'Mandarin-collar shirt', formality: 3 },
    { key: 'shirt_cuban', nameTh: 'เชิ้ตฮาวาย/Cuban collar', nameEn: 'Cuban-collar shirt', formality: 2 },
    { key: 'shirt_denim', nameTh: 'เชิ้ตเดนิม', nameEn: 'Denim shirt', formality: 2 },
  ] },
  { category: 'top', groupTh: 'โปโล', groupEn: 'Polos', styles: [
    { key: 'polo_short', nameTh: 'โปโลแขนสั้น', nameEn: 'Short-sleeve polo', formality: 2 },
    { key: 'polo_long', nameTh: 'โปโลแขนยาว', nameEn: 'Long-sleeve polo', formality: 3 },
    { key: 'polo_knit', nameTh: 'โปโลถัก', nameEn: 'Knit polo', formality: 3 },
  ] },
  { category: 'top', groupTh: 'คอสูง', groupEn: 'High necks', styles: [
    { key: 'turtleneck', nameTh: 'คอเต่า', nameEn: 'Turtleneck', formality: 4 },
    { key: 'mockneck', nameTh: 'คอเต่าครึ่ง', nameEn: 'Mock neck', formality: 3 },
  ] },
  { category: 'outer', groupTh: 'ตัวนอก', groupEn: 'Outerwear', styles: [
    { key: 'sweater', nameTh: 'สเวตเตอร์', nameEn: 'Sweater', formality: 3 },
    { key: 'sweatshirt', nameTh: 'สเวตเชิ้ต', nameEn: 'Sweatshirt', formality: 1 },
    { key: 'hoodie', nameTh: 'ฮู้ด', nameEn: 'Hoodie', formality: 1 },
    { key: 'cardigan', nameTh: 'คาร์ดิแกน', nameEn: 'Cardigan', formality: 3 },
    { key: 'jacket_denim', nameTh: 'แจ็กเก็ตยีนส์', nameEn: 'Denim jacket', formality: 2 },
    { key: 'bomber', nameTh: 'บอมเบอร์', nameEn: 'Bomber', formality: 2 },
    { key: 'coach', nameTh: 'โค้ชแจ็กเก็ต', nameEn: 'Coach jacket', formality: 2 },
    { key: 'varsity', nameTh: 'วาร์ซิตี้', nameEn: 'Varsity jacket', formality: 2 },
    { key: 'jacket_leather', nameTh: 'แจ็กเก็ตหนัง', nameEn: 'Leather jacket', formality: 3 },
    { key: 'blazer', nameTh: 'เบลเซอร์', nameEn: 'Blazer', formality: 5 },
    { key: 'overshirt', nameTh: 'โอเวอร์เชิ้ต', nameEn: 'Overshirt', formality: 2 },
  ] },
  { category: 'bottom', groupTh: 'ขายาว', groupEn: 'Trousers', styles: [
    { key: 'jeans', nameTh: 'ยีนส์', nameEn: 'Jeans', formality: 2 },
    { key: 'cargo', nameTh: 'คาร์โก้', nameEn: 'Cargo pants', formality: 1 },
    { key: 'chino', nameTh: 'ชิโน่', nameEn: 'Chinos', formality: 3 },
    { key: 'jogger', nameTh: 'จ็อกเกอร์', nameEn: 'Joggers', formality: 1 },
    { key: 'sweatpants', nameTh: 'กางเกงวอร์ม', nameEn: 'Sweatpants', formality: 1 },
    { key: 'slacks_pleated', nameTh: 'สแล็คจีบหน้า', nameEn: 'Pleated slacks', formality: 5 },
  ] },
  { category: 'bottom', groupTh: 'ขาสั้น', groupEn: 'Shorts', styles: [
    { key: 'shorts_chino', nameTh: 'ชิโน่สั้น', nameEn: 'Chino shorts', formality: 2, isShorts: true },
    { key: 'shorts_cargo', nameTh: 'คาร์โก้สั้น', nameEn: 'Cargo shorts', formality: 1, isShorts: true },
    { key: 'shorts_sport', nameTh: 'ขาสั้นกีฬา', nameEn: 'Sport shorts', formality: 1, isShorts: true },
  ] },
  { category: 'shoes', groupTh: 'ผ้าใบเรียบ', groupEn: 'Canvas', styles: [
    { key: 'canvas_low', nameTh: 'ผ้าใบหุ้มส้นเตี้ย (low-top)', nameEn: 'Low-top canvas', formality: 1 },
    { key: 'canvas_high', nameTh: 'ผ้าใบหุ้มข้อ (high-top)', nameEn: 'High-top canvas', formality: 1 },
    { key: 'slipon', nameTh: 'สลิปออน', nameEn: 'Slip-on', formality: 1 },
  ] },
  { category: 'shoes', groupTh: 'สปอร์ต', groupEn: 'Sport', styles: [
    { key: 'running', nameTh: 'รองเท้าวิ่ง', nameEn: 'Running shoes', formality: 1 },
    { key: 'court', nameTh: 'คอร์ตสนีกเกอร์', nameEn: 'Court sneakers', formality: 2 },
    { key: 'chunky', nameTh: 'chunky/dad shoes', nameEn: 'Chunky sneakers', formality: 1 },
  ] },
  { category: 'shoes', groupTh: 'ทางการ/กึ่งทางการ', groupEn: 'Dress', styles: [
    { key: 'loafer', nameTh: 'โลฟเฟอร์', nameEn: 'Loafers', formality: 4 },
    { key: 'derby', nameTh: 'ดาร์บี้', nameEn: 'Derby', formality: 5 },
    { key: 'oxford_shoe', nameTh: 'อ็อกซ์ฟอร์ด', nameEn: 'Oxford shoes', formality: 5 },
    { key: 'chelsea', nameTh: 'เชลซีบูท', nameEn: 'Chelsea boots', formality: 4 },
  ] },
  { category: 'shoes', groupTh: 'ลำลอง', groupEn: 'Casual', styles: [
    { key: 'slide', nameTh: 'รองเท้าแตะ', nameEn: 'Slides', formality: 1 },
    { key: 'sandal', nameTh: 'รัดส้น', nameEn: 'Sandals', formality: 1 },
  ] },
];

/** Asset path convention (SA_BLUEPRINT §6): long trousers = fit silhouette + style detail layer. */
export function styleAsset(category: CategoryKey, key: string) {
  return category === 'bottom' ? `bottom/styles/${key}.svg` : `${category}/${key}.svg`;
}

export const FITS = [
  { key: 'skinny', nameTh: 'สกินนี่', nameEn: 'Skinny' },
  { key: 'slim', nameTh: 'สลิม', nameEn: 'Slim' },
  { key: 'straight', nameTh: 'ทรงตรง', nameEn: 'Straight' },
  { key: 'tapered', nameTh: 'เทเปอร์', nameEn: 'Tapered' },
  { key: 'wide', nameTh: 'ขากว้าง', nameEn: 'Wide / relaxed' },
  { key: 'bootcut', nameTh: 'บูทคัท', nameEn: 'Bootcut' },
  { key: 'flare', nameTh: 'ขาม้า', nameEn: 'Flare' },
  { key: 'baggy', nameTh: 'แบ็กกี้/บอลลูน', nameEn: 'Baggy / balloon' },
] as const;

export const PATTERNS = [
  { key: 'plain', nameTh: 'เรียบ', nameEn: 'Plain', asset2d: null },
  { key: 'stripe', nameTh: 'ลายทาง', nameEn: 'Stripe', asset2d: 'pat-stripe' },
  { key: 'check', nameTh: 'ลายสก็อต', nameEn: 'Check', asset2d: 'pat-check' },
  { key: 'print', nameTh: 'ลายพิมพ์', nameEn: 'Print', asset2d: 'pat-print' },
  { key: 'other', nameTh: 'ลายอื่นๆ', nameEn: 'Other', asset2d: 'pat-other' },
] as const;

export const MATERIALS = [
  { key: 'fabric', nameTh: 'ผ้าทั่วไป', nameEn: 'Fabric', categoryKeys: ['top', 'outer', 'bottom', 'shoes'], asset2d: null },
  { key: 'denim', nameTh: 'เดนิม', nameEn: 'Denim', categoryKeys: ['top', 'outer', 'bottom'], asset2d: 'mat-denim' },
  { key: 'knit', nameTh: 'ไหมพรม/ถัก', nameEn: 'Knit', categoryKeys: ['top', 'outer'], asset2d: 'mat-knit' },
  { key: 'corduroy', nameTh: 'ลูกฟูก', nameEn: 'Corduroy', categoryKeys: ['outer', 'bottom'], asset2d: 'mat-corduroy' },
  { key: 'linen', nameTh: 'ลินิน', nameEn: 'Linen', categoryKeys: ['top', 'bottom'], asset2d: 'mat-linen' },
  { key: 'nylon', nameTh: 'ไนลอน/ร่ม', nameEn: 'Nylon', categoryKeys: ['outer', 'bottom'], asset2d: 'mat-nylon' },
  { key: 'fleece', nameTh: 'ฟลีซ/สำลี', nameEn: 'Fleece', categoryKeys: ['outer', 'bottom'], asset2d: 'mat-fleece' },
  { key: 'leather', nameTh: 'หนัง', nameEn: 'Leather', categoryKeys: ['outer', 'shoes'], asset2d: 'mat-leather' },
  { key: 'suede', nameTh: 'หนังกลับ', nameEn: 'Suede', categoryKeys: ['outer', 'shoes'], asset2d: 'mat-suede' },
  { key: 'canvas', nameTh: 'ผ้าใบ', nameEn: 'Canvas', categoryKeys: ['shoes'], asset2d: 'mat-canvas' },
  { key: 'mesh', nameTh: 'ผ้าตาข่าย', nameEn: 'Mesh', categoryKeys: ['shoes'], asset2d: 'mat-mesh' },
] as const;

export const COLORS = [
  { nameTh: 'ดำ', nameEn: 'Black', hex: '#1C1C1C', isNeutral: true },
  { nameTh: 'ขาว', nameEn: 'White', hex: '#F5F5F2', isNeutral: true },
  { nameTh: 'เทา', nameEn: 'Grey', hex: '#8E8E8E', isNeutral: true },
  { nameTh: 'กรมท่า', nameEn: 'Navy', hex: '#1F2A44', isNeutral: true },
  { nameTh: 'ครีม', nameEn: 'Cream', hex: '#F1E9D2', isNeutral: true },
  { nameTh: 'เบจ', nameEn: 'Beige', hex: '#D8C3A5', isNeutral: true },
  { nameTh: 'กากี', nameEn: 'Khaki', hex: '#C3B091', isNeutral: true },
  { nameTh: 'น้ำตาล', nameEn: 'Brown', hex: '#6F4E37', isNeutral: false },
  { nameTh: 'น้ำเงิน', nameEn: 'Blue', hex: '#2F5DA8', isNeutral: false },
  { nameTh: 'ฟ้า', nameEn: 'Light blue', hex: '#9EC5E8', isNeutral: false },
  { nameTh: 'แดง', nameEn: 'Red', hex: '#C0392B', isNeutral: false },
  { nameTh: 'แดงเลือดนก', nameEn: 'Burgundy', hex: '#6D1A2A', isNeutral: false },
  { nameTh: 'เขียวขี้ม้า', nameEn: 'Olive', hex: '#5B6236', isNeutral: false },
  { nameTh: 'เขียว', nameEn: 'Green', hex: '#2E7D4F', isNeutral: false },
  { nameTh: 'เหลือง', nameEn: 'Yellow', hex: '#E8C547', isNeutral: false },
  { nameTh: 'ส้ม', nameEn: 'Orange', hex: '#E07B39', isNeutral: false },
  { nameTh: 'ชมพู', nameEn: 'Pink', hex: '#F2A7B8', isNeutral: false },
  { nameTh: 'ชมพูหม่น', nameEn: 'Dusty pink', hex: '#D4A5A5', isNeutral: false },
  { nameTh: 'ม่วง', nameEn: 'Purple', hex: '#6A4C93', isNeutral: false },
] as const;

export const DEFAULT_PROFILE = { displayName: 'เจ้าของ', heightCm: 175, weightKg: 70 } as const;

/** 3D shape per style / fit key → a key in public/3d/manifest.json (US-37). Only shapes that pass
 *  `npm run 3d:check` are listed (US-36 AC4); styles not listed fall back to the 2D avatar. */
export const ASSET_3D: Record<string, string> = {
  // tops
  tshirt_crew: 'tee-crew', tshirt_vneck: 'tee-vneck', tshirt_scoop: 'tee-scoop', tshirt_longsleeve: 'tee-longsleeve', tank: 'tank',
  tshirt_henley: 'tee-henley', turtleneck: 'turtleneck', mockneck: 'mockneck',
  polo_short: 'polo-short', polo_long: 'polo-long', polo_knit: 'polo-short', // a knit polo has the same shape (the material differs)
  // long pants: style = detail map, fit = leg shape · jogger / sweatpants: own leg shape (fit ignored)
  jeans: 'detail-jeans', chino: 'detail-chino', slacks_pleated: 'detail-slacks', cargo: 'detail-cargo',
  jogger: 'pants-jogger', sweatpants: 'pants-sweat',
  skinny: 'pants-skinny', slim: 'pants-slim', straight: 'pants-straight', tapered: 'pants-tapered',
  // shorts: own shape per style
  shorts_chino: 'shorts-chino', shorts_cargo: 'shorts-cargo', shorts_sport: 'shorts-sport',
  // shoes
  canvas_low: 'shoe-canvas-low', court: 'shoe-court', derby: 'shoe-derby',
  canvas_high: 'shoe-canvas-high', slipon: 'shoe-slipon', running: 'shoe-running', loafer: 'shoe-loafer', oxford_shoe: 'shoe-oxford',
};
