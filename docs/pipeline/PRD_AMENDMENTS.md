# PRD amendments

## A1 — ถ่ายรูปจากมือถือต้องเลือกคลังภาพได้ด้วย   status: applied
- Raised by: sa (2026-11-21)
- PRD location: US-31 AC2
- Kind: fact
- Problem: `capture` attribute บังคับให้มือถือเปิดกล้องอย่างเดียว (Android Chrome/iOS Safari) ผู้ใช้เลือกรูปเก่าจากคลังภาพไม่ได้ ขณะที่ `accept="image/*"` อย่างเดียวให้ระบบถามว่าจะถ่ายหรือเลือกจากคลัง
- Proposed text: "AC2: ในฟอร์มชิ้นงานบนมือถือ กดเลือกรูปแล้วเลือกได้ทั้งถ่ายจากกล้องและเลือกจากคลังภาพ (`accept="image/*"` ไม่ใส่ `capture`)"

## A2 — รูปลักษณ์ของหุ่นฐานเมื่อ slot ว่าง   status: applied
- Raised by: sa (2026-11-21)
- PRD location: US-13 AC3
- Kind: choice
- Problem: "ชุดชั้นใน/ตัวเปล่าแบบเรียบ" เป็น either/or ทดสอบไม่ได้
- Proposed text: "AC3: หุ่นฐานใส่บ็อกเซอร์สีเทากลางเสมอ slot ไหนว่าง จะเห็นหุ่นฐานตรงตำแหน่งนั้น"

## A3 — รองรับรูป AVIF และให้ตัวเลือกไฟล์แสดง HEIC/AVIF   status: applied
- Raised by: ผู้ใช้ (2026-11-22) — เปิดตัวเลือกไฟล์แล้วไม่เห็นรูป .avif
- PRD location: US-05 AC1, AC2
- Kind: missing-rule
- Problem: ImagePicker ของ kit กำหนด `accept="image/png,image/jpeg,image/webp"` ตายตัว หน้าต่างเลือกไฟล์จึงซ่อน .heic (ที่ PRD รองรับ) และ .avif (รูปที่ดาวน์โหลดจากเว็บมักเป็น AVIF)
- Proposed text: AC1 "…เลือกไฟล์ jpg, png, webp, heic หรือ avif ขนาดไม่เกิน 10 MB…" · AC2 ข้อความ "รองรับ jpg, png, webp, heic, avif ไม่เกิน 10 MB"

## A4 — สีรองที่ขาดของลาย 3D (Phase 2)   status: applied
- Raised by: sa (2026-11-29)
- PRD location: docs/phase2/PRD.md US-44 AC2
- Kind: fact
- Problem: AC2 เขียนว่า "ใช้สีหลักที่เข้มขึ้น 25% (ฟังก์ชันเดียวกับ 2D ถ้ามี)" แต่ 2D ไม่มีฟังก์ชันนี้ — `Avatar.tsx` ใช้ `(p.secondary ?? p.primary)` คือสีรองเท่ากับสีหลัก ลายจึงมองไม่เห็นใน 2D · "ถ้ามี" ทดสอบไม่ได้ และ 2D กับ 3D จะแสดงไม่ตรงกัน
- Proposed text: "AC2: ลายที่ต้องใช้สีรองแต่ชิ้นงานไม่มีสีรอง → ใช้สีหลักที่ค่า L (HSL) ลดลง 25% (`shade(hex, -0.25)` ใน `features/avatar3d/color.ts`) · หุ่น 2D ใช้กฎเดียวกัน (แก้ `Avatar.tsx` ให้เรียก `shade`)"
