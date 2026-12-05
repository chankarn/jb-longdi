Direction: Terracotta Home (ต่อจาก Phase 1 ไม่เปลี่ยน) — signature เดิม "เวทีหุ่น" วงรีโทนครีมดินเผา ตอนนี้หุ่น 3D ยืนบนเวทีเดียวกันและหมุนได้รอบตัว

Inputs: `docs/phase2/PRD.md` · `docs/phase2/SA_BLUEPRINT.md` · design system Phase 1 `docs/UXUI_DESIGN.md` (token, ฟอนต์, ไอคอน, คอมโพเนนต์ทั้งหมดยังใช้ ไฟล์นี้บอกเฉพาะส่วนที่เพิ่ม) · `docs/pipeline/kit.json`

## 1. Design tokens

ไม่มี token ใหม่ ใช้ชุดของ Phase 1 ตามเดิม สี CI ตาม intake ใช้ hex เดิม ไม่ปรับเฉด: สีหลัก #9A4F2E · สีรอง #6B7A4F · สีตกแต่ง #D9A441

| token | light | dark | ใช้ที่ใน Phase 2 |
|---|---|---|---|
| `brand-600` | #9A4F2E | #9A4F2E | ส่วนที่เลือกของสวิตช์ 2D/3D |
| `brand-link` | #9A4F2E | #EC9A77 | ลิงก์ "ดู 3D โดยไม่ใส่ชิ้นนี้" |
| `paper` | #F9F3F1 | #19120F | พื้นหลังหน้า |
| `surface` | #FFFFFF | #261D19 | พื้นปุ่มควบคุมฉาก (โปร่ง 90%), พื้น Dialog |
| `ink` | #251F47 | #F2F1F7 | ไอคอนปุ่มควบคุมฉาก, สีเงาที่พื้น (โปร่ง 25%) |
| `ink-soft` | #4B4666 | #C9C6D6 | ป้าย "2D" บนการ์ด |
| `ink-mute` | #6B6B7B | #A09DB3 | ข้อความ "หุ่นแสดงได้ถึง BMI 45", "กำลังโหลดหุ่น 3D…" |
| `warn-50` / `warn-700` | #FFF5E0 / #8A5600 | #3A2B0F / #F5B84A | แถบ "ยังไม่มี 3D" |
| เวทีหุ่น (stage) | `brand-50` #FEF5F1 | ≈ #3A322F | พื้นหลังฉาก 3D (canvas โปร่งใส วางบนวงรีเดิม) |

