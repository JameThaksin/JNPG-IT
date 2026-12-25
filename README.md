# JNPG IT — ร้านค้าออนไลน์อุปกรณ์ IT (Full Stack Mini Project)

เว็บแอปพลิเคชันแบบ Full Stack สำหรับร้านขายอุปกรณ์ต่อพ่วงคอมพิวเตอร์ เช่น จอ เมาส์ คีย์บอร์ด หูฟัง และไมโครโฟน ผู้ดูแลระบบ **เพิ่ม ดู แก้ไข และลบสินค้า** ผ่านหน้าเว็บได้ และข้อมูลถูกเก็บใน MongoDB จริง
เป็น **ร้านจำลองสำหรับงานในรายวิชา** ราคาและสต็อกเป็นข้อมูลตัวอย่าง ไม่มีการขายหรือชำระเงินจริง

| ส่วน | เทคโนโลยี |
|---|---|
| Frontend | React 18 + Vite + TypeScript, **Bootstrap 5** (Navbar, Grid), React Router |
| Backend | **Node.js + Express** (REST API, `req.body`, path parameter `/:id`, `express.static`) |
| Database | **MongoDB** (Atlas หรือ replica set ในเครื่อง) ผ่าน **Mongoose** (Schema/Model), GridFS สำหรับรูป |

- ข้อมูลหลัก: **สินค้า (Product)** — Schema อยู่ที่ [`apps/api/src/models/Product.ts`](apps/api/src/models/Product.ts) มีฟิลด์ `sku, name, brand, description, priceSatang, stock, categoryId, imageFileId, specs` ฯลฯ (ราคาเก็บเป็นสตางค์แบบจำนวนเต็ม)
- เอกสารส่งงาน หลักฐาน และสคริปต์สาธิตอยู่ที่ [`docs/fullstack/`](docs/fullstack/README.md)

## หน้าเว็บหลัก

| หน้า | URL | หมายเหตุ |
|---|---|---|
| หน้าแรก | `/` | Navbar + แบนเนอร์ + สินค้าแนะนำ |
| รายการสินค้า (หน้าร้าน) | `/products` | ค้นหา กรอง เรียง แสดงแบบ Grid |
| รายการสินค้า (ผู้ดูแล) | `/admin/products` | ตาราง ค้นหา ลบ |
| ฟอร์มเพิ่มสินค้า | `/admin/products/new` | ส่ง `POST` |
| ฟอร์มแก้ไขสินค้า | `/admin/products/:id/edit` | ส่ง `PUT` |

JavaScript/DOM: ฟอร์มสินค้าตรวจข้อมูลก่อนส่งด้วย `form.checkValidity()` และ `classList.add('was-validated')` ([`ProductsPage.tsx`](apps/web/src/admin/ProductsPage.tsx)) ส่วน Navbar ใช้ `document.addEventListener` ปิดเมนูเมื่อคลิกข้างนอกหรือกด Esc ([`SiteNav.tsx`](apps/web/src/components/SiteNav.tsx))

## สิ่งที่ต้องมี

- Node.js 20 ขึ้นไป (ทดสอบแล้วกับ Node 26) และ npm
- MongoDB แบบ **replica set** เพราะการสั่งซื้อและการลบสินค้าใช้ transaction ใช้ได้ 2 แบบ
  - **MongoDB Atlas** (เป็น replica set อยู่แล้ว) และต้องเพิ่ม IP ของเครื่องใน Atlas → Network Access
  - หรือ Docker ในเครื่อง:
    ```bash
    docker run -d --name jnpg-mongo -p 127.0.0.1:27017:27017 mongo:8 --replSet rs0 --bind_ip_all
    docker exec jnpg-mongo mongosh --quiet --eval 'rs.initiate({_id:"rs0",members:[{_id:0,host:"localhost:27017"}]})'
    ```

## ติดตั้งและรัน

