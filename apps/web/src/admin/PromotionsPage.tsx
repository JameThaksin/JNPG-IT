import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Loading } from '../components/Status';
import { useAdmin } from './auth';
import { ConfirmButton, errText, ImageUpload } from './shared';

interface Promo { id: string; title: string; alt: string; imageFileId: string | null; imageUrl: string; linkUrl: string; isEnabled: boolean; sortOrder: number; startsAt: string | null; endsAt: string | null }
const blank = { title: '', alt: '', linkUrl: '', isEnabled: true, sortOrder: 10, startsAt: '', endsAt: '', image: { id: null as string | null, url: '' } };
const toLocal = (s: string | null) => (s ? new Date(s).toISOString().slice(0, 16) : '');

export default function PromotionsPage() {
  const { call } = useAdmin();
  const [list, setList] = useState<Promo[] | null>(null);
  const [f, setF] = useState(blank);
  const [editId, setEditId] = useState<string | null>(null);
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
      setMsg(editId ? 'บันทึก Promotion แล้ว' : 'เพิ่ม Promotion แล้ว — แสดงเป็นสไลด์ถัดจาก Brand Hero'); setF(blank); setEditId(null); load();
    } catch (e2) { setErr(errText(e2)); }
  };
  if (!list) return <Loading />;
  return (
    <div>
      <h1 className="admin-title">Promotions</h1>
      <p className="small text-soft">สไลด์ที่ 1 ของหน้าแรกคือ Brand Hero ถาวร (ไม่อยู่ในรายการนี้และลบไม่ได้) · Promotion ที่เปิดใช้งานจะแสดงต่อจาก Brand Hero ตามลำดับ (เลขน้อยแสดงก่อน)</p>
      <form className="card p-3 p-md-4 mb-4" onSubmit={submit} data-testid="promo-form">
        <h2 className="h6">{editId ? 'แก้ไข Promotion' : 'เพิ่ม Promotion'}</h2>
        <div className="row g-3">
          <div className="col-md-5"><ImageUpload value={f.image} onChange={(image) => setF({ ...f, image })} label="ภาพแบนเนอร์ (แนะนำ 1257×430 ขึ้นไป, ≤5 MB)" /></div>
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
        <div className="d-flex gap-2 mt-3"><button className="btn btn-glow" data-testid="promo-save">บันทึก</button>{editId && <button type="button" className="btn btn-outline-secondary" onClick={() => { setEditId(null); setF(blank); }}>ยกเลิก</button>}</div>
      </form>
      {msg && <div className="alert alert-success py-2 small" data-testid="admin-msg">{msg}</div>}
      {err && <div className="alert alert-danger py-2 small" role="alert">{err}</div>}
      <div className="row g-3" data-testid="promo-list">
        <div className="col-md-6 col-xl-4"><div className="card p-2 h-100 border-info"><img src="/brand/hero-banner.webp" alt="Brand Hero" className="promo-preview" /><div className="p-2 small"><strong>สไลด์ 1 · Brand Hero (ถาวร)</strong><div className="text-soft">ไฟล์ของเว็บไซต์ ไม่สามารถลบผ่านระบบนี้</div></div></div></div>
        {list.map((p) => (
          <div className="col-md-6 col-xl-4" key={p.id}><div className={`card p-2 h-100${p.isEnabled ? '' : ' opacity-50'}`} data-promo={p.title}>
            {p.imageUrl ? <img src={p.imageUrl} alt={p.alt} className="promo-preview" /> : <div className="promo-preview ph">ไม่มีภาพ</div>}
            <div className="p-2">
              <div className="d-flex justify-content-between"><strong>{p.title}</strong><span className="small text-soft">ลำดับ {p.sortOrder}</span></div>
              <div className="small text-soft">{p.linkUrl || 'ไม่มีลิงก์'}{(p.startsAt || p.endsAt) && ` · ${p.startsAt ? new Date(p.startsAt).toLocaleDateString('th-TH') : '…'}–${p.endsAt ? new Date(p.endsAt).toLocaleDateString('th-TH') : '…'}`}</div>
              <div className="d-flex flex-wrap gap-1 mt-2">
                <button className={`btn btn-sm ${p.isEnabled ? 'btn-success' : 'btn-outline-secondary'}`} onClick={() => patch(p, { isEnabled: !p.isEnabled })} data-testid="promo-toggle">{p.isEnabled ? 'Active' : 'Inactive'}</button>
                <button className="btn btn-sm btn-outline-info" onClick={() => patch(p, { sortOrder: Math.max(0, p.sortOrder - 1) })} aria-label="เลื่อนขึ้น">▲</button>
                <button className="btn btn-sm btn-outline-info" onClick={() => patch(p, { sortOrder: Math.min(1000, p.sortOrder + 1) })} aria-label="เลื่อนลง">▼</button>
                <button className="btn btn-sm btn-outline-info" onClick={() => { setEditId(p.id); setF({ title: p.title, alt: p.alt, linkUrl: p.linkUrl, isEnabled: p.isEnabled, sortOrder: p.sortOrder, startsAt: toLocal(p.startsAt), endsAt: toLocal(p.endsAt), image: { id: p.imageFileId, url: p.imageUrl } }); window.scrollTo({ top: 0 }); }}>แก้ไข</button>
                <ConfirmButton label="ลบ" confirmLabel="ลบ Promotion?" onConfirm={async () => { await call('DELETE', `/api/admin/promotions/${p.id}`); setMsg('ลบ Promotion แล้ว (ภาพยังเก็บไว้ใน GridFS)'); load(); }} testId="promo-delete" />
              </div>
            </div>
          </div></div>
        ))}
      </div>
    </div>
  );
}
