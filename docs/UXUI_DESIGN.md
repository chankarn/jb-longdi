Direction: Terracotta Home — ตู้เสื้อผ้าอบอุ่นแบบโฮมมี่ ที่ใช้เวทีหุ่นแบบหน้าสร้างตัวละครในเกมเป็นจุดเด่น (signature: "เวทีหุ่น" แผ่นวงรีโทนครีมดินเผาใต้หุ่น พร้อมแถบสลับชิ้นแบบเกม)

Inputs: `docs/PRD.md` · `docs/SA_BLUEPRINT.md` · `docs/IDEA.md` (Look & feel + สี CI) · UI kit jb-components (`docs/pipeline/kit.json`)
โหมด UI kit: คอมโพเนนต์ ไอคอน (lucide-react) ฟอนต์ (Anuphan/Kanit จาก `public/fonts`) ปุ่มสลับธีม กราฟ และสเกลเฉดทั้งหมด มาจาก kit เอกสารนี้กำหนดแค่ token จากสี CI, Component plan และรายละเอียดของแต่ละหน้า

## 1. Design tokens

สี CI ตาม intake ใช้ค่า hex เดิม ไม่ได้ปรับเฉด: สีหลัก #9A4F2E · สีรอง #6B7A4F · สีตกแต่ง #D9A441 สี CI เข้า `src/lib/brand.ts` (`BRAND_COLORS`) แล้ว `ciTheme({ harmonize: true })` ของ kit จะสร้างสเกลให้ ค่าในตารางนี้ได้จากการรันฟังก์ชันนั้นจริงกับสีสามตัวนี้ ไม่ได้เดา neutral และสีสถานะที่ไม่ได้มาจากแบรนด์เอามาจาก `src/app/globals.css` ของ kit

