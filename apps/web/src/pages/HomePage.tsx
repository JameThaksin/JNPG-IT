import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, categoryIcon, type Category, type Product } from '../api/client';
import ProductCard from '../components/ProductCard';
import PromoCarousel from '../components/PromoCarousel';
import { ErrorBox, Loading } from '../components/Status';

export default function HomePage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [featured, setFeatured] = useState<Product[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const navigate = useNavigate();

  const load = () => {
    setLoading(true); setError('');
    Promise.all([api.categories(), api.products({ sort: 'price_desc', limit: 8 })])
      .then(([c, p]) => { setCategories(c); setFeatured(p.data); })
      .catch(() => setError('โหลดข้อมูลร้านค้าไม่สำเร็จ กรุณาลองใหม่'))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);

  return (
    <>
      <header className="hero">
        <div className="container">
          <div className="row align-items-center g-4 g-lg-5">
            <div className="col-lg-6">
              <span className="badge badge-demo mb-3">เว็บไซต์จำลองสำหรับโครงงาน · ข้อมูลราคาเป็นข้อมูลสมมติ</span>
              <h1 className="display-4">Upgrade <span className="grad">Your Setup.</span></h1>
              <p className="lead text-soft my-3">จอ เมาส์ คีย์บอร์ด หูฟัง และไมโครโฟน ครบในที่เดียวที่ JNPG IT</p>
              <form className="d-flex gap-2" role="search" onSubmit={(e) => { e.preventDefault(); navigate(`/products?q=${encodeURIComponent(q.trim())}`); }}>
                <input className="form-control form-control-lg" type="search" placeholder="ค้นหาสินค้า…" aria-label="ค้นหาสินค้า" value={q} onChange={(e) => setQ(e.target.value)} />
                <button className="btn btn-primary btn-lg" type="submit">ค้นหา</button>
              </form>
            </div>
            <div className="col-lg-6"><PromoCarousel /></div>
          </div>
        </div>
      </header>

      <div className="container py-5">
        {error && <ErrorBox message={error} onRetry={load} />}
        {loading ? <Loading /> : !error && (
          <>
            <h2 className="h4 mb-3">เลือกตามหมวดหมู่</h2>
            <div className="row row-cols-2 row-cols-md-3 row-cols-lg-5 g-3 mb-5">
              {categories.map((c) => (
                <div className="col" key={c.id}>
                  <Link to={`/products?category=${c.slug}`} className="card category-tile h-100 text-center text-decoration-none">
                    <div className="card-body">
                      <div className="fs-1" aria-hidden="true">{categoryIcon(c.slug)}</div>
                      <div className="fw-semibold text-light">{c.name}</div>
                      <div className="text-soft small">{c.productCount} รายการ</div>
                    </div>
                  </Link>
                </div>
              ))}
            </div>
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h2 className="h4 mb-0">สินค้าแนะนำ</h2>
              <Link to="/products" className="btn btn-outline-info btn-sm">ดูสินค้าทั้งหมด</Link>
            </div>
            {featured.length === 0 ? <p className="text-soft">ยังไม่มีสินค้า</p> : (
              <div className="row row-cols-1 row-cols-sm-2 row-cols-lg-4 g-3">
                {featured.map((p) => <div className="col" key={p.id}><ProductCard product={p} /></div>)}
              </div>
            )}
          </>
        )}
      </div>
    </>
  );
}
