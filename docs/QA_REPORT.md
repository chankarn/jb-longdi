# QA Report — ลองดิ Phase 1 (round 1, 2026-11-22)

Verdict: PASS-WITH-GAPS

Scope: PRD US-01 – US-34 (+ amendments A1, A2), เกณฑ์ผ่านใน `docs/IDEA.md` §10, blueprint `docs/SA_BLUEPRINT.md`, UI kit jb-components @ 982956eb.
Evidence: `npm test` 113/113 · `check-dev` OK (34/34 stories named by tests) · `check-contract` OK · `check-design` OK · 32 screenshots in `docs/pipeline/screens/` (8 screens × 1440 / 390 px × light / dark) · manual runs in the browser pane.

## Acceptance criteria (IDEA §10)

| เกณฑ์ผ่าน | วิธีตรวจ | ผล |
|---|---|---|
| `docker compose up -d` แล้ว `npm run dev` ได้แอปที่ `localhost:3500` | รันจริง + `GET /api/health` → `{"ok":true,"db":"up"}` | PASS |
| seed ทรงและสีครบ | `items.db.test.ts` US-02 AC1–AC4 (4 หมวด · 49 ทรง · 8 ทรงขา · 19 สี/กลาง 7 · 5 ลาย · 11 วัสดุ) + idempotent | PASS |
| เพิ่ม/แก้ไข/ลบชิ้นงานพร้อมรูป | DB tests US-04/05/10/11 (jpg → webp 1600/400, เปลี่ยน/ลบรูป, soft delete, purge) + เพิ่มชิ้นผ่านหน้าเว็บ | PASS (อัปโหลดรูปผ่าน UI: NOT-AUTOMATED ดูท้ายรายงาน) |
| หน้าแต่งตัวสลับเสื้อ ตัวนอก กางเกง รองเท้า แล้วหุ่นเปลี่ยนทันที | store tests US-13 + กดใส่ 4 ชิ้นในเบราว์เซอร์ (ไม่มี network request ตอนกด) | PASS |
| บันทึก เปิด และลบลุค | DB tests US-19/20/21 + บันทึกและ "แต่งต่อ" ในเบราว์เซอร์ | PASS |
| เช็กความเข้ากันถูกต้อง (มี unit test) | `match.test.ts` 20 tests ครอบ US-22 – US-26 ทุก AC | PASS |
| โหมดมืดและมือถือแสดงผลถูก | screenshots 390/1440 × light/dark: ไม่มี horizontal overflow ทุกหน้า, contrast pairs ใน UXUI ผ่าน `check-design` | PASS-WITH-GAPS (tap target ดู Gaps) |
| `npm run typecheck` และ `npm test` ผ่าน | รันจริง | PASS |
| เปิดจากมือถือในวง Wi-Fi เดียวกัน | `allowedDevOrigins` + dev bind 0.0.0.0 (static test US-32) | NOT-AUTOMATED (ต้องลองกับมือถือจริง) |

## Traceability

`docs/pipeline/COVERAGE.md` (สร้างโดย check-dev): ทุก story มี test ที่ระบุชื่อ story/AC · story ที่เป็นเรื่องหน้าจอ (US-01, 07, 09, 12, 30, 31, 32) ใช้ static test ใน `src/test/screens.test.ts` + screenshot ด้านล่าง (ไม่ได้ถือว่า "อ่าน CSS แล้ว" เป็นการยืนยัน)

Contract: ทุก Server Action / query ใน `docs/contracts/modules.d.ts` มี test เรียกจริงทั้งกรณีสำเร็จและกรณีผิดพลาดใน `*.db.test.ts` · `deleteTag` เพิ่งถูก implement ในรอบนี้ (ก่อนหน้าอยู่ใน contract แต่ไม่มีโค้ด)

## Gaps found

1. contract `deleteTag` ไม่มี implementation → เพิ่ม service + action + test (ยังไม่มีปุ่มใน UI)
2. US-01 AC3 ไม่มี test ที่รันกับ DB ที่ล่มจริง → ทดสอบมือ (หยุด container) เจอ bug B1
3. ลบสีที่ใช้อยู่ในชิ้นทดลองของลุค ไม่มี test → เจอ bug B2
4. ชิ้นงานที่ถูกเปลี่ยนหมวดขณะอยู่ในชุดที่แต่งค้าง ไม่มี test → เจอ bug B3

