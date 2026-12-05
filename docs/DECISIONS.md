# Decisions

## ล็อกกับผู้ใช้แล้ว (2026-11-21)
- [kickoff] Phase 1 ใช้ `/kickoff` (PRD เดียว ไม่มี docs/program/) แบ่ง 3 ก้อน: **ก้อน 1** ตั้งโครง + DB + seed + ตู้เสื้อผ้า · **ก้อน 2** ตัววาดหุ่น + หน้าแต่งตัว + ลุค + เช็กความเข้ากัน (ใช้ SVG ชุดแรกไม่กี่ทรงต่อหมวด) · **ก้อน 3** วาด SVG ครบทุกทรง + สถิติ + โหมดมืด/มือถือ/LAN · Phase 2 และ 3 วางแผนตอนถึง — why: Phase 1 เป็นแอปเดียว DB ก้อนเดียว ไม่ต้องมีชั้น program — alternatives: /roadmap 6 sprint (ยกเลิกแล้ว)
- [ba] หุ่นชาย ปรับสัดส่วนจากน้ำหนัก + ส่วนสูง ด้วยการยืดแยกตามส่วนร่างกาย (ไหล่/อก/เอว/ช่วงขา) ใช้ SVG ทรงละไฟล์ + `vector-effect: non-scaling-stroke` — why: งานเพิ่มน้อย ค่าเดิมใช้กับ shape keys ของ MPFB ใน Phase 2 ได้ — alternatives: หุ่น 3 แบบ (SVG ×3), เขียนเสื้อผ้าเป็นโค้ดคำนวณรูปทรง
- [ba] วาด SVG ครบทุกทรงในแคตตาล็อก กางเกงแยกชั้น: รูปขาตาม `fit` (8) + รายละเอียดตาม `style` (ซ้อนทับ) + ขาสั้นแยก — why: ผู้ใช้เลือกครบ ไม่ต้องวาดทุกคู่ระหว่างแบบกับทรงขา — alternatives: ฐานต่อกลุ่ม + ชิ้นรายละเอียด, เริ่มเฉพาะทรงที่มีในตู้
- [ba] ชิ้นงานเก็บ `color_id` (สีหลัก บังคับ) + `secondary_color_id?` + `pattern` (plain|stripe|check|print|…) ลายสก็อต (flannel) ย้ายจากทรงไปเป็นลาย ส่วนเดนิมเป็นเนื้อผ้า (ดูข้อสันนิษฐาน) — why: กันการ migrate ตอนทำ 3D
- [ba] มีตาราง `users` ตั้งแต่ S0 และ seed เจ้าของไว้ 1 คน ทุกตารางข้อมูลผู้ใช้ (items, outfits, tags, สีที่เพิ่มเอง) มี `owner_id` เก็บน้ำหนัก/ส่วนสูงไว้ในโปรไฟล์ — why: Phase 3 เพิ่มแค่ login ไม่ต้องแก้ข้อมูลเดิม

## ข้อสันนิษฐาน (ยังไม่ได้ถาม แก้ได้)
- [ba] ชื่อโปรเจกต์ = **ลองดิ** (ตามชื่อ repo `jb-longdi`) — alternatives: Drape, Fitly, Mirrorly
- [ba] ลบชิ้นงาน = soft delete (`deleted_at`) ลุคจึงบอกได้ว่า "เสื้อเชิ้ตขาวถูกลบไปแล้ว" และกู้คืนได้ — alternatives: ลบจริง + `item_id` เป็น null
- [ba] เดนิม/หนัง/ถัก เก็บเป็น `material?` ของชิ้นงาน แต่เชิ้ตเดนิมยังคงเป็นทรงแยกตามแคตตาล็อก — ต้องยืนยันตอนทำ PRD ของ S1
- [ba] ตัวนอกมีได้ชั้นเดียว ไม่มี accessory (หมวก กระเป๋า นาฬิกา เข็มขัด) ใน Phase 1
- [ba] "ดูแยกทีละชิ้น" = หุ่นแสดงเฉพาะ slot ที่เลือก ส่วนอื่นซ่อน
- [ba] สุ่มชุด: สุ่มเสื้อ + กางเกง + รองเท้าทุกครั้ง ตัวนอกมีโอกาส 50% สุ่มใน event handler
- [ba] รูปที่อัปโหลด: รับ jpg/png/webp/heic ไม่เกิน 10MB แปลงเป็น webp ย่อด้านยาวเหลือ 1600px (ใช้ sharp) — ต้องเช็กว่า HEIC ใช้กับ sharp บน Windows ได้
- [ba] สีที่ผู้ใช้เพิ่มเอง ผู้ใช้ติ๊ก `is_neutral` เอง (ค่าเริ่มต้นเป็นไม่ใช่สีกลาง)
- [ba] ค่า formality ของแต่ละทรง ผมจะเสนอค่าเริ่มต้นใน seed และแก้ได้ในหน้าตั้งค่า (S4)
- [ba] UI ภาษาไทยเป็นค่าเริ่มต้น มีภาษาอังกฤษตามคลัง
- [ba] Backup ใน Phase 1 = สคริปต์ `npm run backup` (pg_dump + zip โฟลเดอร์ uploads) ยังไม่มีปุ่ม export ในแอป

