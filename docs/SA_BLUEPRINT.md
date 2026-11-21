# SA Blueprint — ลองดิ · Phase 1

Inputs: `docs/PRD.md` · `docs/IDEA.md` · `docs/DECISIONS.md` · `docs/pipeline/kit.json`
PRD amendments: A1–A2 — see docs/pipeline/PRD_AMENDMENTS.md for status
Contracts: `docs/contracts/modules.d.ts` (Server Actions + โมดูลฟังก์ชันล้วน) · `docs/contracts/openapi.yaml` (Route Handlers)

## สารบัญ
- 1. Stack — lines 24–52
- 2. Architecture — lines 53–91
- 3. Data model — lines 92–189
- 4. API / module contracts — lines 190–219
- 5. Validation & error strategy — lines 220–239
- 6. Folder structure — lines 240–301
- 7. Testing strategy — lines 302–313
- 8. Security & privacy checklist — lines 314–328
- 9. Capacity & fit — lines 329–344
- 10. Traceability — lines 345–385
- 11. Acceptance verification (definition of done) — lines 386–399
- 12. Key decisions (ADR-lite) — lines 400–436
- 13. Operations — lines 437–445

---

## 1. Stack

| ส่วน | เลือก | เหตุผล |
|---|---|---|
| Framework | Next.js ^15.5.28 (App Router) + React ^19.3.1 + TypeScript ^5.9.3 | intake + `requires` ของ kit |
| UI kit | jb-components @ `982956eb` ก๊อปเข้าโปรเจกต์ด้วย `install-kit.mjs` และล็อกไว้ใน `docs/kit.lock` | intake |
| Styling | Tailwind CSS ^3.4.19 (ห้ามใช้ v4) | kit รองรับแค่ 3.4 |
| Animation / Icons | framer-motion ^14.4 · lucide-react ^0.474 | มากับ kit |
| กราฟ | recharts ^3.10 + react-is (ผ่าน `charts/*` ของ kit) | หน้าสถิติ |
| State ฝั่ง client | zustand ^5 + middleware `persist` (localStorage) | intake |
| Server | Server Actions (ทุกการเปลี่ยนข้อมูล) + Route Handlers (ส่งไฟล์รูป, health) | intake: ไม่ใช้ Nest |
| Validation | zod ^3 ใช้ schema เดียวกันทั้งในฟอร์มและใน Server Action | ไม่ต้องเขียนกฎซ้ำ |
| ORM / Migration | drizzle-orm + drizzle-kit (`generate` → `migrate`) · driver `postgres` (postgres.js) | intake |
| Database | PostgreSQL 17 ใน Docker (compose ตาม intake: user/db `wardrobe`) | intake |
| รูปภาพ | sharp (ย่อและแปลงเป็น webp) + heic-convert (HEIC → JPEG ก่อนส่ง sharp) | sharp ที่ติดตั้งผ่าน npm บน Windows อ่าน HEIC ไม่ได้ (ไม่มี HEVC codec ใน libvips ที่ติดมา) |
| Backup | สคริปต์ Node + `docker compose exec db pg_dump` + archiver (zip) | US-33 |
| Test | vitest ^2.1 (unit + integration กับ DB ทดสอบ) | intake |
| Package manager | npm | intake |
| Port | 3500 (`next dev -H 0.0.0.0 -p 3500`) | intake |

**ลำดับการ scaffold** (ก้อน 1):
1. `npx create-next-app@15 . --ts --eslint --app --src-dir --import-alias "@/*" --no-tailwind --use-npm` ใช้ Tailwind จาก kit แทน (kit จะเขียน `tailwind.config.ts` กับ `postcss.config.mjs` ทับ)
2. `node docs/pipeline/templates/install-kit.mjs .` จากนั้นรันคำสั่ง `npm install …` ที่ installer พิมพ์ออกมา
3. `npm i zustand zod drizzle-orm postgres sharp heic-convert archiver` · `npm i -D drizzle-kit vitest @vitest/coverage-v8 tsx dotenv`
4. เพิ่ม `docker-compose.yml` ตาม intake, `drizzle.config.ts`, `.env.example`
5. `next.config.mjs`: `experimental.serverActions.bodySizeLimit = '12mb'` และ `allowedDevOrigins` (ดู §8 และ ADR-5)

**สคริปต์ใน package.json:** `dev` (`next dev -H 0.0.0.0 -p 3500`), `build`, `start` (`-p 3500`), `typecheck` (`tsc --noEmit`), `test` (`vitest run`), `db:generate`, `db:migrate`, `db:seed` (`tsx src/db/seed.ts`), `avatar:build` (`tsx scripts/build-avatar-registry.ts`), `backup`, `restore`

## 2. Architecture

```mermaid
flowchart LR
  subgraph Browser["เบราว์เซอร์ (PC / มือถือใน LAN)"]
    UI["Client components<br/>(kit + features/*)"]
    Store["Zustand dress-up store<br/>persist → localStorage"]
    Avatar["Avatar renderer<br/>SVG registry + bodyScale()"]
    Match["match/* ฟังก์ชันล้วน"]
    UI --> Store --> Avatar
    Store --> Match
  end
  subgraph Next["Next.js 15 (port 3500)"]
    RSC["Server components<br/>page.tsx → server/queries/*"]
    SA["Server Actions<br/>server/actions/* (zod)"]
    RH["Route Handlers<br/>GET /uploads/*  GET /api/health"]
    IMG["server/images.ts<br/>heic-convert → sharp"]
    SA --> IMG
  end
  DB[("PostgreSQL 17<br/>Docker")]
  FS[["./uploads<br/>(ดิสก์)"]]
  UI -- "render" --> RSC
  UI -- "form / mutation" --> SA
  UI -- "&lt;img src=/uploads/...&gt;" --> RH
  RSC --> DB
  SA --> DB
  IMG --> FS
  RH --> FS
```

