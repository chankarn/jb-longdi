# SA Blueprint — ลองดิ · Phase 2 (หุ่น 3D)

Inputs: `docs/phase2/PRD.md` · `docs/phase2/IDEA.md` · `docs/DECISIONS.md` · `docs/SPIKE_3D.md` · blueprint Phase 1 `docs/SA_BLUEPRINT.md` (ยังใช้ทั้งหมด ไฟล์นี้บอกเฉพาะส่วนที่เพิ่มหรือเปลี่ยน) · `docs/pipeline/kit.json`
PRD amendments: A1–A4 — see docs/pipeline/PRD_AMENDMENTS.md for status
Contracts: `docs/phase2/contracts/modules.d.ts` (โมดูลใหม่ของ Phase 2) · contract Phase 1 (`docs/contracts/*`) ไม่เปลี่ยน ยกเว้น `getCatalog()` ที่คืน `asset3d` เพิ่ม

## สารบัญ
- 1. Stack — lines 24–41
- 2. Architecture — lines 42–104
- 3. Data model — lines 105–153
- 4. API / module contracts — lines 154–184
- 5. Validation & error strategy — lines 185–196
- 6. Folder structure — lines 197–235
- 7. Testing strategy — lines 236–250
- 8. Security & privacy checklist — lines 251–264
- 9. Capacity & fit — lines 265–279
- 10. Traceability — lines 280–309
- 11. Acceptance verification (definition of done) — lines 310–319
- 12. Key decisions (ADR-lite) — lines 320–356
- 13. Operations — lines 357–365

---

## 1. Stack

ทุกอย่างของ Phase 1 คงเดิม (Next ^15.5.28, React ^19.3.1, TS ^5.9.3, Tailwind ^3.4.19, kit jb-components ตาม `docs/kit.lock`, Zustand, Drizzle, Postgres 17 ใน Docker, vitest, npm, port 3500) ส่วนที่เพิ่ม:

| ส่วน | เลือก | เหตุผล |
|---|---|---|
| ตัวแสดงผล 3D | three ^0.187 + @react-three/fiber ^9.8 + @react-three/drei ^10.7 (ติดตั้งแล้วใน spike) | intake · R3F 9 รองรับ React 19 |
| ไฟล์ 3D | glTF binary (`.glb`) + `EXT_meshopt_compression` + texture WebP | spike: body 1.3 MB, เสื้อผ้า ~130–160 KB |
| ตัว decode meshopt | `MeshoptDecoder` จาก `three/examples/jsm/libs/meshopt_decoder.module.js` (ไม่ใช้ Draco) | ไม่ต้องโหลด wasm จากภายนอก ทำงานบน `http://<lan-ip>` |
| ตัวสร้างไฟล์ 3D | Blender 5.2 LTS + MPFB 2 + MakeHuman system asset pack (CC0) · Python ของ Blender | intake · ทำงานแล้วใน spike |
| วิธีรัน Blender | headless: `blender -b --python scripts/blender/build.py -- <args>` ผ่าน `npm run 3d:build` (ADR-P2-1) · ใช้ path จาก env `BLENDER_EXE` | สร้างซ้ำได้โดยไม่ต้องเปิด UI หรือ MCP |
| texture วัสดุ | `scripts/fetch-materials.ts` + `scripts/build-material-textures.ts` (sharp) มีแล้ว | spike |
| ตรวจไฟล์ `.glb` ใน test | อ่าน JSON chunk ของ glb เองด้วย `node:fs` (ไม่ใช้ three ใน test) | test เร็ว ไม่ต้องมี WebGL |
| Test runner | vitest (project `unit` เดิม) + `scripts/blender/check.py` (ใน Blender) | |
| UI kit | jb-components @ `982956eb` (ตาม `docs/kit.lock`) — ปุ่ม, SegmentedControl, Dialog, Tooltip, toast ใช้ของคลัง | kit mode |

ไม่มี dependency ใหม่ฝั่ง npm นอกจากที่ spike ติดตั้งแล้ว (`three`, `@react-three/fiber`, `@react-three/drei`, `@types/three`)

## 2. Architecture

```mermaid
flowchart LR
  subgraph Offline["เครื่องนักพัฒนา (offline)"]
    MPFB["Blender 5.2 + MPFB<br/>scripts/blender/build.py"]
    CHK["check.py<br/>ตรวจทะลุ 6 ขนาด"]
    REN["render.py<br/>8 มุม"]
    MAT["materials:build<br/>sharp"]
    MPFB --> GLB[["public/3d/*.glb<br/>manifest.json"]]
    GLB --> CHK --> REPORT[["docs/phase2/CHECK_3D.md"]]
    GLB --> REN
    MAT --> TEX[["public/3d/materials/*"]]
  end
  subgraph Browser["เบราว์เซอร์"]
    Store["Zustand dress-up store (เดิม)"]
    Resolve["resolveOutfit() (เดิม) → Outfit"]
    Mode["avatarMode<br/>localStorage + WebGL2 + fps"]
    S2D["Avatar 2D (เดิม)"]
    Plan["toScene3D()<br/>ฟังก์ชันล้วน"]
    S3D["AvatarStage3D<br/>dynamic ssr:false · R3F"]
    Store --> Resolve
    Resolve --> Mode
    Mode -- "2d / มีชิ้นไม่มี 3D" --> S2D
    Mode -- "3d" --> Plan --> S3D
  end
  subgraph Next["Next.js 15"]
    RSC["page.tsx → getCatalog() (+asset3d)"]
    PUB["static /3d/** (public/)"]
  end
  RSC --> Resolve
  S3D -- "fetch .glb / .webp" --> PUB
  GLB -. commit .-> PUB
  TEX -. commit .-> PUB
```

