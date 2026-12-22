# รายงานสรุป Full Stack compliance — JNPG IT

วันที่ 22–23 ธ.ค. 2569 · branch `feature/fullstack-compliance` (ต่อจาก `feature/R09-plesk-deploy` 2df57ed) · ฐานข้อมูลที่ใช้ทดสอบ: `jnpg_dev` และ `jnpg_test_*` (ไม่ได้แตะ `jnpg_beta`)

## สรุป

ส่วนโค้ดครบตามโจทย์และทดสอบผ่านจริงแล้ว ได้แก่ REST API ครบ GET/POST/PUT/DELETE บน `/api/admin/products/:id`, DELETE เป็น Hard Delete, Express เสิร์ฟหน้าเว็บจากโฟลเดอร์ `public` ด้วย `express.static`, ฟอร์มเพิ่ม/แก้ไขมี URL ของตัวเอง, ตรวจฟอร์มด้วย DOM และ README ภาษาไทย

**สถานะ: NOT READY สำหรับการส่ง** เพราะยังขาดงานที่ทีมต้องทำเอง ได้แก่ commit ของสมาชิกอีก 3 คน, หน้าที่ของสมาชิกใน README, ภาพ Postman 4 method, ภาพ MongoDB และวิดีโอ อีกทั้ง branch นี้ยังไม่ได้ push/merge (รอผู้ใช้อนุมัติ) ดูรายละเอียดที่ [MEMBER_CHECKLIST.md](MEMBER_CHECKLIST.md) และตารางที่ [README.md](README.md)

## ไฟล์ที่เปลี่ยนและเหตุผล

| ไฟล์ | เปลี่ยนอะไร | เพราะ |
|---|---|---|
| `apps/api/src/routes/admin.ts` | เพิ่ม `PUT /products/:id`, เปลี่ยน DELETE ให้เรียก hard delete, restore เรียกฟังก์ชันใหม่ | โจทย์บังคับให้มี PUT และ DELETE ต้องลบจริง |
| `apps/api/src/services/admin.ts` | `ProductReplace` (Zod, `.strict()`, ต้องส่งครบทุกฟิลด์), `adminReplaceProduct`, `adminDeleteProduct` (transaction: `findOneAndDelete` + ดึงรายการออกจากตะกร้า), `adminRestoreProduct` | full update ที่ไม่ยอมให้แก้ฟิลด์ของระบบ และ hard delete ที่ไม่ทำให้ข้อมูลอื่นเสีย |
| `apps/api/src/services/images.ts` | `deleteImageIfUnreferenced` | ลบรูป GridFS เฉพาะรูปที่อัปโหลดจาก Admin และไม่มีใครใช้แล้ว |
| `apps/api/src/services/shop.ts` | ตะกร้าตัดรายการของสินค้าที่ถูกลบออก, checkout ตอบ `409 PRODUCT_REMOVED` และเอารายการนั้นออก | เดิมถ้ามีรายการค้างในตะกร้า จะ checkout ไม่ได้ตลอด |
| `apps/api/src/app.ts`, `index.ts`, `seed/e2eScreens.ts` | `createApp({ publicDir })` และ `express.static(publicDir)` ชี้ไปที่ `apps/api/public` | โจทย์: เสิร์ฟหน้าเว็บจากโฟลเดอร์ public |
| `apps/web/vite.config.ts`, `.gitignore` | `build.outDir = ../api/public` (ไฟล์ generate ไม่ commit) | เหมือนข้างบน และไม่เขียนทับ `apps/web/public` ที่เป็นต้นฉบับ |
| `scripts/package-plesk.mjs`, `app.js`, `docs/DEPLOY_PLESK.md`, `SECURITY_MODEL.md` | อ้าง `apps/api/public` แทน `apps/web/dist` | ให้ Plesk packaging ใช้ได้ต่อ (ไม่ได้ deploy) |
| `apps/web/src/App.tsx`, `admin/ProductsPage.tsx` | route `/admin/products/new` และ `/admin/products/:id/edit` ใช้ `ProductForm` เดิม, ฟอร์มแก้ไขส่ง PUT, ตรวจฟอร์มด้วย `checkValidity()` + `was-validated`, ปุ่มลบถามยืนยัน "ลบถาวร" | โจทย์: หน้าฟอร์ม, JS/DOM, หน้าเว็บเรียก PUT/DELETE |
| `apps/api/test/fullstack.test.ts` (ใหม่), `static.unit.test.ts` (ใหม่), `r05.test.ts`, `r05fix03.test.ts` | ทดสอบ CRUD, PUT validation, auth/CSRF, hard delete, race, GridFS, restart, static | AGENTS.md: ทุก behaviour change ต้องมี test |
| `docs/decisions/ADR-003-PRODUCT-HARD-DELETE.md`, `API_CONTRACTS.md`, `DATABASE_DESIGN.md`, `SYSTEM_REQUIREMENTS.md` | บันทึกการเปลี่ยนเป็น hard delete (BR-10/REQ-E05 ถูกแทนที่) | AGENTS.md: การเปลี่ยนสถาปัตยกรรมต้องมี ADR |
| `README.md`, `docs/fullstack/*` | README ภาษาไทย, เอกสารส่งงาน, Postman, หลักฐาน | โจทย์: README, หลักฐานการส่ง |

