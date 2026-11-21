# Requirement — เว็บตู้เสื้อผ้าส่วนตัว (Wardrobe)

> ชื่อโปรเจกต์ยังไม่ได้เลือก (ตัวเลือก: ลองดิ, Drape, Fitly, Mirrorly) — ในเอกสารนี้เรียกว่า **Wardrobe**

## 1. ภาพรวม

เว็บส่วนตัวไว้เก็บว่ามีเสื้อผ้าอะไรอยู่ในตู้บ้าง แยกตามประเภท ทรง และสี แล้วเอามาจับคู่ลองแต่งตัวได้ว่าเข้ากันไหม ฟีลเหมือนหน้าสร้างตัวละครในเกม

- ผู้ใช้: เจ้าของคนเดียว
- รันในเครื่อง (local) ก่อน ยังไม่ deploy
- ดูทีละชิ้นได้ และดูทั้งชุดบนหุ่นได้

## 2. Phase

| Phase | ขอบเขต | สิ่งที่ได้ |
|---|---|---|
| **1. 2D** | หุ่น 2D แบบ paper doll (SVG ซ้อนเป็นชั้น) | CRUD ของในตู้ · กรองตามประเภท/ทรง/สี · หน้าแต่งตัว · บันทึกลุค · เช็กความเข้ากัน |
| **2. 3D** | หุ่น 3D ที่หมุนดูได้ | ปั้นหุ่นและเสื้อผ้าใน Blender · สลับ mesh ตามทรง · เปลี่ยนสีผ่าน material · ทยอยเพิ่มทรงตามที่มีจริงในตู้ |
| **3. Deploy** | ขึ้น cloud | Dockerfile · DB บน cloud · ย้ายรูปไป S3/R2 · ระบบ login |

**หลักสำคัญ:** data model ใน Phase 1 ต้องไม่ผูกกับตัวแสดงผล — `style` ของชิ้นงานชี้ไปที่ asset ผ่าน mapping (Phase 1 = SVG, Phase 2 = `.glb`) ข้อมูลและลุคที่บันทึกไว้ต้องใช้ต่อได้โดยไม่ต้อง migrate

## 3. ฟีเจอร์ (Phase 1)

### 3.1 ตู้เสื้อผ้า (Wardrobe)
- เพิ่ม / แก้ไข / ลบชิ้นงาน
- ข้อมูลของแต่ละชิ้น: ประเภท, ทรง, สี (เลือกจาก palette หรือกำหนดเองด้วย color picker), ชื่อเรียก (ไม่บังคับ), รูปจริง (ไม่บังคับ), แท็ก (เช่น "ใส่ทำงาน", "หน้าร้อน"), โน้ต
- มุมมองแบบกริดที่มีรูปหรือ swatch สี
- กรองตามประเภท / ทรง / สี / แท็ก และค้นหาจากชื่อ
- กดดูรูปจริงขนาดใหญ่ได้

### 3.2 หน้าแต่งตัว (Dress-up)
- หุ่น 2D อยู่ตรงกลาง แผงเลือกอยู่ด้านข้าง แบ่งแท็บเป็น เสื้อ / ตัวนอก / กางเกง / รองเท้า
- กดชิ้นงานแล้วหุ่นเปลี่ยนทันที
- ซ้อนตัวนอกทับเสื้อได้ (เช่น เสื้อยืดกับแจ็กเก็ต)
- ดูแยกทีละชิ้น หรือดูทั้งชุดรวมกันก็ได้
- สุ่มชุดจากของที่มีในตู้ได้
- โหมดทดลอง: ลองทรงหรือสีที่ยังไม่มีในตู้ (ไม่บันทึกลงตู้)

### 3.3 ลุค (Outfits)
- บันทึกชุดปัจจุบันเป็นลุค พร้อมตั้งชื่อและแท็ก
- ดูรายการลุคทั้งหมด เปิดกลับมาแต่งต่อ แก้ไข หรือลบได้
- ถ้าชิ้นงานในลุคถูกลบออกจากตู้ ต้องแจ้งเตือนว่าลุคนั้นไม่ครบ

