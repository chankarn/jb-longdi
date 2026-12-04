# ลองดิ Phase 2 · ก้อน 5 — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** ทรงเข้ารูปที่เหลือทั้งหมดใน 3D (เสื้อ 6, กางเกงขายาว 4 แบบ, ขาสั้น 3, รองเท้า 5) + Dialog "ดู 3D" ในหน้าลุค + มือถือ — ปิด US-47 – US-51

**Architecture:** ต่อจากก้อน 4 ทั้งหมด: รูปทรงใหม่เป็น entry ใน `SHAPES` (`scripts/blender/lib/cuts.py`) ที่สร้างด้วย `npm run 3d:build` และต้องผ่าน `npm run 3d:check` ก่อนเข้า `ASSET_3D` · รายละเอียดที่ไม่ใช่รูปทรง (กระดุม สาบ จีบ กระเป๋า) เป็น detail map ที่วาดเป็น SVG ใน detail UV (มุมรอบตัว × ความสูง) ซึ่งตอนนี้ขยายจากกางเกงไปเสื้อด้วย · ชิ้นที่ต้องมีรูปทรงเพิ่ม (ปกโปโล, ขอบรองเท้าหุ้มข้อ) สร้างเป็น mesh แยกในไฟล์เดียวกัน · Dialog ใช้ `AvatarView force3D` ตัวเดิม

**Tech Stack:** Blender 5.2 + MPFB (headless) · Node + sharp (SVG → WebP) · three 0.187 / R3F 9 / drei 10 · Next 15 + kit · vitest

**Spec:** `docs/phase2/PRD.md` (US-47 – US-51) · `docs/phase2/SA_BLUEPRINT.md` · `docs/phase2/UXUI_DESIGN.md` (§4.2 Dialog) · การตัดสินใจก้อน 4: `docs/DECISIONS.md` หัวข้อ "Phase 2 ก้อน 4 — dev"

## Global Constraints

- ทุกข้อของ `docs/phase2/PLAN_CHUNK4.md` → Global Constraints ยังใช้ (kit, token, ไม่มี `dark:`, i18n th+en, three เฉพาะใน `features/avatar3d/stage/`, ไม่มี migration, ขนาดไฟล์ ≤ 250 KB ต่อรูปทรง, ไม่มี path ของเครื่อง, ชื่อ test ขึ้นต้นด้วย story id)
- รูปทรงใหม่เข้า `ASSET_3D` ได้เมื่อ `npm run 3d:check` = PASS ทุกขนาด (กฎ "มองเห็นได้จากมุมกล้องที่อนุญาต" ของก้อน 4) และดู render 8 มุมแล้วไม่มีหยัก/ติ่ง
- รองเท้า: ห้ามมีโลโก้หรือเครื่องหมายคล้ายแบรนด์ใน tone map (ลบด้วย mask ก่อนใช้)
- `BLENDER_EXE=E:\blender.exe` บนเครื่องนี้
- commit ลงท้าย `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` · ไม่ push

## Review Focus

1. **ลุคที่มีชิ้นทรงขากว้าง** (ยังไม่มี 3D) เปิดใน Dialog → แสดง 2D + แถบ ไม่ crash — test ใน Task 9
2. **ลุคจาก Phase 1 ที่ชิ้นถูกลบ** เปิดใน Dialog → slot นั้นเป็นหุ่นฐาน (บ็อกเซอร์ถ้าเป็นกางเกง) ป้าย "ไม่ครบ" ยังเห็น — test ใน Task 9
3. **ขาสั้นที่ข้อมูลมี `fitKey`** (ค้างจาก 2D) → ใช้รูปทรงของแบบ ไม่สนทรงขา — test ใน Task 2
4. **หลายทรงใช้รูปทรงเดียวกัน** (`polo_short` / `polo_knit` → `polo-short`) → ASSET_3D ซ้ำค่าได้ — test ใน Task 8
5. **เปิด/ปิด Dialog เร็วๆ ระหว่างโหลด** → ไม่มี WebGL context ค้าง ไม่มี setState หลัง unmount — browser script ใน Task 9

---

## File Structure