**กฎสถาปัตยกรรม (จาก kit และจาก PRD)**
- Root layout (`src/app/layout.tsx`) เป็น server component ที่ใส่ `I18nProvider`, `ThemeProvider`, `FeedbackHost` อ่านสีแบรนด์จาก `src/lib/brand.ts` (ไฟล์ที่ installer สร้างให้แบบ server-safe) และสคริปต์ธีมจาก `src/lib/theme-init.ts` ห้าม import `ci-store` หรือค่าคงที่จากโมดูล `'use client'` (KIT_NOTES)
- `page.tsx` ทุกหน้าเป็น server component ที่อ่าน DB ผ่าน `server/queries/*` แล้วส่งข้อมูลแบบ serializable ให้ client component ห้ามส่ง function prop
- การเปลี่ยนข้อมูลทุกอย่างผ่าน Server Action ซึ่ง (1) parse ด้วย zod (2) ใช้ `getOwnerId()` (3) ทำงานใน transaction เมื่อแตะหลายตาราง (4) `revalidatePath` (5) คืน `ActionResult<T>` (ไม่ throw ไปถึง client)
- `getOwnerId()` (`src/server/owner.ts`) Phase 1 คืน `DEFAULT_OWNER_ID` ที่ seed ไว้ Phase 3 เปลี่ยนเป็นอ่านจาก session ได้ที่จุดเดียว
- **Renderer mapping:** ข้อมูลเก็บแค่ key (`styles.key`, `fits.key`, `patterns.key`, `materials.key`) และ path ของ asset (`asset_2d`, `asset_3d`) ตัวแสดงผลอยู่ใน `features/avatar/` เท่านั้น Phase 2 เพิ่ม `features/avatar3d/` ที่อ่าน `asset_3d` และ key ชุดเดิม
- i18n: ข้อความใหม่ทุก key ต้องเพิ่มทั้ง `dict.th.ts` และ `dict.en.ts` ภาษาเริ่มต้นเป็น th
- ไม่ใช้ `crypto.randomUUID` หรือ API ที่ต้องมี secure context ฝั่ง client เพราะมือถือเปิดผ่าน `http://<lan-ip>` (ID มาจาก DB เป็น `serial`)

## 3. Data model

### 3.1 ER diagram

```mermaid
erDiagram
  users ||--o{ items : owns
  users ||--o{ outfits : owns
  users ||--o{ tags : owns
  users ||--o{ colors : "owns (custom)"
  users ||--o{ style_prefs : sets
  categories ||--o{ styles : has
  styles ||--o{ items : "shape of"
  fits ||--o{ items : "leg fit"
  colors ||--o{ items : "primary / secondary"
  patterns ||--o{ items : pattern
  materials ||--o{ items : material
  items ||--o{ item_tags : ""
  tags ||--o{ item_tags : ""
  outfits ||--o{ outfit_items : "1 per slot"
  items |o--o{ outfit_items : "real piece"
  styles |o--o{ outfit_items : "preview piece"
  outfits ||--o{ outfit_tags : ""
  tags ||--o{ outfit_tags : ""
  styles ||--o{ style_prefs : ""
```

### 3.2 ตาราง (Drizzle, schema `public`)

**ข้อมูลกลาง (seed, ไม่มี owner)**

| ตาราง | คอลัมน์ | ข้อจำกัด |
|---|---|---|
| `categories` | `id serial PK`, `key text` (top/outer/bottom/shoes), `name_th`, `name_en`, `layer_order smallint` | `key` UNIQUE · layer: shoes 10, bottom 20, top 30, outer 40 (US-14) |
| `styles` | `id serial PK`, `category_id int FK→categories`, `key text`, `name_th`, `name_en`, `group_th`, `group_en`, `is_shorts bool default false`, `formality smallint`, `asset_2d text NOT NULL`, `asset_3d text NULL`, `sort smallint` | `key` UNIQUE · CHECK `formality BETWEEN 1 AND 5` |
| `fits` | `id serial PK`, `key text`, `name_th`, `name_en`, `asset_2d text NOT NULL`, `asset_3d text NULL`, `sort` | `key` UNIQUE |
| `patterns` | `key text PK` (plain/stripe/check/print/other), `name_th`, `name_en`, `asset_2d text NULL` (id ของ `<pattern>`; plain = null), `sort` | |
| `materials` | `key text PK` (11 ตัวตาม US-34), `name_th`, `name_en`, `category_keys text[] NOT NULL`, `asset_2d text NULL` (id ของ texture; fabric = null), `asset_3d text NULL`, `sort` | |

**ข้อมูลของ owner**

| ตาราง | คอลัมน์ | ข้อจำกัด |
|---|---|---|
| `users` | `id serial PK`, `display_name text`, `height_cm smallint default 175`, `weight_kg smallint default 70`, `created_at timestamptz default now()` | CHECK `height_cm BETWEEN 140 AND 210`, `weight_kg BETWEEN 35 AND 150` |
| `colors` | `id serial PK`, `owner_id int NULL FK→users` (null = สี seed), `name_th text NOT NULL`, `name_en text NULL`, `hex char(7) NOT NULL`, `is_neutral bool default false`, `is_custom bool default false`, `sort smallint` | CHECK `hex ~ '^#[0-9A-F]{6}$'` · UNIQUE INDEX `(coalesce(owner_id,0), hex)` · กันซ้ำกับสี seed ที่ชั้นแอป (US-06 AC2) |
| `items` | `id serial PK`, `owner_id FK`, `style_id FK→styles`, `fit_id FK→fits NULL`, `color_id FK→colors`, `secondary_color_id FK→colors NULL`, `pattern_key FK→patterns default 'plain'`, `material_key FK→materials default 'fabric'`, `name varchar(60) NULL`, `note varchar(500) NULL`, `photo_path text NULL`, `photo_thumb_path text NULL`, `created_at`, `updated_at`, `deleted_at timestamptz NULL` | CHECK `secondary_color_id IS DISTINCT FROM color_id` · INDEX `(owner_id, deleted_at, created_at desc)` · กฎ "fit บังคับเมื่อเป็นกางเกงขายาว" และ "material ใช้กับหมวดนี้ได้" ตรวจใน zod + Server Action (ต้อง join ข้ามตาราง) |
| `tags` | `id serial PK`, `owner_id FK`, `name varchar(20) NOT NULL` | UNIQUE INDEX `(owner_id, lower(name))` |
| `item_tags` | `item_id FK ON DELETE CASCADE`, `tag_id FK ON DELETE CASCADE` | PK `(item_id, tag_id)` |
| `outfits` | `id serial PK`, `owner_id FK`, `name varchar(60) NOT NULL`, `note varchar(500) NULL`, `created_at`, `updated_at` | INDEX `(owner_id, updated_at desc)` |
| `outfit_items` | `outfit_id FK ON DELETE CASCADE`, `slot text FK→categories.key`, `kind text` ('item'/'preview'), `item_id FK→items NULL ON DELETE SET NULL`, `preview_style_id FK→styles NULL`, `preview_fit_id FK NULL`, `preview_color_id FK NULL`, `preview_secondary_color_id FK NULL`, `preview_pattern_key FK NULL`, `preview_material_key FK NULL`, `label_snapshot varchar(120) NOT NULL` | PK `(outfit_id, slot)` · CHECK `kind IN ('item','preview')` · CHECK `kind <> 'preview' OR (preview_style_id IS NOT NULL AND preview_color_id IS NOT NULL)` · ถ้า `kind='item'` แล้ว `item_id IS NULL` แปลว่าชิ้นนั้นถูกลบถาวร (US-21) |
| `outfit_tags` | `outfit_id FK CASCADE`, `tag_id FK CASCADE` | PK `(outfit_id, tag_id)` |
| `style_prefs` | `owner_id FK`, `style_id FK`, `formality smallint` | PK `(owner_id, style_id)` · CHECK 1–5 · ค่าที่ใช้จริง = `coalesce(style_prefs.formality, styles.formality)` (US-27) |