**กฎสถาปัตยกรรม (เพิ่มจาก Phase 1)**
- **ตัวแปลงเดียว:** หน้าแต่งตัวและ Dialog หน้าลุคแปลง `Outfit` (Phase 1) → `Scene3DPlan` ด้วย `toScene3D()` ตัวเดียว (US-41 AC5, US-50) ไม่มีข้อมูลชุดแยกสำหรับ 3D
- **โค้ด 3D แยก chunk:** `AvatarStage3D` ถูก import ผ่าน `next/dynamic(() => import(...), { ssr: false })` จาก `features/avatar3d/index.ts` เท่านั้น ไฟล์อื่นนอก `features/avatar3d/stage/` ห้าม import `three`/`@react-three/*` (มี test ตรวจ import, US-39 AC5) ฟังก์ชันล้วน (`toScene3D`, `morphInfluences`, `pattern`, `mode`) ไม่ import three จึงใช้ใน server/test ได้
- **ข้อมูลกลางไม่ผ่าน DB:** `manifest.json` เป็นไฟล์ static ที่ client โหลด (`/3d/manifest.json`) ส่วน DB เก็บแค่ key (`asset_3d`) seed เป็นตัวเชื่อม
- **วาดเมื่อจำเป็น:** `<Canvas frameloop="demand">` · `invalidate()` เมื่อชุด สี กล้อง หรือ morph เปลี่ยน · ช่วงวัด fps 3 วินาทีแรกใช้ `frameloop="always"` แล้วเปลี่ยนเป็น demand (US-39 AC3)
- **WebGL context:** สร้าง Canvas หนึ่งตัวต่อพื้นที่หุ่นที่มองเห็น ตอน unmount เรียก `gl.dispose()` + `gl.forceContextLoss()` (US-50 AC4) ฟัง `webglcontextlost` → สลับเป็น 2D
- **ไม่มี secure-context API:** ไม่ใช้ `crypto.randomUUID`, OffscreenCanvas-in-worker, WebGPU ใช้ WebGL2 ธรรมดา (US-51 AC4)
- **Kit:** ปุ่มควบคุมฉาก สวิตช์ (SegmentedControl) Dialog Tooltip toast ใช้คอมโพเนนต์ของคลัง สีฉากอ่านจาก CSS token (`getComputedStyle` ของ `--stage-*`) ห้ามใส่ hex ตรงยกเว้นสีเสื้อผ้าจาก DB และสีพื้นรองเท้าจาก manifest
- i18n: ข้อความใหม่ทุกข้อความอยู่ใน `dict.th.ts` และ `dict.en.ts`

**ท่อสร้างไฟล์ 3D (`scripts/blender/`)** — แยก `spike_build.py` (552 บรรทัด) เป็นโมดูล:

| ไฟล์ | หน้าที่ |
|---|---|
| `build.py` | entry: อ่าน argv (`--only <key>`, `--out public/3d`) · ล้างฉาก · เรียกขั้นตอนตามลำดับ · เขียน `manifest.json` |
| `lib/body.py` | สร้างหุ่น MPFB 5 สถานะ (ชาย, Asian, อายุ 0.5) + rig + proxy (ตา คิ้ว ขนตา ผม) · แยก `feet` ตาม `delete_verts` ของรองเท้า · วัดส่วนสูงจริงที่ค่า macro 0, .25, .5, .75, 1 ลง manifest (US-38 AC2) |
| `lib/cuts.py` | `Plane`, `NeckHole`, contour cut (เดิมของ spike) + รูปทรงตัดของแต่ละทรง (`SHAPES` dict) |
| `lib/shell.py` | offset ตามผิว, bridge ส่วนเว้า, smoothing, clamp ระยะต่อชั้น, `fit_legs` |
| `lib/shoes.py` | refit รองเท้า MakeHuman ต่อสถานะ · แยก sole/upper/sock |
| `lib/cloth.py` | (ก้อน 6) cloth sim ต่อสถานะ: หุ่นเป็น collision, frame คงที่, seed คงที่ → เก็บเป็น morph (US-52) |
| `lib/details.py` | bake normal/tone map ของรายละเอียดแบบกางเกง (กระเป๋า ตะเข็บ) ลง UV ของแต่ละทรงขา (US-46 AC4) |
| `lib/export.py` | UV แบบเมตร + attribute `uv1` (มุมรอบตัว×เส้นรอบวง, ความสูงที่สถานะฐาน) สำหรับลาย · WebP ≤1024 · meshopt · deselect ทุกฉาก |
| `check.py` | ตรวจทะลุ 6 ขนาด (เดิมของ spike + คู่ชั้นตาม US-36 AC2) → `docs/phase2/CHECK_3D.md` · exit code 1 ถ้ามีจุดทะลุ |
| `render.py` | render 8 มุมต่อทรงลง `docs/phase2/renders/<key>.png` (sheet เดียวต่อทรง) |

`SHAPES` ใน `lib/cuts.py` คือแหล่งเดียวของรายการรูปทรง: `key`, `slot`, `kind` (`shape` \| `detail`), `cuts`, `offset`, `min_skin`, `over` (ชั้นที่ต้องคลุม), `fit`, `method` (`shell` \| `cloth` \| `mhclo`)

## 3. Data model

**ไม่มีตารางใหม่และไม่มี migration** (US-37 AC5) คอลัมน์ `styles.asset_3d` และ `fits.asset_3d` (text null) มีอยู่แล้วตั้งแต่ Phase 1

### 3.1 ค่าใน DB

| คอลัมน์ | ค่า | ตัวอย่าง |
|---|---|---|
| `styles.asset_3d` (เสื้อ ตัวนอก รองเท้า ขาสั้น) | key ของ `shapes` ใน manifest ที่ `kind = shape` | `tee-crew`, `shoe-court`, `shorts-chino` |
| `styles.asset_3d` (กางเกงขายาว แบบทั่วไป) | key ของ `kind = detail` | `detail-jeans` |
| `styles.asset_3d` (จ็อกเกอร์ วอร์ม) | key ของ `kind = shape` (แทนทรงขา, US-37 AC2) | `pants-jogger` |
| `fits.asset_3d` | key ของ `kind = shape`, slot bottom | `pants-straight` |