| ไฟล์ | หน้าที่ |
|---|---|
| `scripts/blender/lib/cuts.py` | SHAPES ใหม่ + primitive `ChinPlane`, `ShortsHem` |
| `scripts/blender/lib/collar.py` | (ใหม่) ปกพับจาก edge loop ของคอเสื้อ |
| `scripts/blender/lib/shell.py` | fit ใหม่ `jogger`, `sport` (ปลายขาจั๊ม / บาน) |
| `scripts/blender/lib/shoes.py` | ขอบหุ้มข้อ (high-top collar), `toneMask` ต่อรองเท้า |
| `scripts/blender/lib/export.py` | `detail_uv` ใช้กับ top ด้วย · `write_manifest` ตัด entry ที่ไม่อยู่ใน SHAPES |
| `scripts/blender/check.py` | คู่ใหม่: ปก→คอ, เสื้อ→คาง (จุดเสื้ออยู่ในหัว) |
| `scripts/detail-textures.ts` | detail ใหม่: henley, polo, slacks, cargo, shorts-cargo |
| `scripts/build-material-textures.ts` | shoe tone mask (ลบโลโก้/เชือก) |
| `src/features/avatar3d/manifest.ts` · `scene.ts` | shape มี `detail` ของตัวเองได้ |
| `src/features/avatar3d/stage/meshes.tsx` | `Body` ใช้ clone · ชิ้น `*_collar` ของเสื้อใช้วัสดุเดียวกัน |
| `src/features/avatar3d/AvatarView.tsx` | spinner ระหว่างโหลด manifest |
| `src/features/outfits/Outfit3DDialog.tsx` · `OutfitsScreen.tsx` | ปุ่ม "ดู 3D" + Dialog (US-50) |
| `src/db/seed-data.ts` | ASSET_3D ก้อน 5 |

---

### Task 1: เก็บงานค้างจากก้อน 4

**Files:** Modify `scripts/blender/lib/cuts.py` (tank), `scripts/blender/lib/export.py`, `src/features/avatar3d/stage/meshes.tsx`, `src/features/avatar3d/AvatarView.tsx`, `src/features/avatar3d/assets3d.test.ts`

**Interfaces:** Produces `write_manifest(out_dir, repo, manifest, known: set[str])` — ตัด shape ที่ไม่อยู่ใน `known` ออก และลบไฟล์ `.glb` ของมัน

- [ ] **Step 1: test** — `assets3d.test.ts`: `test('US-35 AC1: every manifest shape is still defined in SHAPES', …)` อ่านรายชื่อ key จาก `scripts/blender/lib/cuts.py` ด้วย regex `^\s+"([a-z0-9-]+)": dict\(` แล้วเทียบกับ `Object.keys(manifest.shapes)` · ตอนนี้ควรผ่าน — พิสูจน์ว่าจับได้โดยเพิ่ม entry `"x-removed"` ใน manifest ชั่วคราว → ต้อง FAIL → เอาออก
- [ ] **Step 2:** `write_manifest` รับ `known=set(SHAPES)` ตัด entry อื่น + ลบไฟล์ที่ไม่มีใครอ้าง
- [ ] **Step 3 (tank):** ดู render ใหม่ด้วย `--elev 30` และ `--elev 0` หาที่มาของเส้นดำหลังไหล่ขวา · ถ้าเป็นขอบสายด้านหลังยกสูงกว่าด้านหน้า: เพิ่ม `kz` ของ ArmHole ข้างหลังหรือเลื่อน NeckHole ry → render ใหม่ไม่มีเส้นดำจากมุมหน้า 0°/45°/315° · `3d:check` PASS
- [ ] **Step 4 (Body clone):** `Body` ใช้ `React.useMemo(() => scene.clone(true), [scene])` เหมือน Cloth (สองฉากพร้อมกันได้ — จำเป็นสำหรับ Task 9)
- [ ] **Step 5 (spinner):** ระหว่าง `want3D && !manifest && !error` AvatarView แสดง `Loader` ของ kit + `t('common.loading')` กลางพื้นที่หุ่น (แทนพื้นว่าง)
- [ ] **Step 6:** `npm run test:unit` PASS · ดูหน้าแต่งตัวใน browser (โหลดครั้งแรกเห็น spinner) · commit `fix(3d): chunk 4 follow-ups — manifest pruning, tank strap, body clone, manifest spinner`