`label_snapshot` = ชื่อที่ตอนบันทึกลุคแสดงอยู่ เช่น "เสื้อเชิ้ต Oxford · ขาว" อัปเดตทุกครั้งที่บันทึกลุค และเมื่อแก้ชื่อหรือสีของชิ้นงาน (Server Action `updateItem` อัปเดต snapshot ของทุกแถวที่อ้างถึงชิ้นนั้น)

### 3.3 Soft delete, เวลา, migration

- **Soft delete:** `items.deleted_at` · ทุก query ของตู้กับแผงแต่งตัวกรอง `deleted_at IS NULL` · "ลบถาวร" = `DELETE` (ตอนนั้น `outfit_items.item_id` ถูก SET NULL) และลบไฟล์รูป · ลุคไม่มี soft delete
- **เวลา:** `timestamptz` ทุกคอลัมน์ แสดงด้วย `formatDate` ของ kit (th-TH, Asia/Bangkok) · `updated_at` ตั้งใน Server Action
- **Migration:** `drizzle-kit generate` เก็บ SQL ไว้ใน `drizzle/` (commit เข้า git) · `db:migrate` ใช้ `migrate()` ของ drizzle · ห้ามแก้ migration ที่ commit ไปแล้ว ถ้าจะเปลี่ยนให้เขียน migration ใหม่แบบเพิ่มเข้าไป (additive)

### 3.4 Seed (`src/db/seed.ts`, idempotent)

- upsert ด้วย `key` (categories, styles, fits, patterns, materials) และ `(owner_id is null, hex)` (colors) · อัปเดตชื่อ, asset และ sort แต่**ไม่แตะ** `style_prefs`, ข้อมูลของ owner และสีที่ owner เพิ่มเอง (US-02 AC2, US-27 AC2)
- owner: ถ้ายังไม่มีแถวใน `users` ให้สร้าง `{display_name:'เจ้าของ', height_cm:175, weight_kg:70}` แล้วใช้ id ของแถวนั้นเป็น `DEFAULT_OWNER_ID` (อ่านจากแถวแรกตอนรัน และ cache ไว้)

**ทรง 49 ทรงและค่า formality ตั้งต้น** (PRD open question 4 — ให้เจ้าของตรวจก่อนเริ่มก้อน 2)

| หมวด | key (formality) |
|---|---|
| top · เสื้อยืด | `tshirt_crew` (1), `tshirt_vneck` (1), `tshirt_scoop` (1), `tshirt_henley` (2), `tank` (1), `tshirt_oversized` (1), `tshirt_longsleeve` (2) |
| top · เชิ้ต | `shirt_point` (4), `shirt_oxford` (3), `shirt_mandarin` (3), `shirt_cuban` (2), `shirt_denim` (2) |
| top · โปโล | `polo_short` (2), `polo_long` (3), `polo_knit` (3) |
| top · คอสูง | `turtleneck` (4), `mockneck` (3) |
| outer | `sweater` (3), `sweatshirt` (1), `hoodie` (1), `cardigan` (3), `jacket_denim` (2), `bomber` (2), `coach` (2), `varsity` (2), `jacket_leather` (3), `blazer` (5), `overshirt` (2) |
| bottom · ขายาว | `jeans` (2), `cargo` (1), `chino` (3), `jogger` (1), `sweatpants` (1), `slacks_pleated` (5) |
| bottom · ขาสั้น (`is_shorts`) | `shorts_chino` (2), `shorts_cargo` (1), `shorts_sport` (1) |
| shoes · ผ้าใบ | `canvas_low` (1), `canvas_high` (1), `slipon` (1) |
| shoes · สปอร์ต | `running` (1), `court` (2), `chunky` (1) |
| shoes · ทางการ | `loafer` (4), `derby` (5), `oxford_shoe` (5), `chelsea` (4) |
| shoes · ลำลอง | `slide` (1), `sandal` (1) |

นับรวม: top 17 · outer 11 · bottom 9 · shoes 12 = 49 · fits 8: `skinny`, `slim`, `straight`, `tapered`, `wide`, `bootcut`, `flare`, `baggy`

**สีตั้งต้น 19 สี** (`is_neutral` ✓ 7 สี): ดำ `#1C1C1C`✓ · ขาว `#F5F5F2`✓ · เทา `#8E8E8E`✓ · กรมท่า `#1F2A44`✓ · ครีม `#F1E9D2`✓ · เบจ `#D8C3A5`✓ · กากี `#C3B091`✓ · น้ำตาล `#6F4E37` · น้ำเงิน `#2F5DA8` · ฟ้า `#9EC5E8` · แดง `#C0392B` · แดงเลือดนก `#6D1A2A` · เขียวขี้ม้า `#5B6236` · เขียว `#2E7D4F` · เหลือง `#E8C547` · ส้ม `#E07B39` · ชมพู `#F2A7B8` · ชมพูหม่น `#D4A5A5` · ม่วง `#6A4C93`

**วัสดุ 11 ตัว** ตาม PRD US-34 AC1 (`category_keys` ตามคอลัมน์ "หมวดที่ใช้ได้") · **ลาย 5 แบบ:** plain, stripe, check, print, other

### 3.5 ข้อมูลฝั่ง client (localStorage)

| key | รูปแบบ | ใช้ที่ |
|---|---|---|
| `longdi:dressup:v1` | `{ v:1, outfitId: number\|null, dirty: boolean, view: 'all'\|'solo', trial: boolean, slots: { top?: SlotPiece, outer?: SlotPiece, bottom?: SlotPiece, shoes?: SlotPiece } }` | US-13 AC4, US-16, US-18 |
| `longdi:matchPanel:collapsed` | `"1"` หรือไม่มี key | US-26 AC2 |
| `theme` | ของ kit | US-30 |