`seed-data.ts` มีตาราง `ASSET_3D: Record<styleKey|fitKey, string>` · `seedCatalog()` upsert `asset_3d` จากตารางนี้ (key ที่ไม่อยู่ในตาราง → `null`) ไม่แตะ `style_prefs` (US-37 AC3) · รายการในตารางคือทรงที่ผ่าน `check.py` แล้วเท่านั้น (US-36 AC4) มี test เทียบกับ `manifest.json` (US-37 AC4)

### 3.2 `public/3d/manifest.json` (schema v1, ตรวจด้วย zod `Manifest3D`)

```jsonc
{
  "version": 1,
  "generatedBy": "scripts/blender/build.py@<git-sha>",   // ไม่มี path ของเครื่อง (US-35 AC4)
  "morphs": ["height_up", "height_down", "weight_up", "weight_down"],
  "heights": [[0, 127.3], [0.25, 145.2], [0.5, 162.87], [0.75, 197.9], [1, 233.04]],  // [macro, cm] วัดจริง (ตัวอย่าง)
  "body": { "file": "body.glb", "vertices": 13380, "bytes": 1384000 },
  "shapes": {
    "tee-crew":       { "file": "garments/tee-crew.glb", "slot": "top", "kind": "shape", "vertices": 4100, "bytes": 151000, "hidesFeet": false },
    "pants-straight": { "file": "garments/pants-straight.glb", "slot": "bottom", "kind": "shape", "vertices": 3900, "bytes": 126000 },
    "detail-jeans":   { "slot": "bottom", "kind": "detail", "maps": { "pants-straight": { "tone": "details/jeans/pants-straight.tone.webp", "normal": "details/jeans/pants-straight.normal.webp" } } },
    "shoe-court":     { "file": "shoes/shoe-court.glb", "slot": "shoes", "kind": "shape", "vertices": 2600, "bytes": 140000, "hidesFeet": true, "soleHex": "#F2F0EA" }
  }
}
```

- ทุก `.glb` ของ `kind = shape` มี morph ตาม `morphs` ครบ และชื่อ mesh/material ตามข้อตกลง: รองเท้า `*_upper`, `*_sole`, `*_sock` · เสื้อผ้า 1 mesh 1 material · `uv0` = UV แบบเมตร (tile วัสดุ) · `uv1` = UV ของลาย (US-44 AC4)
- `detail` ที่ไม่มี map ของทรงขาที่ใช้อยู่ → ไม่แสดงรายละเอียด (แต่ยังเป็น 3D) และ test ของ US-37 AC4 เช็กว่าทุก detail มี map ครบทุกทรงขาที่มี 3D

### 3.3 ข้อมูลฝั่ง client (localStorage) — เพิ่มจาก Phase 1 §3.5

| key | รูปแบบ | ใช้ที่ |
|---|---|---|
| `longdi.avatarMode` | `"2d"` \| `"3d"` (อย่างอื่น = ไม่มีค่า) | US-39 AC1/AC2 |
| `longdi.avatarModeAuto` | `"1"` = เคยสลับเป็น 2D เพราะช้าแล้ว ไม่วัดอีก | US-39 AC3 |

ชื่อ key ตาม PRD §5 (ต่างจาก `longdi:dressup:v1` ของ Phase 1 ที่ใช้ `:` — ยอมรับ ไม่เปลี่ยนของเดิม)

### 3.4 สถานะในหน่วยความจำ

`useAvatarMode` (Zustand slice เล็กใน `features/avatar3d/mode.ts`) : `{ mode: '2d'|'3d', webgl2: boolean, auto: boolean, ignoreMissing: boolean }` · `ignoreMissing` = ผู้ใช้กด "ดู 3D โดยไม่ใส่ชิ้นนี้" (US-40 AC2) รีเซ็ตเป็น false เมื่อชุดไม่มีชิ้นที่ขาด 3D แล้ว (US-40 AC3) ไม่บันทึกลง localStorage

## 4. API / module contracts

ไม่มี Server Action หรือ Route Handler ใหม่ ไฟล์ 3D เสิร์ฟเป็น static จาก `public/3d/` (Next ใส่ `Cache-Control: public, max-age=0` ใน dev; ชื่อไฟล์ไม่มี hash จึงไม่ใส่ immutable) · ไฟล์ที่เครื่องตรวจได้: `docs/phase2/contracts/modules.d.ts` ตรวจด้วย `node docs/pipeline/templates/check-contract.mjs . docs/phase2`

| โมดูล | export | Stories |
|---|---|---|
| `server/queries/catalog.ts` (แก้) | `getCatalog()` คืน `asset3d: string \| null` ใน styles และ fits | US-37 |
| `features/avatar3d/manifest.ts` | `parseManifest(json)`, `loadManifest()` (fetch + cache ระดับโมดูล) | US-35, US-37 |
| `features/avatar3d/scene.ts` | `toScene3D(outfit, catalog3d, manifest, view, opts)` → `Scene3DPlan` | US-37, US-40, US-41, US-42, US-46–US-49, US-53, US-54 |
| `features/avatar3d/morph.ts` (ย้ายจาก spike) | `morphInfluences(h, w, heights)`, `bmiNotice(h, w)` | US-38 |
| `features/avatar3d/color.ts` | `hexToLinear(hex)`, `shade(hex, amount)` | US-43, US-44 |
| `features/avatar3d/pattern.ts` | `patternUniforms(piece, morph)` | US-44 |
| `features/avatar3d/mode.ts` | `initialMode(stored, webgl2)`, `shouldAutoFallback(frameMs[], auto)`, `useAvatarMode` | US-39 |
| `features/avatar3d/a11y.ts` | `sceneLabel(outfit, locale)` | US-45 (และ NFR accessibility) |
| `features/avatar3d/camera.ts` | `CAMERA_LIMITS`, `stepAzimuth(current, dir)` | US-45 |
| `features/avatar3d/stage/*` (client, three) | `AvatarStage3D` (props: `plan`, `heightCm`, `weightKg`, `onFail`, `onSlow`) | US-38, US-41–US-45, US-51 |
| `features/avatar3d/AvatarView.tsx` | `AvatarView` สลับ 2D/3D + แถบ fallback (ใช้ในหน้าแต่งตัวและ Dialog) | US-39, US-40 |
| `features/outfits/Outfit3DDialog.tsx` | `Outfit3DDialog` | US-50 |

