import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, type Category, type ProductPage } from '../api/client';
import ProductCard from '../components/ProductCard';
import { ErrorBox, Loading } from '../components/Status';
import { useSuggest } from '../components/SearchSuggest';

const SORTS = [
  { value: 'relevance', label: 'ตรงที่สุด' },
  { value: 'name', label: 'ชื่อ (ก–ฮ / A–Z)' },
  { value: 'price_asc', label: 'ราคา: ต่ำไปสูง' },
  { value: 'price_desc', label: 'ราคา: สูงไปต่ำ' },
  { value: 'newest', label: 'มาใหม่' },
];

export default function CatalogPage() {
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const category = params.get('category') ?? '';
  const sort = params.get('sort') ?? (q ? 'relevance' : 'name');
  const page = Math.max(1, Number(params.get('page') ?? '1') || 1);

  const [categories, setCategories] = useState<Category[]>([]);
  const [result, setResult] = useState<ProductPage | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState(q);
  const searchRef = useRef<HTMLInputElement>(null);
  const sg = useSuggest(search);
  const wantFocus = params.get('focus') === 'search';
  useEffect(() => { if (wantFocus) searchRef.current?.focus(); }, [wantFocus]);

  useEffect(() => { api.categories().then(setCategories).catch(() => undefined); }, []);
  useEffect(() => setSearch(q), [q]);

  const load = () => {
    setLoading(true); setError('');
    api.products({ q: q || undefined, category: category || undefined, sort, page, limit: 12 })
      .then(setResult)
      .catch(() => setError('โหลดสินค้าไม่สำเร็จ กรุณาลองใหม่'))
      .finally(() => setLoading(false));
  };
  useEffect(load, [q, category, sort, page]);

  const update = (changes: Record<string, string>) => {
    const next = new URLSearchParams(params);
    Object.entries(changes).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    if (!('page' in changes)) next.delete('page');
    setParams(next);
  };

  const activeCat = categories.find((c) => c.slug === category);

  return (
    <div className="container-xxl py-4">
      <h1 className="section-title mb-4">{activeCat ? activeCat.name : 'สินค้าทั้งหมด'}</h1>
      <div className="row g-4">
        <aside className="col-lg-3">
          <form role="search" className="mb-3" onSubmit={(e) => { e.preventDefault(); sg.close(); update({ q: search.trim() }); }}>
            <label htmlFor="search" className="form-label fw-semibold">ค้นหา</label>
            <div className="input-group suggest-anchor">
              <input ref={searchRef} id="search" className="form-control" type="search" placeholder="เช่น คีย์บอร์ด, HyperX, 240Hz" value={search} onChange={(e) => setSearch(e.target.value)} {...sg.inputProps} />
              {sg.list}
              <button className="btn btn-primary" type="submit">ค้นหา</button>
            </div>
          </form>
          <div className="mb-3">
            <label htmlFor="category" className="form-label fw-semibold">หมวดหมู่</label>
            <select id="category" className="form-select" value={category} onChange={(e) => update({ category: e.target.value })}>
              <option value="">ทุกหมวดหมู่</option>
              {categories.map((c) => <option key={c.id} value={c.slug}>{c.name} ({c.productCount})</option>)}
            </select>
          </div>
          <div className="mb-3">
            <label htmlFor="sort" className="form-label fw-semibold">เรียงตาม</label>
            <select id="sort" className="form-select" value={sort} onChange={(e) => update({ sort: e.target.value })}>
              {SORTS.filter((s) => q || s.value !== 'relevance').map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
          </div>
          {(q || category) && <button className="btn btn-outline-secondary w-100" onClick={() => setParams(new URLSearchParams())}>ล้างตัวกรอง</button>}
        </aside>
        <section className="col-lg-9">
          {error && <ErrorBox message={error} onRetry={load} />}
          {loading && !result ? <Loading /> : result && (
            <>
              <p className="text-soft small" data-testid="result-count">
                พบ {result.meta.total} รายการ{q && <> สำหรับ “{q}”</>}
              </p>
              {result.data.length === 0 ? (
                <div className="text-center py-5 text-soft" data-testid="empty-state">ไม่พบสินค้า ลองค้นหาด้วยคำอื่นหรือเลือกหมวดหมู่อื่น</div>
              ) : (
                <div className="row row-cols-1 row-cols-sm-2 row-cols-xl-3 g-3">
                  {result.data.map((p) => <div className="col" key={p.id}><ProductCard product={p} /></div>)}
                </div>
              )}
              {result.meta.totalPages > 1 && (
                <nav className="mt-4" aria-label="เปลี่ยนหน้า">
                  <ul className="pagination justify-content-center">
                    <li className={`page-item ${page <= 1 ? 'disabled' : ''}`}><button className="page-link" onClick={() => update({ page: String(page - 1) })}>ก่อนหน้า</button></li>
                    {Array.from({ length: result.meta.totalPages }, (_, i) => i + 1).map((n) => (
                      <li key={n} className={`page-item ${n === page ? 'active' : ''}`}><button className="page-link" onClick={() => update({ page: String(n) })}>{n}</button></li>
                    ))}
                    <li className={`page-item ${page >= result.meta.totalPages ? 'disabled' : ''}`}><button className="page-link" onClick={() => update({ page: String(page + 1) })}>ถัดไป</button></li>
                  </ul>
                </nav>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