`SlotPiece = { kind:'item', itemId:number } | { kind:'preview', styleId:number, fitId?:number, colorId:number, secondaryColorId?:number, pattern:string, material:string }` · ตอนโหลด (`useEffect`) ถ้า `v` ไม่ตรงหรือ parse ไม่ได้ให้ทิ้ง ส่วน `itemId` ที่ไม่มีใน DB (หรือถูกลบ) ให้ถอดออก (US-13 AC4, หัวข้อ 6 ของ PRD)

## 4. API / module contracts

ไฟล์ที่เครื่องตรวจได้: `docs/contracts/modules.d.ts` (Server Actions และโมดูลฟังก์ชันล้วน แต่ละ export มี `@stories`) และ `docs/contracts/openapi.yaml` (Route Handlers HTTP) ตรวจด้วย `node docs/pipeline/templates/check-contract.mjs . docs`

**Server Actions** (`src/server/actions/*.ts`, `'use server'`, คืน `ActionResult<T> = { ok:true, data:T } | { ok:false, error: AppError }`)

| Action | Input (zod) | ผลลัพธ์ | Stories |
|---|---|---|---|
| `createItem(formData)` | `ItemInput` + `photo?: File` | `{ id }` | US-04, US-05, US-06 |
| `updateItem(id, formData)` | `ItemInput` + `photo?` + `removePhoto?` | `{ id }` | US-10, US-05 |
| `softDeleteItem(id)` / `restoreItem(id)` | id | `{ id }` | US-11, US-21 |
| `purgeItem(id)` | id | `{ id }` | US-11 |
| `createColor(input)` / `deleteColor(id)` | `ColorInput` | `{ id }` | US-06 |
| `updateProfile(input)` | `{ heightCm, weightKg }` | `Profile` | US-03 |
| `setStyleFormality(styleId, formality)` | 1–5 | `{ styleId, formality }` | US-27 |
| `saveOutfit(input)` | `OutfitInput` (`id?` = บันทึกทับ, `asNew?`) | `{ id }` | US-19 |
| `deleteOutfit(id)` | id | `{ id }` | US-20 |
| `deleteTag(id)` | id | `{ id }` | หัวข้อ 6 ของ PRD (ผูกกับ US-04) |

**Queries** (`src/server/queries/*.ts`, เรียกจาก server component เท่านั้น): `getCatalog()` (หมวด ทรง พร้อม formality ที่ใช้จริง ทรงขา ลาย วัสดุ สี), `listItems(filter)`, `getItem(id)`, `listDeletedItems()`, `listOutfits(filter)`, `getOutfit(id)`, `getProfile()`, `getStats()`

**โมดูลฟังก์ชันล้วน** (client + test): `bodyScale()` (US-15), `pickRandomOutfit()` (US-17), `checkColorCount()` (US-22), `classifyHarmony()` (US-23), `checkClashes()` (US-24), `checkFormality()` (US-25), `runMatch()` (US-26), `resolveLayers()` (US-14, US-16, US-34), `parseItemFilter()` (US-08)

**Route Handlers** (`openapi.yaml`)

| Method | Path | ใช้ทำอะไร | Stories |
|---|---|---|---|
| GET | `/uploads/{path}` | ส่งไฟล์รูปจาก `./uploads` (มี `Cache-Control: public, max-age=31536000, immutable` เพราะชื่อไฟล์ไม่ซ้ำ) | US-05, US-09, US-32 |
| GET | `/api/health` | เช็ก DB `select 1` | US-01 |

## 5. Validation & error strategy

| กฎ | client (ฟอร์ม) | server | ผู้ใช้เห็น |
|---|---|---|---|
| ช่องบังคับ ความยาว จำนวนแท็ก ช่วงส่วนสูงและน้ำหนัก formality 1–5 | schema zod เดียวกัน (`src/lib/validation.ts`) แสดงใน `FieldMessage` | parse ซ้ำใน action → `VALIDATION` พร้อม `fields` | ข้อความใต้ช่องตาม PRD |
| fit บังคับเมื่อหมวด bottom และ `!is_shorts` · fit ต้องเป็น null ในหมวดอื่น | ซ่อนหรือแสดงช่องตามทรงที่เลือก | action โหลดทรงแล้วตรวจ | "เลือกทรงขา" |
| วัสดุต้องอยู่ใน `category_keys` ของหมวด | ตัวเลือกแสดงเฉพาะที่ใช้ได้ | action ตรวจ | ค่ากลับเป็น fabric (US-04 AC8) |
| สีรอง ≠ สีหลัก | zod refine | DB CHECK + action | "สีรองต้องไม่ซ้ำกับสีหลัก" |
| hex ซ้ำ | — | action ค้นสี seed และสีของ owner | "มีสีนี้แล้ว: <ชื่อ>" |
| ลบสีที่ใช้อยู่หรือสี seed | — | action นับ items | "สีนี้ยังใช้อยู่ N ชิ้น" / ปุ่มลบไม่แสดงกับสี seed |
| ไฟล์รูป | ตรวจนามสกุลและขนาดก่อนส่ง | ตรวจ magic bytes และขนาด ≤ 10 MB · แปลงไม่ได้ → `IMAGE_DECODE` | ข้อความตาม US-05 AC2/AC3 |
| ลุคต้องมีอย่างน้อย 1 slot | ปุ่ม disabled | zod `.min(1)` | — |
| ID ของ owner อื่นหรือ ID ที่ไม่มี | — | ทุก query มี `where owner_id = getOwnerId()` → `NOT_FOUND` | toast "ไม่พบข้อมูล" |
| DB ล่ม | — | `error.tsx` ของ route ตรวจ `ECONNREFUSED` | หน้า "เชื่อมต่อฐานข้อมูลไม่ได้ ลองรัน docker compose up -d" (US-01 AC3) |
| error อื่น | — | log ฝั่ง server (`console.error` + ชื่อ action) → `INTERNAL` | toast "บันทึกไม่สำเร็จ ลองอีกครั้ง" ค่าในฟอร์มยังอยู่ |

`AppError = { code: 'VALIDATION'|'NOT_FOUND'|'CONFLICT'|'IN_USE'|'IMAGE_DECODE'|'IMAGE_TOO_LARGE'|'INTERNAL'|'DB_DOWN', message: string, fields?: Record<string,string> }` · `message` เป็นข้อความไทยที่ใช้แสดงได้เลย

**ลำดับการเขียนรูป (ไม่ให้มีไฟล์ขยะ):** แปลงรูปลง `uploads/tmp/` ก่อน → insert/update DB ใน transaction → ถ้าผ่าน ให้ rename ไป `uploads/items/<id>/<nonce>.webp` (+ `.thumb.webp`) แล้วลบไฟล์เก่า → ถ้า DB ล้ม ให้ลบไฟล์ใน tmp · ตอนแอปเริ่มรันจะล้าง `uploads/tmp/` ที่เก่ากว่า 1 ชั่วโมง