### Task 2: detail map ต่อรูปทรง + detail UV บนเสื้อ

**Files:** Modify `scripts/blender/lib/export.py`, `scripts/blender/build.py`, `src/features/avatar3d/manifest.ts`, `scene.ts`, `scene.test.ts`, `src/test/fixtures3d.ts`, `stage/meshes.tsx`

**Interfaces:**
- Produces: manifest shape `detail?: { tone: string; normal: string }` (detail ของรูปทรงเอง เช่น สาบเฮนลีย์ กระเป๋าคาร์โก้ขาสั้น) · `toScene3D` ใส่ `layer.detail` = detail ของแบบ (กางเกงขายาว, เดิม) ?? detail ของรูปทรง · ทุก mesh ของ slot `top` และ `bottom` มี `TEXCOORD_1` (detail UV)
- กติกาเพิ่ม: ขาสั้น (`isShorts`) ใช้ `style.asset3d` เป็นรูปทรงเสมอ ไม่ดู `fitKey`

- [ ] **Step 1: test ที่ fail** (`scene.test.ts`, fixture เพิ่ม `tshirt_henley → tee-henley` ที่มี `detail` และ `shorts_cargo → shorts-cargo`)
```ts
test('US-47: shape-level detail map reaches the layer (henley placket)', …)   // layer.detail = manifest.shapes['tee-henley'].detail
test('Review 3: shorts with a stale fitKey use the style shape', …)            // shorts_cargo + fitKey 'wide' → file shorts-cargo.glb, missing []
```
  และ `assets3d.test.ts`: เปลี่ยนชื่อ/ขยาย `US-46 AC4` เป็น `every top and pants shape has TEXCOORD_1`
- [ ] **Step 2:** FAIL → `export.detail_uv` เรียกกับ slot `top` ด้วย (build.py) · manifest.ts schema `detail` · scene.ts กติกาตามข้างบน · `Cloth` ใช้ `detail` เหมือนเดิม (มีอยู่แล้ว)
- [ ] **Step 3:** `npm run 3d:build` (ทุกรูปทรง) → test PASS · `3d:check` PASS · commit `feat(3d): shape-level detail maps, detail UV on tops`

### Task 3: เฮนลีย์ + โปโล (US-47 AC1/AC2)

**Files:** Create `scripts/blender/lib/collar.py` · Modify `cuts.py`, `build.py`, `check.py`, `scripts/detail-textures.ts`

**Interfaces:**
- Produces SHAPES: `tee-henley` (= tee-crew + detail `henley`), `polo-short`, `polo-long` (แขนยาวแบบ tee-longsleeve) — โปโลมี mesh ที่สองชื่อ `<key>_collar` ในไฟล์เดียวกัน (morph ครบ 4 ตัว)
- `collar.py`: `fold_collar(G, faces, J, stand=0.012, fall=0.035, gap=0.004) -> (positions_by_state, faces)` — หา boundary loop ของคอ (loop ที่สูงที่สุด) ยกขึ้น `stand` ตามแนวผิวคอ แล้วพับลงด้านนอก `fall` ให้ห่างจากเสื้อ `gap` · คำนวณต่อสถานะ morph จากจุดคอของสถานะนั้น (topology เดียวกัน)
- detail SVG: `henley` = สาบหน้ากว้าง 3 ซม. ลึก 12 ซม. จากคอ + กระดุม 3 เม็ด · `polo` = สาบ 2 เม็ด ลึก 9 ซม.

- [ ] **Step 1:** `fold_collar` + SHAPES · build `--only tee-henley,polo-short,polo-long`
- [ ] **Step 2:** check.py: เพิ่มคู่ `skin → <top>_collar` (ปกไม่ทะลุคอ, US-47 AC2) และ `<top> → <top>_collar` (ปกไม่จมลงในเสื้อ) — ใช้ mesh ชื่อลงท้าย `_collar` ในไฟล์ของรูปทรง
- [ ] **Step 3:** `3d:check` PASS ทุกขนาด · `materials:build` สร้าง detail henley/polo · `3d:render` → ดูปกจากหน้า ข้าง หลัง บน ไม่มีติ่ง
- [ ] **Step 4:** stage: `Cloth` ใส่ material เดียวกันให้ทุก mesh ในไฟล์ (มีแล้ว) — ตรวจใน browser ว่าปกเปลี่ยนสีตามเสื้อ
- [ ] **Step 5:** commit `feat(3d): henley and polo with folded collar (US-47)`

