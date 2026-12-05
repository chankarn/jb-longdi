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
| `npm run 3d:build` / `3d:check` / `3d:render` | สร้าง / ตรวจ / render ไฟล์หุ่น 3D (ต้องมี Blender + MPFB, ดูหัวข้อหุ่น 3D) |

## Backup

แนะนำ `npm run backup` สัปดาห์ละครั้ง และก่อนลงของจำนวนมาก แล้วก๊อปไฟล์ zip ไปเก็บที่อื่น (ไดรฟ์อื่น / cloud ส่วนตัว)

## หุ่น 2D

ไฟล์ SVG อยู่ใน `public/avatar/` (viewBox `0 0 400 900`, class ที่ใช้ได้: `fill-primary`, `fill-secondary`, `fill-sole`, `fill-stitch`, `av-line`) แก้ไฟล์แล้ว `npm run avatar:build` หรือรีสตาร์ต dev

## หุ่น 3D

หน้าแต่งตัวมีสวิตช์ 2D / 3D (จำค่าไว้ในเครื่อง) · ทรงที่ยังไม่มีโมเดล 3D แสดงหุ่น 2D แทน และมีแถบบอกว่าชิ้นไหนยังไม่มี 3D
หน้าลุคมีปุ่ม "ดู 3D" บนการ์ดแต่ละลุค (เปิดหน้าต่างหุ่น 3D, บนมือถือเป็นแผ่นเลื่อนจากล่าง) · ใส่ `?fps=1` ท้าย URL เพื่อดูค่า fps ที่มุมซ้ายบนของฉาก (เอาไว้ทดสอบบนมือถือ: เปิดผ่าน `http://<IP เครื่อง>:3500`)
ไฟล์ 3D ทั้งหมดอยู่ใน `public/3d/` (commit แล้ว ไม่ต้องสร้างเองถ้าแค่ใช้แอป) · รายการทรงที่มี 3D อยู่ใน `ASSET_3D` ของ `src/db/seed-data.ts`

### สร้างไฟล์ 3D ใหม่ (เมื่อแก้หรือเพิ่มทรง)

1. ติดตั้ง Blender 5.2 LTS และ add-on **MPFB** (extensions.blender.org) แล้วโหลด **MakeHuman system asset pack** ผ่านแผง MPFB → Apply assets (เปิด MPFB ค้างไว้ใน Preferences)
2. ตั้งตัวแปร `BLENDER_EXE` เป็น path ของ `blender.exe` (ดู `.env.example`) เช่น PowerShell: `$env:BLENDER_EXE = "E:\blender.exe"`
3. รันตามลำดับ:

| คำสั่ง | ทำอะไร |
|---|---|
| `npm run 3d:build` | สร้าง `public/3d/body.glb`, `garments/*.glb`, `shoes/*.glb`, `manifest.json` (ทั้งหมดราว 5 นาที) · แก้ทีละทรง: `npm run 3d:build -- --only tee-crew,pants-slim` |
| `npm run 3d:check` | ตรวจผ้าทะลุที่ 7 ขนาดตัว + พื้นรองเท้า + ส่วนสูง → `docs/phase2/CHECK_3D.md` (ต้องได้ PASS) |
| `npm run 3d:render` | ภาพ 8 มุมของทุกทรง → `docs/phase2/renders/` (เอาไว้ตรวจด้วยตา) |
| `npm run materials:fetch` | (ครั้งแรก) โหลด texture ผ้า CC0 ลง `art/materials/` |
| `npm run materials:build` | texture ผ้า รองเท้า และลายกระเป๋า/ตะเข็บกางเกง → `public/3d/{materials,shoes,details}` |
| `npm run db:seed` | อัปเดต `asset_3d` ของทรงใน DB ตาม `ASSET_3D` |

รูปทรงทั้งหมดกำหนดใน `SHAPES` ของ `scripts/blender/lib/cuts.py` · ทรงใหม่จะเปิดให้ใช้ในแอปเมื่อ `3d:check` ผ่านแล้วเพิ่ม key ใน `ASSET_3D` · ที่มาและ license ของ asset: `art/LICENSES.md`

## ปัญหาที่พบบ่อย

- **หน้า "เชื่อมต่อฐานข้อมูลไม่ได้"**: Docker ยังไม่รัน → เปิด Docker Desktop แล้ว `docker compose up -d`
- **พอร์ต 5432 ถูกใช้แล้ว** (มี Postgres ในเครื่องอยู่แล้ว): แก้ `docker-compose.yml` เป็น `"5433:5432"` และแก้ `DATABASE_URL` ใน `.env` เป็นพอร์ต 5433
- **UI kit**: ไฟล์ใน `src/components` และ `src/lib` (ตามรายการใน `docs/kit.lock`) มาจาก jb-components ห้ามแก้ อัปเดตด้วย `node docs/pipeline/templates/install-kit.mjs . --update`