## 6. Folder structure

```
.
├─ docker-compose.yml          # ตาม intake (postgres:17, user/db wardrobe)
├─ drizzle.config.ts
├─ drizzle/                    # SQL migrations (commit)
├─ next.config.mjs             # serverActions.bodySizeLimit, allowedDevOrigins
├─ tailwind.config.ts          # จาก kit
├─ postcss.config.mjs          # จาก kit
├─ vitest.config.ts            # alias @ → src, 2 projects: unit / db
├─ .env.example                # DATABASE_URL, DATABASE_URL_TEST, UPLOAD_DIR
├─ docs/  … kit.lock
├─ scripts/
│  ├─ build-avatar-registry.ts # public/avatar/**/*.svg → src/features/avatar/generated/registry.ts
│  ├─ backup.ts · restore.ts
├─ uploads/                    # gitignore (items/<id>/…, tmp/)
├─ backups/                    # gitignore
├─ public/
│  ├─ fonts/                   # จาก kit
│  └─ avatar/
│     ├─ body/                 # base.svg (หุ่นฐาน + บ็อกเซอร์เทา, US-13 AC3 [amend A2])
│     ├─ top/ outer/ shoes/    # <style.key>.svg
│     ├─ bottom/fits/          # <fit.key>.svg (รูปขา)
│     ├─ bottom/styles/        # <style.key>.svg (ชั้นรายละเอียด / ขาสั้นทั้งตัว)
│     ├─ patterns.svg          # <pattern> ของลาย
│     └─ materials.svg         # <pattern>/<filter> ของวัสดุ
└─ src/
   ├─ app/
   │  ├─ layout.tsx            # providers (จาก installer)
   │  ├─ error.tsx             # หน้า DB ล่ม
   │  ├─ page.tsx              # หน้าแต่งตัว
   │  ├─ wardrobe/ page.tsx · new/page.tsx · [id]/page.tsx
   │  ├─ outfits/ page.tsx
   │  ├─ stats/ page.tsx
   │  ├─ settings/ page.tsx · styles/page.tsx · deleted/page.tsx
   │  ├─ uploads/[...path]/route.ts
   │  └─ api/health/route.ts
   ├─ components/  lib/        # จาก kit (ห้ามแก้) + lib/brand.ts, lib/theme-init.ts
   ├─ lib/validation.ts        # zod schemas ใช้ร่วม client/server
   ├─ db/ schema.ts · index.ts · seed.ts · seed-data.ts
   ├─ server/
   │  ├─ owner.ts · images.ts · result.ts
   │  ├─ queries/ catalog.ts · items.ts · outfits.ts · stats.ts · profile.ts
   │  └─ actions/ items.ts · colors.ts · outfits.ts · profile.ts · styles.ts · tags.ts
   └─ features/
      ├─ avatar/   Avatar.tsx · bodyScale.ts · layers.ts · registry.ts · generated/registry.ts · Swatch.tsx
      ├─ wardrobe/ ItemForm.tsx · ItemGrid.tsx · ItemFilters.tsx · filter.ts
      ├─ dress-up/ store.ts · DressUpScreen.tsx · PickerPanel.tsx · TrialPicker.tsx · random.ts · SaveOutfitDialog.tsx
      ├─ outfits/  OutfitCard.tsx · OutfitList.tsx
      ├─ match/    colors.ts · harmony.ts · rules.ts · formality.ts · index.ts · MatchPanel.tsx · *.test.ts
      └─ stats/    StatsScreen.tsx
```

**Asset pipeline ของหุ่น (ADR-4):** SVG ทุกไฟล์อยู่ใน `public/avatar/` ตาม `asset_2d` แล้ว `npm run avatar:build` จะสร้าง `generated/registry.ts` (key → markup ภายใน `<g>`) ที่ client import ไป inline ได้ เพื่อให้ระบายสีผ่าน CSS variable ได้ (ถ้าใช้ `<img>` จะระบายสีไม่ได้) สคริปต์นี้รันก่อน `dev`/`build` (`predev`, `prebuild`)

**ข้อตกลงของไฟล์ SVG** (US-28 AC3): viewBox `0 0 400 900` เท่ากันทุกไฟล์ · พื้นที่ที่ระบายสีใช้ `class="fill-primary"` / `"fill-secondary"` (CSS: `fill: var(--c-primary)`) · `class="clip"` คือรูปทรงที่ใช้ทำ clipPath ของ texture และลาย · เส้นใช้ `stroke: var(--c-line)` + `vector-effect: non-scaling-stroke` · ทุก element มี `data-region` (`shoulders`/`chest`/`waist`/`hips`/`legs`/`arms`/`feet`) ไว้ให้ `bodyScale` จับ transform · ห้ามมีสีฝังในไฟล์ ยกเว้นเงาและไฮไลต์ที่เป็น `#000`/`#fff` และมี `opacity`

**ลำดับชั้นในหนึ่งชิ้น** (US-34 AC2): สีหลัก/รอง → texture ของวัสดุ (clip) → ลาย (clip) → เส้นขอบและเงา

**bodyScale (US-15):** `h = heightCm/175`, `w = weightKg/70` · ความยาว (`torso`, `legs`, `arms`) = `h` · ความกว้าง: `shoulders = w^0.25`, `chest = w^0.5`, `waist = w^0.7`, `hips = w^0.55`, `armWidth = w^0.5` · ที่ 175/70 ทุกค่าเป็น 1.00 · ความกว้างไม่ขึ้นกับ `h` และความยาวไม่ขึ้นกับ `w` (ตรงกับ US-15 AC3) · ตัวหุ่นอ้างอิงสูง 600 หน่วยใน viewBox 900 ที่ h = 1.2 สูงเป็น 720 · ที่ w = 150/70 ช่วงสะโพกกว้างขึ้น 1.52 เท่า ยังอยู่ในความกว้าง 400 (หุ่นอ้างอิงกว้าง 220) ถ้าเกินให้ย่อทั้งตัวลง (fit-to-box) แทนการตัด (US-15 AC5)

## 7. Testing strategy