### 3.4 เช็กความเข้ากัน (Match check)
แสดงเป็นคำแนะนำเบาๆ ไม่บังคับ:
- **สี:** นับว่ามีสีกลาง (ดำ ขาว เทา กรม เบจ ครีม กากี) กี่ชิ้น และสีเด่นกี่สี — แนะนำให้มีสีเด่นไม่เกิน 1–2 สี
- **ความกลมกลืนของสี** ตาม color wheel: โทนเดียวกัน (monochrome) / สีข้างเคียง (analogous) / สีตรงข้าม (complementary)
- **ทรง:** เตือนคู่ที่มักไม่เข้ากัน เช่น เสื้อ oversized กับกางเกงขากว้าง หรือเชิ้ตทางการกับรองเท้าวิ่ง
- **ระดับความทางการ:** ให้แต่ละทรงมีค่า formality (1–5) แล้วเตือนเมื่อชิ้นในชุดห่างกันมาก

### 3.5 สถิติตู้ (ไม่บังคับใน Phase 1)
- สัดส่วนประเภทและสีในตู้
- ชิ้นที่ถูกใช้ในลุคบ่อยที่สุดและน้อยที่สุด

## 4. แคตตาล็อกตั้งต้น (seed data)

### 4.1 เสื้อ (tops)
| กลุ่ม | ทรง |
|---|---|
| เสื้อยืด | คอกลม · คอวี · คอยู (scoop) · เฮนลีย์ · แขนกุด/กล้าม · oversized · แขนยาว |
| เชิ้ต | คอปกปกติ · button-down/Oxford · คอจีน (mandarin) · ฮาวาย/Cuban collar · ลายสก็อต (flannel) · เดนิม |
| โปโล | แขนสั้น · แขนยาว · โปโลถัก (knit) |
| คอสูง | คอเต่า (turtleneck) · คอเต่าครึ่ง (mock neck) |

### 4.2 ตัวนอก (outerwear)
สเวตเตอร์ · สเวตเชิ้ต · ฮู้ด · คาร์ดิแกน · แจ็กเก็ตยีนส์ · บอมเบอร์ · โค้ชแจ็กเก็ต · วาร์ซิตี้ · แจ็กเก็ตหนัง · เบลเซอร์ · โอเวอร์เชิ้ต

### 4.3 กางเกง (bottoms)
| กลุ่ม | ทรง |
|---|---|
| ตามทรงขา | skinny · slim · ทรงตรง (straight) · tapered · ขากว้าง (wide/relaxed) · bootcut · ขาม้า (flare) · baggy/balloon |
| ตามแบบ | ยีนส์ · คาร์โก้ · ชิโน่ · จ็อกเกอร์ · กางเกงวอร์ม · สแล็คจีบหน้า |
| ขาสั้น | ชิโน่สั้น · คาร์โก้สั้น · ขาสั้นกีฬา |

> ทรงขากับแบบเป็นคนละแกนกัน (เช่น ยีนส์ทรงขาม้า) ให้เก็บแยกเป็น `fit` กับ `style`

### 4.4 รองเท้า (shoes)
| กลุ่ม | ทรง |
|---|---|
| ผ้าใบเรียบ | low-top canvas (แนว Converse) · high-top canvas · slip-on (แนว Vans) |
| สปอร์ต | รองเท้าวิ่ง (แนว Nike running) · court sneaker (แนว Air Force 1) · chunky/dad shoes |
| ทางการ/กึ่งทางการ | โลฟเฟอร์ · ดาร์บี้ · อ็อกซ์ฟอร์ด · เชลซีบูท |
| ลำลอง | แตะ · รัดส้น |

### 4.5 สี
เก็บทั้งชื่อไทย ชื่ออังกฤษ hex และ flag `isNeutral`

| ชื่อไทย | อังกฤษ | กลาง |
|---|---|---|
| ดำ | Black | ✓ |
| ขาว | White | ✓ |
| เทา | Grey | ✓ |
| กรมท่า | Navy | ✓ |
| ครีม | Cream | ✓ |
| เบจ | Beige | ✓ |
| กากี | Khaki | ✓ |
| น้ำตาล | Brown | |
| น้ำเงิน | Blue | |
| ฟ้า | Light blue | |
| แดง | Red | |
| แดงเลือดนก | Burgundy | |
| เขียวขี้ม้า | Olive | |
| เขียว | Green | |
| เหลือง | Yellow | |
| ส้ม | Orange | |
| ชมพู | Pink | |
| ชมพูหม่น | Dusty pink | |
| ม่วง | Purple | |

ผู้ใช้เพิ่มสีเองได้

