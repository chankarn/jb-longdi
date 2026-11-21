// ลองดิ — Drizzle schema (SA_BLUEPRINT §3). Catalog tables are seed data; owner tables carry owner_id (ADR-3).
import { sql } from 'drizzle-orm';
import {
  boolean, char, check, index, integer, pgTable, primaryKey, serial, smallint, text, timestamp, uniqueIndex, varchar,
} from 'drizzle-orm/pg-core';

const ts = (name: string) => timestamp(name, { withTimezone: true });

// ---------- owner ----------
export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  displayName: text('display_name').notNull(),
  heightCm: smallint('height_cm').notNull().default(175),
  weightKg: smallint('weight_kg').notNull().default(70),
  createdAt: ts('created_at').notNull().defaultNow(),
}, (t) => [
  check('users_height_range', sql`${t.heightCm} BETWEEN 140 AND 210`),
  check('users_weight_range', sql`${t.weightKg} BETWEEN 35 AND 150`),
]);

// ---------- catalog (seed) ----------
export const categories = pgTable('categories', {
  id: serial('id').primaryKey(),
  key: text('key').notNull().unique(),
  nameTh: text('name_th').notNull(),
  nameEn: text('name_en').notNull(),
  layerOrder: smallint('layer_order').notNull(),
});

export const styles = pgTable('styles', {
  id: serial('id').primaryKey(),
  categoryId: integer('category_id').notNull().references(() => categories.id),
  key: text('key').notNull().unique(),
  nameTh: text('name_th').notNull(),
  nameEn: text('name_en').notNull(),
  groupTh: text('group_th').notNull(),
  groupEn: text('group_en').notNull(),
  isShorts: boolean('is_shorts').notNull().default(false),
  formality: smallint('formality').notNull(),
  asset2d: text('asset_2d').notNull(),
  asset3d: text('asset_3d'),
  sort: smallint('sort').notNull().default(0),
}, (t) => [check('styles_formality_range', sql`${t.formality} BETWEEN 1 AND 5`)]);

export const fits = pgTable('fits', {
  id: serial('id').primaryKey(),
  key: text('key').notNull().unique(),
  nameTh: text('name_th').notNull(),
  nameEn: text('name_en').notNull(),
  asset2d: text('asset_2d').notNull(),
  asset3d: text('asset_3d'),
  sort: smallint('sort').notNull().default(0),
});

export const patterns = pgTable('patterns', {
  key: text('key').primaryKey(),
  nameTh: text('name_th').notNull(),
  nameEn: text('name_en').notNull(),
  asset2d: text('asset_2d'),
  sort: smallint('sort').notNull().default(0),
});

export const materials = pgTable('materials', {
  key: text('key').primaryKey(),
  nameTh: text('name_th').notNull(),
  nameEn: text('name_en').notNull(),
  categoryKeys: text('category_keys').array().notNull(),
  asset2d: text('asset_2d'),
  asset3d: text('asset_3d'),
  sort: smallint('sort').notNull().default(0),
});

export const colors = pgTable('colors', {
  id: serial('id').primaryKey(),
  ownerId: integer('owner_id').references(() => users.id),
  nameTh: text('name_th').notNull(),
  nameEn: text('name_en'),
  hex: char('hex', { length: 7 }).notNull(),
  isNeutral: boolean('is_neutral').notNull().default(false),
  isCustom: boolean('is_custom').notNull().default(false),
  sort: smallint('sort').notNull().default(0),
}, (t) => [
  check('colors_hex_format', sql`${t.hex} ~ '^#[0-9A-F]{6}$'`),
  uniqueIndex('colors_owner_hex_uq').on(sql`coalesce(${t.ownerId}, 0)`, t.hex),
]);

