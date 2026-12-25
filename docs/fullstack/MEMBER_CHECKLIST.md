# Checklist งานของสมาชิก (ต้องทำเอง)

โจทย์ให้คะแนน GitHub จาก "สมาชิกทุกคนมี commit ของตนเอง" และอาจารย์เทียบคะแนนประเมินเพื่อนกับประวัติ commit ห้ามให้คนอื่นหรือ AI commit แทนในชื่อตัวเอง

ตอนนี้ (`git log --all`) มี commit จาก `Saardaiam Jame` 5 commit, `JNPG Dev`/`JNPG-Dev` 4 commit และ `Claude` 2 commit ยังไม่พบ commit ของ Sirapat, Chontidaporn และ Nattawut

## ทุกคน

- [ ] ตั้ง `git config user.name` / `user.email` ให้ตรงกับบัญชี GitHub ของตัวเอง
- [ ] commit งานส่วนที่ตนรับผิดชอบอย่างน้อย 1 commit ที่มีเนื้อหาจริง เช่น ปรับหน้า แก้ข้อความ เพิ่ม test หรือเติม README ส่วนของตน บน branch ของตัวเอง แล้วเปิด PR
- [ ] เติมหน้าที่ของตัวเองในตาราง "สมาชิกและหน้าที่" ใน `README.md`
- [ ] อ่านโค้ดส่วนที่ตนรับผิดชอบให้อธิบายได้ (ดูตารางคำถามใน `DEMO_SCRIPT.md`)
- [ ] พูดในวิดีโอ
- [ ] ส่งแบบประเมินตนเองและเพื่อนภายใน 28 ธ.ค. พร้อมลิงก์ commit ของตนเป็นหลักฐาน

## หลักฐานที่ต้องถ่ายภาพจริง (ปิดบัง URI รหัสผ่าน cookie และ token)

- [ ] Postman: import `postman/JNPG-IT-Products-CRUD.postman_collection.json` และ environment template ใส่ username/password ของ admin ใน **environment ของตัวเอง** แล้วรันตามลำดับ ถ่ายภาพ **GET, POST, PUT, DELETE** ให้เห็น method, URL, body, status
- [ ] MongoDB: Atlas Data Explorer หรือ Compass, collection `products` ในฐาน `jnpg_dev` ให้เห็นอย่างน้อย **5 documents**
- [ ] ภาพก่อน/หลังของ SKU ทดสอบ (หลัง POST, หลัง PUT, หลัง DELETE ไม่พบ)
- [ ] DevTools → Network ตอนกดบันทึกฟอร์มแก้ไข ให้เห็น **PUT**
- [ ] (มีภาพหน้าเว็บจริงจากการทดสอบอัตโนมัติให้แล้วใน `evidence/screens/` ใช้ประกอบได้)

## การส่ง

- [ ] FP #3.1 File: ZIP ที่ผมสร้างไว้ + ลิงก์ GitHub repository (หลังทีม review และ merge)
- [ ] FP #3.2 Video: อัป YouTube ตาม `DEMO_SCRIPT.md`
- [ ] ตรวจว่า Progress-1 (14 ธ.ค.) และ Progress-2 (21 ธ.ค.) ส่งแล้วหรือยัง ถ้ายังไม่ส่ง ให้แจ้งอาจารย์ตามจริง ห้ามย้อนวันที่