### Task 4: คอเต่า / คอเต่าครึ่ง (US-47 AC3)

**Files:** Modify `cuts.py`, `check.py`

**Interfaces:** SHAPES `turtleneck` (คลุมคอถึงใต้คาง, แขนยาว), `mockneck` (คลุมคอครึ่งเดียว, แขนสั้น) · primitive `ChinPlane(J, drop)` = ระนาบเอียงต่ำด้านหน้า (ใต้คาง) สูงด้านหลัง แทน `_head` + NeckHole · offset บริเวณคอ 6 มม. (`min_skin` เดิม)

- [ ] **Step 1: check ใหม่** — `inside_head(top)`: จุดของเสื้อที่อยู่ในหัว/คาง (ray parity ตาม +z ชนผิวหัวเป็นจำนวนคี่ ในช่วง z > neck.z) นับเป็นจุดทะลุ · ลองกับ `tee-crew` ต้องได้ 0
- [ ] **Step 2:** SHAPES 2 ตัว · build + check (รวม `inside_head`) PASS · render ด้านข้าง: คอเต่าไม่ทับคาง
- [ ] **Step 3:** commit `feat(3d): turtleneck and mock neck (US-47)`

### Task 5: กางเกงขายาวที่เหลือ (US-48 AC1, AC3)

**Files:** Modify `cuts.py`, `shell.py`, `scripts/detail-textures.ts`

**Interfaces:**
- detail `detail-slacks` (จีบหน้า 2 จีบ + เส้นจีบหน้าขา (crease) + กระเป๋าเฉียง + กระเป๋าเจาะหลัง) · `detail-cargo` (กระเป๋าข้างต้นขาแบบมีฝาที่มุม ±90° ระหว่าง crotch−0.05 ถึง crotch−0.25 + กระเป๋าหน้าเฉียง)
- SHAPES `pants-jogger`, `pants-sweat` (kind shape, ใช้แทนทรงขา) · fit ใหม่ใน `leg_target`: `jogger` = เทเปอร์ถึง 70 % ที่ ankle+0.08 แล้วจั๊มเข้าหาผิว (min_skin + 4 มม.) ในช่วง 6 ซม. สุดท้าย · ปลายขาของทั้งสองสูงกว่ากางเกงอื่น 3 ซม. · `pants-sweat` = jogger ที่ offset 0.012 (หลวมกว่า)
- ASSET_3D: `slacks_pleated→detail-slacks`, `cargo→detail-cargo`, `jogger→pants-jogger`, `sweatpants→pants-sweat`

- [ ] **Step 1:** fit `jogger` + SHAPES · build + check PASS (รวม sock→pants)
- [ ] **Step 2:** detail SVG 2 แบบ · `materials:build` · render detail-slacks, detail-cargo (บน pants-straight) และ pants-jogger, pants-sweat — กระเป๋าคาร์โก้เห็นทุกทรงขา (render บน pants-skinny ด้วย, US-48 AC3)
- [ ] **Step 3:** commit `feat(3d): slacks, cargo, jogger and sweatpants (US-48)`

### Task 6: ขาสั้น 3 แบบ (US-48 AC2)

**Files:** Modify `cuts.py`, `shell.py`, `scripts/detail-textures.ts`

**Interfaces:**
- `shorts_cuts(J, above_knee)`: เอว (เหมือนกางเกง) + ระนาบปลายขาที่ `knee.z + above_knee` · SHAPES `shorts-chino` (above 0.10, detail ของรูปทรง = chino), `shorts-cargo` (0.05, detail = cargo ฉบับขาสั้น), `shorts-sport` (0.15, fit `sport` = ปลายขาบาน 115 % ของต้นขาที่ระดับชาย, offset 0.010)
- ไม่มี `over_socks` (ขาไม่ถึงรองเท้า)

- [ ] **Step 1:** build + check PASS (เข่า/น่องเห็นใน render, US-48 AC2)
- [ ] **Step 2:** commit `feat(3d): chino, cargo and sport shorts (US-48)`