| ชั้น | เครื่องมือ | ครอบคลุม | ข้อมูล |
|---|---|---|---|
| Unit (project `unit`) | vitest (node) | `match/*` ทุก AC ของ US-22 – US-26 · `bodyScale` (US-15 AC2/AC3/AC5) · `pickRandomOutfit` ด้วย RNG ที่กำหนด seed (US-17) · `resolveLayers` (US-14, US-16, US-34) · zod schemas (US-03, US-04, US-06, US-19) · `parseItemFilter` (US-08 AC2) | fixtures ใน `src/test/fixtures.ts` (catalog ย่อ 1 ทรงต่อกลุ่ม + สี seed จริง) |
| DB integration (project `db`) | vitest + DB `wardrobe_test` ในคอนเทนเนอร์เดียวกัน (`DATABASE_URL_TEST`) migrate + seed ก่อนแต่ละไฟล์ แล้ว truncate ข้อมูล owner หลังแต่ละ test | seed count และ idempotent (US-02) · Server Actions: create/update/soft delete/restore/purge item (US-04, US-10, US-11) · การกรอง (US-08) · saveOutfit และลุคไม่ครบ (US-19, US-21) · style_prefs ไม่ถูก seed ทับ (US-27) · getStats (US-29) · การแปลงรูป jpg/heic ด้วยไฟล์ตัวอย่างใน `src/test/assets/` (US-05) | |
| Asset check | vitest unit | ทุก `styles.asset_2d`/`fits.asset_2d` ใน seed-data มีไฟล์จริง และไม่มีสีฝังในไฟล์ (US-28 AC1/AC3/AC4) | อ่านจาก `public/avatar/` |
| UI / screen | `docs/pipeline/templates/screenshot.mjs` ที่ 375 และ 1280 px ทั้งธีมสว่างและมืด + `check-dev.mjs` | US-07 AC3, US-12, US-30, US-31 | seed demo (`npm run db:seed -- --demo` เพิ่มของตัวอย่าง 24 ชิ้นและ 3 ลุค) |
| Manual (checkpoint) | มือถือจริงใน LAN | US-32, US-31 AC2 | — |

ชื่อ test ขึ้นต้นด้วย story id เช่น `US-23 AC5: complementary when hues differ 150–210°` ให้ `check-dev` จับได้ · E2E ด้วยเบราว์เซอร์อัตโนมัติไม่ทำใน Phase 1 (N/A — แอปผู้ใช้คนเดียว ใช้ screenshot + manual checkpoint แทน)

## 8. Security & privacy checklist

| หัวข้อ | คำตอบ |
|---|---|
| Roles × actions | มีแค่ owner คนเดียว ทุก action ใช้ `getOwnerId()` และทุก query กรองด้วย `owner_id` ฝั่ง server ไม่มี role อื่น |
| Server-side validation | ทุก Server Action parse ด้วย zod ซ้ำ ไม่เชื่อค่าจาก client · id ทุกตัวเช็กว่าเป็นของ owner |
| Personal data & retention | ข้อมูลส่วนตัวมีแค่ส่วนสูง น้ำหนัก และรูปเสื้อผ้า (อาจมีหน้าคนติดในรูป) เก็บในเครื่องเท่านั้น ไม่มีวันหมดอายุ ลบถาวรได้ (US-11 AC3) ไม่ส่งไปที่ไหน ไม่มี analytics |
| Auth / session / rate limit | N/A ใน Phase 1 (ตาม non-goal) · มีความเสี่ยงที่ยอมรับแล้ว: ใครอยู่ใน LAN เดียวกันเปิดและแก้ข้อมูลได้ · README แนะนำให้ใช้แค่ใน Wi-Fi บ้าน และไม่เปิด port forward · Phase 3 เพิ่ม login ที่ `getOwnerId()` |
| ไฟล์อัปโหลด | ตรวจ magic bytes และขนาด ≤ 10 MB · sharp decode ใหม่ทุกไฟล์ (ตัด EXIF รวมถึง GPS ออก, `withMetadata` ไม่ใช้) · ชื่อไฟล์ตั้งจาก server (`<itemId>/<nonce>.webp`) · route `/uploads/*` normalize path และปฏิเสธ `..` และ path ที่อยู่นอก `UPLOAD_DIR` (ตอบ 404) |
| Secrets (ชื่อเท่านั้น) | `DATABASE_URL`, `DATABASE_URL_TEST`, `UPLOAD_DIR` ใน `.env` (gitignore) · `.env.example` ใส่แค่ค่า local ตาม compose ของ intake |
| CORS / origin | ไม่เปิด CORS · Server Actions ตรวจ Origin = Host ตามค่าเริ่มต้นของ Next (ใช้ผ่าน LAN IP ได้เพราะ origin กับ host ตรงกัน) · `allowedDevOrigins: ['192.168.*.*', '10.*.*.*', '172.16.*.*']` สำหรับ dev บน LAN (Next 15.2+ บล็อกทรัพยากร `/_next/*` ตอน dev ที่โหลดจาก origin อื่น) |
| XSS | SVG ที่ inline มาจากไฟล์ในโปรเจกต์ (registry ที่ build ไว้) ไม่ใช่ข้อมูลจากผู้ใช้ · ข้อความของผู้ใช้แสดงผ่าน React เท่านั้น ไม่ใช้ `dangerouslySetInnerHTML` กับข้อมูลผู้ใช้ · hex ตรวจ regex ก่อนใส่ `style` |
| Secure context | ไม่ใช้ `crypto.randomUUID`, Clipboard API หรือ service worker ฝั่ง client (`http://<lan-ip>` ไม่ใช่ secure context) · nonce ของชื่อไฟล์สร้างฝั่ง server ด้วย `crypto.randomBytes` |
| Backup | `npm run backup` (US-33) ดู §13 |

## 9. Capacity & fit

| รายการ | ตัวเลข |
|---|---|
| เครื่อง | PC Windows 11 Home (x64) ตาม intake เป็นทั้ง dev และ "server" · Docker Desktop (WSL2) |
| ผู้ใช้พร้อมกัน | 1–2 (PC + มือถือ) |
| ข้อมูลต่อปี | ~300 ชิ้น · ~200 ลุค · รูป: webp 1600 px ≈ 250 KB + thumb ≈ 25 KB → ~83 MB ต่อ 300 ชิ้น · DB < 5 MB |
| หน่วยความจำ | postgres:17 ~60–120 MB · `next dev` ~600 MB–1.2 GB (มี sharp อีกรอบละ ~100 MB ขณะแปลงรูป 1 รูป) · Docker Desktop/WSL2 จองเองราว 1–2 GB · รวม < 3.5 GB · ถ้าเครื่องมี RAM ≥ 8 GB พอ |
| ดิสก์ | image postgres ~450 MB + node_modules ~500 MB + ข้อมูล < 200 MB |
| CPU / arch | x64 · sharp และ postgres มี binary พร้อมใช้ · heic-convert เป็น JS/wasm ล้วน แปลงรูป HEIC 12 MP ใช้ ~1–3 วินาที |
| Bundle ของหุ่น | SVG registry ~49 + 8 + 4 ไฟล์ × ~4–8 KB ≈ 300–450 KB ก่อนบีบ (~60–90 KB gzip) โหลดครั้งเดียว |
| เป้าหมาย PRD | กดแล้วหุ่นเปลี่ยน < 100 ms: เปลี่ยนแค่ state ใน client และ inline SVG ไม่มี network ✓ · หน้าตู้ 300 ชิ้น < 1.5 วินาทีใน LAN: ใช้ thumb 25 KB + `loading="lazy"` ✓ |
| ความเสี่ยง | port 5432 ชนกับ Postgres ที่อาจติดตั้งในเครื่องอยู่แล้ว → แก้ compose เป็น `"5433:5432"` และ `DATABASE_URL` ตาม (บอกไว้ใน README) |

