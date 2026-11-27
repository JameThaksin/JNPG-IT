export default function AboutPage() {
  return (
    <div className="container-xxl py-5" style={{ maxWidth: 860 }}>
      <h1 className="section-title mb-4">เกี่ยวกับเรา</h1>
      <p className="lead">JNPG IT คือร้านอุปกรณ์เกมมิ่งและไอที ครบทั้งจอ เมาส์ คีย์บอร์ด หูฟัง และไมโครโฟน</p>
      <div className="notice p-3 p-md-4 mt-4" role="note" data-testid="site-notice">
        <h2 className="h5 mb-2">ข้อมูลเว็บไซต์</h2>
        <ul className="mb-0">
          <li>เว็บไซต์นี้เป็นเว็บไซต์จำลองสำหรับโครงงานวิชา Database Systems and Big Data ไม่มีการขายสินค้าจริง</li>
          <li>ราคาและจำนวนสต็อกเป็นข้อมูลสมมติ สินค้าที่มีป้าย “สินค้าสมมติ” ไม่ใช่สินค้าจริง</li>
          <li>ข้อมูลสินค้า หมวดหมู่ และโปรโมชันดึงจากฐานข้อมูล MongoDB และรูปภาพจัดเก็บใน GridFS</li>
        </ul>
      </div>
    </div>
  );
}