### Task 7: รองเท้า 5 ทรง (US-49)

**Files:** Modify `scripts/blender/lib/shoes.py`, `cuts.py`, `scripts/build-material-textures.ts`, `art/LICENSES.md`

**Interfaces:**
- SHAPES: `shoe-loafer` (src `shoes03`), `shoe-oxford` (`shoes04`), `shoe-running` (`shoes06` + mask ลบเครื่องหมายข้างรองเท้า), `shoe-slipon` (`shoes05` + mask ทับเชือก/ตาไก่ด้วยเนื้อผ้ารอบข้าง), `shoe-canvas-high` (`shoes05` + `high_collar`)
- `shoes.py`: `high_collar(o, spos, ankle_z, height=0.07)` = ท่อผ้าใบจากขอบรองเท้าขึ้นไปหุ้มข้อ สร้างจากผิวข้อเท้า (shell, offset 6 มม.) เป็น material `_upper` ของไฟล์เดียวกัน · `feet` ถูกซ่อนเหมือนเดิม
- `build-material-textures.ts`: `SHOE_MASKS: Record<key, string /* SVG polygons in texture px */>` → เติมบริเวณ mask ด้วยค่าเฉลี่ยของ tone รอบๆ (blur ใหญ่ของภาพเดิม) ก่อนแปลงเป็น tone
- ASSET_3D: `loafer→shoe-loafer`, `oxford_shoe→shoe-oxford`, `running→shoe-running`, `slipon→shoe-slipon`, `canvas_high→shoe-canvas-high`

- [ ] **Step 1:** เปิด `shoes03/04/06` diffuse (MPFB data) ดูหาเครื่องหมาย/เชือก → เขียน polygon ใน `SHOE_MASKS` · ตรวจภาพผลด้วยตา (ไม่มีโลโก้)
- [ ] **Step 2:** SHAPES 4 ทรงที่ไม่ต้องแก้รูปทรง · build + check (พื้นรองเท้า ±2 มม., US-49 AC3) PASS
- [ ] **Step 3:** `high_collar` + `shoe-canvas-high` · check รวม `canvas-high → pants-skinny / pants-slim` (กางเกงจบเหนือขอบ ไม่ทะลุกัน, US-49 AC2) — ถ้าทะลุ: เพิ่ม `over_socks` ของกางเกงให้รวมขอบ high-top (ใช้จุดของ `_upper` ที่สูงกว่า ankle+0.03)
- [ ] **Step 4:** render 5 ทรง · LICENSES เพิ่ม shoes03/04/06 · commit `feat(3d): loafer, oxford, running, slip-on and high-top (US-49)`

### Task 8: ASSET_3D ก้อน 5

**Files:** Modify `src/db/seed-data.ts`, `src/features/avatar3d/assets3d.test.ts`

- [ ] **Step 1: test ที่ fail**
```ts
test('US-47 AC1, US-48 AC1/AC2, US-49 AC1: chunk 5 styles all have ASSET_3D', …)
  // tshirt_henley turtleneck mockneck polo_short polo_long polo_knit slacks_pleated cargo jogger sweatpants shorts_chino shorts_cargo shorts_sport canvas_high slipon running loafer oxford_shoe
test('Review 4: polo_short and polo_knit share the polo-short shape', …)
```
- [ ] **Step 2:** เพิ่มค่าใน ASSET_3D (`polo_knit: 'polo-short'`) → PASS · `npm run db:seed` · `npm run test:db` PASS
- [ ] **Step 3:** commit `feat(3d): enable chunk 5 styles in the catalog`

### Task 9: Dialog "ดู 3D" ในหน้าลุค (US-50)

**Files:** Create `src/features/outfits/Outfit3DDialog.tsx` · Modify `src/features/outfits/OutfitsScreen.tsx`, `src/lib/i18n/dict.{th,en}.ts`

