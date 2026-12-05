# ลองดิ Phase 2 · ก้อน 4 — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** หุ่น 3D ในหน้าแต่งตัว (สวิตช์ 2D/3D + fallback) พร้อมท่อสร้างไฟล์ 3D จากสคริปต์ และทรงชุดแรก 12 รูปทรง + 2 detail ที่ไม่ทะลุที่ 6 ขนาด

**Architecture:** Blender (headless) + MPFB สร้าง `.glb` และ `public/3d/manifest.json` จากสคริปต์ในโมดูล `scripts/blender/lib/` · seed ชี้ `styles/fits.asset_3d` ไปที่ key ใน manifest · ฝั่งเว็บ ฟังก์ชันล้วน `toScene3D()` แปลง `Outfit` ของ Phase 1 เป็นแผนฉาก แล้ว `AvatarStage3D` (R3F, โหลดแบบ dynamic) วาด · ทรงที่ไม่มี 3D → หุ่น 2D เดิม

**Tech Stack:** Blender 5.2 + MPFB 2 (Python) · three ^0.187 + @react-three/fiber ^9.8 + @react-three/drei ^10.7 · Next 15 + kit jb-components · vitest · Drizzle

**Spec:** `docs/phase2/PRD.md` (US-35 – US-46) · `docs/phase2/SA_BLUEPRINT.md` · `docs/phase2/UXUI_DESIGN.md` · ต้นแบบ: `scripts/blender/spike_build.py`, `spike_check.py`, `src/features/avatar3d/*` (branch นี้)

## Global Constraints

