# KIT_NOTES — jb-components (สำหรับ Gate 1)

## คืออะไร
คลังคอมโพเนนต์ UI ภายในทีม (ไม่ใช่แพ็กเกจ npm) ใช้วิธีก๊อปไฟล์เข้าโปรเจกต์แบบ shadcn/ui. Path: `../jb-components` @ 982956eb (ไม่มีไฟล์ค้าง). Manifest: `docs/pipeline/kit.json` (status discovered).

## Stack ที่คลังบังคับ
Next.js 15.5 (App Router) · React 19.3 · Tailwind CSS 3.4 เท่านั้น (ไม่รองรับ v4) · TypeScript 5.9 · framer-motion · lucide-react · clsx · tailwind-merge · recharts + react-is (กลุ่มกราฟ — **รวมไว้** เพราะ intake ใช้ DonutChart/RankList ในหน้าสถิติ).
ความขัดแย้งกับ intake: **0**. `docs/IDEA.md` ตรงกับคลังทุกข้อ (Next 15, Tailwind 3.4, npm, vitest). ของที่ intake เพิ่มเอง (Zustand, Drizzle, Postgres, sharp) ไม่ชนกับคลัง. พอร์ต 3500 ต่างจากคลัง (3400) ไม่มีผล.

## วิธี A (ก๊อปทั้ง repo แล้วลบหน้า demo)
คู่มือ `docs/guide/02-setup.md` มีวิธี A จริง: ก๊อปทั้ง repo → ลบ `src/app/Gallery.tsx`, `src/app/CiPanel.tsx`, `src/app/demo`, `src/app/landing`, `src/app/dashboard`, `tests/demo-products.test.ts` → เขียน `src/app/page.tsx` ใหม่.
**ที่ทำใน manifest:** ใช้รายการก๊อปแบบเลือกไฟล์ (เทียบเท่าวิธี A หลังลบ demo) เพราะโปรเจกต์นี้มี `docs/`, `package.json`, `tsconfig.json`, `next.config`, `vitest.config` ของตัวเองจาก scaffold และ installer ทำงานกับ scaffold. หน้า demo ถูกใส่ใน `exclude` และไม่ถูกก๊อป. บันทึกไว้เป็น `[kit][DEVIATION]` เล็กน้อยใน DECISIONS.md.

## installer จะก๊อปอะไร (115 ไฟล์, target `.`)
`src/components/**` (รวม admin/, charts/, blocks/) · `src/lib/**` (รวม i18n/) · `src/app/globals.css` (overwrite) · `tailwind.config.ts` (overwrite) · `postcss.config.mjs` (overwrite) · `public/fonts/**` (Anuphan, Kanit + OFL).
สร้างให้ (เมื่อยังไม่มี): `src/app/layout.tsx`, `src/lib/theme-init.ts`, และ `src/lib/brand.ts` (เฉพาะเมื่อ `docs/IDEA.md` มีบรรทัด สีหลัก/สีรอง/สีตกแต่ง).
Dependencies: framer-motion, lucide-react, clsx, tailwind-merge, recharts, react-is · dev: tailwindcss ^3.4.19, postcss, autoprefixer.
ไม่ก๊อป: tests, scripts/, docs/ ของคลัง (อ่านจาก path ของคลังได้ตลอด), tsconfig/next.config/vitest.config (ใช้ของ scaffold; ต้องมี alias `"@/*": ["./src/*"]` และ vitest alias `@` → `src`).

## ความไม่ตรงกับคู่มือ (server/client boundary) — แก้แล้วใน template
1. คู่มือให้ `src/lib/brand.ts` import `ciStyleCss` จาก `@/lib/ci-store`. ไฟล์นั้น import `useSyncExternalStore` จาก react และ root layout (server component) import brand.ts → `next build` พังได้. แก้: template ของ `brand.ts` ใช้ฟังก์ชันล้วน `ciTheme`/`ciThemeCss` (`ci-theme.ts`) + `chartThemeCss` (`chart-palette.ts`) ที่ไม่ใช้ hook ได้ผลเท่ากับ `ciStyleCss({active:true, harmonize:true})`.
2. คู่มือให้ layout import `THEME_INIT_SCRIPT` จาก `@/components/ThemeProvider` ซึ่งขึ้นต้น `'use client'` (ค่าคงที่ string จากโมดูล client ใน server component ไม่ใช่ string จริง). แก้: สร้าง `src/lib/theme-init.ts` ที่คัดลอกสคริปต์เดียวกัน (key `'theme'`). ถ้าคลังเปลี่ยน STORAGE_KEY ต้องแก้ตาม.
3. ไม่ใส่ `CiThemeApplier`/`CI_INIT_SCRIPT` (คู่มือบอกเป็นของแผงปรับสีตอนรันไทม์ใน Gallery เท่านั้น).

## ไม่ทราบ / ข้อสันนิษฐาน
- `docs/IDEA.md` ยังไม่มีสี CI (สีหลัก ฯลฯ) → installer ไม่สร้าง `src/lib/brand.ts` แต่ `layout.tsx` import มัน. **designer/dev ต้องเลือกสีแล้วเขียน brand.ts จาก template ใน manifest ก่อน build** (DECISIONS.md: ทิศทางสี "ยังเปิดอยู่"). ตัวอย่างในคู่มือใช้ `['#0057B8','#F5A623','#00B295']` เป็นแค่ตัวอย่าง.
- ชื่อเว็บใน layout = `ลองดิ` (จาก DECISIONS.md ข้อสันนิษฐาน ยังไม่ยืนยัน).
- ฟอร์มตัวอย่างที่ intake ชี้ `demo/(app)/products/ProductForm.tsx` มีอยู่ในคลัง แต่ไม่ถูกก๊อป (อ่านจาก path ของคลัง; สูตรฟอร์มอยู่ที่ `docs/guide/04-page-recipes.md` หัวข้อ 4).
- ไม่ได้รัน `next build` กับ template ที่เขียน (ยังไม่มี scaffold) ตรวจแค่การ import ด้วยการอ่านโค้ด.
- คลังมีโฟลเดอร์ `docs/guide/components/` (8 ไฟล์) รายคอมโพเนนต์ ไม่ได้อ่านละเอียด.

## ข้อแรกที่ต้องตรวจด้วยมือ
หลัง scaffold + install: เขียน `src/lib/brand.ts`, แล้ววางปุ่มตรวจตามคู่มือ 02-setup ข้อ 6 (กดแล้วต้องมี toast, ปุ่มเป็นสีแบรนด์, ฟอนต์ Anuphan) และรัน `npm run build` ยืนยันว่า layout ผ่านขอบเขต server/client.