```bash
# 1) ติดตั้ง dependency ตาม package-lock.json
npm ci

# 2) ตั้งค่า (ห้าม commit ไฟล์ .env)
cp .env.example .env          # Windows: copy .env.example .env
#    แก้ MONGODB_URI ให้เป็นของคุณเอง และ MONGODB_DB_NAME=jnpg_dev (ฐานสำหรับพัฒนา)

# 3) ข้อมูลตัวอย่างสำหรับฐาน dev เท่านั้น (insert-only รันซ้ำได้)
npm run seed                  # หมวดหมู่ 5 รายการ สินค้า 30 รายการ โปรโมชัน 1 รายการ
npm run images:import         # เก็บรูปสินค้าใน GridFS
npm run admin:create -- <ชื่อผู้ใช้>   # สร้างบัญชีผู้ดูแล (ระบบจะถามรหัสผ่าน ไม่ต้องพิมพ์ในคำสั่ง)

# 4) build แล้ว start
npm run build                 # build หน้าเว็บไปที่ apps/api/public และ build API ไปที่ apps/api/dist
npm start                     # http://localhost:4000 (Express เสิร์ฟทั้ง API และหน้าเว็บ)
```

โหมดพัฒนา (hot reload): เปิด 2 terminal รัน `npm run dev:api` (port 4000) และ `npm run dev:web` (http://localhost:5173 ส่งต่อ `/api` ไปที่ 4000)

**express.static จากโฟลเดอร์ public:** `npm run build` ให้ Vite สร้างไฟล์หน้าเว็บไว้ที่ `apps/api/public/` ซึ่งเป็นไฟล์ที่ generate ขึ้นและไม่อยู่ใน git จากนั้น Express เสิร์ฟด้วย `express.static(publicDir)` ([`apps/api/src/app.ts`](apps/api/src/app.ts)) ไฟล์ต้นฉบับของรูป/โลโก้อยู่ที่ `apps/web/public/` และจะถูกคัดลอกไปตอน build

## คำสั่งตรวจสอบ

| คำสั่ง | ทำอะไร |
|---|---|
| `npm run typecheck` | ตรวจ TypeScript ทั้ง API และเว็บ |
| `npm run test:unit` | unit test ที่ไม่ต้องใช้ฐานข้อมูล |
| `npm test` | ทดสอบ API กับ MongoDB จริง ต้องตั้ง `MONGODB_URI` ใน environment ก่อน แต่ละไฟล์ใช้ฐาน `jnpg_test_*` ของตัวเอง และลบทิ้งหลังทดสอบเสร็จ (มีตัวกันไม่ให้ลบฐานอื่น) |
| `npm run build` | build ทั้งหมด |

## REST API ของข้อมูลหลัก (สินค้า)

Resource หลักคือ `/api/admin/products` ต้อง login เป็นผู้ดูแลก่อน คำขอที่แก้ไขข้อมูลต้องส่ง header `X-CSRF-Token` ด้วย body เป็น JSON (`Content-Type: application/json`) และใช้ `req.body`

| Method | Path | Body | ผลลัพธ์ |
|---|---|---|---|
| `POST` | `/api/auth/login` | `{ "username", "password" }` | `200` ตั้ง cookie `jnpg_admin` และคืนค่า `csrfToken` · `401` รหัสผิด |
| `GET` | `/api/admin/products?q=&category=&status=&page=&limit=` | – | `200 { data: [...], meta }` |
| `GET` | `/api/admin/products/:id` | – | `200 { data }` · `404` |
| `POST` | `/api/admin/products` | `{ sku, name, brand, description, priceSatang, stock, categoryId, specs?, searchKeywords?, imageFileId? }` | `201 { data }` · `400` ข้อมูลไม่ถูกต้อง · `409 DUPLICATE_SKU` |
| `PUT` | `/api/admin/products/:id` | ทุกฟิลด์ที่แก้ได้ (เหมือน POST และต้องมี `imageFileId` เป็น id หรือ `null`) | `200 { data }` · `400` (ขาดฟิลด์ ส่งฟิลด์ที่ระบบเป็นเจ้าของ หรือ id ผิดรูปแบบ) · `404` · `409` |
| `PATCH` | `/api/admin/products/:id` | บางฟิลด์ | `200` (เก็บไว้ให้ระบบเดิมใช้ได้) |
| `DELETE` | `/api/admin/products/:id` | – | `200 { data: { deleted: true, ... } }` **ลบออกจาก MongoDB ถาวร** · `404` |
| `POST` | `/api/auth/logout` | – | `204` |

ถ้าไม่ได้ login จะได้ `401` ถ้าไม่ส่ง CSRF token จะได้ `403` การลบเป็น **Hard Delete** ([ADR-003](docs/decisions/ADR-003-PRODUCT-HARD-DELETE.md)) ออเดอร์เดิมยังแสดงได้ครบเพราะเก็บข้อมูลสินค้าไว้ในออเดอร์ตั้งแต่ตอนสั่งซื้อ (snapshot) และระบบจะลบรายการนั้นออกจากตะกร้าทุกใบให้ด้วย

API หน้าร้าน (ไม่ต้อง login): `GET /api/health`, `GET /api/categories`, `GET /api/products?q=&category=&sort=&page=&limit=`, `GET /api/products/:idOrSku`, `GET /api/products/suggest?q=`, `GET /api/promotions`, `GET /api/images/:id`, ตะกร้า `GET /api/cart`, `POST /api/cart/items`, `PUT|DELETE /api/cart/items/:productId`, `POST /api/checkout`, `GET /api/orders/:orderNo`

Postman collection และ environment template (ไม่มี secret): [`docs/fullstack/postman/`](docs/fullstack/postman/)

## สมาชิกและหน้าที่

| สมาชิก | หน้าที่ | Commit |
|---|---|---|
| THAKSIN SAARDAIAM | หัวหน้าทีม, Frontend และ Backend (React, Express REST API, express.static) | [commits](https://github.com/JameThaksin/JNPG-IT/commits?author=JameThaksin) |
| Sirapat Chuaysong | ออกแบบ UX/UI (Bootstrap Navbar, Grid, responsive, ตรวจฟอร์มด้วย DOM, wireframe) | [commits](https://github.com/JameThaksin/JNPG-IT/commits?author=nussirapat) |
| CHONTIDAPORN BOONBANJOB | เตรียมข้อมูลสินค้า หมวดหมู่ และโปรโมชันการขาย (seed data, รูปสินค้าใน GridFS, หน้าจัดการโปรโมชัน) | [commits](https://github.com/JameThaksin/JNPG-IT/commits?author=slowlifejg-star) |
| NATTAWU TSAEDIAW | Database (Mongoose Schema, MongoDB Atlas, CRUD, ภาพ MongoDB และ Postman) | [commits](https://github.com/JameThaksin/JNPG-IT/commits?author=skywanttolove) |

> โจทย์กำหนดให้ **สมาชิกทุกคนมี commit ของตนเอง** แต่ละคนต้อง commit งานส่วนที่ตนรับผิดชอบด้วยบัญชี GitHub ของตัวเอง ดูรายการได้ที่ [`docs/fullstack/MEMBER_CHECKLIST.md`](docs/fullstack/MEMBER_CHECKLIST.md)
> นอกจากนี้ยังมี commit ในชื่อ `JNPG Dev` และ `Claude` (งานที่ทำด้วยเครื่องมือ AI) ทีมควรระบุว่าเป็นของสมาชิกคนใด

## แก้ปัญหาที่พบบ่อย

| อาการ | วิธีแก้ |
|---|---|
| `MongooseServerSelectionError` / เชื่อม Atlas ไม่ได้ | เพิ่ม IP ปัจจุบันใน Atlas → Network Access และตรวจ `MONGODB_URI` ใน `.env` |
| `Transaction numbers are only allowed on a replica set` | MongoDB ในเครื่องต้องเปิดแบบ replica set (`--replSet rs0` + `rs.initiate`) |
| `Invalid environment configuration: MONGODB_URI` | ยังไม่ได้สร้าง `.env` หรือยังไม่ได้ตั้งค่า |
| เปิด http://localhost:4000 แล้วเห็นแต่ JSON / หน้าเว็บไม่ขึ้น | ยังไม่ได้ `npm run build` (ต้องมี `apps/api/public/index.html`) |
| `npm test` ต่อ `127.0.0.1:27017` | ตั้ง `MONGODB_URI` ใน environment ของ terminal ก่อนรัน test |
| Admin ได้ `403 CSRF` | ส่ง header `X-CSRF-Token` ด้วยค่า `csrfToken` ที่ได้ตอน login |
| Port 4000 ถูกใช้อยู่ | ตั้ง `PORT=4001` ใน `.env` |

## เอกสารอื่น

[AGENTS.md](AGENTS.md) (กติกาการทำงาน) · [System requirements](docs/requirements/SYSTEM_REQUIREMENTS.md) · [Architecture](docs/architecture/) · [Decisions (ADR)](docs/decisions/) · [MongoDB setup](docs/JNPG_MONGODB_SETUP.md) · [Plesk deploy](docs/DEPLOY_PLESK.md)
