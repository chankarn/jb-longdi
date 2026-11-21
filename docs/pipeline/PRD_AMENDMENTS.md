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
