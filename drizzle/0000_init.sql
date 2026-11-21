CREATE TABLE "categories" (
	"id" serial PRIMARY KEY NOT NULL,
	"key" text NOT NULL,
	"name_th" text NOT NULL,
	"name_en" text NOT NULL,
	"layer_order" smallint NOT NULL,
	CONSTRAINT "categories_key_unique" UNIQUE("key")
);
--> statement-breakpoint
CREATE TABLE "colors" (
	"id" serial PRIMARY KEY NOT NULL,
	"owner_id" integer,
	"name_th" text NOT NULL,
	"name_en" text,
	"hex" char(7) NOT NULL,
	"is_neutral" boolean DEFAULT false NOT NULL,
	"is_custom" boolean DEFAULT false NOT NULL,
	"sort" smallint DEFAULT 0 NOT NULL,
	CONSTRAINT "colors_hex_format" CHECK ("colors"."hex" ~ '^#[0-9A-F]{6}$')
);
--> statement-breakpoint
CREATE TABLE "fits" (
	"id" serial PRIMARY KEY NOT NULL,
	"key" text NOT NULL,
	"name_th" text NOT NULL,
	"name_en" text NOT NULL,
	"asset_2d" text NOT NULL,
	"asset_3d" text,
	"sort" smallint DEFAULT 0 NOT NULL,
	CONSTRAINT "fits_key_unique" UNIQUE("key")
);
--> statement-breakpoint
CREATE TABLE "item_tags" (
	"item_id" integer NOT NULL,
	"tag_id" integer NOT NULL,
	CONSTRAINT "item_tags_item_id_tag_id_pk" PRIMARY KEY("item_id","tag_id")
);
--> statement-breakpoint
CREATE TABLE "items" (
	"id" serial PRIMARY KEY NOT NULL,
	"owner_id" integer NOT NULL,
	"style_id" integer NOT NULL,
	"fit_id" integer,
	"color_id" integer NOT NULL,
	"secondary_color_id" integer,
	"pattern_key" text DEFAULT 'plain' NOT NULL,
	"material_key" text DEFAULT 'fabric' NOT NULL,
	"name" varchar(60),
	"note" varchar(500),
	"photo_path" text,
	"photo_thumb_path" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "items_secondary_differs" CHECK ("items"."secondary_color_id" IS DISTINCT FROM "items"."color_id")
);
--> statement-breakpoint
CREATE TABLE "materials" (
	"key" text PRIMARY KEY NOT NULL,
	"name_th" text NOT NULL,
	"name_en" text NOT NULL,
	"category_keys" text[] NOT NULL,
	"asset_2d" text,
	"asset_3d" text,
	"sort" smallint DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "outfit_items" (
	"outfit_id" integer NOT NULL,
	"slot" text NOT NULL,
	"kind" text NOT NULL,
	"item_id" integer,
	"preview_style_id" integer,
	"preview_fit_id" integer,
	"preview_color_id" integer,
	"preview_secondary_color_id" integer,
	"preview_pattern_key" text,
	"preview_material_key" text,
	"label_snapshot" varchar(120) NOT NULL,
	CONSTRAINT "outfit_items_outfit_id_slot_pk" PRIMARY KEY("outfit_id","slot"),
	CONSTRAINT "outfit_items_kind" CHECK ("outfit_items"."kind" IN ('item','preview')),
	CONSTRAINT "outfit_items_preview_complete" CHECK ("outfit_items"."kind" <> 'preview' OR ("outfit_items"."preview_style_id" IS NOT NULL AND "outfit_items"."preview_color_id" IS NOT NULL))
);
--> statement-breakpoint
CREATE TABLE "outfit_tags" (
	"outfit_id" integer NOT NULL,
	"tag_id" integer NOT NULL,
	CONSTRAINT "outfit_tags_outfit_id_tag_id_pk" PRIMARY KEY("outfit_id","tag_id")
);
--> statement-breakpoint
CREATE TABLE "outfits" (
	"id" serial PRIMARY KEY NOT NULL,
	"owner_id" integer NOT NULL,
	"name" varchar(60) NOT NULL,
	"note" varchar(500),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "patterns" (
	"key" text PRIMARY KEY NOT NULL,
	"name_th" text NOT NULL,
	"name_en" text NOT NULL,
	"asset_2d" text,
	"sort" smallint DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "style_prefs" (
	"owner_id" integer NOT NULL,
	"style_id" integer NOT NULL,
	"formality" smallint NOT NULL,
	CONSTRAINT "style_prefs_owner_id_style_id_pk" PRIMARY KEY("owner_id","style_id"),
	CONSTRAINT "style_prefs_formality_range" CHECK ("style_prefs"."formality" BETWEEN 1 AND 5)
);
--> statement-breakpoint
CREATE TABLE "styles" (
	"id" serial PRIMARY KEY NOT NULL,
	"category_id" integer NOT NULL,
	"key" text NOT NULL,
	"name_th" text NOT NULL,
	"name_en" text NOT NULL,
	"group_th" text NOT NULL,
	"group_en" text NOT NULL,
	"is_shorts" boolean DEFAULT false NOT NULL,
	"formality" smallint NOT NULL,
	"asset_2d" text NOT NULL,
	"asset_3d" text,
	"sort" smallint DEFAULT 0 NOT NULL,
	CONSTRAINT "styles_key_unique" UNIQUE("key"),
	CONSTRAINT "styles_formality_range" CHECK ("styles"."formality" BETWEEN 1 AND 5)
);
--> statement-breakpoint
CREATE TABLE "tags" (
	"id" serial PRIMARY KEY NOT NULL,
	"owner_id" integer NOT NULL,
	"name" varchar(20) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" serial PRIMARY KEY NOT NULL,
	"display_name" text NOT NULL,
	"height_cm" smallint DEFAULT 175 NOT NULL,
	"weight_kg" smallint DEFAULT 70 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_height_range" CHECK ("users"."height_cm" BETWEEN 140 AND 210),
	CONSTRAINT "users_weight_range" CHECK ("users"."weight_kg" BETWEEN 35 AND 150)
);
--> statement-breakpoint
ALTER TABLE "colors" ADD CONSTRAINT "colors_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "item_tags" ADD CONSTRAINT "item_tags_item_id_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "item_tags" ADD CONSTRAINT "item_tags_tag_id_tags_id_fk" FOREIGN KEY ("tag_id") REFERENCES "public"."tags"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "items" ADD CONSTRAINT "items_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "items" ADD CONSTRAINT "items_style_id_styles_id_fk" FOREIGN KEY ("style_id") REFERENCES "public"."styles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "items" ADD CONSTRAINT "items_fit_id_fits_id_fk" FOREIGN KEY ("fit_id") REFERENCES "public"."fits"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "items" ADD CONSTRAINT "items_color_id_colors_id_fk" FOREIGN KEY ("color_id") REFERENCES "public"."colors"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "items" ADD CONSTRAINT "items_secondary_color_id_colors_id_fk" FOREIGN KEY ("secondary_color_id") REFERENCES "public"."colors"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "items" ADD CONSTRAINT "items_pattern_key_patterns_key_fk" FOREIGN KEY ("pattern_key") REFERENCES "public"."patterns"("key") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "items" ADD CONSTRAINT "items_material_key_materials_key_fk" FOREIGN KEY ("material_key") REFERENCES "public"."materials"("key") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "outfit_items" ADD CONSTRAINT "outfit_items_outfit_id_outfits_id_fk" FOREIGN KEY ("outfit_id") REFERENCES "public"."outfits"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "outfit_items" ADD CONSTRAINT "outfit_items_slot_categories_key_fk" FOREIGN KEY ("slot") REFERENCES "public"."categories"("key") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "outfit_items" ADD CONSTRAINT "outfit_items_item_id_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."items"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "outfit_items" ADD CONSTRAINT "outfit_items_preview_style_id_styles_id_fk" FOREIGN KEY ("preview_style_id") REFERENCES "public"."styles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "outfit_items" ADD CONSTRAINT "outfit_items_preview_fit_id_fits_id_fk" FOREIGN KEY ("preview_fit_id") REFERENCES "public"."fits"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "outfit_items" ADD CONSTRAINT "outfit_items_preview_color_id_colors_id_fk" FOREIGN KEY ("preview_color_id") REFERENCES "public"."colors"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "outfit_items" ADD CONSTRAINT "outfit_items_preview_secondary_color_id_colors_id_fk" FOREIGN KEY ("preview_secondary_color_id") REFERENCES "public"."colors"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "outfit_items" ADD CONSTRAINT "outfit_items_preview_pattern_key_patterns_key_fk" FOREIGN KEY ("preview_pattern_key") REFERENCES "public"."patterns"("key") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "outfit_items" ADD CONSTRAINT "outfit_items_preview_material_key_materials_key_fk" FOREIGN KEY ("preview_material_key") REFERENCES "public"."materials"("key") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "outfit_tags" ADD CONSTRAINT "outfit_tags_outfit_id_outfits_id_fk" FOREIGN KEY ("outfit_id") REFERENCES "public"."outfits"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "outfit_tags" ADD CONSTRAINT "outfit_tags_tag_id_tags_id_fk" FOREIGN KEY ("tag_id") REFERENCES "public"."tags"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "outfits" ADD CONSTRAINT "outfits_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "style_prefs" ADD CONSTRAINT "style_prefs_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "style_prefs" ADD CONSTRAINT "style_prefs_style_id_styles_id_fk" FOREIGN KEY ("style_id") REFERENCES "public"."styles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "styles" ADD CONSTRAINT "styles_category_id_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."categories"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tags" ADD CONSTRAINT "tags_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "colors_owner_hex_uq" ON "colors" USING btree (coalesce("owner_id", 0),"hex");--> statement-breakpoint
CREATE INDEX "items_owner_active_idx" ON "items" USING btree ("owner_id","deleted_at","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "outfits_owner_updated_idx" ON "outfits" USING btree ("owner_id","updated_at" DESC NULLS LAST);--> statement-breakpoint
CREATE UNIQUE INDEX "tags_owner_name_uq" ON "tags" USING btree ("owner_id",lower("name"));