## คำสั่งที่รันและผลจริง (บน Windows, Node v26.13.1, npm 11.20.0)

| คำสั่ง | ผล |
|---|---|
| `npm run typecheck` | exit 0 |
| `npm run build` | exit 0 (สร้าง `apps/api/public/index.html`, `assets/`, `brand/`) |
| `npm run test:unit` | exit 0 — 33 tests, 33 pass |
| `npm test` (Atlas, ฐาน `jnpg_test_smoke/_r05/_search/_cutouts/_fullstack` แต่ละไฟล์ลบฐานของตัวเองหลังจบ) | exit 0 — **74 tests, 74 pass, 0 fail** |
| HTTP กับ server ที่ build จริง + `jnpg_dev` (`evidence/http-crud-run.json`) | login 200 → GET list 200 → **POST 201** → GET /:id 200 → **PUT 200** → PUT ขาดฟิลด์ 400 → PUT id ผิด 400 → **หยุดและเปิด server ใหม่** → GET /:id 200 (ค่าที่แก้ยังอยู่) → **DELETE 200** → `countDocuments({_id}) = 0` → GET 404 → ค้นหา 0 รายการ → DELETE ซ้ำ 404 → `/`, `/products`, `/admin/products`, `/admin/products/new`, `/admin/products/:id/edit` 200 HTML → asset 200 → `/api/does-not-exist` 404 JSON · จำนวนสินค้า 30 ก่อนและหลังเท่ากัน |
| Browser (Playwright, `evidence/browser-run.txt`, `evidence/screens/`) | ฟอร์มว่างถูกบล็อกด้วย DOM validation (5 ช่อง) → POST 201 → PUT 200 (เห็นใน Network) → DELETE 200 → MongoDB ไม่พบ SKU · มือถือ 375px ไม่มี horizontal scroll · reload deep link ได้ |
| Clean install จาก ZIP (แตกไฟล์ในโฟลเดอร์ใหม่) | `npm ci` exit 0 (224 packages) → typecheck 0 → build 0 → test:unit 33/33 → `npm start` ตอบ `/api/health` 200, `/` 200 HTML, `/api/nope` 404 JSON |
| `npm audit` | exit 1 — 6 ช่องโหว่ (critical: mongoose/mongodb, high: playwright, zod, react-router; moderate: react-router-dom) **ยังไม่แก้** เพราะต้องอัปเดต dependency บางตัวเป็น major version ใกล้วันส่ง ดูข้อเสนอด้านล่าง |

ไม่ได้รัน: ESLint (repo ไม่มี lint script), Postman GUI, การทดสอบบน Plesk/Render (ไม่ได้ deploy)

ข้อมูลที่ใช้ทดสอบ: บัญชี admin ชั่วคราวที่สร้างใน `jnpg_dev` ถูกลบพร้อม session หลังทดสอบ สินค้าทดสอบ (`FS-DEMO-*`, `FS-UI-*`) ถูกลบด้วย DELETE ระหว่างทดสอบ จึงไม่มีข้อมูลค้างใน `jnpg_dev`

## Hard Delete: invariant ที่ตรวจแล้ว