## Bugs

| id | severity | story | อาการ | สถานะ |
|---|---|---|---|---|
| B1 | high | US-01 AC3 | หยุด DB แล้วหน้าเว็บขึ้น "เกิดข้อผิดพลาด" ทั่วไป ไม่ใช่ "เชื่อมต่อฐานข้อมูลไม่ได้ ลองรัน docker compose up -d" (Next ไม่ส่งข้อความ error ฝั่ง server ไปที่ error boundary) | FIXED: เช็ก `select 1` ใน `(app)/layout.tsx` แล้ว render `DbDown` ฝั่ง server · ยืนยันโดยหยุด container จริง |
| B2 | medium | US-06 AC3 | ลบสีที่เพิ่มเองซึ่งใช้อยู่แค่ในชิ้นทดลองของลุค → FK error → toast "บันทึกไม่สำเร็จ" | FIXED: เช็ก `outfit_items.preview_*` ก่อนลบ → "สีนี้ยังใช้อยู่ในชิ้นทดลองของ N ลุค" · test ใน `qa.db.test.ts` |
| B3 | low | US-13 AC4 | ชิ้นที่ถูกแก้หมวด (เช่น เสื้อ → ตัวนอก) ยังค้างอยู่ใน slot เดิมของชุดที่แต่งค้าง | FIXED: `pruneMissing` รับ Map id→หมวด แล้วถอดชิ้นที่หมวดไม่ตรง · test ใน `dressup.test.ts` |
| B4 | low | US-31 AC1 | ป้ายชื่อการ์ดในแผงเลือกชิ้นใช้ตัวอักษร 11px · ปุ่มสลับ "ทั้งชุด/ทีละชิ้น" ใช้ขนาด sm (32px) | FIXED: `text-xs` (12px) และ SegmentedControl ขนาดปกติ |

## Visual

| screen | 1440 light | 1440 dark | 390 light | 390 dark | หมายเหตุ |
|---|---|---|---|---|---|
| dress-up | OK | OK | OK | OK | ไม่มี overflow · หุ่นมีเส้นขอบแยกจากเวทีทั้งสองธีม |
| wardrobe | OK | OK | OK | OK | ปุ่มเมนูลอยบนการ์ดเป็นการซ้อนที่ตั้งใจ (`data-allow-overlap`) |
| item-form | OK | OK | OK | OK | |
| outfits | OK | OK | OK | OK | ป้าย "ไม่ครบ" ซ้อนบนหุ่นย่อโดยตั้งใจ |
| stats | OK | OK | OK | OK | ตัวตรวจฟ้อง "21" ถูกตัด = ภาพถ่ายระหว่าง AnimatedNumber/วงโดนัทของ kit กำลังเล่น (kit) |
| settings | OK | OK | OK | OK | |
| settings-styles | OK | OK | OK | OK | ตัวตรวจฟ้องปุ่มซ้อน = แถบไฮไลต์เคลื่อนไหวของ SegmentedControl (kit) |
| settings-deleted | OK | OK | OK | OK | |
| db-error | OK (ทดสอบมือ) | — | OK (390) | — | B1 |

ข้อเตือนทุกภาพ "ข้ามไปเนื้อหา ถูกตัด" = ลิงก์ skip-link แบบ `sr-only` ของ AppShell (ตั้งใจ)

## Kit checklist (`docs/guide/06-checklist.md`)

