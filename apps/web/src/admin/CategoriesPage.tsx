import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Loading } from '../components/Status';
import { useAdmin } from './auth';
import { ConfirmButton, errText } from './shared';

interface Cat { id: string; name: string; slug: string; description: string; sortOrder: number; isActive: boolean; activeProducts: number; totalProducts: number }
const blank = { name: '', slug: '', description: '', sortOrder: 0, isActive: true };

export default function CategoriesPage() {
  const { call } = useAdmin();
  const [cats, setCats] = useState<Cat[] | null>(null);
  const [f, setF] = useState(blank);
  const [editId, setEditId] = useState<string | null>(null);
  const [msg, setMsg] = useState(''); const [err, setErr] = useState('');
  const load = useCallback(() => { call<{ data: Cat[] }>('GET', '/api/admin/categories').then((r) => setCats(r.data)).catch((e) => setErr(errText(e))); }, [call]);
  useEffect(load, [load]);
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setErr(''); setMsg('');
    try {
      if (editId) await call('PATCH', `/api/admin/categories/${editId}`, f); else await call('POST', '/api/admin/categories', f);
      setMsg(editId ? 'บันทึกหมวดหมู่แล้ว' : 'เพิ่มหมวดหมู่แล้ว'); setF(blank); setEditId(null); load();
    } catch (e2) { setErr(errText(e2)); }
  };
  const del = async (c: Cat) => { setErr(''); setMsg(''); try { await call('DELETE', `/api/admin/categories/${c.id}`); setMsg(`ลบ ${c.name} แล้ว`); load(); } catch (e) { setErr(errText(e)); } };
  if (!cats) return <Loading />;
  return (
    <div>
      <h1 className="admin-title">Categories</h1>
      <form className="card p-3 mb-3 row g-2 mx-0" onSubmit={submit} data-testid="category-form">
        <div className="col-md-3"><input className="form-control form-control-sm" placeholder="ชื่อหมวดหมู่" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required aria-label="ชื่อหมวดหมู่" /></div>
        <div className="col-md-2"><input className="form-control form-control-sm" placeholder="slug เช่น webcams" value={f.slug} onChange={(e) => setF({ ...f, slug: e.target.value })} required pattern="[a-z0-9]+(-[a-z0-9]+)*" aria-label="slug" /></div>
        <div className="col-md-4"><input className="form-control form-control-sm" placeholder="คำอธิบาย" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} aria-label="คำอธิบาย" /></div>
        <div className="col-4 col-md-1"><input className="form-control form-control-sm" type="number" min={0} value={f.sortOrder} onChange={(e) => setF({ ...f, sortOrder: Number(e.target.value) })} aria-label="ลำดับ" /></div>
        <div className="col-8 col-md-2 d-flex gap-1"><button className="btn btn-sm btn-glow flex-grow-1">{editId ? 'บันทึก' : 'เพิ่ม'}</button>{editId && <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => { setEditId(null); setF(blank); }}>ยกเลิก</button>}</div>
      </form>
      {msg && <div className="alert alert-success py-2 small" data-testid="admin-msg">{msg}</div>}
      {err && <div className="alert alert-danger py-2 small" role="alert" data-testid="admin-err">{err}</div>}
      <table className="table table-dark align-middle admin-table"><thead><tr><th>ชื่อ</th><th>slug</th><th className="text-end">สินค้า (ขาย/ทั้งหมด)</th><th>สถานะ</th><th /></tr></thead>
        <tbody>{cats.map((c) => (
          <tr key={c.id}><td>{c.name}</td><td className="small">{c.slug}</td><td className="text-end">{c.activeProducts} / {c.totalProducts}</td>
            <td>{c.isActive ? <span className="badge text-bg-success">แสดง</span> : <span className="badge text-bg-secondary">ซ่อน</span>}</td>
            <td className="text-end text-nowrap">
              <button className="btn btn-sm btn-outline-info me-1" onClick={() => { setEditId(c.id); setF({ name: c.name, slug: c.slug, description: c.description, sortOrder: c.sortOrder, isActive: c.isActive }); }}>แก้ไข</button>
              <button className="btn btn-sm btn-outline-secondary me-1" onClick={async () => { await call('PATCH', `/api/admin/categories/${c.id}`, { isActive: !c.isActive }); load(); }}>{c.isActive ? 'ซ่อน' : 'แสดง'}</button>
              <ConfirmButton label="ลบ" confirmLabel={c.totalProducts ? `มีสินค้า ${c.totalProducts} รายการ` : 'ลบถาวร?'} onConfirm={() => del(c)} testId="category-delete" />
            </td></tr>
        ))}</tbody></table>
      <p className="small text-soft">ลบได้เฉพาะหมวดหมู่ที่ไม่มีสินค้าอ้างอิง (รวมสินค้าที่เก็บถาวร) — ถ้ายังมีสินค้า ให้ย้ายสินค้าหรือกด “ซ่อน” แทน</p>
    </div>
  );
}