`Scene3DPlan = { body: { file }, layers: Layer3D[], hideFeet: boolean, missing: { slot, label }[], bmiCapped: boolean }`
`Layer3D = { slot, order, file, detail?: { tone, normal }, primary: hex, secondary: hex | null, pattern, material, soleHex? }`
ลำดับ `order`: socks/shoes 10 · bottom 20 · top 30 · outer 40 (ชั้นนอกวาดทีหลังและ offset ใน mesh อยู่แล้ว ลำดับใช้กับ `renderOrder` และ polygonOffset)

**กฎของ `toScene3D`** (ฟังก์ชันล้วน มี unit test ทุกข้อ)
1. ทีละ slot ใน `view` (โหมดทีละชิ้นเหลือ slot เดียว, US-41 AC4)
2. bottom ขายาว: `style.asset3d` เป็น `kind=shape` → ใช้ตัวนั้น (จ็อกเกอร์) · ไม่งั้นใช้ `fit.asset3d` (ไม่มี fit → `straight`) และ `style.asset3d` เป็น detail ถ้ามี (US-37 AC2) · ทรงขาไม่มี 3D → missing
3. bottom ขาสั้น / top / outer / shoes: `style.asset3d` · ว่างหรือไม่มีใน manifest → missing (US-40 AC1)
4. `missing.length > 0 && !opts.ignoreMissing` → AvatarView แสดง 2D (US-40 AC1) · `ignoreMissing` → layers เฉพาะที่มี (US-40 AC2)
5. `hideFeet = shoes มีและ manifest.shapes[k].hidesFeet` (US-42 AC3)
6. สี: `primary = piece.primary.hex` · `secondary = piece.secondary?.hex ?? null` (การแทนสีรองที่ขาดทำใน `patternUniforms`)

## 5. Validation & error strategy

| จุด | ตรวจอะไร | ผู้ใช้เห็น |
|---|---|---|
| `parseManifest` (zod) | version = 1, ทุก shape มี `file` ลงท้าย `.glb`, path relative ไม่มี `..` หรือ `:` | manifest เสีย → สลับ 2D + toast "โหลดหุ่น 3D ไม่สำเร็จ" |
| โหลด `body.glb` ล้ม | `useGLTF` error boundary ของ stage | เหมือนข้างบน (PRD §6) |
| โหลดชิ้นเสื้อผ้าล้ม | error boundary ต่อ layer → `onFail(slot)` | slot นั้นเป็น missing + toast "โหลดโมเดล <ชื่อทรง> ไม่สำเร็จ" (US-40 AC5) |
| texture วัสดุ/detail ล้ม | `TextureLoader` onError | ใช้สีล้วน ไม่มี toast (PRD §6) |
| ส่วนสูง/น้ำหนักนอกช่วง | `morphInfluences` clamp 140–210 ซม., BMI 15–45 | ข้อความ "หุ่นแสดงได้ถึง BMI 45" เมื่อ BMI > 45 (US-38 AC4) |
| `webglcontextlost` | listener บน canvas | สลับ 2D + toast "3D หยุดทำงาน เปลี่ยนเป็น 2D ให้แล้ว" (ไม่เขียน localStorage) |
| ไฟล์สร้างใหม่ | `check.py` (exit 1) + vitest `assets3d.test.ts` (ขนาด, morph, path) | นักพัฒนาเห็น test fail ก่อน commit |

## 6. Folder structure

เพิ่ม/เปลี่ยนจาก Phase 1 §6:

```
.
├─ art/materials/manifest.json        # แหล่งที่มา + license ของ texture (มีแล้ว)
├─ art/LICENSES.md                    # ใหม่: MakeHuman/MPFB (CC0), Poly Haven (CC0), ambientCG (CC0)
├─ scripts/
│  ├─ fetch-materials.ts · build-material-textures.ts      # มีแล้ว (อ่าน manifest.json ใหม่แทน spike-meta.json)
│  └─ blender/
│     ├─ build.py · check.py · render.py
│     ├─ lib/ body.py · cuts.py · shell.py · shoes.py · cloth.py · details.py · export.py
│     └─ (spike_build.py, spike_check.py ถูกลบเมื่อ build.py สร้างผลเท่ากับ spike — ก้อน 4)
├─ public/3d/
│  ├─ manifest.json · body.glb
│  ├─ garments/<key>.glb · shoes/<key>.glb · details/<style>/<shape>.{tone,normal}.webp
│  ├─ shoes/<key>/{tone,normal}.webp  # texture ส่วนบนของรองเท้า
│  └─ materials/<key>/{tone,normal,rough}.webp
├─ docs/phase2/ PRD.md · SA_BLUEPRINT.md · CHECK_3D.md · renders/*.png · contracts/modules.d.ts
└─ src/
   ├─ db/seed-data.ts                 # + ASSET_3D
   ├─ server/queries/catalog.ts       # + asset3d
   ├─ app/(app)/lab/3d/               # ลบในก้อน 4 (หน้า spike)
   └─ features/
      ├─ avatar3d/
      │  ├─ index.ts                  # export AvatarView + dynamic(AvatarStage3D)
      │  ├─ AvatarView.tsx · ModeSwitch.tsx · Missing3DBar.tsx
      │  ├─ manifest.ts · scene.ts · morph.ts · color.ts · pattern.ts · mode.ts · camera.ts · a11y.ts · *.test.ts
      │  └─ stage/                    # ไฟล์เดียวที่ import three/R3F
      │     ├─ AvatarStage3D.tsx · Body.tsx · Garment.tsx · Shoe.tsx · Controls.tsx · FpsProbe.tsx
      │     └─ fabricMaterial.ts      # MeshStandardMaterial + onBeforeCompile (ลาย, detail, วัสดุ)
      ├─ dress-up/DressUpScreen.tsx   # ใช้ AvatarView แทน Avatar ตรงๆ
      └─ outfits/ OutfitsScreen.tsx (+ปุ่ม "ดู 3D") · Outfit3DDialog.tsx
```