| token | light | dark | ใช้ที่ |
|---|---|---|---|
| `brand-50` | #FEF5F1 | #321F17 | พื้นการ์ดที่เลือกอยู่, เวทีหุ่น (light) |
| `brand-100` | #F9E7E0 | #40271C | hover ของการ์ด |
| `brand-200` | #F0CEC1 | #553325 | เส้นขอบของการ์ดที่เลือก |
| `brand-500` | #B16442 | #B16442 | focus ring |
| `brand-600` | #9A4F2E | #9A4F2E | ปุ่มหลัก, แท็บ/Segment ที่เลือก |
| `brand-700` | #7A320E | #7A320E | ปุ่มหลักตอนกด |
| `brand-link` | #9A4F2E | #EC9A77 | ลิงก์, ไอคอนที่ active |
| `accent-500` (สีรอง ที่ harmonize แล้ว จาก #6B7A4F) | #667842 | #667842 | Chip แท็ก, ป้าย "ทดลอง" |
| `accent2-500` (สีตกแต่ง ที่ harmonize แล้ว จาก #D9A441) | #C39234 | #C39234 | ตกแต่งเท่านั้น: วงกลมหลังไอคอนสุ่มชุด, ประกายตอนบันทึกลุค (ไม่ใช้เป็นสีตัวหนังสือ) |
| `paper` | #F9F3F1 | #19120F | พื้นหลังหน้า |
| `surface` | #FFFFFF | #261D19 | การ์ด, แผง, ช่องกรอก |
| `ink` | #251F47 | #F2F1F7 | ตัวหนังสือหลัก |
| `ink-soft` | #4B4666 | #C9C6D6 | ตัวหนังสือรอง, **เส้นขอบเสื้อผ้าบนหุ่น** (`--c-line`) |
| `ink-mute` | #6B6B7B | #A09DB3 | คำอธิบาย, placeholder |
| `ok-50` / `ok-700` | #E3F6F2 / #006654 | #0F332E / #3DD6B8 | "ชุดนี้ดูเข้ากันดี" |
| `warn-50` / `warn-700` | #FFF5E0 / #8A5600 | #3A2B0F / #F5B84A | คำเตือนเช็กความเข้ากัน, ป้าย "ไม่ครบ" |
| `danger-600` | #C62828 | #FF8A8A | error ใต้ช่องกรอก, ปุ่มลบถาวร |
| เวทีหุ่น (stage) | `brand-50` #FEF5F1 | `ink/[0.10]` ทับ surface ≈ #3A322F | พื้นหลังหุ่น |

- **สีเสื้อผ้า** (ข้อมูลจาก DB) ไม่ใช่ token ใส่ผ่าน `style={{ '--c-primary': hex, '--c-secondary': hex }}` เท่านั้น (ข้อยกเว้นตามกฎ kit)
- **การแยกเสื้อผ้าออกจากเวที:** เสื้อขาวบนเวทีครีม (1.02:1) และเสื้อดำหรือกรมท่าบนเวทีโหมดมืด (1.36:1 / 1.14:1) แยกด้วยสีพื้นไม่ออก จึงมีเส้นขอบ `--c-line` = `ink-soft` รอบทุกชิ้น (contrast ≥ 7:1 ดูหัวข้อ Contrast pairs) ตาม PRD US-30 AC2
- **ฟอนต์:** Anuphan (เนื้อหา) และ Kanit (หัวข้อ, ชื่อหน้า, ปุ่มสุ่มชุด) จาก kit รองรับภาษาไทยทั้งคู่ โหลดเป็นไฟล์ในเครื่อง (`public/fonts`) จึงใช้ได้แม้ไม่มีอินเทอร์เน็ต
- **ระยะห่าง:** ใช้สเกลของ Tailwind 3.4 (4 px base) · การ์ดชิ้นงาน `p-2` · แผง `p-4` · ระยะระหว่าง section `gap-6` (desktop) / `gap-4` (mobile) · มุมโค้งตาม kit (`rounded-xl` การ์ด, `rounded-2xl` แผง) เวทีหุ่นเป็นวงรี `rounded-[50%]`
- **ความหนาแน่น:** ปานกลาง การ์ดในกริดตู้มีขนาดอย่างน้อย 148 px บนมือถือ (2 คอลัมน์ที่ 375 px รวมขอบ 16 px)
- **Theme:** สว่าง / มืด / ตามระบบ ปุ่มสลับธีมของ kit อยู่ที่มุมขวาบนของ AppShell (US-30) และไม่มี class `dark:` ในโค้ด

## Contrast pairs

- body: #251F47 on #F9F3F1 (light) = 14.00:1
- body-card: #251F47 on #FFFFFF (light) = 15.38:1
- soft-text: #4B4666 on #FFFFFF (light) = 8.87:1
- muted: #6B6B7B on #F9F3F1 (light) = 4.76:1
- muted-card: #6B6B7B on #FFFFFF (light) = 5.23:1
- primary-button: #FFFFFF on #9A4F2E (light) = 5.95:1
- link: #9A4F2E on #F9F3F1 (light) = 5.41:1
- link-card: #9A4F2E on #FFFFFF (light) = 5.95:1
- selected-card-text: #251F47 on #FEF5F1 (light) = 14.31:1
- tag-chip: #FFFFFF on #667842 (light) = 4.85:1
- match-warn: #8A5600 on #FFF5E0 (light) = 5.68:1
- match-ok: #006654 on #E3F6F2 (light) = 6.18:1
- field-error: #C62828 on #FFFFFF (light) = 5.62:1
- active-icon: #9A4F2E on #FEF5F1 (light) = 5.53:1 ui
- garment-outline: #4B4666 on #FEF5F1 (light) = 8.26:1 ui
- body: #F2F1F7 on #19120F (dark) = 16.48:1
- body-card: #F2F1F7 on #261D19 (dark) = 14.70:1
- soft-text: #C9C6D6 on #261D19 (dark) = 9.85:1
- muted: #A09DB3 on #19120F (dark) = 7.02:1
- muted-card: #A09DB3 on #261D19 (dark) = 6.26:1
- primary-button: #FFFFFF on #9A4F2E (dark) = 5.95:1
- link: #EC9A77 on #19120F (dark) = 8.33:1
- link-card: #EC9A77 on #261D19 (dark) = 7.43:1
- selected-card-text: #F2F1F7 on #321F17 (dark) = 13.91:1
- tag-chip: #FFFFFF on #667842 (dark) = 4.85:1
- match-warn: #F5B84A on #3A2B0F (dark) = 7.73:1
- match-ok: #3DD6B8 on #0F332E (dark) = 7.51:1
- field-error: #FF8A8A on #261D19 (dark) = 7.27:1
- decor-icon: #C39234 on #261D19 (dark) = 5.88:1 ui
- garment-outline: #C9C6D6 on #3A322F (dark) = 7.47:1 ui

`accent2-500` #C39234 บน #FFFFFF ได้แค่ 2.81:1 ในธีมสว่าง ต่ำกว่า 3:1 จึงใช้เป็นตัวตกแต่งเท่านั้น (พื้นวงกลมหลังไอคอนที่ตัวไอคอนเป็นสี `ink`) ไม่ใช้เป็นตัวหนังสือหรือเป็นสิ่งเดียวที่สื่อความหมาย

## 2. Icons

ใช้ชุดเดียวคือ lucide-react (มากับ kit) ห้ามใช้ emoji แทนไอคอนหรือแทนสถานะ

| ที่ใช้ | ไอคอน |
|---|---|
| เมนู: แต่งตัว `/` | `PersonStanding` |
| เมนู: ตู้เสื้อผ้า `/wardrobe` | `Shirt` |
| เมนู: ลุค `/outfits` | `Layers` |
| เมนู: สถิติ `/stats` | `ChartPie` |
| เมนู: ตั้งค่า `/settings` | `Settings` |
| เพิ่มชิ้นงาน | `Plus` |
| สุ่มชุด | `Dices` |
| บันทึกลุค | `Save` |
| โหมดทดลอง | `FlaskConical` |
| ทั้งชุด / ทีละชิ้น | `Users` / `User` |
| ค้นหา / ตัวกรอง | `Search` / `ListFilter` |
| ดูรูปใหญ่ | `Maximize2` |
| แก้ไข / ลบ / ลบถาวร / กู้คืน | `Pencil` / `Trash2` / `Trash` / `Undo2` |
| เช็กความเข้ากัน: ดี / เตือน / ข้อมูล | `CircleCheck` / `TriangleAlert` / `Info` |
| ลุคไม่ครบ | `TriangleAlert` + ข้อความ "ไม่ครบ" |
| สีใหม่ | `Pipette` |
| ย่อหรือขยายแผง | `ChevronDown` / `ChevronUp` |
| ถอดชิ้นออก | `X` |
| แต่งต่อ (ลุค) | `Wand2` |

## 3. Components (นอกเหนือจาก kit) และ state

คอมโพเนนต์ UI ทั่วไปทั้งหมดมาจาก kit มีของใหม่แค่ที่ kit ไม่มี (ดู Component plan) ทุกชิ้นมี state ครบดังนี้:

| คอมโพเนนต์ | default | hover / focus | selected / active | disabled | loading | empty | error |
|---|---|---|---|---|---|---|---|
| `ItemCard` (การ์ดชิ้นงาน ประกอบจาก `Card`) | รูปย่อหรือ `Swatch` + ชื่อ + ชื่อทรง | `brand-100` + ring `brand-500` | พื้น `brand-50` + ขอบ `brand-200` + เครื่องหมาย `Check` บนมุม | — | `Skeleton` ขนาดเท่ากัน | — | รูปหาย → แสดง `Swatch` |
| `Swatch` (new) | สีหลัก 2/3 + สีรอง 1/3 (ถ้ามี) + texture วัสดุ + ลาย | — | ring `brand-600` (ใน picker) | — | — | — | hex เสีย → ลายทแยงเทา |
| `SwatchPicker` (new) | กริด swatch สี seed และสีที่เพิ่มเอง แต่ละอันมี `aria-label` เป็นชื่อสี | ring | ring 2 px `brand-600` + `Check` | สีที่เลือกเป็นสีหลักแล้วจะเลือกเป็นสีรองไม่ได้ | — | — | — |
| `ColorCreateDialog` (new, ใช้ `Dialog`) | `<input type="color">` + ช่องชื่อไทย/อังกฤษ + `Switch` "สีกลาง" | — | — | ปุ่มบันทึก disabled ถ้ายังไม่มีชื่อไทย | `LoadingButton` | — | "มีสีนี้แล้ว: <ชื่อ>" + ปุ่ม "ใช้สีนี้" |
| `AvatarStage` (new) | เวทีวงรี + หุ่นฐาน + ชิ้นที่ใส่ | — | ชิ้นที่เพิ่งใส่จะ fade ขึ้นภายใน 150 ms (framer-motion, `prefers-reduced-motion` → ไม่มี animation) | — | ก่อน hydrate (ยังไม่อ่าน localStorage) → แสดงหุ่นฐานพร้อม `Loader` เล็กๆ | หุ่นฐานใส่บ็อกเซอร์เทา (US-13 AC3) | — |
| `MatchPanel` (new, ประกอบจาก `Card` + `StatusBadge`) | แสดง 4 หัวข้อ | — | — | — | — | ชุดว่าง → "เลือกชิ้นงานเพื่อดูคำแนะนำ" | — |
| `OutfitCard` (ประกอบจาก `Card`) | หุ่นย่อ + ชื่อ + Chip แท็ก + เวลาแก้ไขล่าสุด | ยกตัวขึ้นเล็กน้อย | — | — | `Skeleton` | — | ป้าย "ไม่ครบ" (`StatusBadge` แบบ warn) |

ปุ่ม การกรอกข้อมูล Dialog Drawer toast และ confirmDialog ใช้ state ของ kit ตามที่มีอยู่แล้ว

## 4. Screens

| screen-id | title | stories | priority |
|---|---|---|---|
| dress-up | หน้าแต่งตัว `/` | US-12, US-13, US-14, US-15, US-16, US-17, US-18, US-19, US-21, US-22, US-23, US-24, US-25, US-26, US-28, US-34 | 1 |
| wardrobe | ตู้เสื้อผ้า `/wardrobe` | US-07, US-08, US-09, US-11 | 2 |
| item-form | เพิ่มหรือแก้ไขชิ้นงาน `/wardrobe/new`, `/wardrobe/[id]` | US-04, US-05, US-06, US-10, US-11, US-34 | 2 |
| outfits | ลุค `/outfits` | US-20, US-21 | 3 |
| stats | สถิติตู้ `/stats` | US-29 | 4 |
| settings | ตั้งค่า (โปรไฟล์) `/settings` | US-03, US-15 | 4 |
| settings-styles | ตั้งค่า → ทรง `/settings/styles` | US-27 | 5 |
| settings-deleted | ตั้งค่า → ชิ้นที่ลบ `/settings/deleted` | US-11, US-21 | 5 |
| db-error | เชื่อมต่อฐานข้อมูลไม่ได้ (`error.tsx`) | US-01 | 5 |
| app-shell | โครงแอปที่ใช้ทุกหน้า (เมนู, ปุ่มสลับธีม, responsive, LAN) | US-30, US-31, US-32 | 1 |

ทุกหน้าอยู่ใน AppShell และรองรับ US-30 (ธีม), US-31 (375 px, จุดกด ≥ 44 px, ฟอร์มเลือกได้ทั้งกล้องและคลังภาพ [amend A1]) และ US-32 (URL ของรูปเป็นแบบ relative)
Not on a screen: US-02 (seed เป็นสคริปต์ ผลลัพธ์ไปเห็นที่ item-form และ settings-styles), US-33 (backup เป็นสคริปต์ command line)

### 4.1 dress-up — หน้าแต่งตัว (key page #1)

**เลย์เอาต์ ≥ 1024 px** (สามคอลัมน์ ภายใน AppShell):
```
┌ AppShell header: "แต่งตัว" ········ [ทั้งชุด|ทีละชิ้น] [โหมดทดลอง ○] [ธีม] ┐
│ ┌ MatchPanel (w-72) ┐ ┌──── AvatarStage (flex-1) ────┐ ┌ PickerPanel (w-[380px]) ┐ │
│ │ ● สีเด่น 2 สี      │ │           (หุ่น)              │ │ Tabs: เสื้อ ตัวนอก กางเกง รองเท้า │
│ │ ● สีข้างเคียง       │ │                               │ │ [ค้นหา] [สี ▾] [แท็ก ▾]   │
│ │ ▲ ทางการต่างกันมาก  │ │       ◯ เวทีวงรี               │ │ กริดการ์ด 3 คอลัมน์        │
│ └──────────────────┘ │  [ 🎲 สุ่มชุด ]  [ 💾 บันทึกลุค ] │ │                         │
│                        └───────────────────────────────┘ └─────────────────────────┘ │
```
(ในแผนผังนี้ 🎲/💾 ใช้แทนตำแหน่งไอคอน `Dices`/`Save` ของจริงเท่านั้น)

**เลย์เอาต์ < 1024 px:** หุ่นอยู่บน สูง 55vh ไม่เกิน 480 px · แถบปุ่ม (สุ่ม, บันทึก, ทั้งชุด/ทีละชิ้น, ทดลอง) อยู่ใต้หุ่น · `MatchPanel` ย่อเป็นแถบสรุปบรรทัดเดียว ("ดูเข้ากันดี" หรือ "มีคำแนะนำ 2 ข้อ") กดแล้วขยายเป็น `Drawer` · PickerPanel อยู่ล่างสุด มี Tabs ติดอยู่ด้านบน (sticky) และกริดการ์ด 3 คอลัมน์ที่ 375 px (การ์ด ≥ 104 px)

**ลำดับการอ่าน:** (1) หุ่นบนเวที ซึ่งเป็นพื้นที่ใหญ่ที่สุดของหน้า (กว้างราว 45% ของ desktop) และเป็นจุดแรกที่ตาไปหา (2) แท็บหมวดและกริดชิ้นงานทางขวา (3) ปุ่ม "สุ่มชุด" กับ "บันทึกลุค" ใต้เวที (4) MatchPanel ซึ่งตั้งใจให้เด่นน้อยที่สุดเพราะเป็นคำแนะนำเบาๆ · หน้านี้ไม่มีตัวเลขพาดหัว · ช่องว่างรอบเวทีอย่างน้อย 32 px ไม่มีของอื่นวางทับ

**รายละเอียด**
- `AvatarStage`: SVG เดียว viewBox `0 0 400 900` ขยายจนเต็มความสูงของพื้นที่ วางบนวงรี `brand-50` (light) / `ink/[0.10]` (dark) · เส้นขอบเสื้อผ้าเป็น `--c-line` · ชิ้นทดลองมี Chip "ทดลอง" (`accent-500`) ลอยอยู่ข้างส่วนนั้นของหุ่น
- ทั้งชุด / ทีละชิ้น: `SegmentedControl` · ในโหมดทีละชิ้น slot อื่นจะเป็นหุ่นฐาน และหัวเวทีมีข้อความ "กำลังดู: เสื้อ"
- PickerPanel: `Tabs` 4 แท็บ · แต่ละแท็บมีจำนวนชิ้นเป็น badge · การ์ดที่ใส่อยู่แสดงสถานะ selected · ด้านบนกริดมีการ์ด "ไม่ใส่" (ไอคอน `X`) ไว้ถอดชิ้นในหมวดนั้น · ในโหมดทดลอง กริดจะเปลี่ยนเป็นรายการทรงจากแคตตาล็อก จัดกลุ่มตาม `group_th` กดทรงแล้วเปิด `Popover` (mobile: `Drawer`) ให้เลือกทรงขา, `SwatchPicker` สีหลัก/สีรอง, ลาย, วัสดุ, ปุ่ม "ใส่" และ "เพิ่มลงตู้" (US-18 AC4)
- สุ่มชุด: `Button` แบบ secondary ที่ไอคอน `Dices` อยู่ในวงกลม `accent2-500` · ถ้ามีหมวดที่ว่าง ขึ้น toast "ยังไม่มี<หมวด>ในตู้"
- บันทึกลุค: `Button` แบบ primary → `Dialog` (ชื่อ, `TagInput`, โน้ต) · ถ้ากำลังแก้ลุคเดิม จะมีสองปุ่มคือ "บันทึก" และ "บันทึกเป็นลุคใหม่" · ชุดว่างทุก slot ปุ่มจะ disabled และ Tooltip บอกว่า "ใส่อย่างน้อย 1 ชิ้นก่อน"
- MatchPanel: 4 แถว แต่ละแถวเป็น `StatusBadge` (ok/warn/info) + ข้อความไทยสั้นๆ ตาม PRD · ถ้าไม่มีคำเตือนเลย ขึ้นกล่อง `ok` "ชุดนี้ดูเข้ากันดี" · ย่อได้ และจำสถานะไว้
- ลุคไม่ครบ (US-21 AC2): ถ้าเปิดลุคที่มีชิ้นหาย จะมี `InfoNote` แบบ warn เหนือเวที "เสื้อเชิ้ตขาว ถูกลบไปแล้ว" + ปุ่ม `Undo2` "กู้คืนชิ้นนี้" (แสดงเฉพาะเมื่อยังเป็น soft delete)

**States:** โหลดหน้า → `Skeleton` ของกริดการ์ด 9 ใบ และหุ่นฐาน · ตู้ว่าง → `EmptyState` ในแผง "ตู้ยังว่าง" + ปุ่ม "เพิ่มชิ้นแรก" (ไป item-form) และชวนให้ลอง "โหมดทดลอง" · แท็บที่ไม่มีของ → "ยังไม่มี<หมวด>ในตู้" · บันทึกล้ม → toast error และ Dialog ยังเปิดค้างพร้อมค่าเดิม

### 4.2 wardrobe — ตู้เสื้อผ้า (key page #2)

**Recipe:** kit "3. หน้ารายการ (ค้นหา + กรอง + ตาราง)" แต่ใช้กริดการ์ดแทนตาราง
- ส่วนหัว: `AdminPageHeader` "ตู้เสื้อผ้า" + จำนวน "48 ชิ้น" + `Button` primary `Plus` "เพิ่มชิ้นงาน"
- `Toolbar`: ช่องค้นหา (`Input` + `Search`) · `SegmentedControl` หมวด (ทั้งหมด/เสื้อ/ตัวนอก/กางเกง/รองเท้า) · `FilterSelect` ทรง · `FilterSelect` สี (ตัวเลือกมี swatch) · `FilterSelect` แท็ก · ปุ่ม "ล้างตัวกรอง" · ค่าทั้งหมดอยู่ใน URL (US-08 AC2) · ที่ 375 px: ช่องค้นหาเต็มแถว แล้วปุ่ม `ListFilter` "ตัวกรอง (2)" เปิด `Drawer`
- กริด: 2 คอลัมน์ที่ 375 · 3 ที่ 640 · 4 ที่ 1024 · 5 ที่ 1280 · 6 ที่ 1536 (US-07 AC3) · `ItemCard` อัตราส่วน 4:5 ด้านบนเป็นรูปหรือ Swatch ด้านล่างเป็นชื่อ (1 บรรทัด ตัดด้วย …) + ชื่อทรง (`ink-mute`) · มุมขวาบนมี `RowMenu` (แก้ไข, ลบ) · กดรูปแล้วเปิด `MediaLightbox` (`Maximize2` ขึ้นตอน hover; บนมือถือกดที่รูปได้เลย) · กดที่ข้อความไปหน้าแก้ไข
- **ลำดับการอ่าน:** ชื่อหน้าและจำนวนชิ้น → ตัวกรอง → กริด ตาจะไปที่รูปหรือ swatch ก่อน เพราะสีกับรูปคือสิ่งที่จำได้
- **States:** loading → `Skeleton` 10 การ์ด · ตู้ว่าง → `EmptyState` "ตู้ยังว่าง" + "เพิ่มชิ้นแรก" · กรองแล้วไม่เจอ → `EmptyState` "ไม่พบชิ้นที่ตรงเงื่อนไข" + "ล้างตัวกรอง" · ลบ → `confirmDialog` → toast "ลบแล้ว" พร้อมปุ่ม "เลิกทำ"

### 4.3 item-form — เพิ่มหรือแก้ไขชิ้นงาน

**Recipe:** kit "4. ฟอร์มเพิ่ม/แก้ไข" (ใช้ `demo/(app)/products/ProductForm.tsx` ของ kit เป็นตัวอย่าง)
- desktop: สองคอลัมน์ ซ้ายเป็นฟอร์ม ขวาเป็น **ตัวอย่างสด** (`AvatarStage` ขนาดเล็กที่ใส่เฉพาะชิ้นนี้ + `Swatch` ใหญ่) ซึ่งช่วยให้เห็นผลของสี ลาย และวัสดุทันที · mobile: ตัวอย่างย่อลงเป็นแถบสูง 160 px อยู่บนฟอร์ม
- ลำดับช่อง: หมวด (`SegmentedControl`) → ทรง (`Combobox` จัดกลุ่มตาม `group_th`, `Field as="div"`) → ทรงขา (`Select`; แสดงเฉพาะกางเกงขายาว) → สีหลัก (`SwatchPicker` + ปุ่ม `Pipette` "สีใหม่" → `ColorCreateDialog`) → สีรอง (`SwatchPicker` มีตัวเลือก "ไม่มี") → ลาย (`SegmentedControl` 5 ตัวที่มีลายย่อ) → วัสดุ (`Select` เฉพาะวัสดุที่ใช้กับหมวดนั้นได้ และมี texture ย่อหน้าชื่อ) → รูป (`admin/ImagePicker` ใน `Field as="div"`, `accept="image/*"` ไม่มี `capture` [amend A1]) → ชื่อ (`Input`, ตัวนับ 0/60) → แท็ก (`TagInput`, ไม่เกิน 10) → โน้ต (`Textarea`, 0/500)
- ปุ่มท้ายฟอร์ม (sticky บนมือถือ): "ยกเลิก" · `LoadingButton` "บันทึก" · หน้าแก้ไขเพิ่มปุ่ม `Trash2` "ลบ" (แบบ danger outline) ไว้ซ้ายสุด
- **States:** error ใต้ช่องด้วย `FieldMessage` ข้อความตาม PRD · กำลังอัปโหลดหรือแปลงรูป → แถบ `Progress` ในช่องรูป + ปุ่มบันทึกแสดง loading · HEIC แปลงไม่ได้ → error ใต้ช่องรูป และค่าอื่นในฟอร์มยังอยู่ · `/wardrobe/[id]` ที่หาไม่เจอ → `EmptyState` "ไม่พบชิ้นงานนี้" + ลิงก์กลับตู้

### 4.4 outfits — ลุค (key page #3)

**Recipe:** kit "3. หน้ารายการ" แบบกริดการ์ด + `Carousel` สำหรับแถว "แก้ไขล่าสุด"
- ส่วนหัว: "ลุคของฉัน" + จำนวน + `FilterSelect` แท็ก
- แถวบน (มีลุค ≥ 4): `Carousel` "แก้ไขล่าสุด" 6 ลุค · ด้านล่างเป็นกริด `OutfitCard` ทั้งหมด (2 คอลัมน์ที่ 375, 4 คอลัมน์ที่ 1280)
- `OutfitCard`: หุ่นย่อ (สูง 220 px วาดจากข้อมูลจริงด้วย renderer เดียวกัน) · ชื่อ · Chip แท็ก · "แก้ไข 3 วันที่แล้ว" · ปุ่ม `Wand2` "แต่งต่อ" (primary เล็ก) · `RowMenu` (แก้ชื่อหรือแท็ก, ลบ) · ถ้าไม่ครบมี `StatusBadge` warn "ไม่ครบ" มุมบน และบรรทัด "เสื้อเชิ้ตขาว ถูกลบไปแล้ว"
- **ลำดับการอ่าน:** หุ่นย่อ → ชื่อลุค → ป้ายไม่ครบ (ถ้ามี) → ปุ่มแต่งต่อ
- **States:** loading → `Skeleton` 6 การ์ด · ไม่มีลุค → `EmptyState` "ยังไม่มีลุค" + "ไปแต่งตัว" · แต่งต่อขณะที่ชุดปัจจุบันยังไม่ได้บันทึก → `confirmDialog` "ชุดที่แต่งอยู่ยังไม่ได้บันทึก แทนที่เลยไหม" · ลบ → `confirmDialog`

### 4.5 stats — สถิติตู้

**Recipe:** kit "5. แดชบอร์ด"
- แถว KPI: `StatCard` × 3 → "ชิ้นทั้งหมด", "ลุคทั้งหมด", "ชิ้นที่ยังไม่เคยอยู่ในลุค" (ตัวเลขใช้ฟอนต์ Kanit ขนาด `text-3xl`)
- `ChartCard` + `DonutChart` "สัดส่วนตามหมวด" และ `ChartCard` + `DonutChart` "สัดส่วนตามสีหลัก" (2 คอลัมน์ที่ ≥ 1024 px, คอลัมน์เดียวบนมือถือ)
- `ChartCard` + `RankList` "ใช้ในลุคบ่อยที่สุด" (5) และ `RankList` "ใช้น้อยที่สุด / ยังไม่เคยใช้" (5) แต่ละแถวมี `Swatch` เล็กหน้าชื่อ
- **States:** loading → `Skeleton` ของการ์ด · ตู้ว่าง → `EmptyState` "ยังไม่มีข้อมูลสถิติ" + "เพิ่มชิ้นแรก"

### 4.6 settings — ตั้งค่า (โปรไฟล์)

**Recipe:** kit "7. หน้าตั้งค่า" (เมนูย่อยด้านซ้าย: โปรไฟล์ / ทรง / ชิ้นที่ลบ บนมือถือเปลี่ยนเป็น `Tabs`)
- `SectionCard` "สัดส่วนหุ่น": `NumberInput` ส่วนสูง (ซม., 140–210) และ `NumberInput` น้ำหนัก (กก., 35–150) ใน `Field as="div"` · ด้านขวาเป็นหุ่นตัวอย่างที่อัปเดตตามค่าที่กรอก (ยังไม่บันทึก) · `LoadingButton` "บันทึก" → toast "บันทึกแล้ว"
- `SectionCard` "ธีม": ปุ่มสลับธีมของ kit (สำเนาของที่อยู่ใน header)
- **States:** ค่านอกช่วง → `FieldMessage` ตาม US-03 AC3 และปุ่มบันทึก disabled

### 4.7 settings-styles — ตั้งค่า → ทรง

- แบ่ง `Accordion` ตามหมวด แต่ละแถวมีชื่อทรง + กลุ่ม + `SegmentedControl` 1–5 (ขนาด sm) · ทรงที่แก้ค่าไปแล้วมี Chip "แก้แล้ว" และปุ่ม `Undo2` "คืนค่าเดิม" · บันทึกทันทีเมื่อเปลี่ยน (optimistic) แล้วขึ้น toast · `HelpTip` อธิบายว่า "1 = ลำลองมาก · 5 = ทางการมาก"
- **States:** บันทึกล้ม → ค่าเด้งกลับ + toast error

### 4.8 settings-deleted — ตั้งค่า → ชิ้นที่ลบ

- รายการ (`Table` ของ kit, รองรับมือถือแบบการ์ด) คอลัมน์: Swatch/รูปย่อ, ชื่อ, ลบเมื่อ (`formatDate`), "อยู่ใน N ลุค", ปุ่ม `Undo2` "กู้คืน", ปุ่ม `Trash` "ลบถาวร" (danger → `confirmDialog` "ลบถาวรแล้วกู้คืนไม่ได้ รูปจะถูกลบด้วย")
- **States:** ว่าง → `EmptyState` "ไม่มีชิ้นที่ลบ"

### 4.9 db-error — เชื่อมต่อฐานข้อมูลไม่ได้

- `EmptyState` เต็มหน้า (ไม่มี AppShell เพราะ layout ยังโหลดข้อมูลไม่ได้) ไอคอน `TriangleAlert` · หัวข้อ "เชื่อมต่อฐานข้อมูลไม่ได้" · คำอธิบาย "ลองรัน docker compose up -d แล้วกดลองใหม่" · `Button` "ลองใหม่" (เรียก `reset()`)

## Component plan

| screen-id | kit components | page recipe | notes |
|---|---|---|---|
| dress-up | AppShell, Tabs, SegmentedControl, Switch, Button, LoadingButton, Card, Chip, StatusBadge, Popover, Drawer, Dialog, TagInput, Input, Textarea, Field, Tooltip, EmptyState, Skeleton, InfoNote, confirmDialog, Toaster, AvatarStage (new), MatchPanel (new), SwatchPicker (new) | 2. โครงหลังบ้าน (AppShell + ⌘K) | ของใหม่เพราะ kit ไม่มีตัววาดหุ่นหรือตัวเลือกสีจากข้อมูล |
| wardrobe | AppShell, AdminPageHeader, Toolbar, FilterSelect, SegmentedControl, Input, Button, Card, RowMenu, MediaLightbox, Drawer, EmptyState, Skeleton, confirmDialog, Toaster | 3. หน้ารายการ (ค้นหา + กรอง + ตาราง) | ใช้กริดการ์ดชิ้นงาน (ประกอบจาก Card) แทน DataTable · Swatch (new) วาดสี ลาย วัสดุ |
| item-form | AppShell, Field, SegmentedControl, Combobox, Select, admin/ImagePicker, Input, TagInput, Textarea, Progress, Button, LoadingButton, Dialog, Switch, FieldMessage, EmptyState, confirmDialog | 4. ฟอร์มเพิ่ม/แก้ไข | SwatchPicker (new), ColorCreateDialog (new): native `input type=color` ใน Dialog ของ kit |
| outfits | AppShell, AdminPageHeader, FilterSelect, Carousel, Card, Chip, StatusBadge, Button, RowMenu, Dialog, TagInput, EmptyState, Skeleton, confirmDialog | 3. หน้ารายการ (ค้นหา + กรอง + ตาราง) | หุ่นย่อใช้ AvatarStage (new) ที่ `size="thumb"` |
| stats | AppShell, StatCard, charts/ChartCard, charts/DonutChart, charts/RankList, EmptyState, Skeleton | 5. แดชบอร์ด | ช่องสีของกราฟโดนัท "ตามสี" ใช้ hex ของสีจริงจาก DB ส่วนกราฟ "ตามหมวด" ใช้ palette กราฟของ kit (`chartThemeCss`) |
| settings | AppShell, SectionCard, Field, NumberInput, LoadingButton, Tabs, Toaster | 7. หน้าตั้งค่า | หุ่นตัวอย่างใช้ AvatarStage (new) |
| settings-styles | AppShell, Accordion, SegmentedControl, Chip, Button, HelpTip, Toaster | 7. หน้าตั้งค่า | — |
| settings-deleted | AppShell, Table, Button, confirmDialog, EmptyState | 7. หน้าตั้งค่า | — |
| db-error | EmptyState, Button | — (error boundary) | ไม่มี AppShell |
| app-shell | AppShell, ThemeProvider, CommandPalette, Kbd, Toaster | 2. โครงหลังบ้าน (AppShell + ⌘K) | ปุ่มสลับธีมของ AppShell · เมนู 5 รายการตามหัวข้อไอคอน · `allowedDevOrigins` และที่อยู่รูปแบบ relative สำหรับวง Wi-Fi |

## 5. Charts

| ชุดข้อมูล | ชนิด | series / สี | loading | empty |
|---|---|---|---|---|
| สัดส่วนชิ้นตามหมวด | `DonutChart` 4 ชิ้น | ลำดับ palette กราฟของ kit (มาจากสี CI) | `Skeleton` วงกลม | `EmptyState` ของหน้า |
| สัดส่วนตามสีหลัก | `DonutChart` (ไม่เกิน 8 ชิ้น ที่เหลือรวมเป็น "อื่นๆ" ใช้ `ink-mute`) | hex จริงของแต่ละสี + เส้นขอบชิ้น `surface` 2 px เพื่อแยกสีขาวหรือครีมออกจากพื้น | `Skeleton` | ซ่อน |
| ใช้บ่อย / ใช้น้อย | `RankList` 5 แถว | — | `SkeletonText` | "ยังไม่มีลุค" |

legend ของ Donut แสดงชื่อสีภาษาไทยพร้อมเปอร์เซ็นต์ จึงไม่ต้องดูสีอย่างเดียวก็อ่านได้

## 6. Interaction & a11y

- จุดกดทุกจุด ≥ 44×44 px (การ์ดชิ้นงานใหญ่กว่านี้อยู่แล้ว · swatch ใน picker 40 px + ระยะห่าง 4 px = พื้นที่กด 44 px)
- คีย์บอร์ด: Tabs ใช้ปุ่มลูกศร · กริดการ์ดเป็น `role="listbox"` ที่ Enter/Space = ใส่/ถอด · `mod+S` = บันทึกลุค · `R` = สุ่ม (ผ่าน `useShortcut` ของ kit; ไม่ทำงานตอนพิมพ์ในช่องกรอก)
- ป้าย a11y ของหุ่น: `<svg role="img" aria-label="หุ่นสวม: เสื้อยืดคอกลม สีขาว, กางเกงยีนส์ ทรงตรง สีกรมท่า, ...">` อัปเดตตามชุด
- ทุก swatch มี `aria-label` เป็นชื่อสีไทย (+ "ลายทาง" / "เดนิม") และ `title` ไว้ hover · คำเตือนใน MatchPanel ใช้ไอคอน + ข้อความ ไม่ได้ใช้สีอย่างเดียว
- motion: fade 150 ms ตอนเปลี่ยนชิ้น · ปิดเมื่อ `prefers-reduced-motion`
- ข้อความ: ภาษาไทยสุภาพและสั้น ทุก key อยู่ทั้งใน `dict.th.ts` และ `dict.en.ts`
- focus ring ใช้ `brand-500` 2 px + offset ตาม kit

## 7. Demo data needs

`npm run db:seed -- --demo` (สำหรับ screenshot และ checkpoint):
- 24 ชิ้น: เสื้อ 8 (มีลายทางขาว/กรม 1 ชิ้น, ลายสก็อตแดง/ดำวัสดุ fabric 1 ชิ้น, เชิ้ตเดนิม 1 ชิ้น), ตัวนอก 5 (เบลเซอร์กรมท่า, แจ็กเก็ตหนังดำ, ฮู้ดเทา, บอมเบอร์เขียวขี้ม้า, คาร์ดิแกนครีมวัสดุ knit), กางเกง 6 (ยีนส์ straight กรมท่าวัสดุ denim, ชิโน่ tapered กากี, สแล็คจีบหน้า wide เทา, คาร์โก้ baggy เขียวขี้ม้า, ชิโน่สั้นเบจ, จ็อกเกอร์ดำ), รองเท้า 5 (low-top canvas ขาว, รองเท้าวิ่งแดง mesh, โลฟเฟอร์น้ำตาล leather, เชลซีบูทดำ suede, แตะดำ) · 10 ชิ้นมีรูปตัวอย่าง (`src/test/assets/demo/*.jpg`)
- แท็ก: "ใส่ทำงาน", "หน้าร้อน", "เที่ยว", "ออกกำลัง"
- 3 ลุค: "ไปทำงานวันจันทร์" (ครบและเข้ากัน), "เสาร์ชิลๆ" (มีคำเตือน formality), "ลุคเก่า" (มีชิ้นที่ soft delete 1 ชิ้น → ไม่ครบ) + 1 ชิ้นทดลองในลุคที่ 2
- สีเพิ่มเอง 1 สี: "เขียวมิ้นต์" #A8D5BA (ไม่ใช่สีกลาง)

## 8. Look & feel map

| intake item | asked for | how met |
|---|---|---|
| ฟีล (IDEA หัวข้อ 1) | "ฟีลเหมือนหน้าสร้างตัวละครในเกม" | หุ่นเป็นพระเอกตรงกลางบนเวทีวงรี แผงเลือกเป็นแท็บแบบเกมอยู่ด้านข้าง ใส่ชิ้นแล้วเห็นผลทันทีพร้อม fade สั้นๆ มีปุ่มสุ่มชุด (dress-up §4.1) |
| สี CI (ส่วนเพิ่มตอน kickoff) | โฮมมี่ earthtone: หลัก #9A4F2E · รอง #6B7A4F · ตกแต่ง #D9A441 | ใช้ hex เดิมเข้า `BRAND_COLORS` · kit สร้างสเกลด้วย harmonize · พื้นหลังครีม `paper` #F9F3F1 · สีแบรนด์ใช้แค่ปุ่ม แท็บ และลิงก์ (หัวข้อ 1) |
| ให้สีเสื้อผ้าเด่น | UI เป็นฉากหลังเงียบๆ | พื้นหลังและการ์ดเป็น neutral · สีตกแต่งใช้แค่ตกแต่ง · หุ่นมีเส้นขอบ `ink-soft` แยกจากเวที |
| ข้อความ (IDEA หัวข้อ 7) | ภาษาไทยสุภาพและสั้น | ข้อความทุกจุดใน PRD/หน้านี้สั้น ไม่มีภาษาทางการเกิน |
| ห้ามใส่สีตรง / ห้าม `dark:` (IDEA หัวข้อ 7) | ใช้ token ของ kit | token ทั้งหมดในหัวข้อ 1 เป็นของ kit · สีเสื้อผ้าเข้าผ่าน `style` เท่านั้น |
| โหมดมืดและมือถือ (เกณฑ์ผ่าน) | ใช้ได้ถูกต้อง | ตาราง token ทั้งสองธีม + Contrast pairs ครบ · เลย์เอาต์ 375 px ทุกหน้า |
| คอมโพเนนต์ที่ intake ระบุ (IDEA หัวข้อ 7) | AppShell, Tabs/SegmentedControl, Combobox/Select, FileDrop/ImagePicker, TagInput, MediaLightbox, Carousel, ProductForm, EmptyState, confirmDialog/toast, DonutChart/RankList | ทุกตัวอยู่ใน Component plan (ใช้ `admin/ImagePicker` สำหรับรูป) |