## 5. Data model (ร่าง)

```
categories   id, key (top|outer|bottom|shoes), name_th, name_en, layer_order
styles       id, category_id, key (เช่น tshirt_crew), name_th, name_en,
             group_th, formality (1–5), asset_2d (path SVG), asset_3d (path .glb, ว่างได้)
fits         id, key (skinny|straight|flare|…), name_th, name_en      -- ใช้กับกางเกง
colors       id, name_th, name_en, hex, is_neutral, is_custom
items        id, style_id, fit_id?, color_id, name?, photo_path?, note?, created_at, updated_at
tags         id, name
item_tags    item_id, tag_id
outfits      id, name, note?, created_at, updated_at
outfit_items outfit_id, item_id?, slot (top|outer|bottom|shoes),
             preview_style_id?, preview_color_id?    -- สำหรับชิ้นในโหมดทดลองที่ไม่ได้อยู่ในตู้
outfit_tags  outfit_id, tag_id
```

## 6. Tech stack

| ส่วน | ใช้ | หมายเหตุ |
|---|---|---|
| Framework | Next.js 15 (App Router) + React 19 + TypeScript | ตามเวอร์ชันของ jb-components |
| UI components | **jb-components** (`../jb-components`) | เริ่มด้วยวิธี A: ก๊อปทั้ง repo แล้วลบหน้า demo |
| Styling | Tailwind CSS **3.4** | ห้ามใช้ v4 (คลังยังไม่รองรับ) |
| Animation / Icons | framer-motion · lucide-react | มากับคลัง |
| หุ่น 2D | SVG เขียนเองใน `src/features/avatar/` | |
| State ฝั่ง client | Zustand | ชุดที่กำลังแต่ง |
| Backend | Server Actions + Route Handlers ของ Next | ไม่ใช้ Nest |
| ORM | Drizzle | |
| Database | PostgreSQL 17 ใน Docker | Docker ใช้แค่ตัวนี้ |
| เก็บรูป | โฟลเดอร์ `./uploads` | DB เก็บแค่ path |
| Package manager | npm | ตรงกับคลัง |
| Test | vitest | |
| Port | 3500 | คลังใช้ 3400 |

**Phase 2:** Blender + MPFB (หุ่นฐาน) · export `.glb` · React Three Fiber v9 + drei · โหลดฉากด้วย `dynamic(..., { ssr: false })` · ทรงที่ต่างกันเล็กน้อยใช้ shape keys

**Phase 3:** Dockerfile ของแอป · Postgres บน cloud · S3/R2 · login

### docker-compose.yml

```yaml
services:
  db:
    image: postgres:17
    environment:
      POSTGRES_USER: wardrobe
      POSTGRES_PASSWORD: wardrobe
      POSTGRES_DB: wardrobe
    ports: ["5432:5432"]
    volumes: [pgdata:/var/lib/postgresql/data]

volumes:
  pgdata:
```

## 7. กฎจาก jb-components ที่ต้องทำตาม

- อ่าน `AGENTS.md` และ `docs/guide/05-rules.md` ของคลังก่อนเขียนโค้ด
- ถ้าในคลังมีคอมโพเนนต์ที่ตรงกับงาน **ให้ใช้ของในคลัง ห้ามเขียนใหม่**
- **ห้ามใส่สีตรงๆ ใน UI** — ใช้ token (`bg-paper`, `bg-surface`, `text-ink`, `bg-brand-600`, `text-brand-link` …)
- **ห้ามใช้ `dark:`** — โหมดมืดทำงานด้วย `data-theme="dark"`
- **ข้อยกเว้น:** สีของเสื้อผ้าเป็นข้อมูลจาก DB ให้ใส่ผ่าน `style={{ fill: hex }}` / `style={{ backgroundColor: hex }}`
- opacity ใช้ได้แค่ตามสเกลของ Tailwind (+ `/8`) ค่าอื่นใช้ arbitrary value
- `Field` ที่มีหลาย element ข้างใน (Combobox, Select, TagInput, FileDrop, ImagePicker …) ต้องใส่ `as="div"`
- `page.tsx` เป็น server component ส่วน UI ที่มี state ใช้ `'use client'`
- ห้ามใช้ `Math.random()` / `Date.now()` ตอน render (ปุ่มสุ่มชุดให้สุ่มใน event handler) และอ่าน localStorage ใน `useEffect` เท่านั้น
- root layout ต้องมี `I18nProvider`, `ThemeProvider`, `FeedbackHost` และตั้งสีแบรนด์ที่ `src/lib/brand.ts`
- ข้อความบนจอเป็นภาษาไทยสุภาพและสั้น ถ้าเพิ่ม key ใน i18n ต้องเพิ่มทั้ง `dict.th.ts` และ `dict.en.ts`