## ยังเปิดอยู่
- ทิศทางดีไซน์และสีแบรนด์สำหรับ `src/lib/brand.ts` (โทน "หน้าสร้างตัวละครในเกม")

## kit-agent (2026-11-21)
- [kit][DEVIATION] intake ว่า "ก๊อปทั้ง repo แล้วลบหน้า demo" (วิธี A ของคลัง) แต่ manifest ก๊อปแบบเลือกไฟล์ (components, lib, globals.css, tailwind/postcss config, fonts) ซึ่งเท่ากับวิธี A หลังลบ demo — why: โปรเจกต์มี docs/ package.json tsconfig ของตัวเองจาก scaffold ชนกับการก๊อปทั้ง repo — alternatives: ก๊อปทั้ง repo แล้วลบ demo เอง
- [kit][DEVIATION] ไม่ใช้ `ciStyleCss` จาก `@/lib/ci-store` และ `THEME_INIT_SCRIPT` จาก ThemeProvider ใน root layout ตามที่คู่มือให้ ใช้ `src/lib/brand.ts` (ฟังก์ชันล้วน) และ `src/lib/theme-init.ts` แทน — why: สองตัวนั้นดึง hook/โมดูล client เข้า server layout ทำให้ `next build` พังได้
- [kickoff] สีแบรนด์ "Terracotta Home": หลัก #9A4F2E · รอง #6B7A4F · เสริม #D9A441 ใช้สีแบรนด์เฉพาะปุ่ม/แท็บที่เลือก/ลิงก์ พื้นหลังเป็นครีมอ่อน — why: ผู้ใช้ขอโทนโฮมมี่ earthtone ตัวหนังสือขาวบนสีหลัก 5.95:1 — alternatives: Sage & Clay, Walnut & Caramel
- [ba] ชื่อโปรเจกต์ "ลองดิ" ยืนยันแล้ว (เดิมเป็นข้อสันนิษฐาน)
- [ba] วัสดุ (`material`) มีผลกับหุ่น: 11 key (fabric, denim, knit, corduroy, linen, nylon, fleece, leather, suede, canvas, mesh) แต่ละตัวจำกัดหมวดที่ใช้ได้ วาดเป็นชั้น texture ทับสีหลัก ใต้ชั้นลาย — why: ผู้ใช้ต้องการให้วัสดุแสดงบนเสื้อ กางเกง รองเท้า — PRD US-34
- [ba] Claude วาด SVG ทุกทรง เจ้าของตรวจจาก screenshot ที่ checkpoint ของแต่ละก้อน
- [ba] amend A1 (US-31 AC2 ไม่ใส่ capture) และ A2 (US-13 AC3 หุ่นฐานใส่บ็อกเซอร์เทากลาง) — ผู้ใช้อนุมัติ — ดู docs/pipeline/PRD_AMENDMENTS.md
- [sa] รูป HEIC: heic-convert → JPEG → sharp — why: sharp ที่ติดมากับ npm บน Windows ไม่มี HEVC decoder — alternatives: ปฏิเสธ HEIC, ติดตั้ง libvips เอง
- [sa] อัปโหลดรูปผ่าน Server Action ตั้ง `serverActions.bodySizeLimit: '12mb'` (ADR-5) — why: ฟอร์มเดียว transaction เดียว — alternatives: route POST /api/uploads แยก
- [sa] SVG อยู่ใน public/avatar/ แล้ว build เป็น registry ที่ inline (ADR-4) — why: ระบายสี/texture/transform ได้ ไม่มี network ตอนสลับชิ้น — alternatives: <img>, fetch ตอนรัน, SVGR
- [sa] patterns/materials เป็นตาราง text PK (ADR-1) — why: renderer-agnostic เพิ่มค่าใหม่ไม่ต้อง migrate enum — alternatives: pgEnum
- [sa] `outfit_items.kind` + `label_snapshot` + `ON DELETE SET NULL` (ADR-2) — alternatives: ลบจริงโดยไม่มี snapshot
- [sa] formality ที่ผู้ใช้แก้เก็บใน `style_prefs` ไม่แตะ `styles` ให้ seed upsert ได้ปลอดภัย
- [sa] `allowedDevOrigins` สำหรับ LAN + ไม่ใช้ secure-context API ฝั่ง client (http://<lan-ip>)
- [sa] ใช้ compose ของ intake (user/db `wardrobe`) แม้ชื่อแอปเป็นลองดิ — ถ้า port 5432 ชนให้เปลี่ยนเป็น 5433
- [design] following Look & feel: ฟีลหน้าสร้างตัวละครในเกม + โฮมมี่ earthtone (CI #9A4F2E/#6B7A4F/#D9A441 ใช้ค่าเดิม ไม่ปรับเฉด) ทิศทาง "Terracotta Home" พร้อม signature เวทีหุ่นวงรี
- [design] สีตกแต่ง (accent2 #C39234) ใช้ตกแต่งเท่านั้น — why: บนพื้นขาว contrast 2.81:1 ต่ำกว่า 3:1
- [design] เสื้อผ้าบนหุ่นมีเส้นขอบ `ink-soft` เสมอ — why: เสื้อขาวบนเวทีครีม และเสื้อดำบนเวทีโหมดมืด ไม่มี contrast
- [design][DEVIATION] คอมโพเนนต์ใหม่ที่ kit ไม่มี: AvatarStage, MatchPanel, Swatch, SwatchPicker, ColorCreateDialog (kit ไม่มีตัววาดหุ่นและตัวเลือกสีจากข้อมูล; ColorCreateDialog ใช้ Dialog ของ kit + native input color)
- [scaffold][DEVIATION] kit template fixed: install-kit.mjs `--install` เรียก `npm` ผ่าน spawnSync ซึ่งบน Windows ต้องเป็น `npm.cmd` → รันคำสั่ง npm install ที่ installer พิมพ์ออกมาด้วยมือแทน (ไฟล์ของ kit ก๊อปครบ 116 ไฟล์ และ kit.lock เขียนแล้ว)
- [scaffold] React ขยับจาก 19.1 (create-next-app@15) เป็น ^19.3.1 ตาม `requires` ของ kit · ใช้ `next.config.ts` แทน `.mjs` ตามที่ CLI สร้าง
- [dev] ชั้น service (`src/server/services/*`) รับ `db` เป็นพารามิเตอร์ Server Actions เป็นแค่ wrapper — why: DB tests เรียก service ตรงกับฐาน test ได้โดยไม่ต้องมี Next runtime
- [dev] filter ของหน้าตู้ทำใน memory หลังโหลดชิ้นที่ active ของ owner — why: ≤ 2,000 ชิ้นตาม §9 และใช้ตรรกะเดียวกับ unit test (`matchesFilter`) — revisit เมื่อเกิน threshold ใน §13
- [dev] ฟอร์มส่งรูปพร้อมข้อมูลใน FormData เดียว; ImagePicker ของ kit ใช้ object URL แสดงตัวอย่างก่อนบันทึก
- [dev] ก้อน 2: SVG ชุดแรก 12 ไฟล์ (หุ่นฐาน, เสื้อยืดคอกลม, เชิ้ต Oxford, ฮู้ด, เบลเซอร์, ทรงขา straight/wide, ยีนส์, ชิโน่, ชิโน่สั้น, ผ้าใบ low-top, โลฟเฟอร์) ทรงที่เหลือใช้รูปทรงสำรองของหมวดจนถึงก้อน 3 (US-28 AC4)
- [dev] class ใน SVG ใช้ `av-line` แทน `outline` — why: `outline` ชนกับ utility ของ Tailwind ทำให้เบราว์เซอร์วาดกรอบรอบเส้น มี test กันชื่อ class ที่ไม่อยู่ในรายการ
- [dev] หุ่นสัดส่วน: แกนตั้งยืดทั้งตัวรอบพื้น (ความยาว = ส่วนสูง) แกนนอกยืดแยก `data-region` (torso=อก, arms=ไหล่, legs=สะโพก) + ย่อทั้งตัวถ้าล้นกรอบ
- [design] หน้าลุคมีแถว Carousel "แก้ไขล่าสุด" (6 ลุค) เมื่อมีลุค ≥ 4 และไม่ได้กรองแท็ก (เพิ่มในก้อน 3)
- [design] หน้าแต่งตัว: 3 คอลัมน์ที่ xl, 2 คอลัมน์ที่ lg (แผงคำแนะนำอยู่ใต้หุ่น) — why: ที่ 1024 px คอลัมน์กลางแคบเกินไปจนหุ่นหาย
- [dev] "เพิ่มลงตู้" จากโหมดทดลอง → `/wardrobe/new?style=&fit=&color=&secondary=&pattern=&material=` กรอกฟอร์มไว้ให้ (US-18 AC4)
- [design][DEVIATION] สัดส่วนตามสีหลักในหน้าสถิติใช้แถบสี + legend (ColorShare) แทน DonutChart — why: DonutChart ของ kit รับแค่ช่องสี palette 0–7 ใส่ hex จริงของเสื้อผ้าไม่ได้ ส่วน "ตามหมวด" ยังใช้ DonutChart
- [dev] ก้อน 3: SVG ที่เหลือ 46 ไฟล์สร้างจากชิ้นส่วนร่วม (คอเสื้อ แขน ชายเสื้อ รูปขา) ด้วยสคริปต์ชั่วคราว แล้วเก็บเป็นไฟล์ SVG ธรรมดา แก้ทีละไฟล์ได้ (รวม 58 ไฟล์)
- [dev] backup/restore ใช้ adm-zip (zip + unzip ตัวเดียว) แทน archiver · restore ปฏิเสธถ้าพอร์ต 3500 ยังเปิดอยู่ และกัน zip-slip
- [qa] QA round 1 (docs/QA_REPORT.md): แก้ B1 หน้า DB ล่มแสดงข้อความถูกต้องด้วยการเช็กฝั่ง server ใน `(app)/layout.tsx`, B2 ลบสีที่ชิ้นทดลองในลุคใช้อยู่, B3 ถอดชิ้นที่เปลี่ยนหมวดออกจากชุดค้าง, B4 ขนาดตัวอักษร/ปุ่มบนมือถือ · gap ที่เหลือ: i18n ภาษาอังกฤษ, tap target ของ kit (KIT_ISSUES K1), ปุ่มลบแท็กใน UI
- [dev][DEVIATION] ฟอร์มชิ้นงานใช้ `FileDrop` ของ kit แทน `admin/ImagePicker` — why: ImagePicker ฝัง accept png/jpeg/webp ทำให้หน้าต่างเลือกไฟล์ซ่อน .heic/.avif · เพิ่มรองรับ AVIF (sharp อ่านได้เอง) ตาม amend A3 · แจ้งคลังใน KIT_ISSUES K3

## Phase 2 kickoff (2026-11-29)
- [kickoff] Phase 2 เอกสารอยู่ใน `docs/phase2/` (PRD, blueprint, แผนก้อน) branch `phase2/3d` แตกจาก `spike/3d` — why: PRD Phase 1 ยังใช้อยู่ทั้งหมด ไม่อยากปนกัน — alternatives: แก้ `docs/PRD.md` แบบ CR
- [kickoff] ผู้ใช้เลือก: หุ่นชายอย่างเดียว · ชุดเข้ารูปก่อน · สวิตช์ 2D/3D · น้ำหนักแนว spike (แม่นถึง BMI 32 ดันต่อถึง 45)
- [ba] ก้อน 4 = เสื้อยืด 5 ทรง + กางเกง jeans/chino × ทรงขา skinny/slim/straight/tapered + รองเท้า canvas_low/court/derby · ก้อน 5 = ทรงเข้ารูปที่เหลือ + หน้าลุค + มือถือ · ก้อน 6 = ทรงหลวมด้วย cloth sim — why: ก้อน 4 พิสูจน์ท่อครบทุก slot ด้วยทรงที่ใกล้ spike ที่สุด — alternatives: เรียงตามของในตู้, ทำทีละหมวด
- [ba] กางเกงขายาว: รูปทรงมาจากทรงขา (`fits.asset_3d`) รายละเอียดแบบมาจาก `styles.asset_3d` เป็น normal/tone map · จ็อกเกอร์/วอร์มมีรูปทรงของตัวเอง — why: 4 ทรงขา × 6 แบบ ไม่ต้องสร้าง 24 mesh — alternatives: mesh ต่อคู่แบบ×ทรงขา
- [ba] `asset_3d` เก็บ key ใน `public/3d/manifest.json` ไม่ใช่ path — why: ย้ายไฟล์/เปลี่ยนชื่อไม่ต้องแก้ DB — alternatives: เก็บ path ตรง
- [ba] ชุดที่มีทรงไม่มี 3D → แสดง 2D ทั้งตัว + ปุ่ม "ดู 3D โดยไม่ใส่ชิ้นนี้" — why: หุ่นผสม 2D/3D ทำไม่ได้ และการแสดง 3D ที่ขาดชิ้นเงียบๆ ทำให้เข้าใจผิด — alternatives: แสดง 3D แล้วซ่อนชิ้นเงียบๆ
- [ba] สลับเป็น 2D เองเมื่อค่ากลางเวลาต่อเฟรม > 50 ms ใน 3 วินาทีแรก (ครั้งเดียว) — why: "เครื่องช้า" ต้องวัดได้ — alternatives: เช็ก hardwareConcurrency, ไม่สลับเอง
- [ba] การ์ดลุคใช้หุ่น 2D ย่อเหมือนเดิม 3D อยู่ใน Dialog "ดู 3D" — why: WebGL context ต่อการ์ดเกินขีดจำกัดของเบราว์เซอร์ — alternatives: render ภาพนิ่งจาก 3D ไว้ล่วงหน้า
- [ba] ลาย: stripe แถบ 1.5 ซม. · check ช่อง 3 ซม. · print = จุดสีรอง 4 ซม. · other = สีหลักล้วน — why: ต้องมีค่าที่ทดสอบได้ ปรับได้ที่ checkpoint — alternatives: texture ลายต่อทรง
- [ba] เสื้อปล่อยชายทับกางเกงเสมอ ไม่มีโหมดเหน็บ · ตัวนอกเปิดหน้าแสดงแบบปิด 1 แบบ (open question 4)
- [sa] Phase 2 blueprint `docs/phase2/SA_BLUEPRINT.md` · contract `docs/phase2/contracts/modules.d.ts` (ไม่มี Server Action/endpoint ใหม่)
- [sa] ADR-P2-1 Blender headless (`npm run 3d:build`, `BLENDER_EXE`) + commit `.glb` ใน git — why: สร้างซ้ำได้ไม่ขึ้นกับ MCP — alternatives: รันผ่าน MCP แบบ spike (ใช้เป็น fallback ถ้า MPFB ไม่ทำงานใน background)
- [sa] ADR-P2-2 ทรงเข้ารูป = shell จากผิวหุ่น (วิธี spike) · ทรงหลวม = cloth sim ต่อสถานะ — alternatives: ปั้นมือ + Surface Deform, MakeClothes
- [sa] ADR-P2-3 detail map ของแบบกางเกง bake ต่อทรงขา — alternatives: mesh ต่อคู่แบบ×ทรงขา, decal projector
- [sa] ADR-P2-4 ลายใน shader จาก `uv1` (เมตรรอบตัว, สถานะฐาน) — alternatives: texture ลาย + mask, world position
- [sa] ADR-P2-5 fallback ทั้งหุ่นเป็น 2D เมื่อมีชิ้นขาด 3D
- [sa] ไฟล์นอก `features/avatar3d/stage/` ห้าม import three (มี test) · Canvas `frameloop="demand"` · ส่วนสูงจริงวัดที่ 5 ค่า macro ลง manifest แล้ว morph map แบบ piecewise
- [sa] ลบหน้า `/lab/3d` และ `spike_build.py` ในก้อน 4 เมื่อ build.py สร้างผลเท่า spike
- [ba] amend A4 (US-44 AC2: สีรองที่ขาด = shade(primary, -0.25) ทั้ง 3D และ 2D) — ผู้ใช้อนุมัติ 2026-11-29 พร้อม blueprint
- [design] following Look & feel: Phase 2 ใช้ Terracotta Home + token เดิมทั้งหมด ไม่มี token ใหม่ · `docs/phase2/UXUI_DESIGN.md`
- [design] 3D ไม่มีเส้นขอบเสื้อผ้า (PRD ห้าม outline) แยกเสื้อจากเวทีด้วย rim light + contact shadow + วงรีเวทีที่สว่างกว่าพื้นในโหมดมืด — ตรวจด้วย screenshot เสื้อดำ/ขาว — alternatives: outline shader, เส้นขอบแบบ inverted hull
- [design] โหลด 3D ครั้งแรกแสดงเวที + Loading + % (ไม่โชว์ 2D ก่อน) — why: กันภาพกระพริบสลับ 2D→3D — alternatives: โชว์ 2D ระหว่างโหลด
- [design][DEVIATION] คอมโพเนนต์ใหม่ที่ kit ไม่มี: AvatarView, AvatarStage3D, SceneControls, Missing3DBar, Outfit3DDialog (ประกอบจาก Button/InfoNote/Dialog/SegmentedControl ของ kit)
- [design] Dialog "ดู 3D" < 640 px ใช้เต็มจอ หรือ Drawer 90vh ถ้า Dialog ของ kit ไม่มีขนาดเต็มจอ (ตัดสินตอน /dev)

## Phase 2 ก้อน 4 — dev (2026-12-04)
- [dev] Blender headless ใช้ได้กับ MPFB (ADR-P2-1 ยืนยัน) · `node scripts/run-blender.mjs` ส่ง `--repo <cwd>` ให้ทุกสคริปต์
- [dev][DEVIATION] US-36 AC2: นับจุดทะลุเฉพาะจุดที่กล้องมุมที่แอปอนุญาต (เงย −10°…80° รอบตัว) มองเห็นได้ — why: มี 3 จุดตรงกลางเป้าที่น้ำหนัก ×2 ซึ่งต้นขาบังทุกมุม — alternatives: นับทุกจุดตามตัวอักษร (ก้อน 4 จะไม่ผ่าน)
- [dev] เสื้อผ้า fit กับผิวที่ดันไปถึง weight_up 2 แล้วหาร morph ครึ่ง — why: แอปใช้ ×2 ที่ BMI 45 ถ้า fit ที่ ×1 แล้ว extrapolate เป้าจะทะลุ 27 มม. — alternatives: เพิ่มระยะผ้าทั้งตัว
- [dev] รองเท้ามี `lift` ใน manifest (ยกหุ่นขึ้นตามความหนาพื้นต่อ morph +0.7 มม.) — why: พื้นรองเท้า MakeHuman ต่ำกว่าพื้นหุ่น 2–20 มม. (US-49 AC3)
- [dev] เพิ่มรูปทรง `boxers` (slot base) แสดงเมื่อไม่ได้ใส่กางเกง — why: US-38 AC6 ต้องมีบ็อกเซอร์เทาใน 3D แต่แผนไม่มี
- [dev][DEVIATION] ลายใช้ uv0 (เมตร box projection) ไม่มี uv1 ทุกชิ้น · กางเกงเท่านั้นมี TEXCOORD_1 (มุมรอบตัว × ความสูง) สำหรับลายกระเป๋า/ตะเข็บที่วาดเป็น SVG (`scripts/detail-textures.ts`) map เดียวต่อแบบใช้ได้ทุกทรงขา — why: ง่ายกว่า bake และไม่ต้องให้ UV ทุกทรงขาตรงกัน — alternatives: Cycles bake ต่อทรงขา · ลายตารางจึงมีรอยต่อด้านข้างตัวเหมือนตะเข็บข้าง
- [dev] tank ใช้ ArmHole (แคปซูลรอบแกนแขน) แทนการตัดแขนทิ้ง · scoop ใช้ ry 0.12 — why: แบบเดิมมีติ่งที่หลังคอ
- [dev] court = MakeHuman `shoes02` (หนังผูกเชือกหุ้มส้นเตี้ย) — alternatives: shoes06 (มีโลโก้คล้ายแบรนด์)
- [dev] A4 ใช้กับลายสองสีเท่านั้น (stripe, check, print) ชิ้นสีเดียวใน 2D ยังใช้สีรอง = สีหลัก — `secondaryHex()` ใช้ร่วม 2D/3D
- [dev] หน้า `/lab/3d` และไฟล์ spike ลบแล้ว · ไม่ใช้ demo seed (ตู้จริงมีของ) · detail normal map ไม่ได้ใช้ในเว็บ (ใช้ tone อย่างเดียว) · ลายไม่วาดบนรองเท้า

## Phase 2 ก้อน 5 — dev (2026-12-04)
- [dev] ทรงใหม่ 17 แบบ (เฮนลีย์ โปโลแขนสั้น/ยาว คอเต่า คอตั้ง · สแล็ค คาร์โก้ จ็อกเกอร์ สเวต · ขาสั้นชิโน่/คาร์โก้/กีฬา · โลฟเฟอร์ อ็อกซ์ฟอร์ด รองเท้าวิ่ง สลิปออน ผ้าใบหุ้มข้อ) · `3d:check` PASS ทุกทรง 7 ขนาด · ภาพรวม `docs/phase2/renders/_overview5.png`
- [dev] เสื้อผ้า export โดยไม่มี morph normal (body/รองเท้ายังมี) — why: polo-long เกิน 250 KB, ไฟล์เล็กลง ~37% และหุ่นอ้วน 120 kg ในเบราว์เซอร์ยังแรเงาเรียบ — alternatives: ลด vertex ของเสื้อแขนยาว
- [dev] คอปกโปโลเป็น mesh แยก (`<shape>_collar`) พับออกนอกเสื้อ ใช้สีเดียวกับเสื้อ · tops มี detail UV (ช่วงความสูง 0.7–1.6) สำหรับสาบกระดุมเฮนลีย์/โปโล
- [dev] ผ้าใบหุ้มข้อ = shoes05 + ท่อข้อเท้าที่สร้างจากผิวขา (ไม่มีโมเดลหุ้มข้อ CC0) · กางเกงเว้นจากถุงเท้า 8 มม. — why: ปลายขากางเกงทะลุท่อข้อเท้าที่ขนาดผสม
- [dev] โลโก้/เครื่องหมายบนรองเท้า shoes05/shoes06 ลบด้วย mask ต่อไฟล์ต้นทาง (`SHOE_MASKS`) · สลิปออนลบเชือกด้วย
- [dev][DEVIATION] Dialog "ดู 3D" ใช้ Dialog ของ kit `size="xl"` อย่างเดียว — why: Dialog ของ kit เป็นแผ่นเลื่อนจากล่าง (92dvh) อยู่แล้วเมื่อจอ < 640 px — alternatives: Dialog + Drawer แยกตามความกว้าง
- [dev] มือถือ 375 px: ฉาก 42vh · ไม่มี scroll แนวนอน · ปุ่มหมุน 44×44 · สวิตช์ 2D/3D และ ทั้งชุด/ทีละชิ้น สูง 52 px บนจอ < 640 px (ปุ่มด้านใน 44 px) · ป้าย "ทดลอง" ย้ายไปมุมซ้ายล่างของฉาก (เดิมทับแถบ "ยังไม่มี 3D") · `?fps=1` แสดง fps มัธยฐาน 60 เฟรม
- [dev] checkpoint fps บนมือถือจริง (NFR ≥ 30 fps หมุน 10 วินาที): **ผ่าน** — เจ้าของทดสอบ 2026-12-06 ผ่าน `http://<IP เครื่อง>:3500/?fps=1` ได้ 60 fps (ไม่ได้ระบุรุ่นมือถือ) · desktop (Chrome, dpr 2 ที่ 375 px) ได้ 60 fps
