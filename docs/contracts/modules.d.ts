// ลองดิ — module contracts (Server Actions + pure modules). Source of truth for signatures; see docs/SA_BLUEPRINT.md §4.

export type Slot = 'top' | 'outer' | 'bottom' | 'shoes';
export type PatternKey = 'plain' | 'stripe' | 'check' | 'print' | 'other';
export type MaterialKey = 'fabric' | 'denim' | 'knit' | 'corduroy' | 'linen' | 'nylon' | 'fleece' | 'leather' | 'suede' | 'canvas' | 'mesh';
export type AppErrorCode = 'VALIDATION' | 'NOT_FOUND' | 'CONFLICT' | 'IN_USE' | 'IMAGE_DECODE' | 'IMAGE_TOO_LARGE' | 'INTERNAL' | 'DB_DOWN';
export interface AppError { code: AppErrorCode; message: string; fields?: Record<string, string> }
export type ActionResult<T> = { ok: true; data: T } | { ok: false; error: AppError };

export interface ItemInput {
  styleId: number; fitId?: number | null; colorId: number; secondaryColorId?: number | null;
  pattern: PatternKey; material: MaterialKey; name?: string | null; note?: string | null; tags: string[];
}
export interface ColorInput { nameTh: string; nameEn?: string | null; hex: string; isNeutral: boolean }
export type SlotPiece =
  | { kind: 'item'; itemId: number }
  | { kind: 'preview'; styleId: number; fitId?: number; colorId: number; secondaryColorId?: number; pattern: PatternKey; material: MaterialKey };
export interface OutfitInput { id?: number; asNew?: boolean; name: string; note?: string | null; tags: string[]; slots: Partial<Record<Slot, SlotPiece>> }

/** Resolved piece used by renderer and match logic (colors already joined). */
export interface Piece {
  slot: Slot; styleKey: string; groupKey: string; isShorts: boolean; fitKey?: string; formality: number; label: string;
  primary: { hex: string; isNeutral: boolean }; secondary?: { hex: string; isNeutral: boolean };
  pattern: PatternKey; material: MaterialKey; trial: boolean;
}
export type Outfit = Partial<Record<Slot, Piece>>;

// ---------- Server Actions (src/server/actions/*) ----------
/** @stories US-04, US-05, US-06 */
export declare function createItem(form: FormData): Promise<ActionResult<{ id: number }>>;
/** @stories US-10, US-05 */
export declare function updateItem(id: number, form: FormData): Promise<ActionResult<{ id: number }>>;
/** @stories US-11 */
export declare function softDeleteItem(id: number): Promise<ActionResult<{ id: number }>>;
/** @stories US-11, US-21 */
export declare function restoreItem(id: number): Promise<ActionResult<{ id: number }>>;
/** @stories US-11 */
export declare function purgeItem(id: number): Promise<ActionResult<{ id: number }>>;
/** @stories US-06 */
export declare function createColor(input: ColorInput): Promise<ActionResult<{ id: number }>>;
/** @stories US-06 */
export declare function deleteColor(id: number): Promise<ActionResult<{ id: number }>>;
/** @stories US-03, US-15 */
export declare function updateProfile(input: { heightCm: number; weightKg: number }): Promise<ActionResult<{ heightCm: number; weightKg: number }>>;
/** @stories US-27 */
export declare function setStyleFormality(styleId: number, formality: number): Promise<ActionResult<{ styleId: number; formality: number }>>;
/** @stories US-19, US-18 */
export declare function saveOutfit(input: OutfitInput): Promise<ActionResult<{ id: number }>>;
/** @stories US-20 */
export declare function deleteOutfit(id: number): Promise<ActionResult<{ id: number }>>;
/** @stories US-04 */
export declare function deleteTag(id: number): Promise<ActionResult<{ id: number }>>;