### คอมโพเนนต์ที่ใช้

| ต้องการ | คอมโพเนนต์ |
|---|---|
| โครงหน้า เมนูข้าง | `AppShell` |
| แท็บประเภท | `Tabs` / `SegmentedControl` |
| เลือกทรง | `Combobox` / `Select` |
| อัปโหลดรูป | `FileDrop` / `admin/ImagePicker` |
| แท็ก | `TagInput` |
| ดูรูปใหญ่ | `MediaLightbox` |
| เลื่อนดูลุค | `Carousel` |
| ฟอร์มเพิ่ม/แก้ไข | ดูตัวอย่างจาก `demo/(app)/products/ProductForm.tsx` |
| ตู้ว่าง | `EmptyState` |
| ยืนยัน / แจ้งเตือน | `confirmDialog` / `toast` |
| สถิติ | `DonutChart` / `RankList` |

## 8. โครงโปรเจกต์ (ร่าง)

```
wardrobe/
├─ docker-compose.yml
├─ drizzle.config.ts
├─ uploads/                      # รูปจริง (gitignore)
├─ public/
│  ├─ fonts/                     # จากคลัง
│  └─ avatar/                    # SVG ของแต่ละทรง (Phase 2: models/*.glb)
└─ src/
   ├─ app/
   │  ├─ layout.tsx
   │  ├─ page.tsx                # หน้าแต่งตัว
   │  ├─ wardrobe/               # รายการ / เพิ่ม / แก้ไข
   │  └─ outfits/                # ลุคที่บันทึกไว้
   ├─ components/                # จาก jb-components
   ├─ lib/                       # จาก jb-components + brand.ts
   ├─ db/
   │  ├─ schema.ts
   │  ├─ index.ts
   │  └─ seed.ts                 # ทรงและสีตั้งต้น (หัวข้อ 4)
   ├─ server/actions/            # Server Actions
   └─ features/
      ├─ avatar/                 # หุ่น 2D + renderer mapping
      ├─ dress-up/               # store (Zustand) + แผงเลือก
      └─ match/                  # ตรรกะเช็กความเข้ากัน (มี vitest)
```

## 9. สิ่งที่ยังไม่ทำใน Phase 1

- ระบบ login / หลายผู้ใช้
- deploy ขึ้น cloud
- ตัดพื้นหลังรูปอัตโนมัติ (ถ้าต้องการ เพิ่มเป็น container rembg ทีหลัง)
- AI try-on ด้วยรูปตัวจริง

## 10. Definition of Done (Phase 1)

- [ ] `docker compose up -d` แล้ว `npm run dev` ได้แอปที่ `localhost:3500`
- [ ] seed ทรงและสีตามหัวข้อ 4 ครบ
- [ ] เพิ่ม/แก้ไข/ลบชิ้นงาน พร้อมรูปได้
- [ ] หน้าแต่งตัวสลับเสื้อ ตัวนอก กางเกง รองเท้า แล้วหุ่นเปลี่ยนทันที
- [ ] บันทึก เปิด และลบลุคได้
- [ ] เช็กความเข้ากันแสดงผลถูกต้อง (มี unit test)
- [ ] โหมดมืดและมือถือแสดงผลถูก
- [ ] `npm run typecheck` และ `npm test` ผ่าน
- [ ] เปิดจากมือถือในวง Wi-Fi เดียวกันได้ (`next dev -H 0.0.0.0 -p 3500`)

---
## ส่วนเพิ่มตอน kickoff (2026-11-21)
- UI kit: jb-components path ../jb-components
- สี CI (Look & feel): โฮมมี่ earthtone — หลัก #9A4F2E (terracotta) · รอง #6B7A4F (sage) · เสริม #D9A441 (mustard) · พื้นหลังครีมอ่อน/ขาวอุ่น ให้สีเสื้อผ้าเด่น
- สีหลัก: #9A4F2E
- สีรอง: #6B7A4F
- สีตกแต่ง: #D9A441