| ข้อ | ผล |
|---|---|
| ใช้คอมโพเนนต์ในคลังทุกที่ที่มี | PASS (raw control 2 จุดใน `ColorPicker.tsx`: ปุ่ม swatch และ `input type=color` — บันทึกเป็น [design][DEVIATION]) |
| ส่วนที่สร้างใหม่แจ้งผู้ใช้แล้ว | PASS (AvatarStage, MatchPanel, Swatch, SwatchPicker, ColorCreateDialog, ColorShare ใน DECISIONS) |
| สถานะ loading / empty / ค้นไม่เจอ / error | PASS ทุกหน้ารายการ |
| ฟอร์ม: error ใต้ช่อง · กันกดซ้ำ · แจ้งผล · เตือนก่อนออก | PASS |
| ลบ/ทิ้ง → confirmDialog | PASS |
| 375 px ไม่มี scroll แนวนอน | PASS |
| 1280 px+ เนื้อหาไม่ยืด | PASS (AppShell max-w) |
| โหมดมืดไม่มีพื้นขาว/ตัวอักษรหาย | PASS |
| คีย์บอร์ด: Tab · โฟกัส · Esc · Enter | PASS (Enter ในช่องชื่อลุคบันทึกได้หลังแก้รอบก่อน) |
| ปุ่มลัด mod+S | PASS (`useShortcut` ของ kit) |
| console ไม่มี error | PASS (ตรวจ dev server ทุกหน้า) |
| ตัวกรองอยู่ใน URL | PASS |
| ไม่มี hex / `dark:` / opacity นอกสเกล ใน UI | PASS — ข้อยกเว้น: สีเสื้อผ้าจาก DB และชั้น overlay ขาว/ดำโปร่งแสงของ texture/เงาใน `Avatar.tsx`/`Swatch.tsx` (9 จุด, ตาม SA §6) |
| `Field as="div"` | PASS |
| ไม่มี `Math.random()`/`Date.now()` ตอน render | PASS (สุ่มใน click handler) |
| ปุ่มไอคอนมี aria-label · รูปมี alt | PASS |
| ตรรกะซับซ้อนแยก `.ts` + test | PASS |
| ข้อความไทยผ่าน i18n (`dict.th.ts` / `dict.en.ts`) | GAP — ข้อความของแอปเขียนเป็นภาษาไทยตรงในคอมโพเนนต์ ยังไม่ได้ทำ key i18n ภาษาอังกฤษ (PRD §7 ภาษา) |

## Security & privacy

- `dangerouslySetInnerHTML` ใช้เฉพาะ SVG registry ที่ build จากไฟล์ในโปรเจกต์ + สคริปต์ธีมของ kit — ไม่มีข้อมูลผู้ใช้
- ทุก Server Action parse ด้วย zod และกรอง `owner_id` · id ของ owner อื่น → NOT_FOUND (test)
- `/uploads/*` ปฏิเสธ `..`, path นอก `UPLOAD_DIR` และไฟล์ที่ไม่ใช่ `.webp` (test) · รูปถูก decode ใหม่ด้วย sharp (ตัด EXIF/GPS)
- restore กัน zip-slip · ไม่มี secret ใน repo (`.env` ถูก ignore)
- ความเสี่ยงที่ยอมรับแล้ว (PRD §7): ใครอยู่ใน LAN เดียวกันเปิดแอปได้

## Not automated

- เปิดจากมือถือจริงผ่าน Wi-Fi (US-32)
- อัปโหลดรูปจากกล้อง/คลังภาพผ่านหน้าเว็บ (US-05, US-31 AC2) — เบราว์เซอร์อัตโนมัติเลือกไฟล์จากเครื่องไม่ได้ · ฝั่ง server ครอบด้วย DB test
- ความสวยของ SVG ทั้ง 58 ไฟล์บนหุ่น — ให้เจ้าของตรวจด้วยตา

## Remaining gaps (ไม่ block)

- G1 i18n ภาษาอังกฤษของข้อความในแอป (ดู Kit checklist)
- G2 tap target ของคอมโพเนนต์ kit บนมือถือ (Tabs, SegmentedControl, RowMenu, FilterSelect) สูง 32–40 px < 44 px ตาม PRD US-31 AC1 — เป็นขนาดมาตรฐานของ kit (กฎ kit ~40 px) แก้ได้ที่คลังเท่านั้น → `docs/pipeline/KIT_ISSUES.md`
- G3 ลบแท็ก: มี service/action/test แต่ยังไม่มีปุ่มใน UI