- **สีในฉาก 3D:** สีเสื้อผ้ามาจาก DB (ข้อยกเว้นเดิม) · พื้นรองเท้ามาจาก `manifest.json` (`soleHex` ข้อมูลของรูปทรง ไม่ใช่สี UI) · แสงเป็นสีขาว · เงาที่พื้นเป็นสีดำโปร่ง 35% ทั้งสองธีม (ค่าเริ่มต้นของ ContactShadows) [แก้ตอน /dev ก้อน 4: เดิมใช้ `ink` แต่ในโหมดมืด ink เกือบขาว เงาจึงกลายเป็นแสงเรือง]
- **แยกเสื้อผ้าออกจากเวทีใน 3D:** Phase 1 ใช้เส้นขอบ `ink-soft` แต่ 3D ไม่มีเส้นขอบ (PRD §7b ห้ามเอฟเฟกต์ outline) ใช้ 3 อย่างแทน: (1) แสงหลักเฉียงจากซ้ายบน + แสงขอบ (rim light) จากด้านหลัง ทำให้ขอบเสื้อสว่างกว่าพื้น (2) เงาที่พื้น (contact shadow) (3) ในโหมดมืด วงรีเวทีสว่างกว่าพื้นหน้า (#3A322F บน #19120F) เสื้อดำจึงตัดกับวงรีด้วยแสงขอบ ตรวจด้วย screenshot เสื้อดำ/กรมท่าในโหมดมืด และเสื้อขาวในโหมดสว่าง (US-45 AC5)
- ฟอนต์ (Anuphan/Kanit) ระยะห่าง มุมโค้ง และธีม (สว่าง/มืด/ตามระบบ พร้อมปุ่มสลับใน AppShell) ตาม Phase 1

## Contrast pairs

- body: #251F47 on #F9F3F1 (light) = 14.00:1
- muted: #6B6B7B on #F9F3F1 (light) = 4.76:1
- primary-button: #FFFFFF on #9A4F2E (light) = 5.95:1
- link-card: #9A4F2E on #FFFFFF (light) = 5.95:1
- stage-note: #6B6B7B on #FEF5F1 (light) = 4.87:1
- control-icon: #251F47 on #FFFFFF (light) = 15.38:1 ui
- badge-2d: #4B4666 on #F9F3F1 (light) = 8.08:1
- missing-bar: #8A5600 on #FFF5E0 (light) = 5.68:1
- stage-text: #251F47 on #FEF5F1 (light) = 14.31:1
- body: #F2F1F7 on #19120F (dark) = 16.48:1
- muted: #A09DB3 on #19120F (dark) = 7.02:1
- primary-button: #FFFFFF on #9A4F2E (dark) = 5.95:1
- link-card: #EC9A77 on #261D19 (dark) = 7.43:1
- stage-note: #A09DB3 on #3A322F (dark) = 4.75:1
- control-icon: #F2F1F7 on #261D19 (dark) = 14.70:1 ui
- badge-2d: #C9C6D6 on #261D19 (dark) = 9.85:1
- missing-bar: #F5B84A on #3A2B0F (dark) = 7.73:1
- stage-text: #F2F1F7 on #3A322F (dark) = 11.15:1

ปุ่มควบคุมฉากมีพื้น `surface` โปร่ง 90% วางบนฉาก ค่าที่วัดคือบนพื้นทึบ ถ้าด้านหลังเป็นหุ่นสีเข้มพื้นปุ่มยังเกือบทึบจึงไม่ต่ำกว่าค่าที่วัดเกิน 10%

## 2. Icons

lucide-react ชุดเดิม (จาก kit) เพิ่ม:

| ที่ใช้ | ไอคอน |
|---|---|
| สวิตช์ 2D / 3D | `Square` / `Box` (พร้อมข้อความ "2D" / "3D") |
| หมุนซ้าย / หมุนขวา | `RotateCcw` / `RotateCw` |
| มุมหน้า | `UserRound` |
| ดู 3D (การ์ดลุค) | `Box` |
| แถบ "ยังไม่มี 3D" | `Info` |
| ปิด Dialog | `X` (ของ Dialog ใน kit) |

## 3. Components (นอกเหนือจาก kit) และ state

| คอมโพเนนต์ | default | hover / focus | selected / active | disabled | loading | empty | error |
|---|---|---|---|---|---|---|---|
| `AvatarView` (new) — สลับ `AvatarStage` (2D เดิม) กับ `AvatarStage3D` | แสดงตามโหมด | — | — | — | ดู AvatarStage3D | หุ่นฐาน (บ็อกเซอร์เทา) | สลับเป็น 2D + toast |
| `ModeSwitch` (ใช้ `SegmentedControl`) | 2 ส่วน "2D" / "3D" พร้อมไอคอน | focus ring `brand-500` | ส่วนที่เลือกพื้น `brand-600` ตัวหนังสือขาว | ไม่มี WebGL2 → ส่วน "3D" disabled + `Tooltip` "เบราว์เซอร์นี้แสดง 3D ไม่ได้" | — | — | — |
| `AvatarStage3D` (new) — canvas บนเวทีวงรี | หุ่นหันหน้า มุมกล้องระดับอก เห็นทั้งตัว | ลากได้ (cursor `grab` / `grabbing`) | — | — | ครั้งแรก: วงรีเวที + `Loading` ของ kit + "กำลังโหลดหุ่น 3D… 45%" (`ink-mute`) · เปลี่ยนชิ้นที่ยังไม่ cache: ชิ้นเดิมค้าง + `Loading` ขนาดเล็กมุมขวาบนของฉาก (US-41 AC2) | หุ่นฐาน | body โหลดไม่ได้/context หาย → กลับเป็น 2D + toast ตาม blueprint §5 |
| `SceneControls` (new, ประกอบจาก `Button` ของ kit แบบ icon) | 3 ปุ่มกลม 44×44 px มุมขวาล่างของฉาก: `RotateCcw`, `UserRound`, `RotateCw` พื้น `surface`/90% | hover พื้นทึบ + ring · focus ring `brand-500` | — | ระหว่างหมุนด้วยปุ่ม (200 ms) ไม่รับคลิกซ้อน | — | — | — |
| `Missing3DBar` (new, ใช้ `InfoNote` แบบ warn) | เหนือหุ่น: `Info` + "ยังไม่มี 3D: เบลเซอร์, ขากว้าง" + ลิงก์ "ดู 3D โดยไม่ใส่ชิ้นนี้" | ลิงก์ underline | หลังกดลิงก์: ข้อความเป็น "กำลังซ่อน: เบลเซอร์" + ลิงก์ "แสดง 2D ทั้งชุด" | — | — | — | — |
| `Badge2D` (ใช้ `StatusBadge` แบบ neutral) | ป้ายเล็ก "2D" มุมล่างซ้ายของการ์ดชิ้นงาน/ทรง (โหมด 3D เท่านั้น) | — | — | — | — | — | — |
| `Outfit3DDialog` (new, ใช้ `Dialog`) | หัว: ชื่อลุค · ตัว: `AvatarView` บังคับโหมด 3D + `SceneControls` · ท้าย: ปุ่ม "แต่งต่อ" (`Wand2`) | — | — | — | เหมือน AvatarStage3D | ลุคว่าง (ไม่ควรเกิด) → หุ่นฐาน | เหมือน AvatarStage3D (2D ใน Dialog) |
| `BmiNote` | บรรทัดเล็ก `ink-mute` ใต้เวที "หุ่นแสดงได้ถึง BMI 45" เมื่อ BMI > 45 | — | — | — | — | — | — |

## 4. Screens

| screen-id | title | stories | priority |
|---|---|---|---|
| dress-up-3d | หน้าแต่งตัว โหมด 3D | US-38, US-39, US-40, US-41, US-42, US-43, US-44, US-45, US-46, US-47, US-48, US-49, US-51, US-53, US-54, US-12, US-13, US-16, US-17, US-18, US-34 | key page #1 |
| outfit-3d-dialog | Dialog "ดู 3D" ในหน้าลุค | US-50 | key page #2 |

Not on a screen: US-35 (สคริปต์ build offline), US-36 (สคริปต์ check offline), US-37 (ข้อมูล seed/manifest), US-52 (cloth sim offline), US-01 (Phase 1, ไม่เปลี่ยน)

### 4.1 dress-up-3d — หน้าแต่งตัว โหมด 3D (key page #1)

**Recipe:** เดิมของ Phase 1 (kit "2. โครงหลังบ้าน (AppShell + ⌘K)", สามคอลัมน์ที่ xl, สองคอลัมน์ที่ lg) เปลี่ยนเฉพาะคอลัมน์กลาง

**เลย์เอาต์ ≥ 1024 px** (คอลัมน์กลาง):
```
┌──────────── คอลัมน์หุ่น ────────────┐
│ [ 2D | 3D ]                         │  ← ModeSwitch ชิดซ้ายบนของคอลัมน์ (ระดับเดียวกับ ทั้งชุด/ทีละชิ้น)
│ ┌ Missing3DBar (ถ้ามี) ────────────┐ │
│ └─────────────────────────────────┘ │
│            (หุ่น 3D)                 │
│         ◯ เวทีวงรี + เงา              │
│                       [⟲] [◉] [⟳]  │  ← SceneControls มุมขวาล่างในฉาก
│ หุ่นแสดงได้ถึง BMI 45 (ถ้ามี)          │
│     [ สุ่มชุด ]   [ บันทึกลุค ]        │
└─────────────────────────────────────┘
```
(แผนผังนี้ใช้สัญลักษณ์แทนตำแหน่งไอคอน `RotateCcw` / `UserRound` / `RotateCw` เท่านั้น)

**เลย์เอาต์ < 1024 px:** ฉากสูง 55vh ไม่เกิน 480 px (US-12 AC2, US-51 AC1) · ModeSwitch อยู่ในแถบปุ่มใต้หุ่นร่วมกับ สุ่ม/บันทึก/ทั้งชุด-ทีละชิ้น/ทดลอง (แถบนี้ wrap เป็น 2 แถวที่ 375 px) · SceneControls อยู่ในฉากมุมขวาล่าง ห่างขอบ 8 px · Missing3DBar อยู่เหนือฉากใน layout (ฉากหดลงเท่าความสูงแถบ) และตัดข้อความยาวด้วย `…` ที่ 2 บรรทัด [แก้ตอน /dev ก้อน 4: แบบทับขอบบนบังหัวหุ่น]

**ลำดับการอ่าน:** (1) หุ่น 3D บนเวที เป็นพื้นที่ใหญ่สุดและจุดแรกที่ตาไปหา เหมือน Phase 1 (2) แถบ "ยังไม่มี 3D" (ถ้ามี) สีเตือนอ่อน เพื่อให้รู้ว่าทำไมเห็น 2D (3) แท็บและกริดชิ้นงาน (4) ปุ่มควบคุมฉาก ตั้งใจให้เด่นน้อย (พื้นโปร่ง ขนาดเล็ก) เพราะลากหมุนได้อยู่แล้ว · ไม่มีตัวเลขพาดหัว · ช่องว่างรอบเวที ≥ 32 px เหมือนเดิม

**การโต้ตอบในฉาก**
- ลากซ้าย-ขวา = หมุนรอบตัว · ลากขึ้น-ลง = ก้ม/เงยในช่วง 10°–100° (US-45 AC1) · ล้อเมาส์/pinch = ซูม (ทั้งตัว ↔ ครึ่งตัวบน) · ไม่มีการเลื่อนกล้องออกจากหุ่น (pan ปิด)
- ปุ่มหมุนทีละ 45° ใช้เวลา 200 ms (ease-out) · `prefers-reduced-motion` → กระโดดทันทีไม่มี animation และไม่มี auto-rotate (US-45 AC4)
- canvas container ตั้ง `touch-action: none` (ลากในฉากไม่เลื่อนหน้า, US-45 AC3) ส่วนนอกฉากเลื่อนได้ปกติ
- canvas มี `role="img"` และ `aria-label` จาก `sceneLabel()` เช่น "หุ่น 3D ใส่ เสื้อยืดคอกลมสีขาว, ยีนส์สีกรมท่า, ผ้าใบสีขาว" อัปเดตเมื่อชุดเปลี่ยน
- สลับ 2D ↔ 3D ใช้ fade 150 ms ระหว่างสองตัวแสดงผล (ไม่มี layout shift เพราะกรอบเวทีเท่ากัน)
- สลับเป็น 2D เพราะช้า (US-39 AC3) → toast info "เครื่องนี้แสดง 3D ช้า เปลี่ยนเป็น 2D ให้แล้ว"
- การ์ดชิ้นงาน/ทรงในโหมดทดลองที่ไม่มี 3D มีป้าย "2D" (US-40 AC4) เฉพาะตอนอยู่โหมด 3D

**States:** โหลดครั้งแรก → วงรีเวที + `Loading` + เปอร์เซ็นต์ (ไม่แสดงหุ่น 2D ก่อน เพื่อไม่ให้กระพริบสลับ) · ชุดว่าง → หุ่นฐาน · ชุดมีทรงไม่มี 3D → หุ่น 2D + Missing3DBar · โหลดชิ้นล้ม → toast "โหลดโมเดล <ชื่อทรง> ไม่สำเร็จ" + slot นั้นเข้า Missing3DBar · body/manifest ล้ม หรือ WebGL context หาย → 2D + toast · ไม่มี WebGL2 → เริ่ม 2D, ส่วน 3D disabled

### 4.2 outfit-3d-dialog — Dialog "ดู 3D" (key page #2)

**Recipe:** หน้ารายการของ kit (หน้าลุคเดิม) + `Dialog`
- ปุ่ม "ดู 3D" (`Box`, ปุ่ม secondary เล็ก) อยู่ข้างปุ่ม "แต่งต่อ" บน `OutfitCard` · การ์ดยังใช้หุ่น 2D ย่อ (US-50 AC1)
- Dialog: ≥ 640 px กว้าง 640 px สูง 80vh · < 640 px เต็มจอ (ถ้า `Dialog` ของ kit ไม่มีขนาดเต็มจอ ใช้ `Drawer` จากล่างสูง 90vh แทน — ตัดสินตอน /dev ตามที่ kit มี)
- เนื้อหา: หัว Dialog = ชื่อลุค + Chip แท็ก · ฉาก 3D เต็มพื้นที่ + SceneControls · ถ้าลุคไม่ครบ → `InfoNote` warn "เสื้อเชิ้ตขาว ถูกลบไปแล้ว" เหนือฉาก (slot นั้นเป็นหุ่นฐาน, US-50 AC3) · ถ้ามีทรงไม่มี 3D → Missing3DBar แบบเดียวกับหน้าแต่งตัว · ท้าย: "แต่งต่อ" (primary) + "ปิด"
- ไม่มีสวิตช์ 2D/3D ใน Dialog (เปิดมาเพื่อดู 3D) แต่ fallback ยังเป็น 2D เมื่อจำเป็น
- **ลำดับการอ่าน:** หุ่น 3D → ชื่อลุค → แถบเตือน (ถ้ามี) → ปุ่มแต่งต่อ
- **States:** loading เหมือน 4.1 · ปิด Dialog → unmount canvas และคืน context (US-50 AC4) · error เหมือน 4.1

## Component plan

| screen-id | kit components | page recipe | notes |
|---|---|---|---|
| dress-up-3d | AppShell, SegmentedControl, Tooltip, Button, StatusBadge, InfoNote, Loading, Toaster, Tabs, Card, Chip, Popover, Drawer, Dialog, EmptyState, Skeleton, AvatarStage (Phase 1 new), AvatarView (new), AvatarStage3D (new), SceneControls (new), Missing3DBar (new) | 2. โครงหลังบ้าน (AppShell + ⌘K) | ของใหม่เพราะ kit ไม่มีตัวแสดงผล 3D · SceneControls/Missing3DBar ประกอบจาก Button/InfoNote ของ kit ไม่ได้เขียน widget ใหม่ |
| outfit-3d-dialog | AppShell, Dialog, Drawer, Button, Chip, InfoNote, Loading, Toaster, AvatarView (new), AvatarStage3D (new), SceneControls (new), Missing3DBar (new) | 3. หน้ารายการ (ค้นหา + กรอง + ตาราง) | Dialog/Drawer เลือกตามขนาดจอ |

## 5. Charts

N/A — Phase 2 ไม่มี dashboard หรือข้อมูลสรุปใหม่ (PRD §7c)

## 6. Interaction & a11y

- ทุกปุ่มควบคุมฉากและสวิตช์ใช้คีย์บอร์ดได้ (Tab → Enter/Space) มี `aria-label` ภาษาไทย/อังกฤษจาก dict ("หมุนซ้าย", "หมุนขวา", "มุมหน้า", "แสดงแบบ 2D", "แสดงแบบ 3D")
- เมื่อ focus อยู่ที่ canvas (tabIndex 0): ลูกศรซ้าย/ขวา = หมุน 45°, `Home` = มุมหน้า, `+`/`-` = ซูม · มี HelpTip เล็กบอกปุ่มลัดเมื่อ focus
- ขนาดปุ่ม ≥ 44×44 px ทุกขนาดจอ (US-51 AC2)
- โหมด 2D ใช้ได้ครบเสมอ (ทางเลือกสำหรับคนที่ใช้ 3D ไม่สะดวก)
- `prefers-reduced-motion` → ไม่มี animation หมุน/fade และไม่มี auto-rotate
- toast ใช้ `aria-live` ของ kit
- สีไม่ใช่สิ่งเดียวที่สื่อความหมาย: ป้าย "2D" เป็นข้อความ, แถบ fallback มีไอคอน + ข้อความ

## 7. Demo data needs

- seed demo ของ Phase 1 + ชิ้นที่ครอบทุกทรงในก้อน 4: เสื้อยืดคอกลมขาว, คอวีดำ (ทดสอบเสื้อดำในโหมดมืด), คอยูลายทางขาว/กรมท่า, แขนยาวลายตาราง (มีสีรอง), กล้ามสีเทาไม่มีสีรองแต่ลายทาง (ทดสอบ A4) · ยีนส์ straight เดนิม, ชิโน่ slim ลินิน, ยีนส์ skinny, ชิโน่ tapered · ผ้าใบ low-top ผ้าใบ, คอร์ตหนัง, ดาร์บี้หนังกลับ
- ลุค 3 แบบ: (1) ทั้งชุดมี 3D (2) มีตัวนอก (ไม่มี 3D ในก้อน 4 → ทดสอบ fallback) (3) ลุคไม่ครบ (ชิ้นถูก soft delete)
- โปรไฟล์ 3 ค่าที่ใช้ screenshot: 175/70 · 160/95 (BMI 37 ดันต่อ) · 190/160 (BMI 44 นอกช่วงแอป → แก้ DB ตรงเพื่อทดสอบ clamp/ข้อความ BMI)

## 8. Look & feel map

| intake item | asked for | how met |
|---|---|---|
| ฟีลหน้าสร้างตัวละครในเกม | หุ่นเป็นจุดเด่น เลือกชิ้นแล้วเปลี่ยนทันที | หุ่น 3D หมุนได้บนเวทีวงรีเดิม · สลับชิ้น ≤ 100 ms เมื่อ cache แล้ว |
| โฮมมี่ earthtone (Terracotta Home) | สีอบอุ่น ไม่ฉูดฉาด | token เดิมทั้งหมด · แสงนุ่มแบบสตูดิโอ · ไม่มี bloom/outline |
| สี CI #9A4F2E / #6B7A4F / #D9A441 | ใช้ค่าเดิม | สวิตช์ที่เลือกใช้ `brand-600` · ไม่มีสีใหม่ |
| หุ่น 3D หมุนดูได้ (Phase 2 intake) | หมุน ซูม ดูรอบตัว | ลาก/pinch + ปุ่ม 45° + คีย์บอร์ด |
| สวิตช์ 2D/3D (ตัดสินใจแล้ว) | เลือกได้และจำค่า | SegmentedControl ระดับเดียวกับ ทั้งชุด/ทีละชิ้น |
| มือถือ 390 px | ใช้ได้ลื่น | ฉาก 55vh, ปุ่ม 44 px, touch-action none ในฉาก, dpr ≤ 2 |
