# สคริปต์สาธิต 7 นาที + ถามตอบ 3 นาที

เตรียมก่อนอัด: `npm run build && npm start` เปิด http://localhost:4000 ใช้ฐาน `jnpg_dev` (**ไม่ใช่** `jnpg_beta`) login admin ไว้ในอีกแท็บ เปิด Postman และ Atlas Data Explorer (ซ่อน connection string) และขึ้นต้นวิดีโอด้วย **ชื่อกลุ่ม + รายชื่อสมาชิก**

| เวลา | ผู้พูด | สิ่งที่ทำบนจอ | ประเด็นที่พูด |
|---|---|---|---|
| 0:00–0:30 | TODO | สไลด์ชื่อกลุ่ม รายชื่อ หน้าที่ | ระบบคืออะไร ข้อมูลหลักคือสินค้า |
| 0:30–1:30 | TODO (Frontend) | หน้าแรก → `/products` → ย่อจอเป็นมือถือ (DevTools 375px) เปิด/ปิด Navbar | Bootstrap Navbar + Grid (`row`/`col`) ใช้ได้ทั้งมือถือและคอม |
| 1:30–2:30 | TODO (Frontend) | `/admin/products/new` กดบันทึกโดยไม่กรอก → กรอบแดง | JavaScript/DOM: `form.checkValidity()`, `classList.add('was-validated')` (`ProductsPage.tsx`) |
| 2:30–3:30 | TODO (Backend) | กรอกฟอร์ม → บันทึก (DevTools Network: **POST 201**) → แสดงใน Atlas | `req.body` + Zod validation ใน `routes/admin.ts` |
| 3:30–4:30 | TODO (Backend) | กด Edit → URL `/admin/products/:id/edit` → แก้ราคา → **PUT 200** → Atlas เห็นค่าใหม่ | Path parameter `:id`, PUT = แก้ไขทุกฟิลด์ |
| 4:30–5:15 | TODO (Database) | กด Del → ยืนยัน "ลบถาวร" → **DELETE 200** → Atlas ไม่เจอ document แล้ว | Hard delete ด้วย Mongoose `findOneAndDelete` ใน transaction ออเดอร์เดิมยังอยู่เพราะเก็บ snapshot |
| 5:15–6:00 | TODO (Database) | หยุด server (Ctrl+C) → `npm start` ใหม่ → ข้อมูลที่แก้ยังอยู่ | ข้อมูลอยู่ใน MongoDB ไม่ใช่หน่วยความจำ |
| 6:00–6:45 | TODO | Postman รัน GET, POST, PUT, DELETE ตามลำดับใน collection | REST API ครบ 4 method บน resource เดียว |
| 6:45–7:00 | TODO | GitHub: README + หน้า commits | ทุกคนมี commit ของตนเอง |

## เตรียมตอบคำถาม (อาจารย์สุ่มถามรายคน)

| คำถามที่น่าจะเจอ | จุดในโค้ด |
|---|---|
| Schema ของสินค้าอยู่ไหน ฟิลด์อะไรบ้าง ทำไมเก็บราคาเป็นสตางค์ | `apps/api/src/models/Product.ts` (จำนวนเต็ม กันทศนิยมคลาดเคลื่อน) |
| express.static อยู่ตรงไหน โฟลเดอร์ public มาจากไหน | `apps/api/src/app.ts`, `apps/web/vite.config.ts` (`outDir`) |
| PUT กับ PATCH ต่างกันอย่างไร | `routes/admin.ts`: PUT ต้องส่งครบทุกฟิลด์ ส่วน PATCH ส่งแค่บางฟิลด์ |
| req.body ถูกตรวจอย่างไร ส่งฟิลด์แปลก ๆ มาได้ไหม | Zod `.strict()` ใน `services/admin.ts` → `400` |
| ลบสินค้าแล้วออเดอร์เก่าเป็นอย่างไร | `models/Order.ts` เก็บ snapshot และ `services/admin.ts` `adminDeleteProduct` |
| ป้องกันคนทั่วไปเรียก API ลบอย่างไร | `services/auth.ts` `requireRole('admin')` + CSRF token |
| DOM ใช้ตรงไหน | `ProductsPage.tsx` (validation), `SiteNav.tsx` (`document.addEventListener`) |
| ข้อมูลยังอยู่หลัง restart เพราะอะไร | เก็บใน MongoDB Atlas, server ไม่ได้เก็บ state |
