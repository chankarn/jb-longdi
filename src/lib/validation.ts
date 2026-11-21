// Shared zod schemas — the same rules run in the form (client) and in Server Actions (server). SA_BLUEPRINT §5.
import { z } from 'zod';

export const PATTERN_KEYS = ['plain', 'stripe', 'check', 'print', 'other'] as const;
export const MATERIAL_KEYS = ['fabric', 'denim', 'knit', 'corduroy', 'linen', 'nylon', 'fleece', 'leather', 'suede', 'canvas', 'mesh'] as const;
export type PatternKey = (typeof PATTERN_KEYS)[number];
export type MaterialKey = (typeof MATERIAL_KEYS)[number];

export const MSG = {
  style: 'เลือกทรง',
  color: 'เลือกสีหลัก',
  fit: 'เลือกทรงขา',
  secondarySame: 'สีรองต้องไม่ซ้ำกับสีหลัก',
  name: 'ชื่อยาวไม่เกิน 60 ตัวอักษร',
  note: 'โน้ตยาวไม่เกิน 500 ตัวอักษร',
  tagsMax: 'ใส่แท็กได้ไม่เกิน 10 แท็ก',
  tagLen: 'แท็กละไม่เกิน 20 ตัวอักษร',
  height: 'ส่วนสูงต้องอยู่ระหว่าง 140–210 ซม.',
  weight: 'น้ำหนักต้องอยู่ระหว่าง 35–150 กก.',
  colorName: 'ใส่ชื่อสี',
  hex: 'รหัสสีต้องเป็นแบบ #RRGGBB',
} as const;

const optText = (max: number, msg: string) =>
  z.string().trim().max(max, msg).transform((v) => (v === '' ? null : v)).nullable().optional().transform((v) => v ?? null);

export const itemInputSchema = z.object({
  styleId: z.number({ required_error: MSG.style, invalid_type_error: MSG.style }).int().positive(MSG.style),
  fitId: z.number().int().positive().nullable().optional().transform((v) => v ?? null),
  colorId: z.number({ required_error: MSG.color, invalid_type_error: MSG.color }).int().positive(MSG.color),
  secondaryColorId: z.number().int().positive().nullable().optional().transform((v) => v ?? null),
  pattern: z.enum(PATTERN_KEYS).default('plain'),
  material: z.enum(MATERIAL_KEYS).default('fabric'),
  name: optText(60, MSG.name),
  note: optText(500, MSG.note),
  tags: z.array(z.string().trim().min(1).max(20, MSG.tagLen)).max(10, MSG.tagsMax).default([])
    .transform((tags) => [...new Map(tags.map((t) => [t.toLowerCase(), t])).values()]),
}).superRefine((v, ctx) => {
  if (v.secondaryColorId != null && v.secondaryColorId === v.colorId) ctx.addIssue({ code: 'custom', path: ['secondaryColorId'], message: MSG.secondarySame });
});
export type ItemInput = z.input<typeof itemInputSchema>;
export type ItemData = z.output<typeof itemInputSchema>;

/** Rules that need catalog data (style category, shorts flag, material categories). Returns field → message. */
export function catalogIssues(
  v: Pick<ItemData, 'fitId' | 'material'>,
  style: { categoryKey: string; isShorts: boolean },
  materialCategories: readonly string[] | undefined,
): Record<string, string> {
  const out: Record<string, string> = {};
  const needsFit = style.categoryKey === 'bottom' && !style.isShorts;
  if (needsFit && v.fitId == null) out.fitId = MSG.fit;
  if (!needsFit && v.fitId != null) out.fitId = 'ทรงนี้ไม่มีทรงขา';
  if (materialCategories && !materialCategories.includes(style.categoryKey)) out.material = 'วัสดุนี้ใช้กับหมวดนี้ไม่ได้';
  return out;
}

export const profileSchema = z.object({
  heightCm: z.number({ invalid_type_error: MSG.height }).int(MSG.height).min(140, MSG.height).max(210, MSG.height),
  weightKg: z.number({ invalid_type_error: MSG.weight }).int(MSG.weight).min(35, MSG.weight).max(150, MSG.weight),
});

export const colorInputSchema = z.object({
  nameTh: z.string().trim().min(1, MSG.colorName).max(40),
  nameEn: optText(40, 'ชื่อยาวเกินไป'),
  hex: z.string().trim().transform((h) => h.toUpperCase()).pipe(z.string().regex(/^#[0-9A-F]{6}$/, MSG.hex)),
  isNeutral: z.boolean().default(false),
});
export type ColorInput = z.input<typeof colorInputSchema>;

export const formalitySchema = z.number().int().min(1).max(5);

/** zod error → { field: firstMessage } */
export function fieldErrors(err: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const i of err.issues) {
    const k = String(i.path[0] ?? '_');
    if (!out[k]) out[k] = i.message;
  }
  return out;
}

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
export const UPLOAD_EXT = ['jpg', 'jpeg', 'png', 'webp', 'heic', 'heif', 'avif'] as const;
/** File-picker filter: image/* plus explicit extensions some OSes do not map to image/* (HEIC on Windows). */
export const UPLOAD_ACCEPT = 'image/*,.jpg,.jpeg,.png,.webp,.heic,.heif,.avif';
export const UPLOAD_MSG = 'รองรับ jpg, png, webp, heic, avif ไม่เกิน 10 MB';

/** Client-side pre-check of a picked file (server re-checks magic bytes). */
export function checkUploadFile(f: { name: string; size: number }): string | null {
  const ext = f.name.split('.').pop()?.toLowerCase() ?? '';
  if (!(UPLOAD_EXT as readonly string[]).includes(ext) || f.size > MAX_UPLOAD_BYTES || f.size === 0) return UPLOAD_MSG;
  return null;
}

// ---------- outfits (US-19) ----------
const slotPieceSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('item'), itemId: z.number().int().positive() }),
  z.object({
    kind: z.literal('preview'), styleId: z.number().int().positive(), fitId: z.number().int().positive().nullable().optional(),
    colorId: z.number().int().positive(), secondaryColorId: z.number().int().positive().nullable().optional(),
    pattern: z.enum(PATTERN_KEYS).default('plain'), material: z.enum(MATERIAL_KEYS).default('fabric'),
  }),
]);
export const OUTFIT_MSG = { name: 'ใส่ชื่อลุค', nameLen: 'ชื่อยาวไม่เกิน 60 ตัวอักษร', empty: 'ใส่อย่างน้อย 1 ชิ้นก่อน' } as const;
export const outfitInputSchema = z.object({
  id: z.number().int().positive().nullable().optional(),
  asNew: z.boolean().optional(),
  name: z.string().trim().min(1, OUTFIT_MSG.name).max(60, OUTFIT_MSG.nameLen),
  note: optText(500, MSG.note),
  tags: z.array(z.string().trim().min(1).max(20, MSG.tagLen)).max(10, MSG.tagsMax).default([])
    .transform((tags) => [...new Map(tags.map((t) => [t.toLowerCase(), t])).values()]),
  slots: z.object({ top: slotPieceSchema.optional(), outer: slotPieceSchema.optional(), bottom: slotPieceSchema.optional(), shoes: slotPieceSchema.optional() })
    .refine((s) => Object.values(s).some(Boolean), { message: OUTFIT_MSG.empty }),
});
export type OutfitInput = z.input<typeof outfitInputSchema>;