// ---------- owner data ----------
export const items = pgTable('items', {
  id: serial('id').primaryKey(),
  ownerId: integer('owner_id').notNull().references(() => users.id),
  styleId: integer('style_id').notNull().references(() => styles.id),
  fitId: integer('fit_id').references(() => fits.id),
  colorId: integer('color_id').notNull().references(() => colors.id),
  secondaryColorId: integer('secondary_color_id').references(() => colors.id),
  patternKey: text('pattern_key').notNull().default('plain').references(() => patterns.key),
  materialKey: text('material_key').notNull().default('fabric').references(() => materials.key),
  name: varchar('name', { length: 60 }),
  note: varchar('note', { length: 500 }),
  photoPath: text('photo_path'),
  photoThumbPath: text('photo_thumb_path'),
  createdAt: ts('created_at').notNull().defaultNow(),
  updatedAt: ts('updated_at').notNull().defaultNow(),
  deletedAt: ts('deleted_at'),
}, (t) => [
  check('items_secondary_differs', sql`${t.secondaryColorId} IS DISTINCT FROM ${t.colorId}`),
  index('items_owner_active_idx').on(t.ownerId, t.deletedAt, t.createdAt.desc()),
]);

export const tags = pgTable('tags', {
  id: serial('id').primaryKey(),
  ownerId: integer('owner_id').notNull().references(() => users.id),
  name: varchar('name', { length: 20 }).notNull(),
}, (t) => [uniqueIndex('tags_owner_name_uq').on(t.ownerId, sql`lower(${t.name})`)]);

export const itemTags = pgTable('item_tags', {
  itemId: integer('item_id').notNull().references(() => items.id, { onDelete: 'cascade' }),
  tagId: integer('tag_id').notNull().references(() => tags.id, { onDelete: 'cascade' }),
}, (t) => [primaryKey({ columns: [t.itemId, t.tagId] })]);

export const outfits = pgTable('outfits', {
  id: serial('id').primaryKey(),
  ownerId: integer('owner_id').notNull().references(() => users.id),
  name: varchar('name', { length: 60 }).notNull(),
  note: varchar('note', { length: 500 }),
  createdAt: ts('created_at').notNull().defaultNow(),
  updatedAt: ts('updated_at').notNull().defaultNow(),
}, (t) => [index('outfits_owner_updated_idx').on(t.ownerId, t.updatedAt.desc())]);

export const outfitItems = pgTable('outfit_items', {
  outfitId: integer('outfit_id').notNull().references(() => outfits.id, { onDelete: 'cascade' }),
  slot: text('slot').notNull().references(() => categories.key),
  kind: text('kind').notNull(),
  itemId: integer('item_id').references(() => items.id, { onDelete: 'set null' }),
  previewStyleId: integer('preview_style_id').references(() => styles.id),
  previewFitId: integer('preview_fit_id').references(() => fits.id),
  previewColorId: integer('preview_color_id').references(() => colors.id),
  previewSecondaryColorId: integer('preview_secondary_color_id').references(() => colors.id),
  previewPatternKey: text('preview_pattern_key').references(() => patterns.key),
  previewMaterialKey: text('preview_material_key').references(() => materials.key),
  labelSnapshot: varchar('label_snapshot', { length: 120 }).notNull(),
}, (t) => [
  primaryKey({ columns: [t.outfitId, t.slot] }),
  check('outfit_items_kind', sql`${t.kind} IN ('item','preview')`),
  check('outfit_items_preview_complete', sql`${t.kind} <> 'preview' OR (${t.previewStyleId} IS NOT NULL AND ${t.previewColorId} IS NOT NULL)`),
]);

export const outfitTags = pgTable('outfit_tags', {
  outfitId: integer('outfit_id').notNull().references(() => outfits.id, { onDelete: 'cascade' }),
  tagId: integer('tag_id').notNull().references(() => tags.id, { onDelete: 'cascade' }),
}, (t) => [primaryKey({ columns: [t.outfitId, t.tagId] })]);

export const stylePrefs = pgTable('style_prefs', {
  ownerId: integer('owner_id').notNull().references(() => users.id),
  styleId: integer('style_id').notNull().references(() => styles.id),
  formality: smallint('formality').notNull(),
}, (t) => [
  primaryKey({ columns: [t.ownerId, t.styleId] }),
  check('style_prefs_formality_range', sql`${t.formality} BETWEEN 1 AND 5`),
]);
