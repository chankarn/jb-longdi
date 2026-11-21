# ลองดิ — ตู้เสื้อผ้าส่วนตัว

เว็บส่วนตัวสำหรับลงของในตู้เสื้อผ้า แล้วลองแต่งตัวบนหุ่น 2D · Next.js 15 + jb-components + PostgreSQL 17 (Docker) · รันในเครื่องเท่านั้น

เอกสาร: [PRD](docs/PRD.md) · [SA Blueprint](docs/SA_BLUEPRINT.md) · [UX/UI](docs/UXUI_DESIGN.md) · [Decisions](docs/DECISIONS.md)

## เริ่มใช้งาน

ต้องมี Node 20+ และ Docker Desktop

```powershell
copy .env.example .env
docker compose up -d
npm install
npm run db:migrate
npm run db:seed
npm run dev
```

เปิด http://localhost:3500

### เปิดจากมือถือในวง Wi-Fi เดียวกัน

1. หา IP ของเครื่อง: `ipconfig` แล้วดู IPv4 Address ของ Wi-Fi (เช่น 192.168.1.23)
2. อนุญาตพอร์ต 3500 ใน Windows Firewall (ครั้งเดียว, PowerShell แบบ Administrator):
   `New-NetFirewallRule -DisplayName "longdi 3500" -Direction Inbound -Protocol TCP -LocalPort 3500 -Action Allow -Profile Private`
3. มือถือเปิด `http://<IP>:3500`

ใครที่อยู่ใน Wi-Fi เดียวกันก็เปิดแอปได้ (Phase 1 ยังไม่มี login) ใช้แค่ใน Wi-Fi บ้าน และอย่าเปิด port forward

## คำสั่ง

| คำสั่ง | ทำอะไร |
|---|---|
| `npm run dev` | dev server ที่ 0.0.0.0:3500 (สร้าง avatar registry ก่อนอัตโนมัติ) |
| `npm run build` / `npm start` | build และรันแบบ production |
| `npm run typecheck` / `npm run lint` | ตรวจ type และ lint |
| `npm test` | unit + DB tests (DB tests ใช้ฐาน `wardrobe_test` ซึ่งสร้างให้เอง) |
| `npm run test:unit` | เฉพาะ unit tests (ไม่ต้องมี DB) |
| `npm run db:generate` | สร้าง migration ใหม่จาก `src/db/schema.ts` |
| `npm run db:migrate` / `npm run db:seed` | อัปเดตตาราง / ลงข้อมูลตั้งต้น (รันซ้ำได้) |
| `npm run db:seed:demo` | ลงของตัวอย่าง 22 ชิ้น + 4 ลุค (เฉพาะตู้ที่ยังว่าง) |
| `npm run backup` | สร้าง `backups/longdi-YYYYMMDD-HHmm.zip` (DB + รูป) เก็บ 8 ไฟล์ล่าสุด |
| `npm run restore -- backups/<ไฟล์>.zip` | กู้คืน DB และรูปจาก backup (ปิดแอปก่อน) |
| `npm run avatar:build` | รวม SVG ใน `public/avatar/` เป็น registry (รันเองตอน dev/build) |

## Backup

แนะนำ `npm run backup` สัปดาห์ละครั้ง และก่อนลงของจำนวนมาก แล้วก๊อปไฟล์ zip ไปเก็บที่อื่น (ไดรฟ์อื่น / cloud ส่วนตัว)

## หุ่น 2D

ไฟล์ SVG อยู่ใน `public/avatar/` (viewBox `0 0 400 900`, class ที่ใช้ได้: `fill-primary`, `fill-secondary`, `fill-sole`, `fill-stitch`, `av-line`) แก้ไฟล์แล้ว `npm run avatar:build` หรือรีสตาร์ต dev

## ปัญหาที่พบบ่อย

- **หน้า "เชื่อมต่อฐานข้อมูลไม่ได้"**: Docker ยังไม่รัน → เปิด Docker Desktop แล้ว `docker compose up -d`
- **พอร์ต 5432 ถูกใช้แล้ว** (มี Postgres ในเครื่องอยู่แล้ว): แก้ `docker-compose.yml` เป็น `"5433:5432"` และแก้ `DATABASE_URL` ใน `.env` เป็นพอร์ต 5433
- **UI kit**: ไฟล์ใน `src/components` และ `src/lib` (ตามรายการใน `docs/kit.lock`) มาจาก jb-components ห้ามแก้ อัปเดตด้วย `node docs/pipeline/templates/install-kit.mjs . --update`
