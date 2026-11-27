import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Loading } from '../components/Status';
import { useAdmin } from './auth';
import { ConfirmButton, errText , PageHeader } from './shared';

interface Cat { id: string; name: string; slug: string; description: string; sortOrder: number; isActive: boolean; searchAliases?: string[]; activeProducts: number; totalProducts: number }
const blank = { name: '', slug: '', description: '', sortOrder: 0, isActive: true, aliases: '' };
const toBody = ({ aliases, ...rest }: typeof blank) => ({ ...rest, searchAliases: [...new Set(aliases.split(',').map((w) => w.trim()).filter(Boolean))].slice(0, 30).map((w) => w.slice(0, 60)) });

export default function CategoriesPage() {
  const { call } = useAdmin();
  const [cats, setCats] = useState<Cat[] | null>(null);
  const [f, setF] = useState(blank);
  const [editId, setEditId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [msg, setMsg] = useState(''); const [err, setErr] = useState('');
  const load = useCallback(() => { call<{ data: Cat[] }>('GET', '/api/admin/categories').then((r) => setCats(r.data)).catch((e) => setErr(errText(e))); }, [call]);
  useEffect(load, [load]);
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setErr(''); setMsg('');
    try {
      if (editId) await call('PATCH', `/api/admin/categories/${editId}`, toBody(f)); else await call('POST', '/api/admin/categories', toBody(f));
      setMsg(editId ? 'บันทึกหมวดหมู่แล้ว' : 'เพิ่มหมวดหมู่แล้ว'); setF(blank); setEditId(null); setShowForm(false); load();
    } catch (e2) { setErr(errText(e2)); }
  };
  const del = async (c: Cat) => { setErr(''); setMsg(''); try { await call('DELETE', `/api/admin/categories/${c.id}`); setMsg(`ลบ ${c.name} แล้ว`); load(); } catch (e) { setErr(errText(e)); } };
  if (!cats) return <Loading />;
  return (
    <div>
      <PageHeader title="Category Management" sub="Manage categories · ลบได้เฉพาะหมวดหมู่ที่ไม่มีสินค้าอ้างอิง" action={<button className="btn btn-glow" onClick={() => { setEditId(null); setF(blank); setShowForm(true); }} data-testid="category-new">+ Add Category</button>} />
      {showForm && <form className="card p-3 mb-3 row g-2 mx-0" onSubmit={submit} data-testid="category-form">
        <div className="col-md-3"><input className="form-control form-control-sm" placeholder="ชื่อหมวดหมู่" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required aria-label="ชื่อหมวดหมู่" /></div>
        <div className="col-md-2"><input className="form-control form-control-sm" placeholder="slug เช่น webcams" value={f.slug} onChange={(e) => setF({ ...f, slug: e.target.value })} required pattern="[a-z0-9]+(-[a-z0-9]+)*" aria-label="slug" /></div>
        <div className="col-md-4"><input className="form-control form-control-sm" placeholder="คำอธิบาย" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} aria-label="คำอธิบาย" /></div>
        <div className="col-4 col-md-1"><input className="form-control form-control-sm" type="number" min={0} value={f.sortOrder} onChange={(e) => setF({ ...f, sortOrder: Number(e.target.value) })} aria-label="ลำดับ" /></div>
        <div className="col-12"><input className="form-control form-control-sm" placeholder="คำค้นหา/คำพ้อง คั่นด้วย , เช่น จอ, หน้าจอ, monitor" value={f.aliases} onChange={(e) => setF({ ...f, aliases: e.target.value })} aria-label="คำค้นหา" data-testid="category-aliases" /></div>
        <div className="col-8 col-md-2 d-flex gap-1"><button className="btn btn-sm btn-glow flex-grow-1">{editId ? 'บันทึก' : 'เพิ่ม'}</button><button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => { setEditId(null); setF(blank); setShowForm(false); }}>ยกเลิก</button></div>
      </form>}
      {msg && <div className="alert alert-success py-2 small" data-testid="admin-msg">{msg}</div>}
      {err && <div className="alert alert-danger py-2 small" role="alert" data-testid="admin-err">{err}</div>}
      <div className="table-responsive"><table className="table table-hover align-middle admin-table" data-testid="admin-categories"><thead><tr><th>Name</th><th>Slug</th><th className="text-end">Products (active/all)</th><th>Status</th><th className="text-end">Action</th></tr></thead>
        <tbody>{cats.map((c) => (
          <tr key={c.id}><td className="fw-semibold">{c.name}</td><td className="small">{c.slug}</td><td className="text-end">{c.activeProducts} / {c.totalProducts}</td>
            <td>{c.isActive ? <span className="adm-status on">Active</span> : <span className="adm-status off">Hidden</span>}</td>
            <td className="text-end text-nowrap">
              <button className="adm-link me-2" onClick={() => { setEditId(c.id); setF({ name: c.name, slug: c.slug, description: c.description, sortOrder: c.sortOrder, isActive: c.isActive, aliases: (c.searchAliases ?? []).join(', ') }); setShowForm(true); }}>Edit</button>
              <button className="adm-link me-2" onClick={async () => { await call('PATCH', `/api/admin/categories/${c.id}`, { isActive: !c.isActive }); load(); }}>{c.isActive ? 'Hide' : 'Show'}</button>
              <ConfirmButton label="Del" className="adm-link danger" confirmLabel={c.totalProducts ? `มีสินค้า ${c.totalProducts} รายการ` : 'ลบถาวร?'} onConfirm={() => del(c)} testId="category-delete" />
            </td></tr>
        ))}</tbody></table></div>
      <p className="small text-soft mt-2">ลบได้เฉพาะหมวดหมู่ที่ไม่มีสินค้าอ้างอิง (รวมสินค้าที่เก็บถาวร) ถ้ายังมีสินค้า ให้ย้ายสินค้าหรือกด Hide แทน</p>
    </div>
  );
}
