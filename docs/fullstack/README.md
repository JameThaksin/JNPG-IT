# เอกสารส่งงาน Full Stack Mini Project (30%) — JNPG IT

| ไฟล์ | เนื้อหา |
|---|---|
| [FINAL_REPORT.md](FINAL_REPORT.md) | รายงานสรุป: สิ่งที่แก้ คำสั่งที่รันและผลจริง สิ่งที่ยังค้าง สถานะ READY / NOT READY |
| [DEMO_SCRIPT.md](DEMO_SCRIPT.md) | สคริปต์สาธิต 7 นาที + เตรียมตอบคำถาม 3 นาที |
| [MEMBER_CHECKLIST.md](MEMBER_CHECKLIST.md) | งานที่สมาชิกแต่ละคนต้องทำเอง (commit, ภาพหน้าจอ, วิดีโอ) |
| [WIREFRAME.md](WIREFRAME.md) | โครงหน้าเว็บหลัก (ภาพหน้าจอปัจจุบัน ไม่ใช่ wireframe ต้นฉบับ) |
| [postman/](postman/) | Postman collection + environment template (ไม่มี secret) |
| [evidence/](evidence/) | ผลทดสอบจริง: `http-crud-run.json`, `browser-run.txt`, ภาพหน้าจอเว็บ `screens/` |

## ตารางเทียบข้อกำหนด (Compliance matrix)

สถานะ: **PASS** = ทดสอบแล้วผ่านจริง · **TEAM** = ทีมต้องทำเอง (ผมทำแทนไม่ได้หรือไม่ควรทำแทน)

| ข้อกำหนดในโจทย์ | สถานะ | หลักฐานในโค้ด | หลักฐานการทดสอบ |
|---|---|---|---|
| ข้อมูลหลัก 1 ชุด ≥ 4 ฟิลด์ | PASS | `apps/api/src/models/Product.ts` (Mongoose Schema/Model) | `evidence/http-crud-run.json` (mongodb) |
| ≥ 3 หน้า: หน้าแรก, รายการ, ฟอร์มเพิ่ม/แก้ไข | PASS | `apps/web/src/App.tsx` (`/`, `/products`, `/admin/products`, `/admin/products/new`, `/admin/products/:id/edit`) | `screens/d01`, `d02`, `d03`, `d05`, `d07` |
| Bootstrap Navbar + Grid, มือถือ/คอม | PASS | `SiteNav.tsx` (`navbar navbar-expand-lg`), `row`/`col-*` ในหน้า | `screens/d01_home_1280`, `m01_home_375`, `m02_navbar_open_375`, `m03`, `m04` (ไม่มี horizontal scroll ที่ 375px) |
| ฟอร์มรับข้อมูล + JavaScript/DOM | PASS | `ProductsPage.tsx` (`form.checkValidity()`, `classList.add('was-validated')`, `querySelector(':invalid').focus()`), `SiteNav.tsx` (`document.addEventListener`) | `screens/d04_form_new_validation_1280`, `browser-run.txt` |
| Node.js + Express | PASS | `apps/api/src/app.ts`, `index.ts` | `npm test` |
| express.static จากโฟลเดอร์ `public` | PASS | `vite.config.ts` (`outDir: ../api/public`), `app.ts` (`express.static(publicDir)`) | `static.unit.test.ts`, `http-crud-run.json` (asset + deep link + API 404) |
| req.body (JSON) | PASS | `routes/admin.ts` (`parse(A.ProductCreate, req.body)`) | FS2, FS3 |
| REST API GET, POST, PUT, DELETE | PASS | `routes/admin.ts` `/api/admin/products`, `/api/admin/products/:id` | FS2 + `http-crud-run.json` + Network ใน `browser-run.txt` |
| Path parameter `/products/:id` | PASS | `req.params.id` ใน `routes/admin.ts` | FS2/FS3 |
| หน้าเว็บเรียกใช้ API ทั้ง 4 method | PASS | ฟอร์ม: POST (เพิ่ม), PUT (แก้ไข); รายการ: GET, DELETE | `browser-run.txt` (Network: POST 201, PUT 200, DELETE 200) |
| MongoDB อ่าน/เขียนจริง | PASS | Mongoose `Product.create`, `updateOne`, `findOneAndDelete` | `http-crud-run.json` (ค่าก่อน/หลังจาก MongoDB, `countDocuments({_id})=0`) |
| ข้อมูลยังอยู่หลัง restart server | PASS | – | `http-crud-run.json` (หยุด server แล้วเปิดใหม่ ไม่ได้ seed ซ้ำ), FS8 |
| GitHub: repo เดียว, README | PASS | `README.md` (ภาษาไทย: ติดตั้ง/รัน, สมาชิก, API) | ตรวจ clean install จาก ZIP แล้ว (ดู FINAL_REPORT) |
| GitHub: สมาชิกทุกคนมี commit ของตนเอง | **TEAM** | ปัจจุบันมี commit จาก 1 ใน 4 คน (+ `JNPG Dev`, `Claude`) | [MEMBER_CHECKLIST.md](MEMBER_CHECKLIST.md) |
| README: หน้าที่ของสมาชิก | **TEAM** | ยังเป็น TODO | ทีมกรอก |
| ภาพ Postman ครบ GET, POST, PUT, DELETE | **TEAM** | collection พร้อมแล้วใน `postman/` | ต้องเปิด Postman จริงแล้วถ่ายภาพ |
| ภาพ MongoDB collection ≥ 5 รายการ | **TEAM** | ฐาน `jnpg_dev` มีสินค้า 30 รายการ | ถ่ายจาก Atlas Data Explorer / Compass (ปิด URI) |
| วิดีโอ YouTube (ชื่อกลุ่ม, ทุกคนพูด) | **TEAM** | `DEMO_SCRIPT.md` | – |
