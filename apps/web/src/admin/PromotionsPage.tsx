import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Loading } from '../components/Status';
import { useAdmin } from './auth';
import { ConfirmButton, errText, ImageUpload , PageHeader } from './shared';

interface Promo { id: string; title: string; alt: string; imageFileId: string | null; imageUrl: string; linkUrl: string; isEnabled: boolean; sortOrder: number; startsAt: string | null; endsAt: string | null }
const blank = { title: '', alt: '', linkUrl: '', isEnabled: true, sortOrder: 10, startsAt: '', endsAt: '', image: { id: null as string | null, url: '' } };
const toLocal = (s: string | null) => (s ? new Date(s).toISOString().slice(0, 16) : '');

export default function PromotionsPage() {
  const { call } = useAdmin();
  const [list, setList] = useState<Promo[] | null>(null);
  const [f, setF] = useState(blank);
  const [editId, setEditId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [msg, setMsg] = useState(''); const [err, setErr] = useState('');
  const load = useCallback(() => { call<{ data: Promo[] }>('GET', '/api/admin/promotions').then((r) => setList(r.data)).catch((e) => setErr(errText(e))); }, [call]);
  useEffect(load, [load]);
  const patch = async (p: Promo, body: Partial<Promo>) => { setErr(''); try { await call('PATCH', `/api/admin/promotions/${p.id}`, body); load(); } catch (e) { setErr(errText(e)); } };
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setErr(''); setMsg('');
    if (!f.image.id) { setErr('กรุณาอัปโหลดภาพ Promotion'); return; }
    const body = { title: f.title, alt: f.alt || f.title, linkUrl: f.linkUrl, isEnabled: f.isEnabled, sortOrder: f.sortOrder, imageFileId: f.image.id,
      startsAt: f.startsAt ? new Date(f.startsAt).toISOString() : null, endsAt: f.endsAt ? new Date(f.endsAt).toISOString() : null };
    try {
      if (editId) await call('PATCH', `/api/admin/promotions/${editId}`, body); else await call('POST', '/api/admin/promotions', body);
      setMsg(editId ? 'บันทึก Promotion แล้ว' : 'เพิ่ม Promotion แล้ว — แสดงเป็นสไลด์ถัดจาก Brand Hero'); setF(blank); setEditId(null); setShowForm(false); load();
    } catch (e2) { setErr(errText(e2)); }
  };
  if (!list) return <Loading />;
  return (
    <div>
      <PageHeader title="Promotion Management" sub="Manage promotions" action={<button className="btn btn-glow" onClick={() => { setEditId(null); setF(blank); setShowForm(true); }} data-testid="promo-new">+ Add Promotion</button>} />
      <p className="small text-soft">สไลด์ที่ 1 ของหน้าแรกคือ Brand Hero ถาวร (ไม่อยู่ในรายการนี้และลบไม่ได้) · Promotion ที่เปิดใช้งานจะแสดงต่อจาก Brand Hero ตามลำดับ (เลขน้อยแสดงก่อน)</p>
      {showForm && <form className="card p-3 p-md-4 mb-4" onSubmit={submit} data-testid="promo-form">
        <h2 className="h6">{editId ? 'แก้ไข Promotion' : 'เพิ่ม Promotion'}</h2>
        <div className="row g-3">
          <div className="col-md-5"><ImageUpload value={f.image} onChange={(image) => setF({ ...f, image })} label="ภาพแบนเนอร์ (แนะนำ 1920×640 px สัดส่วน 3:1, ≤5 MB)" banner /></div>
          <div className="col-md-7"><div className="row g-2">
            <div className="col-12"><label className="form-label" htmlFor="pr-title">ชื่อ</label><input id="pr-title" className="form-control" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} required maxLength={120} /></div>
            <div className="col-12"><label className="form-label" htmlFor="pr-alt">ข้อความแทนภาพ (alt)</label><input id="pr-alt" className="form-control" value={f.alt} onChange={(e) => setF({ ...f, alt: e.target.value })} maxLength={200} /></div>
            <div className="col-md-8"><label className="form-label" htmlFor="pr-link">ลิงก์ภายใน (ไม่บังคับ)</label><input id="pr-link" className="form-control" placeholder="/products?category=mice" value={f.linkUrl} onChange={(e) => setF({ ...f, linkUrl: e.target.value })} /></div>
            <div className="col-md-4"><label className="form-label" htmlFor="pr-order">ลำดับ</label><input id="pr-order" className="form-control" type="number" min={0} max={1000} value={f.sortOrder} onChange={(e) => setF({ ...f, sortOrder: Number(e.target.value) })} /></div>
            <div className="col-md-6"><label className="form-label" htmlFor="pr-start">เริ่มแสดง (ไม่บังคับ)</label><input id="pr-start" className="form-control" type="datetime-local" value={f.startsAt} onChange={(e) => setF({ ...f, startsAt: e.target.value })} /></div>
            <div className="col-md-6"><label className="form-label" htmlFor="pr-end">สิ้นสุด (ไม่บังคับ)</label><input id="pr-end" className="form-control" type="datetime-local" value={f.endsAt} onChange={(e) => setF({ ...f, endsAt: e.target.value })} /></div>
            <div className="col-12 form-check ms-2"><input className="form-check-input" type="checkbox" id="pr-enabled" checked={f.isEnabled} onChange={(e) => setF({ ...f, isEnabled: e.target.checked })} /><label className="form-check-label" htmlFor="pr-enabled">Active (แสดงบนหน้าร้าน)</label></div>
          </div></div>
        </div>
        <div className="d-flex gap-2 mt-3"><button className="btn btn-glow" data-testid="promo-save">บันทึก</button><button type="button" className="btn btn-outline-secondary" onClick={() => { setEditId(null); setF(blank); setShowForm(false); }}>ยกเลิก</button></div>
      </form>}
      {msg && <div className="alert alert-success py-2 small" data-testid="admin-msg">{msg}</div>}
      {err && <div className="alert alert-danger py-2 small" role="alert">{err}</div>}
      <div className="table-responsive">
        <table className="table table-hover align-middle admin-table" data-testid="promo-list">
          <thead><tr><th>Image</th><th>Name</th><th>Status</th><th className="text-center">Order</th><th className="text-end">Action</th></tr></thead>
          <tbody>
            <tr className="adm-pinned"><td><img src="/brand/hero-banner.webp" alt="Brand Hero" className="promo-thumb" /></td><td><strong>Brand Hero</strong><div className="small text-soft">สไลด์ 1 ถาวร · ลบผ่านระบบนี้ไม่ได้</div></td><td><span className="adm-status on">Permanent</span></td><td className="text-center">1</td><td className="text-end small text-soft">—</td></tr>
            {list.map((p) => (
              <tr key={p.id} data-promo={p.title} className={p.isEnabled ? '' : 'opacity-75'}>
                <td>{p.imageUrl ? <img src={p.imageUrl} alt={p.alt} className="promo-thumb" /> : <span className="small text-soft">ไม่มีภาพ</span>}</td>
                <td><strong>{p.title}</strong><div className="small text-soft">{p.linkUrl || 'ไม่มีลิงก์'}{(p.startsAt || p.endsAt) && ` · ${p.startsAt ? new Date(p.startsAt).toLocaleDateString('th-TH') : '…'}–${p.endsAt ? new Date(p.endsAt).toLocaleDateString('th-TH') : '…'}`}</div></td>
                <td><button className={`adm-status as-btn ${p.isEnabled ? 'on' : 'off'}`} onClick={() => patch(p, { isEnabled: !p.isEnabled })} data-testid="promo-toggle" title="คลิกเพื่อสลับ Active/Inactive">{p.isEnabled ? 'Active' : 'Inactive'}</button></td>
                <td className="text-center text-nowrap">
                  <button className="btn btn-sm btn-outline-secondary" onClick={() => patch(p, { sortOrder: Math.max(0, p.sortOrder - 1) })} aria-label="เลื่อนขึ้น">▲</button>
                  <span className="mx-2">{p.sortOrder}</span>
                  <button className="btn btn-sm btn-outline-secondary" onClick={() => patch(p, { sortOrder: Math.min(1000, p.sortOrder + 1) })} aria-label="เลื่อนลง">▼</button>
                </td>
                <td className="text-end text-nowrap">
                  <button className="adm-link me-2" onClick={() => { setShowForm(true); setEditId(p.id); setF({ title: p.title, alt: p.alt, linkUrl: p.linkUrl, isEnabled: p.isEnabled, sortOrder: p.sortOrder, startsAt: toLocal(p.startsAt), endsAt: toLocal(p.endsAt), image: { id: p.imageFileId, url: p.imageUrl } }); window.scrollTo({ top: 0 }); }}>Edit</button>
                  <ConfirmButton label="Del" className="adm-link danger" confirmLabel="ลบ Promotion?" onConfirm={async () => { await call('DELETE', `/api/admin/promotions/${p.id}`); setMsg('ลบ Promotion แล้ว (ภาพยังเก็บไว้ใน GridFS)'); load(); }} testId="promo-delete" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