Verdict: FITS

## 10. Traceability

| US | entities | endpoints / modules | screens | verified by |
|---|---|---|---|---|
| US-01 | — | `GET /api/health`, `error.tsx`, npm scripts | ทุกหน้า | manual + health test |
| US-02 | categories, styles, fits, patterns, materials, colors, users | `seed.ts` | — | db test |
| US-03 | users | `updateProfile`, `getProfile` | /settings | unit (zod) + db test |
| US-04 | items, item_tags, tags | `createItem` | /wardrobe/new | unit + db test |
| US-05 | items | `createItem`/`updateItem`, `server/images.ts`, `GET /uploads/{path}` | ฟอร์มชิ้นงาน | db test (jpg, heic, ไฟล์เสีย) |
| US-06 | colors | `createColor`, `deleteColor` | ฟอร์มชิ้นงาน (ColorPicker) | db test |
| US-07 | items | `listItems` | /wardrobe | screenshot 375/1280 |
| US-08 | items, tags | `listItems`, `parseItemFilter` | /wardrobe | unit + db test |
| US-09 | items | `GET /uploads/{path}` | /wardrobe (MediaLightbox) | manual/screenshot |
| US-10 | items, outfit_items | `updateItem` | /wardrobe/[id] | db test |
| US-11 | items, outfit_items | `softDeleteItem`, `restoreItem`, `purgeItem`, `listDeletedItems` | /wardrobe, /settings/deleted | db test |
| US-12 | — | `DressUpScreen` | / | screenshot |
| US-13 | — | dress-up store, `Avatar` | / | unit (store) |
| US-14 | categories | `resolveLayers` | / | unit |
| US-15 | users | `bodyScale` | / | unit |
| US-16 | — | store `view`, `resolveLayers` | / | unit |
| US-17 | items | `pickRandomOutfit` | / | unit (seeded RNG) |
| US-18 | styles, fits, colors, patterns, materials | `TrialPicker`, store | / | unit (store) |
| US-19 | outfits, outfit_items, outfit_tags | `saveOutfit` | / (SaveOutfitDialog) | unit (zod) + db test |
| US-20 | outfits | `listOutfits`, `deleteOutfit` | /outfits | db test + screenshot |
| US-21 | outfit_items, items | `listOutfits` (missing flag), `restoreItem` | /outfits, / | db test |
| US-22 | colors | `checkColorCount` | / (MatchPanel) | unit |
| US-23 | colors | `classifyHarmony` | / | unit |
| US-24 | styles, fits | `checkClashes` | / | unit |
| US-25 | styles, style_prefs | `checkFormality` | / | unit |
| US-26 | — | `runMatch`, `MatchPanel` | / | unit |
| US-27 | style_prefs | `setStyleFormality`, `getCatalog` | /settings/styles | db test |
| US-28 | styles, fits | asset files, `avatar:build`, registry | / | asset test |
| US-29 | items, outfit_items | `getStats` | /stats | db test + screenshot |
| US-30 | — | ThemeProvider (kit) | ทุกหน้า | screenshot มืด + `check-dev` (ไม่มี `dark:`) |
| US-31 | — | — | ทุกหน้า | screenshot 375 + manual มือถือ [amend A1] |
| US-32 | — | `next.config` (`allowedDevOrigins`), `/uploads` relative URL | ทุกหน้า | manual LAN |
| US-33 | ทั้งหมด | `scripts/backup.ts`, `scripts/restore.ts` | — | manual: backup → ล้าง DB → restore → นับแถว |
| US-34 | materials, items, outfit_items | `resolveLayers`, `materials.svg` | /, /wardrobe | unit + screenshot |

Uncovered stories: (ไม่มี)

## 11. Acceptance verification (definition of done)

| เกณฑ์ผ่าน (IDEA หัวข้อ 10) | วัดอย่างไร | คาดหวัง |
|---|---|---|
| `docker compose up -d` แล้ว `npm run dev` ได้แอปที่ `localhost:3500` | รันบนเครื่องที่ clone ใหม่ (+ `db:migrate`, `db:seed`) แล้ว `curl localhost:3500/api/health` | `200 {"ok":true}` และหน้า `/` render |
| seed ทรงและสีครบ | db test `US-02 AC1` | 4 หมวด · 49 ทรง · 8 ทรงขา · 19 สี (กลาง 7) · 5 ลาย · 11 วัสดุ · owner 1 |
| เพิ่ม/แก้ไข/ลบชิ้นงานพร้อมรูปได้ | db test US-04/05/10/11 + manual อัปโหลด jpg และ heic | ผ่าน และไฟล์อยู่ใน `uploads/items/<id>/` |
| หน้าแต่งตัวสลับ 4 หมวดแล้วหุ่นเปลี่ยนทันที | unit store + manual | ไม่มี network request ตอนกด (ดูแท็บ Network) |
| บันทึก เปิด และลบลุคได้ | db test US-19/20 | ผ่าน |
| เช็กความเข้ากันถูกต้อง (มี unit test) | `npm test -- match` | test ของ US-22 – US-26 ผ่านทั้งหมด |
| โหมดมืดและมือถือแสดงผลถูก | `screenshot.mjs` 375 + 1280 × light/dark ทุกหน้า + `check-design` contrast | ไม่มี scroll แนวนอน contrast ≥ 4.5:1 |
| `npm run typecheck` และ `npm test` ผ่าน | รันคำสั่ง | exit 0 |
| เปิดจากมือถือใน Wi-Fi เดียวกัน | มือถือเปิด `http://<ip>:3500` แล้วเพิ่มชิ้นพร้อมรูปจากกล้อง | ใช้ได้ครบ รูปขึ้น |

## 12. Key decisions (ADR-lite)