**ลายใน shader (US-44):** `fabricMaterial.ts` แก้ `MeshStandardMaterial` ผ่าน `onBeforeCompile` อ่าน `uv1` (เมตร, สถานะฐาน) · uniforms จาก `patternUniforms`: `uPattern` (0 plain, 1 stripe, 2 check, 3 dots), `uC1`, `uC2` (linear), `uPeriod` (ม.: 0.03 stripe = แถบ 1.5 ซม.×2, 0.06 check = ช่อง 3 ซม.×2 สี, 0.04 dots) · `uScale` = vec2(ชดเชยความกว้างจาก weight, ชดเชยความสูงจาก height) ให้คาบบนหุ่นจริงคลาดไม่เกิน ±20% (US-44 AC4) · ลายคูณกับ tone ของวัสดุ (map) แล้วจึง normal/roughness ของวัสดุ (US-44 AC3) · check สีตรงจุดตัด = ค่าเฉลี่ย linear ของ C1, C2
**สีรองที่ขาด:** `secondary ?? shade(primary, -0.25)` (ลดค่า L ใน HSL ลง 25% ของค่าเดิม) [PRD-AMEND A4]

## 7. Testing strategy

| ชั้น | เครื่องมือ | ครอบคลุม | ข้อมูล |
|---|---|---|---|
| Unit | vitest `unit` | `morphInfluences` ทุกช่วง + ความสูงคลาด ≤1 ซม. ตาม `heights` (US-38 AC2/AC3) · `bmiNotice` (AC4) · `toScene3D` กฎ 1–6 (US-37 AC2, US-40, US-41 AC4, US-42) · `hexToLinear`, `shade` (US-43 AC1, US-44 AC2) · `patternUniforms` คาบและการชดเชย (US-44 AC1/AC4) · `initialMode`, `shouldAutoFallback` (US-39 AC2/AC3) · `sceneLabel` · `stepAzimuth`, ขีดจำกัดกล้อง (US-45 AC1/AC2) · `parseManifest` ปฏิเสธ path เต็ม (US-35 AC4) | fixtures `src/test/fixtures3d.ts` (manifest ย่อ + catalog ย่อ) |
| Asset | vitest `unit` (`assets3d.test.ts`) อ่าน glb ด้วย node | ทุก shape ใน manifest มีไฟล์จริง, morph 4 ชื่อครบ, vertex ของ morph = mesh ฐาน (US-35 AC2) · ไม่มีสตริง `:\`, `/Users/`, `\\Users\\` ใน manifest และ JSON chunk ของ glb (US-35 AC4) · ขนาดไฟล์ตาม NFR · ทุก `ASSET_3D` อยู่ใน manifest และทุก detail มี map ครบทุกทรงขา (US-37 AC4) · ทรงใน US-46 AC1 (ก้อน 4) / US-47–49 (ก้อน 5) / ทุกทรง (ก้อน 6, US-54 AC3) มีค่าใน `ASSET_3D` | ไฟล์จริงใน `public/3d/` |
| Import guard | vitest `unit` | ไฟล์นอก `features/avatar3d/stage/` ไม่ import `three`/`@react-three/*` (US-39 AC5) | glob `src/**/*.{ts,tsx}` |
| DB | vitest `db` | seed ตั้ง `asset_3d` และรันซ้ำไม่ทับ `style_prefs` · `getCatalog` คืน `asset3d` (US-37 AC3) | `wardrobe_test` |
| Geometry (Blender) | `npm run 3d:check` (= `blender -b --python scripts/blender/check.py`) | ทะลุ 0 จุด × 6 ขนาด × ทุกคู่ชั้น (US-36, US-46 AC3, US-49 AC2, US-53 AC2, US-54 AC1) · ส่วนสูงจริงเทียบ `heights` · รองเท้าทุกทรงพื้นอยู่ที่ z = 0 ± 2 มม. (US-49 AC3) · รันซ้ำ build 2 ครั้ง vertex count เท่ากัน (US-35 AC3), cloth sim คลาด ≤1 มม. (US-52 AC2) | ไฟล์ที่ build |
| Visual (checkpoint) | `render.py` 8 มุม (เจ้าของตรวจ) + `screenshot.mjs` หน้าแต่งตัว 3D ที่ 1440/390 สว่าง/มืด (รอ 3 วินาทีให้ฉากโหลด) | US-46 AC2, US-45 AC5, US-51 AC1 | seed demo |
| Browser (สคริปต์) | `screenshot.mjs` + `page.evaluate` | ไม่มี chunk three ในหน้า 2D (ตรวจ network, US-39 AC5) · เปิดปิด Dialog 10 ครั้งไม่มีคำเตือน WebGL context (US-50 AC4) · console ไม่มี error | |
| Manual | มือถือจริงใน LAN | fps ≥ 30 (NFR), ลากในฉากไม่เลื่อนหน้า (US-45 AC3), US-51 AC4 | ที่ checkpoint ก้อน 5 |

ชื่อ test ขึ้นต้นด้วย story id (`US-44 AC1: stripe period 3 cm`) ตามแบบ Phase 1

## 8. Security & privacy checklist

| รายการ | คำตอบ |
|---|---|
| Roles × actions (server-side) | ไม่มี action ใหม่ · เจ้าของคนเดียวเหมือน Phase 1 · ไฟล์ 3D เป็นข้อมูลกลาง อ่านได้ทุกคนใน LAN (ไม่มีข้อมูลส่วนตัว) |
| Server-side validation | ไม่มี input ใหม่จากผู้ใช้ · `asset_3d` ตั้งจาก seed เท่านั้น ไม่มี UI แก้ |
| Personal data & retention | ส่วนสูง/น้ำหนักใช้ฝั่ง client เพื่อคำนวณ morph ไม่ถูกส่งไปที่ใด ไม่ฝังลงไฟล์ · ไฟล์ 3D ไม่มี path/ชื่อผู้ใช้ของเครื่อง (US-35 AC4, test) · commit 0355304 ของ `spike/3d` มี path เต็ม → squash ก่อน push (ไม่ push branch ที่มี commit นั้น) |
| Auth/session/rate limits | N/A — ไม่มี login (Phase 3) |
| Secrets | ไม่มี secret ใหม่ · env ใหม่: `BLENDER_EXE`, `MPFB_DATA` (path ในเครื่อง ไม่ commit) ใส่ใน `.env.example` เป็นชื่อเท่านั้น |
| CORS | N/A — โหลด `/3d/**` จาก origin เดียวกัน ไม่โหลด asset จากภายนอก (meshopt decoder อยู่ใน bundle) |
| Supply chain | ไฟล์ดาวน์โหลด (asset pack, texture) ตรวจ md5 ของ Poly Haven แล้ว (`fetch-materials.ts`) และแยกโฟลเดอร์ `art/materials/<key>/` · Python ใน Blender รันเฉพาะสคริปต์ใน repo |
| License | ทุก asset เป็น CC0 บันทึกใน `art/LICENSES.md` และ `art/materials/manifest.json` |
| Backup | ไฟล์ 3D อยู่ใน git (สร้างซ้ำได้จากสคริปต์) ไม่ต้องรวมใน `npm run backup` |

## 9. Capacity & fit

| รายการ | ตัวเลข |
|---|---|
| เครื่องเป้าหมาย (intake) | Windows 11 ในเครื่อง + มือถือใน LAN |
| ไฟล์ 3D ใน repo | body 1.4 MB + ก้อน 4 ≈ 12 รูปทรง × ~150 KB + details 2 แบบ × 4 ทรงขา × ~60 KB ≈ 2.3 MB · ครบก้อน 6 ≈ 1.4 + 60 × 170 KB + 4 × 4 × 60 KB ≈ 12.6 MB · texture วัสดุ 1.6 MB → รวม ≈ 15 MB (ต่ำกว่าเพดาน 50 MB ที่ต้องเปลี่ยนไปใช้ Git LFS) |
| โอนข้อมูลเปิดหน้าครั้งแรก (3D, ชุด 3 ชิ้น) | chunk three+R3F+drei ≈ 260 KB gzip + body ~1.0 MB + 3 × ~130 KB + manifest 5 KB + วัสดุ 2 × 80 KB ≈ 1.8 MB (≤ 2.5 MB ตาม NFR) |
| หน่วยความจำ GPU | texture ผิว 1024² RGBA ≈ 5.6 MB (mipmap) + ผม/ตา ≈ 3 MB + วัสดุ 512² × 3 map × ≤4 วัสดุ ≈ 17 MB + mesh ≈ 5 MB → < 40 MB (มือถือระดับกลางมี ≥ 3 GB shared) |
| triangle ต่อเฟรม | body ≈ 26k + เสื้อผ้า 4 × ≈ 8k ≈ 60k (ไม่เกิน 100k ที่มือถือกลางๆ ทำ 60 fps ได้) · draw call ≈ 12 |
| เวลา build ไฟล์ 3D | spike: หุ่น + 4 รูปทรง ≈ 3 นาที → ครบ 60 รูปทรง ≈ 25–40 นาที (offline ยอมรับได้, `--only <key>` สำหรับแก้ทีละทรง) · cloth sim ก้อน 6 ≈ 5 สถานะ × 120 เฟรม ต่อทรง ≈ 2–4 นาทีต่อทรง |
| ผู้ใช้พร้อมกัน | 1–2 (เหมือน Phase 1) · ไม่มีภาระ server เพิ่ม นอกจากส่ง static file |
| Disk ของ Blender assets | MPFB + asset pack ≈ 1.2 GB ในเครื่องนักพัฒนา (ไม่อยู่ใน repo) |

Verdict: FITS

## 10. Traceability

| US | entities | modules | screens | verified by |
|---|---|---|---|---|
| US-35 | manifest.json | `build.py`, `parseManifest` | — | `assets3d.test.ts`, `manifest.test.ts`, build ซ้ำ 2 ครั้ง |
| US-36 | — | `check.py` | — | `npm run 3d:check` → `CHECK_3D.md` |
| US-37 | `styles.asset_3d`, `fits.asset_3d` | `ASSET_3D`, `getCatalog`, `toScene3D` | — | `scene.test.ts`, `assets3d.test.ts`, DB seed test |
| US-38 | `users.height_cm/weight_kg` (เดิม) | `morphInfluences`, `bmiNotice`, `lib/body.py` | หน้าแต่งตัว | `morph.test.ts`, check.py (heights) |
| US-39 | localStorage `longdi.avatarMode*` | `mode.ts`, `ModeSwitch`, `FpsProbe` | หน้าแต่งตัว | `mode.test.ts`, import guard, network check |
| US-40 | — | `toScene3D`, `AvatarView`, `Missing3DBar` | หน้าแต่งตัว, Dialog | `scene.test.ts`, screenshot |
| US-41 | dress-up store (เดิม) | `AvatarStage3D`, `toScene3D` | หน้าแต่งตัว | `scene.test.ts`, screenshot, manual |
| US-42 | manifest `hidesFeet` | `toScene3D`, `Body.tsx` | หน้าแต่งตัว | `scene.test.ts`, check.py |
| US-43 | `items.material_key`, colors (เดิม) | `color.ts`, `fabricMaterial.ts`, materials textures | หน้าแต่งตัว | `color.test.ts`, screenshot |
| US-44 | `items.pattern_key`, secondary color (เดิม) | `pattern.ts`, `fabricMaterial.ts` | หน้าแต่งตัว | `pattern.test.ts`, screenshot |
| US-45 | — | `camera.ts`, `Controls.tsx` | หน้าแต่งตัว | `camera.test.ts`, screenshot, manual |
| US-46 | `ASSET_3D` | `lib/cuts.py` (SHAPES), `lib/details.py` | — | check.py, `assets3d.test.ts`, renders |
| US-47 | `ASSET_3D` | SHAPES | — | check.py, `assets3d.test.ts`, renders |
| US-48 | `ASSET_3D` | SHAPES, `lib/details.py` | — | check.py, `assets3d.test.ts`, renders |
| US-49 | `ASSET_3D` | `lib/shoes.py` | — | check.py (z ของพื้น), `assets3d.test.ts`, renders |
| US-50 | outfits (เดิม) | `Outfit3DDialog`, `toScene3D` | หน้าลุค | `scene.test.ts` (ลุคไม่ครบ/ชิ้นทดลอง), browser script (10 ครั้ง) |
| US-51 | — | `AvatarStage3D` (dpr, shadow) | หน้าแต่งตัว 390 px | screenshot 390, manual มือถือ |
| US-52 | — | `lib/cloth.py` | — | check.py (ซ้ำได้ ≤1 มม.) |
| US-53 | `ASSET_3D` | SHAPES (method cloth) | — | check.py (เสื้อ→ตัวนอก), renders |
| US-54 | `ASSET_3D` | SHAPES (cloth), `lib/shoes.py` | — | check.py, `assets3d.test.ts` (ไม่มีค่าว่าง) |

Uncovered stories: Phase 1 stories ที่ PRD Phase 2 อ้างถึงเท่านั้น (ใช้ contract เดิมใน `docs/contracts/modules.d.ts`)
- US-01, US-12, US-13, US-16, US-17, US-18, US-34 — พฤติกรรมของ Phase 1 ที่ใช้ต่อตามเดิม Phase 2 ไม่มีโมดูลใหม่ของ story เหล่านี้

US-36 และ US-52 ตรวจด้วยสคริปต์ Blender (`check.py`) ไม่ใช่โมดูล TS แต่มีรายการใน `modules.d.ts` เป็น `run3dCheck`/`simulateCloth` เพื่อให้ check-contract ตามได้

## 11. Acceptance verification (definition of done)

| เกณฑ์ผ่าน (intake) | วัดอย่างไร | คาดหวัง |
|---|---|---|
| ทุกทรงในชุดแรกไม่ทะลุที่ 6 ขนาด | `npm run 3d:check` | exit 0 · `CHECK_3D.md` ทุกช่อง = 0 |
| สลับชิ้น/สี/วัสดุ/ลาย แล้วหุ่น 3D เปลี่ยนทันที | screenshot ก่อน/หลังกดการ์ด (หน้าแต่งตัว 3D, 1440 px) + `performance.now()` รอบ `invalidate` ถึงเฟรมถัดไป สำหรับไฟล์ที่ cache แล้ว | ภาพเปลี่ยน · ≤ 100 ms (US-41 AC2) |
| ลุคเดิมจาก Phase 1 เปิดใน 3D ได้โดยไม่แก้ข้อมูล | browser script เปิด Dialog "ดู 3D" ของทุกลุคใน seed demo + DB จริง · `git diff drizzle/` | ไม่มี error ใน console · ไม่มี migration ใหม่ |
| มือถือ 390 px หมุนลื่น | มือถือจริงใน LAN หมุน 10 วินาที ดู fps จาก `FpsProbe` (โหมด debug `?fps=1`) | ≥ 30 fps · ไม่มี scroll แนวนอน |
| ไม่มี error ใน console | screenshot.mjs เก็บ console ทุกหน้า | 0 error |

## 12. Key decisions (ADR-lite)

**ADR-P2-1 สร้างไฟล์ 3D ด้วย Blender แบบ headless จากสคริปต์ใน repo**
- Decision: `npm run 3d:build` = `"$BLENDER_EXE" -b --python-exit-code 1 --python scripts/blender/build.py -- --out public/3d` (ใช้ user prefs ที่เปิด MPFB ไว้ ไม่ใช้ `--factory-startup`) และ commit ผลลัพธ์
- Why: สร้างซ้ำได้ ไม่ขึ้นกับ MCP หรือฉากที่เปิดค้าง (spike เสียฉากทุกครั้งที่ปิด Blender) · CI/เครื่องอื่นทำตาม README ได้
- Rejected: รันผ่าน Blender MCP แบบ spike (ขึ้นกับ session และ port) · สร้างไฟล์ตอน runtime ในเบราว์เซอร์
- Revisit when: MPFB ทำงานใน background mode ไม่ได้ (ตรวจในงานแรกของก้อน 4) → ใช้ MCP `execute_blender_code` เรียก `build.main()` แทน โดยสคริปต์เดิม
- Consequences: นักพัฒนาต้องมี Blender 5.2 + MPFB + asset pack (~1.2 GB) · ไฟล์ `.glb` อยู่ใน git (~15 MB ตอนครบ)

**ADR-P2-2 เสื้อผ้าเข้ารูปสร้างจากผิวหุ่น (shell) ผ้าหลวมใช้ cloth sim offline**
- Decision: ทรงเข้ารูป (ก้อน 4–5) ใช้วิธีของ spike: contour cut + offset + bridge + clamp ต่อชั้น · ทรงหลวม (ก้อน 6) ใช้ cloth sim ของ Blender ต่อสถานะ morph แล้วเก็บเป็น morph target
- Why: shell ให้ topology เดียวกันทุกสถานะโดยอัตโนมัติ และพิสูจน์แล้วว่า 0 จุดทะลุที่ 6 ขนาด · cloth ทำให้ผ้าทิ้งตัวได้โดยเว็บยังเบา
- Rejected: ปั้นมือทุกทรง + Surface Deform (ช้า, ทะลุที่ขนาดสุดขั้ว) · MakeClothes `.mhclo` สำหรับเสื้อผ้า (มีทรงให้เลือกน้อย, ไม่ตรงแคตตาล็อก)
- Revisit when: cloth sim ต่อสถานะได้ vertex ที่กระโดดระหว่างสถานะจน morph ผสมกันแล้วผ้าทะลุ (check.py ที่ขนาดผสม > 0) → sim ที่สถานะฐานแล้วใช้ Surface Deform ตาม morph
- Consequences: ปก เชิ้ต กระดุม ต้องเพิ่ม primitive ใน `lib/cuts.py` (ปกพับ, สาบ) · ทรงในก้อน 6 ประเมินเวลาไม่แม่น

**ADR-P2-3 กางเกงขายาว = รูปทรงของทรงขา + detail map ของแบบที่ bake ต่อทรงขา**
- Decision: `fits.asset_3d` เป็น mesh · `styles.asset_3d` เป็น detail (tone/normal ที่ bake ลง UV ของแต่ละทรงขา) · ยกเว้นแบบที่รูปทรงต่างจริง (จ็อกเกอร์ วอร์ม) ใช้ mesh ของตัวเอง
- Why: 4 ทรงขา × 6 แบบ ไม่ต้องมี 24 mesh (ประหยัด ~3 MB และเวลา check) · bake ต่อทรงขา ไม่ต้องให้ UV ทุกทรงขาตรงกัน
- Rejected: mesh ต่อคู่ (ใหญ่, check ช้า 6×) · detail เป็น decal ที่วางตามตำแหน่งบนตัว (ต้องมี projector ใน shader)
- Revisit when: แบบใหม่ที่ต่างทางรูปทรง (เช่น กางเกงขาพับ) มี > 3 แบบ
- Consequences: `manifest.shapes[detail].maps` ต้องมีครบทุกทรงขา (test) · คาร์โก้ที่มีกระเป๋านูนเป็นแค่ normal map

**ADR-P2-4 ลายวาดใน shader จาก `uv1` (เมตร, สถานะฐาน)**
- Decision: ทุก mesh มี UV ชุดที่สองที่ export จาก Blender: u = มุมรอบแกนตัว × เส้นรอบวงท้องถิ่น, v = ความสูงที่สถานะฐาน · shader คำนวณ stripe/check/dots + ชดเชยสเกลด้วย uniform จาก morph
- Why: ไม่มีไฟล์ texture ต่อสี/ลาย · ลายต่อเนื่องรอบตัว (box projection ของ `uv0` มีรอยต่อที่ข้างตัว) · ขนาดลายคุมได้ (US-44 AC4)
- Rejected: texture ลายสำเร็จรูป ย้อมสีด้วย mask 2 ช่อง (รอยต่อ, ต้องมีไฟล์ต่อลาย) · ลายจาก world position (ลายวิ่งเมื่อ morph)
- Revisit when: เพิ่มลายที่ซับซ้อน (ลายพิมพ์รูป, ลายสก็อตหลายสี)
- Consequences: แขนเสื้อมีรอยต่อของ u ที่ใต้แขน (มองเห็นยาก) · ทุก build ต้อง export `uv1`

**ADR-P2-5 สวิตช์ 2D/3D ระดับทั้งหุ่น (ไม่ผสม)**
- Decision: ชุดที่มีชิ้นขาด 3D แสดง 2D ทั้งตัว เว้นแต่ผู้ใช้กด "ดู 3D โดยไม่ใส่ชิ้นนี้"
- Why: วาด SVG บนตัว 3D ไม่ได้ · ซ่อนเงียบๆ ทำให้เข้าใจชุดผิด (PRD US-40)
- Rejected: แปะรูป 2D เป็น billboard บนหุ่น 3D · ซ่อนชิ้นที่ขาดเงียบๆ
- Revisit when: ทุกทรงมี 3D (หลังก้อน 6) → ถอดแถบ fallback ได้แต่เก็บโค้ดไว้สำหรับทรงใหม่
- Consequences: ก่อนก้อน 6 ชุดที่มีตัวนอกจะเห็นเป็น 2D เป็นส่วนใหญ่

## 13. Operations

| เรื่อง | รายละเอียด |
|---|---|
| Backup | ไฟล์ 3D, สคริปต์, manifest อยู่ใน git (commit ทุกครั้งที่ build) · texture ต้นฉบับดาวน์โหลดซ้ำได้ (`npm run materials:fetch`) · MPFB asset pack ติดตั้งซ้ำได้ (README) · DB ใช้ `npm run backup` เดิม (Phase 2 ไม่เพิ่มข้อมูลใน DB นอกจาก `asset_3d` ที่ seed สร้างซ้ำได้) |
| Restore | `git checkout` + `npm run db:seed` (ตั้ง `asset_3d`) → เปิดหน้าแต่งตัวโหมด 3D แล้วเห็นหุ่น · RPO = commit ล่าสุดของ `public/3d/` · RTO ≤ 10 นาที (ไม่ต้อง build ใหม่) หรือ ≤ 60 นาทีถ้าต้อง build ทั้งหมดจากศูนย์ |
| Health check | `/api/health` เดิม · ฝั่ง 3D: `npm test` (assets3d) + `npm run 3d:check` ก่อน commit ไฟล์ 3D |
| Log policy | build.py/check.py พิมพ์สรุปต่อรูปทรง (vertex, bytes, จุดทะลุ) ลง stdout ไม่เก็บ log ไฟล์ · ฝั่ง client ไม่มี log ส่งออก (`console.warn` เฉพาะ dev) |
| Thresholds (§9) | `public/3d/` > 50 MB → ย้ายไป Git LFS · ไฟล์เดียว > 250 KB → test fail · build ทั้งหมด > 60 นาที → แยก build ทีละหมวดใน `npm run 3d:build -- --only` |
