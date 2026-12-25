import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Loading } from '../components/Status';
import { useAdmin } from './auth';
import { ConfirmButton, errText, ImageUpload, Pager, thb , PageHeader } from './shared';

interface AdminProduct { id: string; sku: string; name: string; brand: string; description: string; specs: string[]; searchKeywords?: string[]; priceSatang: number; stock: number; isActive: boolean; dataSource: string; imageFileId: string | null; imageUrl: string; category: { id: string; name: string } | null; categoryId: string | null }
interface Cat { id: string; name: string; slug: string }
type Page = { data: AdminProduct[]; meta: { page: number; total: number; totalPages: number } };

const blank = { sku: '', name: '', brand: '', description: '', specs: '', keywords: '', price: '', stock: '0', categoryId: '', image: { id: null as string | null, url: '' } };

/** Comma/newline separated words → unique trimmed list (max 30, 60 chars each; server re-validates). */
const splitWords = (s: string) => [...new Set(s.split(/[,\n]/).map((w) => w.trim()).filter(Boolean))].slice(0, 30).map((w) => w.slice(0, 60));

function ProductForm({ cats, editing, onDone }: { cats: Cat[]; editing: AdminProduct | null; onDone: (msg: string) => void }) {
  const { call } = useAdmin();
  const [f, setF] = useState(() => editing ? {
    sku: editing.sku, name: editing.name, brand: editing.brand, description: editing.description, specs: editing.specs.join('\n'), keywords: (editing.searchKeywords ?? []).join(', '),
    price: String(editing.priceSatang / 100), stock: String(editing.stock), categoryId: editing.categoryId ?? '', image: { id: editing.imageFileId, url: editing.imageUrl },
  } : { ...blank, categoryId: cats[0]?.id ?? '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); setErr('');
    // JavaScript/DOM form validation before sending: the browser's constraint API on the <form> element,
    // shown with Bootstrap's .was-validated styles. The server validates again with Zod.
    const form = e.currentTarget;
    form.classList.add('was-validated');
    if (!form.checkValidity()) { setErr('กรุณากรอกข้อมูลให้ครบและถูกต้อง (ช่องที่มีกรอบสีแดง)'); (form.querySelector(':invalid') as HTMLElement | null)?.focus(); return; }
    const priceSatang = Math.round(Number(f.price) * 100);
    if (!Number.isFinite(priceSatang) || priceSatang < 1) { setErr('ราคาไม่ถูกต้อง'); return; }
    const body = { sku: f.sku.trim().toUpperCase(), name: f.name, brand: f.brand, description: f.description, specs: f.specs.split('\n').map((s) => s.trim()).filter(Boolean), searchKeywords: splitWords(f.keywords), priceSatang, stock: Number(f.stock), categoryId: f.categoryId, imageFileId: f.image.id };
    setBusy(true);
    try {
      // Edit sends PUT (full update of every editable field); create sends POST.
      if (editing) await call('PUT', `/api/admin/products/${editing.id}`, body);
      else await call('POST', '/api/admin/products', body);
      onDone(editing ? `บันทึก ${body.sku} แล้ว` : `เพิ่มสินค้า ${body.sku} แล้ว`);
    } catch (e2) { setErr(errText(e2)); } finally { setBusy(false); }
  };
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  return (
    <form className="card p-3 p-md-4 mb-4" onSubmit={submit} noValidate data-testid="product-form">
      <h2 className="h5">{editing ? `แก้ไข ${editing.sku}` : 'เพิ่มสินค้าใหม่'}</h2>
      <div className="row g-3">
        <div className="col-md-8"><div className="row g-3">
          <div className="col-md-4"><label className="form-label" htmlFor="pf-sku">SKU</label><input id="pf-sku" className="form-control" value={f.sku} onChange={set('sku')} required pattern="[A-Za-z0-9-]{3,40}" /><div className="invalid-feedback">A–Z, 0–9, - ยาว 3–40 ตัว</div></div>
          <div className="col-md-8"><label className="form-label" htmlFor="pf-name">ชื่อสินค้า</label><input id="pf-name" className="form-control" value={f.name} onChange={set('name')} required maxLength={120} /><div className="invalid-feedback">กรอกชื่อสินค้า</div></div>
          <div className="col-md-4"><label className="form-label" htmlFor="pf-brand">แบรนด์</label><input id="pf-brand" className="form-control" value={f.brand} onChange={set('brand')} required maxLength={60} /><div className="invalid-feedback">กรอกแบรนด์</div></div>
          <div className="col-md-4"><label className="form-label" htmlFor="pf-cat">หมวดหมู่</label><select id="pf-cat" className="form-select" value={f.categoryId} onChange={set('categoryId')} required>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
          <div className="col-6 col-md-2"><label className="form-label" htmlFor="pf-price">ราคา (บาท)</label><input id="pf-price" className="form-control" type="number" min="0.01" step="0.01" value={f.price} onChange={set('price')} required /><div className="invalid-feedback">ราคาต้องมากกว่า 0</div></div>
          <div className="col-6 col-md-2"><label className="form-label" htmlFor="pf-stock">สต็อก</label><input id="pf-stock" className="form-control" type="number" min="0" step="1" value={f.stock} onChange={set('stock')} required /><div className="invalid-feedback">จำนวนเต็มตั้งแต่ 0</div></div>
          <div className="col-12"><label className="form-label" htmlFor="pf-desc">รายละเอียด</label><textarea id="pf-desc" className="form-control" rows={3} value={f.description} onChange={set('description')} required maxLength={2000} /><div className="invalid-feedback">กรอกรายละเอียด</div></div>
          <div className="col-12"><label className="form-label" htmlFor="pf-specs">สเปก (1 บรรทัดต่อ 1 รายการ)</label><textarea id="pf-specs" className="form-control" rows={3} value={f.specs} onChange={set('specs')} /></div>
          <div className="col-12"><label className="form-label" htmlFor="pf-keywords">คำค้นหาเพิ่มเติม (คั่นด้วย , เช่น ชื่อไทย คำสะกดผิดที่พบบ่อย)</label><input id="pf-keywords" className="form-control" value={f.keywords} onChange={set('keywords')} maxLength={1500} data-testid="product-keywords" /></div>
        </div></div>
        <div className="col-md-4"><ImageUpload value={f.image} onChange={(image) => setF({ ...f, image })} label="รูปสินค้า (GridFS)" /></div>
      </div>
      {err && <div className="alert alert-danger small mt-3 mb-0" role="alert" data-testid="form-error">{err}</div>}
      <div className="d-flex gap-2 mt-3">
        <button className="btn btn-glow" disabled={busy} data-testid="product-save">{busy ? 'กำลังบันทึก…' : 'บันทึก'}</button>
        <button type="button" className="btn btn-outline-secondary" onClick={() => onDone('')}>ยกเลิก</button>
      </div>
    </form>
  );
}

/** Form page with its own URL: /admin/products/new (POST) and /admin/products/:id/edit (PUT). Reuses ProductForm. */
export function ProductFormPage() {
  const { call } = useAdmin();
  const { id } = useParams();
  const navigate = useNavigate();
  const [cats, setCats] = useState<Cat[]>([]);
  const [product, setProduct] = useState<AdminProduct | null>(null);
  const [err, setErr] = useState('');
  useEffect(() => { call<{ data: Cat[] }>('GET', '/api/admin/categories').then((r) => setCats(r.data)).catch((e) => setErr(errText(e))); }, [call]);
  useEffect(() => {
    setProduct(null);
    if (id) call<{ data: AdminProduct }>('GET', `/api/admin/products/${id}`).then((r) => setProduct(r.data)).catch((e) => setErr(errText(e)));
  }, [call, id]);
  const back = (msg: string) => navigate('/admin/products', { state: msg ? { msg } : undefined });
  const ready = cats.length > 0 && (!id || product);
  return (
    <div>
      <PageHeader title={id ? 'Edit Product' : 'Add Product'} sub={id ? 'แก้ไขสินค้า · บันทึกด้วย PUT /api/admin/products/:id' : 'เพิ่มสินค้าใหม่ · บันทึกด้วย POST /api/admin/products'} action={<Link className="btn btn-outline-secondary" to="/admin/products">← กลับไปรายการสินค้า</Link>} />
      {err && <div className="alert alert-danger py-2 small" role="alert" data-testid="form-load-error">{err}</div>}
      {!err && !ready && <Loading />}
      {ready && <ProductForm key={id ?? 'new'} cats={cats} editing={product} onDone={back} />}
    </div>
  );
}

export default function ProductsPage() {
  const { call } = useAdmin();
  const navigate = useNavigate();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const [cats, setCats] = useState<Cat[]>([]);
  const [page, setPage] = useState<Page | null>(null);
  const [q, setQ] = useState(params.get('q') ?? '');
  const [msg, setMsg] = useState((location.state as { msg?: string } | null)?.msg ?? '');
  const [err, setErr] = useState('');
  const filters = { q: params.get('q') ?? '', category: params.get('category') ?? '', status: params.get('status') ?? 'active', stock: params.get('stock') ?? '', page: params.get('page') ?? '1' };

  const load = useCallback(() => {
    const qs = new URLSearchParams(Object.entries(filters).filter(([, v]) => v) as [string, string][]);
    call<Page>('GET', `/api/admin/products?${qs}`).then(setPage).catch((e) => setErr(errText(e)));
  }, [call, params.toString()]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(load, [load]);
  useEffect(() => { call<{ data: Cat[] }>('GET', '/api/admin/categories').then((r) => setCats(r.data)).catch(() => undefined); }, [call]);
  // Old links (?edit=<id>) now open the edit page.
  useEffect(() => { const id = params.get('edit'); if (id) navigate(`/admin/products/${id}/edit`, { replace: true }); }, [params, navigate]);

  const update = (ch: Record<string, string>) => { const n = new URLSearchParams(params); Object.entries(ch).forEach(([k, v]) => (v ? n.set(k, v) : n.delete(k))); if (!('page' in ch)) n.delete('page'); setParams(n); };
  const remove = async (p: AdminProduct) => {
    setErr('');
    try { await call('DELETE', `/api/admin/products/${p.id}`); setMsg(`ลบ ${p.sku} ออกจากฐานข้อมูลถาวรแล้ว (ประวัติคำสั่งซื้อเดิมยังอยู่)`); load(); } catch (e) { setErr(errText(e)); }
  };
  const restore = async (p: AdminProduct) => {
    setErr('');
    try { await call('POST', `/api/admin/products/${p.id}/restore`); setMsg(`กู้คืน ${p.sku} แล้ว`); load(); } catch (e) { setErr(errText(e)); }
  };

  return (
    <div>
      <PageHeader title="Product Management" sub="Manage products · เพิ่ม แก้ไข อัปเดตราคา/สต็อก และลบสินค้า" action={<Link className="btn btn-glow" to="/admin/products/new" data-testid="product-new">+ Add Product</Link>} />
      {msg && <div className="alert alert-success py-2 small" role="status" data-testid="admin-msg">{msg}</div>}
      {err && <div className="alert alert-danger py-2 small" role="alert">{err}</div>}
      <form className="row g-2 mb-3" onSubmit={(e) => { e.preventDefault(); update({ q }); }}>
        <div className="col-md-4"><input className="form-control form-control-sm" placeholder="ค้นหาชื่อ / SKU / แบรนด์" value={q} onChange={(e) => setQ(e.target.value)} aria-label="ค้นหาสินค้า" /></div>
        <div className="col-6 col-md-2"><select className="form-select form-select-sm" value={filters.category} onChange={(e) => update({ category: e.target.value })} aria-label="หมวดหมู่"><option value="">ทุกหมวดหมู่</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
        <div className="col-6 col-md-2"><select className="form-select form-select-sm" value={filters.status} onChange={(e) => update({ status: e.target.value })} aria-label="สถานะ"><option value="active">ขายอยู่</option><option value="archived">เก็บถาวร</option><option value="all">ทั้งหมด</option></select></div>
        <div className="col-6 col-md-2"><select className="form-select form-select-sm" value={filters.stock} onChange={(e) => update({ stock: e.target.value })} aria-label="สต็อก"><option value="">ทุกสต็อก</option><option value="low">สต็อกน้อย</option><option value="out">หมด</option></select></div>
        <div className="col-6 col-md-2"><button className="btn btn-sm btn-outline-info w-100">ค้นหา</button></div>
      </form>
      {!page ? <Loading /> : (
        <>
          <div className="small text-soft mb-2">ทั้งหมด {page.meta.total} รายการ</div>
          <div className="table-responsive"><table className="table table-hover align-middle admin-table" data-testid="admin-products">
            <thead><tr><th>Image</th><th>Name</th><th>SKU</th><th>Category</th><th className="text-end">Price</th><th className="text-end">Stock</th><th>Status</th><th className="text-end">Action</th></tr></thead>
            <tbody>{page.data.map((p) => (
              <tr key={p.id} data-sku={p.sku}>
                <td>{p.imageUrl ? <img src={p.imageUrl} alt="" className="admin-thumb" /> : <span className="admin-thumb ph" />}</td>
                <td className="fw-semibold">{p.name}{p.dataSource === 'fictional' && <span className="badge badge-demo ms-1">สมมติ</span>}</td><td className="small text-soft">{p.sku}</td>
                <td className="small">{p.category?.name}</td><td className="text-end">{thb(p.priceSatang)}</td>
                <td className={`text-end ${p.stock === 0 ? 'text-danger' : p.stock <= 5 ? 'text-warning' : ''}`}>{p.stock}</td>
                <td>{p.isActive ? <span className="adm-status on">Active</span> : <span className="adm-status off">Archived</span>}</td>
                <td className="text-nowrap text-end">
                  <Link className="adm-link me-2" to={`/admin/products/${p.id}/edit`} data-testid="product-edit">Edit</Link>
                  {!p.isActive && <button className="adm-link me-2" onClick={() => restore(p)}>Restore</button>}
                  <ConfirmButton label="Del" className="adm-link danger" confirmLabel={`ลบ ${p.sku} ถาวร? กู้คืนไม่ได้`} onConfirm={() => remove(p)} testId="product-delete" />
                </td>
              </tr>
            ))}</tbody>
          </table></div>
          <Pager page={page.meta.page} totalPages={page.meta.totalPages} onPage={(p) => update({ page: String(p) })} />
        </>
      )}
    </div>
  );
}