**ADR-1 · ข้อมูลอ้างอิงตัวแสดงผลด้วย key ไม่ใช่ด้วย asset**
- Decision: ชิ้นงานเก็บ `style_id`/`fit_id` และ `pattern_key`/`material_key` (text PK) ส่วน asset 2D และ 3D อยู่เป็นคอลัมน์ของตารางแคตตาล็อก ตัวแสดงผลแปลง key เป็นภาพเอง
- Why: Phase 2 แค่เติม `asset_3d` ไม่ต้องแก้ข้อมูลของ owner (หลักสำคัญใน IDEA หัวข้อ 2)
- Rejected: เก็บ path ของ SVG ไว้ในตัวชิ้นงาน (ผูกกับ 2D)
- Revisit when: ต้องการให้ชิ้นงานชิ้นเดียวมี mesh เฉพาะตัว (เช่น สแกน 3D เสื้อจริง)
- Consequences: เพิ่มทรงใหม่ = แถว seed + ไฟล์ asset ไม่ต้องมี migration

**ADR-2 · Soft delete + `label_snapshot` + `kind`**
- Decision: ลบชิ้นงาน = `deleted_at` · ลบถาวรได้ · `outfit_items` เก็บ `kind` และ `label_snapshot`
- Why: ลุคบอกได้ว่าชิ้นที่หายไปคืออะไร และกู้คืนได้ (US-11, US-21)
- Rejected: ลบจริงแล้วปล่อยให้ `item_id` เป็น null (ไม่รู้ว่าอะไรหายไป)
- Revisit when: จำนวนชิ้นที่ลบค้างไว้ > 30% ของตู้ → เพิ่มการลบถาวรอัตโนมัติหลัง 90 วัน
- Consequences: ทุก query ต้องกรอง `deleted_at IS NULL` (รวมไว้ใน helper `activeItems()`)

**ADR-3 · `owner_id` ทุกตารางตั้งแต่ Phase 1**
- Decision: ตาราง `users` + `owner_id NOT NULL` (ยกเว้นสี seed) + `getOwnerId()` จุดเดียว
- Why: Phase 3 เพิ่มแค่ login ไม่ต้องแก้ข้อมูล (DECISIONS)
- Rejected: เพิ่ม owner ตอน Phase 3 (ต้องมี migration ที่เติมค่าให้ข้อมูลเดิม)
- Revisit when: Phase 3 เริ่ม
- Consequences: ทุก query มี where เพิ่ม และ test ต้องมี owner ใน fixture

**ADR-4 · SVG ไฟล์ใน `public/avatar/` + registry ที่ build ไว้ + inline**
- Decision: ไฟล์ SVG ต้นฉบับอยู่ใน `public/avatar/` ตาม `asset_2d` แล้วสคริปต์ build เป็น TS registry ที่ inline เข้า `<svg>` ตัวเดียวของหุ่น
- Why: ระบายสี texture และ transform ตามส่วนร่างกายด้วย CSS variable ได้ ซึ่ง `<img>` ทำไม่ได้ · ไม่มี network ตอนสลับชิ้น (< 100 ms) · ไม่ต้องตั้ง SVGR กับ bundler
- Rejected: `<img src>` (ระบายสีไม่ได้) · fetch แล้ว inline ตอนรัน (หน่วงตอนกดครั้งแรก) · @svgr/webpack (ต้องตั้ง loader และทับกับ Turbopack)
- Revisit when: registry gzip > 300 KB → แยกโหลดตามหมวด
- Consequences: ต้องรัน `avatar:build` หลังแก้ SVG (ผูกไว้กับ `predev`/`prebuild`)

**ADR-5 · อัปโหลดรูปผ่าน Server Action (bodySizeLimit 12 MB)**
- Decision: ฟอร์มชิ้นงานส่ง `FormData` พร้อมไฟล์เข้า `createItem`/`updateItem` โดยตรง และตั้ง `experimental.serverActions.bodySizeLimit: '12mb'`
- Why: ฟอร์มเดียว transaction เดียว ไม่มีไฟล์กำพร้า (ค่าเริ่มต้นของ Next คือ 1 MB ซึ่งรูปมือถือเกินแน่นอน)
- Rejected: Route Handler `POST /api/uploads` แยก (ต้องจัดการไฟล์ชั่วคราวที่ไม่มีชิ้นงานผูก)
- Revisit when: ต้องการอัปโหลดหลายรูปต่อชิ้น หรือ Phase 3 ย้ายไป S3 (เปลี่ยนเป็น presigned upload)
- Consequences: `server/images.ts` เป็นจุดเดียวที่ต้องเปลี่ยนตอนย้ายไป S3/R2

## 13. Operations

- **Backup:** `npm run backup` → `docker compose exec -T db pg_dump -U wardrobe -Fc wardrobe` + zip `uploads/` (ข้าม `tmp/`) → `backups/longdi-YYYYMMDD-HHmm.zip` · แนะนำสัปดาห์ละครั้ง และทุกครั้งก่อนลงของจำนวนมากหรือก่อน migrate · เก็บไว้ 8 ไฟล์ล่าสุด (สคริปต์ลบไฟล์ที่เก่ากว่า) · README แนะนำให้ก๊อปไฟล์ zip ไปไว้ไดรฟ์อื่นหรือ cloud ส่วนตัวด้วยตัวเอง
- **Restore:** `npm run restore -- backups/<file>.zip` → หยุดถ้า `next` ยังรันอยู่ (เช็กพอร์ต 3500) → `pg_restore --clean --if-exists` → แตก `uploads/` ทับ → พิมพ์จำนวนแถวของ items/outfits เทียบกับ manifest ใน zip (ตรวจว่าได้ข้อมูลครบ)
- **RPO / RTO:** RPO ≤ 7 วัน (ถ้า backup สัปดาห์ละครั้ง) · RTO ≤ 10 นาที (restore + `npm run dev`)
- **Health check:** `GET /api/health` → `200 {"ok":true,"db":"up"}` หรือ `503 {"code":"DB_DOWN","message":"เชื่อมต่อฐานข้อมูลไม่ได้"}` (Error schema)
- **Logs:** เขียนลง stdout ของ `next dev` เท่านั้น · Server Action ที่ล้มจะ log ชื่อ action + code + stack ไม่ log เนื้อหาไฟล์หรือข้อมูลส่วนตัว · ไม่มีการเก็บ log ลงไฟล์ใน Phase 1
- **Thresholds (จาก §9):** โฟลเดอร์ `uploads/` > 2 GB หรือ items > 2,000 ชิ้น → ทบทวนขนาด thumb และ pagination ของหน้าตู้ (ตอนนี้โหลดทั้งหมดแล้ว lazy-load รูป)