// ---------- Queries (src/server/queries/*, server components only) ----------
/** @stories US-02, US-18, US-27, US-34 */
export declare function getCatalog(): Promise<unknown>;
/** @stories US-07, US-08, US-12 */
export declare function listItems(filter: ItemFilter): Promise<unknown[]>;
/** @stories US-10 */
export declare function getItem(id: number): Promise<unknown | null>;
/** @stories US-11 */
export declare function listDeletedItems(): Promise<unknown[]>;
/** @stories US-20, US-21 */
export declare function listOutfits(filter: { tag?: string }): Promise<unknown[]>;
/** @stories US-20 */
export declare function getOutfit(id: number): Promise<unknown | null>;
/** @stories US-03, US-15 */
export declare function getProfile(): Promise<{ heightCm: number; weightKg: number }>;
/** @stories US-29 */
export declare function getStats(): Promise<unknown>;

// ---------- Pure modules (src/features/*) ----------
export interface ItemFilter { cat: Slot[]; style: number[]; color: number[]; tag: string[]; q: string }
/** @stories US-08 */
export declare function parseItemFilter(search: URLSearchParams): ItemFilter;
/** Region scale factors; all 1.00 at 175 cm / 70 kg. @stories US-15 */
export declare function bodyScale(heightCm: number, weightKg: number): { shoulders: number; chest: number; waist: number; hips: number; armWidth: number; torso: number; legs: number; arms: number };
/** Ordered render layers (body → shoes → bottom → top → outer; per piece: fill → material → pattern → line). @stories US-14, US-16, US-34 */
export declare function resolveLayers(outfit: Outfit, view: { mode: 'all' | 'solo'; soloSlot?: Slot }): Array<{ slot: Slot | 'body'; assetKeys: string[]; material: MaterialKey; pattern: PatternKey }>;
/** @stories US-17 */
export declare function pickRandomOutfit(items: Array<{ id: number; slot: Slot }>, rng: () => number): Partial<Record<Slot, number>>;
/** @stories US-22 */
export declare function checkColorCount(outfit: Outfit): { neutral: number; accent: number; level: 'ok' | 'warn'; message: string };
/** @stories US-23 */
export declare function classifyHarmony(outfit: Outfit): { kind: 'neutral' | 'monochrome' | 'analogous' | 'complementary' | 'none'; message: string };
/** @stories US-24 */
export declare function checkClashes(outfit: Outfit): Array<{ ruleId: string; message: string }>;
/** @stories US-25 */
export declare function checkFormality(outfit: Outfit): { level: 'ok' | 'warn' | 'skip'; message?: string };
/** @stories US-26 */
export declare function runMatch(outfit: Outfit): { allGood: boolean; color: ReturnType<typeof checkColorCount>; harmony: ReturnType<typeof classifyHarmony>; clashes: ReturnType<typeof checkClashes>; formality: ReturnType<typeof checkFormality> };
/** @stories US-28 */
export declare const AVATAR_REGISTRY: Readonly<Record<string, string>>;
/** @stories US-33 */
export declare function backup(): Promise<{ file: string }>;
/** @stories US-33 */
export declare function restore(file: string): Promise<{ items: number; outfits: number }>;

// ---------- Client state ----------
export interface DressUpState {
  outfitId: number | null; dirty: boolean; view: 'all' | 'solo'; soloSlot?: Slot; trial: boolean;
  slots: Partial<Record<Slot, SlotPiece>>;
  toggle(slot: Slot, piece: SlotPiece): void; clear(slot: Slot): void; setView(v: 'all' | 'solo'): void;
  setTrial(on: boolean): void; load(outfitId: number, slots: Partial<Record<Slot, SlotPiece>>): void;
  pruneMissing(existingItemIds: Set<number>): void;
}
/** Zustand store persisted at localStorage "longdi:dressup:v1". @stories US-13, US-16, US-18, US-20 */
export declare const useDressUpStore: () => DressUpState;
/** Kit theme (light / dark / system) persisted at localStorage "theme"; toggle lives in AppShell. @stories US-30 */
export declare const THEME_STORAGE_KEY: 'theme';