**Interfaces:**
- `Outfit3DDialog({ open, onClose, outfit, name, tags, missingLabels, catalog, profile })` — ≥ 640 px: `Dialog` ของ kit `size="xl"` สูง 80vh · < 640 px: `Drawer` ของ kit จากล่าง 90vh (ดู prop จริงของ Drawer ใน `src/components/Overlay.tsx`) · เนื้อหา = `AvatarView force3D` (ไม่มีสวิตช์) + `InfoNote` "ไม่ครบ" ถ้า `missingLabels` + ปุ่ม "แต่งต่อ" (`Wand2`, ลิงก์ `/?outfit=<id>`) และ "ปิด"
- ปุ่ม "ดู 3D" (`Box`, `Button size="sm" variant="outline"`) ข้างปุ่มแต่งต่อบน OutfitCard ทั้งในกริดและ Carousel · การ์ดยังเป็นหุ่น 2D (US-50 AC1)
- ปิด Dialog = unmount ฉาก (ContextGuard คืน context, US-50 AC4)
- dict: `outfits.view3d` "ดู 3D" / "View 3D"

- [ ] **Step 1: test (pure)** — `scene.test.ts`: `test('US-50 AC3: outfit with a deleted item resolves without that slot and shows boxers', …)` (outfit ที่ resolve แล้วไม่มี bottom → layers มี base) และ `test('Review 1: dialog outfit with a wide-fit item lists it as missing', …)` — fail ก่อนถ้ายังไม่มี fixture `wide` ใน outfit → เพิ่ม fixture
- [ ] **Step 2:** สร้าง Dialog + ปุ่ม · ดูใน browser: เปิด Dialog ของทุกลุคในฐานจริง (ลุคไม่ครบด้วย) — หุ่นขึ้นหรือ fallback ถูก ไม่มี error
- [ ] **Step 3: browser script (US-50 AC4, Review 5)** — ใน `javascript_tool`: เปิด/ปิด Dialog 10 รอบติด (รอบละ 300 ms ซึ่งเร็วกว่าเวลาโหลด) แล้ว `read_console_messages`: ไม่มี "Too many active WebGL contexts" และไม่มี React warning
- [ ] **Step 4:** commit `feat(3d): view an outfit in 3D from the outfits page (US-50)`

### Task 10: มือถือ + checkpoint (US-51)

**Files:** Modify ตามที่เจอ · Create `docs/phase2/renders/_overview5.png`

- [ ] **Step 1:** browser 375 px (resize_window mobile): หน้าแต่งตัว 3D — ฉากสูง ≤ 55vh (US-51 AC1), ไม่มี scroll แนวนอน (`document.documentElement.scrollWidth <= innerWidth`), ปุ่มควบคุม + สวิตช์ ≥ 44×44 (`getBoundingClientRect`, US-51 AC2) · Dialog บนมือถือเป็น Drawer
- [ ] **Step 2:** ยืนยัน US-51 AC3 ในโค้ด (`dpr={[1, 2]}`, ไม่มี `shadows` บน Canvas, ContactShadows อย่างเดียว) · US-51 AC4: เปิดผ่าน `http://<lan-ip>:3500` ใน browser ของเครื่องนี้ (ไม่ใช่ localhost) แล้วฉากขึ้น
- [ ] **Step 3:** lint · typecheck · `npm test` · `npm run build` (หยุด dev server ก่อน) · `3d:check` PASS · overview render ก้อน 5
- [ ] **Step 4: fps readout (SA_BLUEPRINT §11)** — เมื่อ URL มี `?fps=1` AvatarStage3D แสดงค่ามัธยฐาน fps ของ 60 เฟรมล่าสุดที่มุมซ้ายบนของฉาก (ตัวหนังสือ `text-xs text-ink-mute`, อัปเดตทุก 1 วินาที, ระหว่างนั้นใช้ `frameloop="always"`) · ไม่มี query = ไม่แสดงและไม่วัด · เป็น pure helper `medianFps(frameMs: number[]): number` ใน `mode.ts` พร้อม test `US-51: medianFps of 16.7 ms frames ≈ 60`
- [ ] **Step 5:** checkpoint กับเจ้าของ: overview render + screenshot Dialog + เจ้าของเปิด `http://<lan-ip>:3500/?fps=1` บนมือถือจริง หมุน 10 วินาที → ≥ 30 fps (NFR) บันทึกรุ่นมือถือและค่าใน `docs/DECISIONS.md`
- [ ] **Step 6:** commit `chore(3d): chunk 5 wrap-up`