- ห้ามแก้ไฟล์ของ kit · ใช้คอมโพเนนต์ของ kit ก่อนเขียนเอง · token เท่านั้น ห้าม hex ในโค้ด UI ยกเว้นสีเสื้อผ้าจาก DB และ `soleHex` จาก manifest · ห้าม class `dark:` · `Field` ที่มีหลาย element ใส่ `as="div"` · `page.tsx` เป็น server component · ห้าม `Math.random()`/`Date.now()` ตอน render · localStorage อ่านใน `useEffect` เท่านั้น
- ข้อความใหม่ทุกข้อความอยู่ทั้งใน `src/lib/i18n/dict.th.ts` และ `dict.en.ts`
- ไม่ใช้ secure-context API (`crypto.randomUUID` ฯลฯ) — มือถือเปิดผ่าน `http://<lan-ip>:3500`
- ไฟล์นอก `src/features/avatar3d/stage/` ห้าม import `three` หรือ `@react-three/*`
- ไม่มี migration ที่แตะ `items`, `outfits`, `outfit_items` · ไม่มีตารางใหม่
- ขนาด: `body.glb` ≤ 1.5 MB · ไฟล์เสื้อผ้า/รองเท้าแต่ละไฟล์ ≤ 250 KB · texture วัสดุ ≤ 120 KB ต่อวัสดุ (3 map)
- manifest และ `.glb` ห้ามมี path ของเครื่อง (`:\`, `/Users/`, `\Users\`)
- morph ทุกไฟล์: `height_up`, `height_down`, `weight_up`, `weight_down` · BMI 22 = ฐาน, 15 = ผอมสุด, 32 = `weight_up` 1, 32–45 เชิงเส้นถึง 2, > 45 หยุดที่ 2 · ส่วนสูง clamp 140–210 ซม.
- ชื่อ test ขึ้นต้นด้วย story id: `US-44 AC1: …`
- Blender: `BLENDER_EXE` (เครื่องนี้ `E:\blender.exe`), `MPFB_DATA` (ค่าเริ่มต้น `%APPDATA%/Blender Foundation/Blender/5.2/extensions/.user/blender_org/mpfb/data`) — ชื่อตัวแปรใส่ใน `.env.example`, ค่าไม่ commit
- commit message ลงท้ายด้วย `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`

## Review Focus

1. **manifest เก่ากว่า DB** (seed ตั้ง `asset_3d` เป็น key ที่ manifest ที่ cache อยู่ยังไม่มี) → ชิ้นนั้นเป็น missing ไม่ crash — test ใน Task 8
2. **น้ำหนักสุดขั้วของแอป** (140 ซม./150 กก. = BMI 76.5) → `weight_up` = 2, `bmiNotice` = true, ไม่มีค่า NaN — test ใน Task 6
3. **ค่า localStorage แปลก** (`"banana"`, `"3D"`, ค่าว่าง) → ถือว่าไม่มีค่า — test ใน Task 9
4. **ชิ้นทดลองกางเกงขายาวที่ไม่มี `fitId`** (ลุคจาก Phase 1) → ใช้ `straight` — test ใน Task 8
5. **โหมดทีละชิ้น + slot อื่นไม่มี 3D** → นับ missing เฉพาะ slot ที่มองเห็น หุ่นยังเป็น 3D — test ใน Task 8

---

## File Structure

| ไฟล์ | หน้าที่ |
|---|---|
| `scripts/run-blender.mjs` | หา `BLENDER_EXE` แล้วรัน `-b --python-exit-code 1 --python <script> -- <args>` ส่ง exit code กลับ |
| `scripts/blender/build.py` | entry: argv `--out`, `--only` · เรียก body → shapes → details → export → manifest |
| `scripts/blender/lib/common.py` | ฉาก, `_n`, joints, states (`STATES`), `coords`, KD-tree helpers (ย้ายจาก spike) |
| `scripts/blender/lib/body.py` | หุ่น 5 สถานะ + rig + proxy + แยก `feet` · `measure_heights()` |
| `scripts/blender/lib/cuts.py` | `Plane`, `NeckHole`, `contour_cut`, รูปทรงตัดต่อทรง และ `SHAPES` |
| `scripts/blender/lib/shell.py` | `shell`, `smooth_points`, `fit_legs`, การบังคับระยะต่อชั้น |
| `scripts/blender/lib/shoes.py` | refit รองเท้า MPFB, แยก sole/upper/sock |
| `scripts/blender/lib/details.py` | bake tone/normal ของแบบกางเกงลง UV ของแต่ละทรงขา |
| `scripts/blender/lib/export.py` | `uv0` เมตร, `uv1` ลาย, WebP ≤ 1024, meshopt, `write_manifest()` |
| `scripts/blender/check.py` | ตรวจทะลุ/พื้นรองเท้า/ส่วนสูง → `docs/phase2/CHECK_3D.md` |
| `scripts/blender/render.py` | sheet 8 มุมต่อรูปทรง → `docs/phase2/renders/<key>.png` |
| `src/features/avatar3d/assets3d.test.ts` | อ่าน glb (JSON chunk) ตรวจ morph, vertex, path, ขนาด, ASSET_3D |
| `src/features/avatar3d/manifest.ts` | `Manifest3D` (zod), `parseManifest`, `loadManifest` |
| `src/features/avatar3d/morph.ts` | (แก้) `morphInfluences(h, w, heights)`, `bmiNotice` |
| `src/features/avatar3d/color.ts` | `hexToLinear`, `shade` |
| `src/features/avatar3d/pattern.ts` | `patternUniforms` |
| `src/features/avatar3d/scene.ts` | `toScene3D`, types `Catalog3D`, `Scene3DPlan`, `Layer3D` |
| `src/features/avatar3d/mode.ts` | `initialMode`, `shouldAutoFallback`, `useAvatarMode` |
| `src/features/avatar3d/camera.ts` · `a11y.ts` | `CAMERA_LIMITS`, `stepAzimuth` · `sceneLabel` |
| `src/features/avatar3d/stage/*` | `AvatarStage3D`, `Body`, `Garment`, `Shoe`, `Controls`, `FpsProbe`, `fabricMaterial.ts` |
| `src/features/avatar3d/AvatarView.tsx` · `ModeSwitch.tsx` · `Missing3DBar.tsx` · `index.ts` | ส่วน UI ที่ไม่ import three |
| `src/db/seed-data.ts` · `seed-lib.ts` · `src/server/services/catalog.ts` | `ASSET_3D`, upsert `asset_3d`, `asset3d` ใน Catalog |
| `src/features/dress-up/DressUpScreen.tsx` | ใช้ `AvatarView` · ป้าย "2D" บนการ์ด |
| `src/features/avatar/Avatar.tsx` | A4: สีรองที่ขาดใช้ `shade(primary, -0.25)` |

---

### Task 1: Blender headless ทำงานกับ MPFB ได้ (ตัดสิน ADR-P2-1)

**Files:**
- Create: `scripts/run-blender.mjs`, `scripts/blender/probe.py`
- Modify: `package.json` (scripts), `.env.example`

**Interfaces:**
- Produces: `node scripts/run-blender.mjs <script.py> [-- args]` (exit code ของ Blender) · npm scripts `3d:build` = `node scripts/run-blender.mjs scripts/blender/build.py -- --out public/3d`, `3d:check` = `… check.py`, `3d:render` = `… render.py`

- [ ] **Step 1:** เขียน `probe.py`: ใน background สร้างหุ่น MPFB (`HumanService.create_human`, ชาย, Asian, อายุ 0.5) แล้ว `print("PROBE ok", len(obj.data.vertices))` · ถ้า import `bl_ext.blender_org.mpfb` ไม่ได้ ให้ `addon_utils.enable(..., default_set=True)` ก่อน แล้ว `sys.exit(1)` ถ้ายังล้ม
- [ ] **Step 2:** เขียน `run-blender.mjs` (spawnSync, `stdio: 'inherit'`, error ชัดเจนถ้าไม่มี `BLENDER_EXE`) และเพิ่ม `BLENDER_EXE=`, `MPFB_DATA=` ใน `.env.example`
- [ ] **Step 3:** รัน `$env:BLENDER_EXE='E:\blender.exe'; node scripts/run-blender.mjs scripts/blender/probe.py`
  Expected: บรรทัด `PROBE ok 13380` (หรือจำนวน vertex ของ MPFB) และ exit 0
- [ ] **Step 4 (ถ้า Step 3 ล้ม):** บันทึก error ใน `docs/DECISIONS.md` (`[dev][DEVIATION] ADR-P2-1 fallback`) และให้ `run-blender.mjs` พิมพ์วิธีรันผ่าน MCP แทน: `exec(open(r"<repo>/scripts/blender/build.py").read(), {"REPO": r"<repo>", "ARGV": [...], "__name__": "__main__"})` · ทุกสคริปต์ต้องอ่าน argv จาก `ARGV` ถ้ามี ไม่งั้นจาก `sys.argv` หลัง `--`
- [ ] **Step 5:** ลบ `probe.py` หลังตัดสินแล้ว · commit `chore(3d): run Blender headless from npm scripts`

### Task 2: แยก spike เป็นโมดูล + manifest (US-35)

**Files:**
- Create: `scripts/blender/build.py`, `scripts/blender/lib/{common,body,cuts,shell,shoes,export}.py`, `src/features/avatar3d/assets3d.test.ts`
- Delete: `scripts/blender/spike_build.py` (หลัง Step 5 ผ่าน)

**Interfaces:**
- Consumes: Task 1 runner
- Produces: `SHAPES: dict[str, ShapeSpec]` ใน `lib/cuts.py` — `ShapeSpec = dict(slot, kind, method, cuts, offset, smooth, min_skin, over, bridge, fit, over_socks, no_arms, src)` · ไฟล์ `public/3d/body.glb`, `public/3d/garments/<key>.glb`, `public/3d/shoes/<key>.glb`, `public/3d/manifest.json` ตาม blueprint §3.2 บวกฟิลด์ `girth: { up: number, down: number }` (อัตราส่วนเส้นรอบเอวที่ `weight_up`=1 และ `weight_down`=1 เทียบฐาน ใช้ใน Task 7) · `heights` = `[[s, cm], …]` โดย `s` ∈ {-1, -0.5, 0, 0.5, 1} (−1 = `height_down` 1, +1 = `height_up` 1) วัดจากยอดศีรษะของ mesh ที่ผสม morph แล้ว
- key ของก้อนนี้ที่ build ได้จากของ spike: `tee-crew`, `pants-skinny`, `pants-straight`, `shoe-canvas-low` (src `shoes05`), `shoe-derby` (src `shoes01`)

- [ ] **Step 1: เขียน test ที่ fail** — `assets3d.test.ts` (node อ่าน glb: header 12 byte → chunk JSON)
```ts
test('US-35 AC2: every shape has the 4 morphs with as many vertices as the base mesh', …)
  // ทุก primitive: targets.length === 4, extras.targetNames ตรง ['height_up','height_down','weight_up','weight_down'] (ลำดับใดก็ได้),
  // accessors[target.POSITION].count === accessors[attributes.POSITION].count
test('US-35 AC4: no machine paths in manifest or glb JSON', …)  // ไม่มี /[A-Za-z]:\\|\/Users\/|\\Users\\/
test('NFR: file sizes', …)  // body ≤ 1_500_000, shape ≤ 250_000 bytes, manifest.bytes === fs.statSync().size
test('US-35 AC1: manifest lists body + every file under public/3d/{garments,shoes}', …)
```
- [ ] **Step 2:** `npx vitest run src/features/avatar3d/assets3d.test.ts` → FAIL (ไม่มี `manifest.json`)
- [ ] **Step 3:** ย้ายโค้ด spike เข้าโมดูลตามตาราง File Structure (ไม่เปลี่ยน algorithm) · `build.py` วน `SHAPES` (รองรับ `--only k1,k2`) · `export.write_manifest(out, entries)` เขียน `generatedBy` = `scripts/blender/build.py@<git rev-parse --short HEAD>` · glb export ตั้ง `export_extras=True` ให้ชื่อ morph อยู่ใน `extras.targetNames`
- [ ] **Step 4:** `npm run 3d:build` แล้ว `npx vitest run src/features/avatar3d/assets3d.test.ts` → PASS
- [ ] **Step 5: เทียบกับ spike** — vertex ของ `tee-crew`, `pants-straight`, `shoe-*` เท่ากับไฟล์ spike เดิม (`garments/tee.glb` ฯลฯ ก่อนลบ) · รัน build ซ้ำแล้ว `git diff --stat public/3d/manifest.json` ไม่มีการเปลี่ยน vertex (US-35 AC3)
- [ ] **Step 6:** ลบไฟล์ spike ใน `public/3d/garments/{tee,pants,pants_straight}.glb`, `public/3d/shoes/{sneaker,derby}.glb`, `spike-meta.json` · `build-material-textures.ts` อ่าน `manifest.json` (ฟิลด์ใหม่ `shoeTextures: { [key]: { diffuse, normal|null } }` relative กับ MPFB data) แทน `spike-meta.json` · commit `feat(3d): modular build script and manifest (US-35)`

### Task 3: check.py ตามระดับ production (US-36)

**Files:**
- Create: `scripts/blender/check.py`, `docs/phase2/CHECK_3D.md` (ผลลัพธ์)
- Delete: `scripts/blender/spike_check.py`

**Interfaces:**
- Consumes: `manifest.json`, `SHAPES[k].over` (ชั้นที่ต้องคลุม)
- Produces: `CHECK_3D.md` ตาราง `| shape | base | heavy | heavy+short | heavy+tall | thin+tall | thin+short |` (จำนวนจุดทะลุ) + ตาราง `heights` (s → cm ที่ผสมแล้ว เทียบ manifest) + พื้นรองเท้า · exit 1 ถ้ามีจุดทะลุ ≥ 1 หรือพื้นรองเท้าคลาดเกิน 2 มม.

- [ ] **Step 1:** ย้าย `MIXES` และ `pokes()` ของ spike (ray ตาม +n ชนชั้นนอก = คลุม, ไม่งั้น ray ตาม −n ภายใน 0.03 ม. ระยะ > 1 มม. = ทะลุ) · import เข้าฉากจากไฟล์ `.glb` ใน manifest (ไม่ใช้ฉาก build) เพื่อให้ตรวจไฟล์จริง
- [ ] **Step 2:** คู่ชั้นจาก manifest/SHAPES: ผิว→bottom ทุกตัว, ผิว→top ทุกตัว, ทุก bottom→ทุก top (z ระหว่าง hem+0.01 กับ waist), ผิว(ไม่รวม feet)→shoe (z < 0.09), sock→ทุก bottom · ซ่อน `feet` ระหว่างตรวจ
- [ ] **Step 3:** วัดพื้นรองเท้า: z ต่ำสุดของ `*_sole` ที่ทุก MIX = 0 ± 0.002 (US-49 AC3 เริ่มใช้ตั้งแต่ก้อนนี้)
- [ ] **Step 4:** `npm run 3d:check` → exit 0 และ `CHECK_3D.md` ทุกช่อง 0 สำหรับรูปทรงของ Task 2
- [ ] **Step 5:** `render.py --only k1,k2` → sheet 4×2 (0°, 45°, …, 315°) 1600×900 px ที่ขนาดฐาน หุ่นใส่ชิ้นนั้น + ชิ้นค่าเริ่มต้นของ slot อื่น สีเทากลาง (EEVEE, แสง 3 จุด, กล้อง orthographic) → `docs/phase2/renders/<key>.png` · `npm run 3d:render -- --only tee-crew` → ไฟล์มีหุ่น 8 มุม
- [ ] **Step 6:** commit `feat(3d): manifest-driven poke-through check and turnaround renders (US-36)`

### Task 4: เสื้อยืด 4 ทรงใหม่ (US-46: `tee-vneck`, `tee-scoop`, `tee-longsleeve`, `tank`)

**Files:** Modify: `scripts/blender/lib/cuts.py`

**Interfaces:**
- Consumes: `NeckHole`, `Plane`, `tee_cuts(J)` ของ spike
- Produces: SHAPES 4 key ใหม่ (`slot: top`, `over: ("pants-*", 0.010)` เหมือน `tee-crew`)

- [ ] **Step 1:** เพิ่ม primitive `VNeck(name, apex_z_offset, half_width, normal)` = min ของ 2 ระนาบเอียงตัดกันที่ปลาย V ด้านหน้า + `NeckHole` ด้านหลัง · ค่าเริ่มต้น: ปลาย V ต่ำกว่า `neck.z` 0.11 ม., กว้างที่ฐานคอ 0.09 ม.
- [ ] **Step 2:** `tee-scoop` = `NeckHole` rx 0.13, ry 0.10, ด้านหน้าลึกกว่าคอกลม 0.05 ม. (tilt `_n(0,-0.6,1)`) · `tee-longsleeve` = แขนตัดที่ `wrist` − 0.02 ม. (ระนาบตั้งฉากแกน elbow→wrist) · `tank` = ตัดรักแร้ด้วย `NeckHole` แนวนอนรอบหัวไหล่ (rx 0.07, ry 0.09 ศูนย์กลางที่ `shoulder`) + คอกว้าง rx 0.12
- [ ] **Step 3:** `npm run 3d:build -- --only tee-vneck,tee-scoop,tee-longsleeve,tank` แล้ว `npm run 3d:check` → 0 ทุกช่อง (ถ้าไม่ผ่าน ปรับ `min_skin`/`bridge` ของทรงนั้น)
- [ ] **Step 4:** `npm run 3d:render -- --only <4 keys>` แล้วดูภาพ: คอ ชาย ปลายแขนไม่มีหยัก/ติ่ง ทั้ง 8 มุม (US-46 AC2)
- [ ] **Step 5:** commit `feat(3d): v-neck, scoop, long-sleeve tee and tank (US-46)`

### Task 5: ทรงขา slim/tapered + detail jeans/chino + render (US-46)

**Files:**
- Create: `scripts/blender/lib/details.py`, `docs/phase2/renders/*.png`
- Modify: `scripts/blender/lib/cuts.py`, `lib/export.py`

**Interfaces:**
- Produces: SHAPES `pants-slim` (`fit="slim"`), `pants-tapered` (`fit="tapered"`) · `fit_legs(G, J, fit)` รองรับ `slim` (หน้าตัดตั้งแต่เข่าลงมา ≥ 85% ของเข่า ไม่บานกว่าเข่า) และ `tapered` (เข่า 100% ลดเชิงเส้นถึงข้อเท้า 75% ของเข่า) · detail `detail-jeans` (กระเป๋าหน้าโค้ง, กระเป๋าหลังปะ 2 ใบ, ตะเข็บข้างคู่) และ `detail-chino` (กระเป๋าเฉียงหน้า, กระเป๋าหลังเจาะ) — `maps[shapeKey] = { tone, normal }` WebP 512 px ใน `public/3d/details/<style>/<shape>.{tone,normal}.webp` · `uv1` บนทุก mesh: u = atan2(x, −y) × เส้นรอบวงท้องถิ่นที่สถานะฐาน (ม.), v = z ที่สถานะฐาน (ม.)

- [ ] **Step 1:** (render.py มีแล้วจาก Task 3)
- [ ] **Step 2:** `fit_legs` ค่า slim/tapered + SHAPES 2 key · build + check → 0 ทุกช่อง
- [ ] **Step 3:** `details.py`: วาดเส้นตะเข็บ/ขอบกระเป๋าเป็น curve บนผิวหุ่นสถานะฐาน (ตำแหน่งอิง joints: กระเป๋าหน้าเริ่มที่ pelvis+0.05 ม. ด้านข้าง) แล้ว bake ลง UV ของแต่ละทรงขาด้วย Cycles bake (normal + diffuse ขาวดำ) → ไฟล์ WebP · `export.py` เขียน `uv1` (attribute ชื่อ `TEXCOORD_1`)
- [ ] **Step 4:** เพิ่ม test ใน `assets3d.test.ts`:
```ts
test('US-37 AC4: every detail has maps for every pants-* shape and the files exist', …)
test('US-44 AC4: every top/bottom primitive has TEXCOORD_1', …)
```
  `npx vitest run src/features/avatar3d/assets3d.test.ts` → PASS
- [ ] **Step 5:** render ทุกรูปทรงของก้อน 4 (12 รูปทรง) แล้ว commit `feat(3d): slim/tapered legs, jeans/chino details, renders (US-46)`

### Task 6: รองเท้า `shoe-court` + morph จาก manifest (US-38, US-46)

**Files:**
- Modify: `scripts/blender/lib/shoes.py`, `lib/cuts.py` (SHAPES), `src/features/avatar3d/morph.ts`, `morph.test.ts`

**Interfaces:**
- Produces: SHAPES `shoe-court` (src: เลือก 1 จาก `shoes02`–`shoes06` ที่เป็นสนีกเกอร์หุ้มส้นเตี้ยแบบหนัง — render ทั้ง 5 แบบแล้วบันทึกตัวที่เลือกใน `docs/DECISIONS.md`) · `morphInfluences(heightCm: number, weightKg: number, heights: [number, number][]): Morphs` · `bmiNotice(heightCm: number, weightKg: number): boolean` · `MORPH_BMI` เดิม
- algorithm ส่วนสูง: clamp heightCm 140–210 → หา `s` จาก `heights` ด้วย linear interpolation ผกผัน (heights เรียงตาม s, cm เพิ่มขึ้นเสมอ) → `height_up = max(0, s)`, `height_down = max(0, −s)`

- [ ] **Step 1: เขียน test ที่ fail**
```ts
const H: [number, number][] = [[-1, 127.3], [-0.5, 145.0], [0, 162.87], [0.5, 198.0], [1, 233.04]];
test('US-38 AC2: inverse of heights table', () => {
  for (const cm of [140, 150, 162.87, 175, 190, 210]) {
    const m = morphInfluences(cm, 22 * (cm / 100) ** 2, H);
    const s = m.height_up - m.height_down;
    expect(interp(H, s)).toBeCloseTo(cm, 1);            // interp = helper ในไฟล์ test
  }
});
test('US-38 AC3: BMI mapping', () => {
  // 175 ซม.: BMI 22 → weight_up 0 & weight_down 0 · BMI 15 → weight_down 1 · BMI 32 → weight_up 1 · BMI 38.5 → weight_up 1.5 · BMI 45 → 2 · BMI 60 → 2
});
test('US-38 AC3: heights clamp to 140–210', …)        // 120 ซม. ผลเท่ากับ 140 · 230 ผลเท่ากับ 210
test('Review 2: 140 cm / 150 kg', () => { const m = morphInfluences(140, 150, H); expect(m.weight_up).toBe(2); expect(bmiNotice(140, 150)).toBe(true); expect(Object.values(m).every(Number.isFinite)).toBe(true); });
test('US-38 AC4: bmiNotice only above 45', …)          // 175/137.8 (BMI 45.0) → false · 175/140 → true
```
- [ ] **Step 2:** `npx vitest run src/features/avatar3d/morph.test.ts` → FAIL (signature ใหม่)
- [ ] **Step 3:** implement · ลบ `MORPH_HEIGHT_CM` (ค่ามาจาก manifest แล้ว) และแก้ test เดิมของ spike ให้ใช้ `H`
- [ ] **Step 4:** test PASS · build `shoe-court` + check → 0 + พื้นรองเท้าผ่าน
- [ ] **Step 5:** commit `feat(3d): court shoe, height table from manifest (US-38, US-46)`

### Task 7: สีและลาย (US-43, US-44, amend A4)

**Files:**
- Create: `src/features/avatar3d/color.ts`, `color.test.ts`, `pattern.ts`, `pattern.test.ts`
- Modify: `src/features/avatar/Avatar.tsx` (A4), `src/features/avatar/avatar.test.ts`

**Interfaces:**
- Produces: `hexToLinear(hex: string): [number, number, number]` · `shade(hex: string, amount: number): string` (คืน `#RRGGBB` ตัวพิมพ์ใหญ่; L ใหม่ = L × (1 + amount)) · `patternUniforms(layer: { pattern: PatternKey; primary: string; secondary: string | null }, morphs: Morphs, scale: { girth: { up: number; down: number }; heightFactor: number }): { uPattern: 0|1|2|3; uC1: [n,n,n]; uC2: [n,n,n]; uPeriod: number; uScale: [number, number] }`
- ค่า: `plain`/`other` → 0, period 0 · `stripe` → 1, period 0.03 · `check` → 2, period 0.06 · `print` → 3, period 0.04 · `uC2` = `secondary ?? shade(primary, -0.25)` · `uScale` = `[1 / widthFactor, 1 / heightFactor]` โดย `widthFactor = 1 + weight_up·(girth.up − 1) + weight_down·(girth.down − 1)` และ `scale.heightFactor` = ส่วนสูงที่แสดง (clamp 140–210) / ส่วนสูงที่ s = 0 ใน `heights` (ผู้เรียกคำนวณ) · `girth` มาจาก `manifest.girth`

- [ ] **Step 1: test ที่ fail**
```ts
test('US-43 AC1: hexToLinear', () => { expect(hexToLinear('#FFFFFF')).toEqual([1, 1, 1]); expect(hexToLinear('#808080')[0]).toBeCloseTo(0.21586, 4); expect(hexToLinear('#000000')).toEqual([0, 0, 0]); });
test('US-44 AC2: shade 25% darker', () => { expect(shade('#808080', -0.25)).toBe('#606060'); expect(shade('#000000', -0.25)).toBe('#000000'); });
test('US-44 AC1: periods', …)            // stripe 0.03, check 0.06, print 0.04, plain/other uPattern 0
test('US-44 AC2: missing secondary uses shade', …)  // uC2 == hexToLinear(shade(primary,-0.25))
test('US-44 AC4: scale compensation keeps period within ±20%', …)  // weight_up 2, girth.up 1.3 → period × widthFactor × uScale[0] ≈ period (±1%)
test('US-44 AC2 (2D): Avatar uses shade for missing secondary', …)  // --c-secondary == shade(primary, -0.25) ใน markup
```
- [ ] **Step 2:** FAIL → implement → `npx vitest run src/features/avatar3d src/features/avatar` PASS
- [ ] **Step 3:** commit `feat(3d): color conversion and pattern uniforms; 2D uses the same fallback (US-43, US-44, A4)`

### Task 8: `toScene3D` + catalog/seed (US-37, US-40, US-41, US-42)

**Files:**
- Create: `src/features/avatar3d/manifest.ts`, `manifest.test.ts`, `scene.ts`, `scene.test.ts`, `src/test/fixtures3d.ts`
- Modify: `src/db/seed-data.ts` (`ASSET_3D`), `src/db/seed-lib.ts`, `src/server/services/catalog.ts`, `src/db/*.db.test.ts` (seed test), `assets3d.test.ts`

**Interfaces:**
- Consumes: `Outfit`, `Piece`, `Slot` (`@/features/match/types`) · `Catalog` (`asset3d: string | null` เพิ่มใน `CatalogStyle` และ fits)
- Produces: `parseManifest(json: unknown): Manifest3D` (zod: `version` 1, file ต้องลงท้าย `.glb`, ห้ามขึ้นต้น `/`, ห้ามมี `..` หรือ `:`) · `loadManifest(): Promise<Manifest3D>` (fetch `/3d/manifest.json` ครั้งเดียวต่อการโหลดหน้า) · `toCatalog3D(c: Catalog): Catalog3D` · `toScene3D(outfit, catalog, manifest, view, opts): Scene3DPlan` ตาม blueprint §4 · `LAYER_ORDER = { shoes: 10, bottom: 20, top: 30, outer: 40 }`
- `ASSET_3D` ก้อนนี้: `tshirt_crew→tee-crew`, `tshirt_vneck→tee-vneck`, `tshirt_scoop→tee-scoop`, `tshirt_longsleeve→tee-longsleeve`, `tank→tank`, `jeans→detail-jeans`, `chino→detail-chino`, `canvas_low→shoe-canvas-low`, `court→shoe-court`, `derby→shoe-derby`, fits `skinny|slim|straight|tapered→pants-<fit>`
- กางเกงขายาว: missing ถ้า `style.asset3d` ว่าง หรือ (style เป็น detail และ fit ไม่มี 3D) · ไม่มี fit → `straight`

- [ ] **Step 1: test ที่ fail** (`scene.test.ts` ใช้ fixtures ย่อ)
```ts
test('US-37 AC2: jeans + straight → pants-straight file with jeans detail maps', …)
test('US-37 AC2: shape-kind style (jogger fixture) ignores fit', …)
test('US-40 AC1: blazer (no asset3d) → missing [{slot:"outer", label:"เบลเซอร์"}]', …)
test('US-40 AC1: wide fit (no asset3d) → missing label = fit nameTh', …)
test('US-40 AC2: ignoreMissing → layers without the missing slot, missing still listed', …)
test('US-41 AC4: solo view keeps only the solo slot', …)
test('US-42 AC3: hideFeet from manifest when shoes worn; false without shoes', …)
test('US-42 AC1: layer order shoes<bottom<top<outer', …)
test('Review 1: asset3d key not in manifest → missing, no throw', …)
test('Review 4: preview long pants without fitKey → pants-straight', …)
test('Review 5: solo top while outer has no 3D → missing empty', …)
test('US-35 AC4: parseManifest rejects "C:/x.glb", "/x.glb", "../x.glb"', …)  // manifest.test.ts
```
  และใน `assets3d.test.ts`: `test('US-37 AC4: every ASSET_3D value exists in manifest', …)`, `test('US-46 AC1: chunk 4 styles all have ASSET_3D', …)` · DB test: `test('US-37 AC3: seed sets asset_3d and keeps style_prefs', …)`, `test('US-37: getCatalog returns asset3d', …)`
- [ ] **Step 2:** FAIL → implement (seed: `asset3d: ASSET_3D[st.key] ?? null` ใน row ของ styles และ fits)
- [ ] **Step 3:** `npm run test:unit` และ `npm run test:db` → PASS · `npm run typecheck` → ไม่มี error
- [ ] **Step 4:** commit `feat(3d): scene plan from outfit, asset_3d in seed and catalog (US-37, US-40–42)`

### Task 9: โหมด กล้อง และข้อความ a11y (US-39, US-45)

**Files:**
- Create: `src/features/avatar3d/mode.ts`, `mode.test.ts`, `camera.ts`, `camera.test.ts`, `a11y.ts`, `a11y.test.ts`

**Interfaces:**
- Produces: `initialMode(stored: string | null, webgl2: boolean): { mode: AvatarMode; canUse3D: boolean }` · `shouldAutoFallback(frameMs: number[], alreadyAuto: boolean): boolean` (median > 50) · `useAvatarMode` (Zustand: `mode`, `canUse3D`, `auto`, `ignoreMissing`, `setMode(m)`, `markAuto()`, `setIgnoreMissing(b)`, `hydrate()` อ่าน `longdi.avatarMode`/`longdi.avatarModeAuto` ใน effect) · `CAMERA_LIMITS = { minPolarDeg: 10, maxPolarDeg: 100, minDistance: 1.4, maxDistance: 3.2 }` · `stepAzimuth(currentRad: number, dir: -1 | 1): number` (±π/4, normalize ไป (−π, π]) · `sceneLabel(outfit: Outfit, locale: 'th' | 'en'): string`
- ข้อความ: th `"หุ่น 3D ใส่ " + labels.join(', ')` / ว่าง `"หุ่น 3D ไม่ได้ใส่เสื้อผ้า"` · en `"3D avatar wearing " + …` / `"3D avatar, no clothes"`

- [ ] **Step 1: test ที่ fail**
```ts
test('US-39 AC2: no stored value → 3d with WebGL2, 2d without', …)
test('US-39 AC2: stored 3d without WebGL2 → 2d, canUse3D false', …)
test('Review 3: "banana", "3D", "" → treated as no value', …)
test('US-39 AC3: median 60 ms → fallback; 30 ms → no; alreadyAuto → never; [] → no', …)
test('US-45 AC2: stepAzimuth wraps at ±π', () => { expect(stepAzimuth(Math.PI * 7 / 8, 1)).toBeCloseTo(-Math.PI * 7 / 8); });
test('US-45 AC1: polar limits 10°–100°', …)
test('sceneLabel lists pieces in slot order top, outer, bottom, shoes', …)
```
- [ ] **Step 2:** FAIL → implement → PASS
- [ ] **Step 3:** commit `feat(3d): avatar mode, camera steps, scene label (US-39, US-45)`

### Task 10: `AvatarStage3D` (US-38, US-41 – US-45, US-51)

**Files:**
- Create: `src/features/avatar3d/stage/{AvatarStage3D,Body,Garment,Shoe,Controls,FpsProbe}.tsx`, `stage/fabricMaterial.ts`, `src/features/avatar3d/importGuard.test.ts`
- Delete: `src/features/avatar3d/Avatar3D.tsx` (ย้ายส่วนที่ใช้ได้เข้า stage/)

**Interfaces:**
- Consumes: `Scene3DPlan`, `Manifest3D`, `morphInfluences`, `patternUniforms`, `hexToLinear`, `CAMERA_LIMITS`, `stepAzimuth`, `shouldAutoFallback`, `TILE_M`
- Produces: `export default function AvatarStage3D(props: { plan: Scene3DPlan; manifest: Manifest3D; heightCm: number; weightKg: number; label: string; onFail: (slot: Slot | 'body') => void; onSlow: () => void; probeFps: boolean }): JSX.Element`
- ค่า: `<Canvas frameloop="demand" dpr={[1, 2]} gl={{ antialias: true, alpha: true }} camera={{ fov: 30 }}>` · `MeshoptDecoder` จาก `three/examples/jsm/libs/meshopt_decoder.module.js` ผ่าน `useGLTF(url, false, true)` · แสง: hemisphere ขาว 0.6 + directional ซ้ายบน 1.6 + rim directional ด้านหลัง 0.8 · `ContactShadows` (opacity 0.35, blur 2.5, สีอ่าน `--ink` ด้วย `getComputedStyle`) · OrbitControls: `enablePan={false}`, polar/distance จาก `CAMERA_LIMITS`, `autoRotate={false}` · `fabricMaterial(base: MeshStandardMaterial, u: PatternUniforms, detail?: {tone: Texture; normal: Texture})` ใช้ `onBeforeCompile` อ่าน `uv1` วาด stripe/check/dots คูณกับ tone ของวัสดุ · Garment/Shoe ห่อด้วย error boundary ต่อ layer → `onFail(slot)` · `FpsProbe` (เมื่อ `probeFps`) เก็บ delta 3 วินาทีด้วย `useFrame` + `frameloop` = always ช่วงนั้น แล้วเรียก `onSlow()` ถ้า `shouldAutoFallback` · unmount: `gl.dispose(); gl.forceContextLoss()` · ฟัง `webglcontextlost` → `onFail('body')` · `document.hidden` → ไม่ `invalidate`
- Controls: 3 ปุ่ม `Button` ของ kit แบบ icon 44×44 (`RotateCcw`, `UserRound`, `RotateCw`) มุมขวาล่าง · ปุ่มลัดเมื่อ canvas focus: ←/→ หมุน, `Home` มุมหน้า, `+`/`-` ซูม · animation 200 ms (ไม่มีถ้า `prefers-reduced-motion`) · canvas container `touch-action: none`, `role="img"`, `aria-label={label}`, `tabIndex={0}`

- [ ] **Step 1: test ที่ fail** — `importGuard.test.ts`
```ts
test('US-39 AC5: only features/avatar3d/stage imports three or @react-three', () => {
  // glob src/**/*.{ts,tsx} ยกเว้น stage/ → ไม่มี /from ['"](three|@react-three\/)/
});
```
  FAIL เพราะ `Avatar3D.tsx`/`Lab3DScreen.tsx` ยังอยู่นอก stage
- [ ] **Step 2:** สร้าง stage/ ตาม Interfaces · ลบ `Avatar3D.tsx` · ให้ `Lab3DScreen.tsx` ชั่วคราวใช้ `AvatarStage3D` ผ่าน dynamic import (ลบใน Task 12)
- [ ] **Step 3:** `npm run test:unit` PASS · `npm run typecheck` PASS
- [ ] **Step 4:** commit `feat(3d): production 3D stage with patterns, controls and fps probe`

### Task 11: `AvatarView` ในหน้าแต่งตัว (US-39, US-40, US-41, US-45, US-51)

**Files:**
- Create: `src/features/avatar3d/{AvatarView,ModeSwitch,Missing3DBar}.tsx`, `src/features/avatar3d/index.ts`
- Modify: `src/features/dress-up/DressUpScreen.tsx`, `src/lib/i18n/dict.th.ts`, `dict.en.ts`

**Interfaces:**
- Consumes: Task 8–10
- Produces: `AvatarView(props: { outfit: Outfit; catalog: Catalog3D; heightCm: number; weightKg: number; view: { mode: 'all' | 'solo'; soloSlot?: Slot }; force3D?: boolean; className?: string })` (force3D ใช้ในก้อน 5) · `index.ts` export `AvatarView`, `ModeSwitch` และ `const AvatarStage3D = dynamic(() => import('./stage/AvatarStage3D'), { ssr: false })`
- พฤติกรรม: ไม่มี manifest/โหมด 2D/มี missing โดยไม่ ignore → `<Avatar>` 2D เดิม · ระหว่างโหลดครั้งแรก → เวที + `Loading` ของ kit + `useProgress` % ("กำลังโหลดหุ่น 3D… 45%") · `onFail('body')` หรือ manifest ล้ม → `setMode('2d')` ไม่เขียน localStorage + toast `t('avatar3d.loadFailed')` · `onFail(slot)` → slot นั้นเข้า missing + toast `t('avatar3d.shapeFailed', { name })` · `onSlow` → `markAuto()` + `setMode('2d')` (เขียน localStorage) + toast `t('avatar3d.slow')` · `ignoreMissing` รีเซ็ตเมื่อ missing ว่าง
- ModeSwitch = `SegmentedControl` ของ kit ("2D" `Square` / "3D" `Box`), ส่วน 3D disabled + `Tooltip` `t('avatar3d.noWebgl')` เมื่อ `!canUse3D` · ตำแหน่งตาม `UXUI_DESIGN.md` §4.1 · Missing3DBar = `InfoNote` warn + ลิงก์ (ข้อความตาม §3) · BmiNote ใต้เวทีเมื่อ `plan.bmiCapped`
- ป้าย "2D" (`StatusBadge` neutral) บนการ์ดชิ้นงานและการ์ดทรงในโหมดทดลอง เมื่อโหมด 3D และ `toScene3D` ของชิ้นนั้นเดี่ยวๆ มี missing
- dict keys (th / en): `avatar3d.mode2d` "2D"/"2D" · `avatar3d.mode3d` "3D"/"3D" · `avatar3d.noWebgl` "เบราว์เซอร์นี้แสดง 3D ไม่ได้"/"This browser can't show 3D" · `avatar3d.slow` "เครื่องนี้แสดง 3D ช้า เปลี่ยนเป็น 2D ให้แล้ว"/"3D is slow on this device, switched to 2D" · `avatar3d.loadFailed` "โหลดหุ่น 3D ไม่สำเร็จ"/"Couldn't load the 3D avatar" · `avatar3d.contextLost` "3D หยุดทำงาน เปลี่ยนเป็น 2D ให้แล้ว"/"3D stopped, switched to 2D" · `avatar3d.shapeFailed` "โหลดโมเดล {name} ไม่สำเร็จ"/"Couldn't load the {name} model" · `avatar3d.missing` "ยังไม่มี 3D: {names}"/"No 3D yet: {names}" · `avatar3d.hideMissing` "ดู 3D โดยไม่ใส่ชิ้นนี้"/"View 3D without it" · `avatar3d.hiding` "กำลังซ่อน: {names}"/"Hidden: {names}" · `avatar3d.show2d` "แสดง 2D ทั้งชุด"/"Show the full outfit in 2D" · `avatar3d.loading` "กำลังโหลดหุ่น 3D… {pct}%"/"Loading 3D avatar… {pct}%" · `avatar3d.bmiCap` "หุ่นแสดงได้ถึง BMI 45"/"The avatar shows up to BMI 45" · `avatar3d.rotateLeft` "หมุนซ้าย"/"Rotate left" · `avatar3d.rotateRight` "หมุนขวา"/"Rotate right" · `avatar3d.front` "มุมหน้า"/"Front view" · `avatar3d.badge2d` "2D"/"2D"

- [ ] **Step 1:** เพิ่ม dict keys + test เดิมของ i18n ที่เช็กว่า th/en มี key ครบ (ถ้ามี) → PASS
- [ ] **Step 2:** สร้างคอมโพเนนต์ แทน `<Avatar …>` ใน `DressUpScreen.tsx:115` ด้วย `<AvatarView … catalog={toCatalog3D(catalog)} />`
- [ ] **Step 3:** `npm run db:seed:demo` (เพิ่มของตัวอย่างตาม `UXUI_DESIGN.md` §7 ใน demo seed) · `preview_start` → หน้าแต่งตัว: สลับ 2D/3D, ใส่ชุดที่มี 3D ครบ, ใส่เบลเซอร์ (เห็นแถบ + 2D), กด "ดู 3D โดยไม่ใส่ชิ้นนี้", หมุนด้วยปุ่ม, รีเฟรชแล้วโหมดยังอยู่ · `read_console_messages` → 0 error · network ของโหมด 2D ไม่มีไฟล์ chunk ที่มี three (US-39 AC5)
- [ ] **Step 4:** screenshot 1440 และ 390 px × สว่าง/มืด: เสื้อขาวในโหมดสว่าง, เสื้อคอวีดำในโหมดมืด แยกจากเวทีได้ (US-45 AC5), ไม่มี scroll แนวนอนที่ 390 (US-51 AC1) · ปุ่มควบคุม ≥ 44 px
- [ ] **Step 5:** commit `feat(3d): 2D/3D switch and fallback on the dress-up page (US-39–41, US-45)`

### Task 12: เก็บงานก้อน 4

**Files:**
- Delete: `src/app/(app)/lab/3d/`, `src/features/avatar3d/Lab3DScreen.tsx`
- Create: `art/LICENSES.md`
- Modify: `README.md`, `docs/SPIKE_3D.md` (บรรทัดท้าย: ย้ายไป production แล้ว), `docs/DECISIONS.md`

- [ ] **Step 1:** ลบหน้า lab · `art/LICENSES.md` (MakeHuman/MPFB assets CC0, Poly Haven CC0, ambientCG CC0 พร้อมลิงก์แหล่ง) · README: ส่วน "สร้างไฟล์ 3D" (ติดตั้ง Blender 5.2 + MPFB + asset pack, ตั้ง `BLENDER_EXE`, ลำดับ `3d:build` → `3d:check` → `3d:render` → `materials:build` → `db:seed`) (US-35 AC5)
- [ ] **Step 2:** `node docs/pipeline/templates/check-dev.mjs . docs/phase2 --run --tests` → แก้ทุก error · `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` ผ่าน · `npm run 3d:check` exit 0
- [ ] **Step 3:** checkpoint กับเจ้าของ: ส่ง `docs/phase2/renders/*.png` (12 รูปทรง) + screenshot หน้าแต่งตัว 4 ภาพ + `CHECK_3D.md`
- [ ] **Step 4:** commit `chore(3d): chunk 4 wrap-up — remove spike page, licenses, README`