| เรื่อง | วิธีจัดการ | Test |
|---|---|---|
| ออเดอร์เดิม | ไม่แตะ ออเดอร์เก็บ snapshot (sku/name/price/qty) หน้าออเดอร์อ่านจาก snapshot และยกเลิกออเดอร์ได้ | FS4, r05 #6 |
| ตะกร้า | ดึงรายการออกจากทุกตะกร้าใน transaction เดียวกับการลบ รายการที่หลุดมาจะถูกตัดตอนเปิดตะกร้าหรือ checkout | FS4, FS5 |
| checkout ชนกับการลบ | ทั้งสองฝั่งเขียน product/cart เดียวกันใน transaction ฝั่งที่แพ้จะ retry ผลคือได้ออเดอร์ที่ถูกต้อง หรือ checkout ล้มเหลวโดยไม่สร้างออเดอร์ | FS6 (4 รอบ) |
| ค้นหา | invalidate cache หลัง commit | FS4, S5 |
| GridFS | ลบเฉพาะรูปที่อัปโหลดจาก Admin และไม่มี product/promotion/cut-out อ้างถึง รูป seed ยังอยู่ | FS7 |
| ตัวนับหมวดหมู่ | `activeProductCount` ไม่ได้ถูกใช้หรืออัปเดตโดย Admin CRUD (นับสดด้วย `$lookup`) จึงไม่ต้องแก้ | – |
| สินค้าที่ soft-delete ไว้เดิม | ไม่ลบทิ้งแบบ bulk และยังกู้คืนได้ | – |

ข้อจำกัดที่ทราบ: ถ้าแอดมินสร้างสินค้าใหม่ที่ใช้รูปเดียวกับสินค้าที่กำลังถูกลบ ในเสี้ยววินาทีเดียวกัน รูปอาจถูกลบและสินค้าใหม่จะแสดงรูป placeholder โอกาสเกิดต่ำมากและไม่มีข้อมูลเสียหาย

## Security notes

- ไม่ได้เปิด admin API ให้สาธารณะ ทุก method ยังต้องมี session และ CSRF (FS1: 401/403)
- PUT ปฏิเสธฟิลด์ที่ระบบเป็นเจ้าของ (`inventoryRevision`, `deletedAt`, `_id` ฯลฯ) และ id ที่ผิดรูปแบบ
- ไม่ได้ commit `.env`, `atlas-credentials.env` หรือ database export ไฟล์หลักฐานไม่มี URI รหัสผ่าน cookie หรือ token และ Postman environment เป็น template ว่าง
- ZIP สร้างด้วย `git archive` จึงมีเฉพาะไฟล์ที่ git track ไม่มี `node_modules`, `.git`, `.env` หรือข้อมูลจาก `jnpg_beta` (ต่างจาก ZIP รอบก่อน)
- ข้อเสนอ (ยังไม่ได้ทำ): หลังส่งงาน ลองรัน `npm audit fix` (ไม่ใช้ `--force`) แล้วทดสอบใหม่ ส่วน zod 4 และ react-router 7 เป็น major upgrade ควรทำเป็นงานแยก

## ไฟล์ส่งงาน

- ZIP: `C:\Users\Slowl\OneDrive\เดสก์ท็อป\JNPG-IT-FullStack-Submission-<commit>.zip` (ไฟล์เดิม `JNPG-IT-Submission.zip` ไม่ถูกแก้ไข)
- README: `README.md` · เอกสาร: `docs/fullstack/`

## สิ่งที่ยังค้าง / ต้องให้ผู้ใช้ตัดสินใจ

1. อนุมัติ push branch `feature/fullstack-compliance` และเปิด PR เข้า `main` (branch นี้มี commit R09 ที่ยังไม่อยู่ใน `main` รวมมาด้วย)
2. สมาชิกแต่ละคน commit งานของตัวเองและเติมหน้าที่ใน README (ผมไม่ทราบหน้าที่จริง)
3. ภาพ Postman 4 method, ภาพ MongoDB ≥ 5 รายการ และวิดีโอ YouTube
4. ตรวจว่า Progress-1/Progress-2 ส่งแล้วหรือยัง
5. ข้อที่ยังไม่ชัดในโจทย์หน้า 5 (เช่น ขนาดทีมกับจำนวนข้อมูลหลัก) ถ้ามีผลต่อการส่ง ให้ถามอาจารย์
6. หลังจาก merge แล้ว commit ที่อยู่ใน ZIP กับใน GitHub ควรตรงกัน ถ้าแก้อะไรเพิ่มต้องสร้าง ZIP ใหม่
