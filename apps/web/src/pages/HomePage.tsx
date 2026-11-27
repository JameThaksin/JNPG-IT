import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, type Category, type Product } from '../api/client';
import ProductCard from '../components/ProductCard';
import PromoCarousel from '../components/PromoCarousel';
import { ErrorBox, Loading } from '../components/Status';
import { ArrowRight, CategoryIcon, SearchIcon } from '../components/Icons';

export default function HomePage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [featured, setFeatured] = useState<Product[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const navigate = useNavigate();

  const load = () => {
    setLoading(true); setError('');
    Promise.all([api.categories(), api.products({ sort: 'price_desc', limit: 16 })])
      .then(([c, p]) => { setCategories(c); setFeatured(p.data.filter((x) => x.dataSource !== 'fictional').slice(0, 10)); })
      .catch(() => setError('โหลดข้อมูลร้านค้าไม่สำเร็จ กรุณาลองใหม่'))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);

  return (
    <>
      <header className="hero-x" id="promotions">
        <div className="hero-x-bg" aria-hidden="true"><span className="hero-glow" /><span className="hero-stripes" /></div>
        <div className="container-xxl hero-x-grid">
          <div className="hero-copy">
            <p className="eyebrow"><span className="eyebrow-bar" aria-hidden="true" />GEAR UP. GAME ON.</p>
            <h1 className="hero-title">
              <span className="t-silver">UPGRADE</span>
              <span className="t-blue">YOUR SETUP.</span>
            </h1>
            <div className="slogan">
              <p className="s-line s1"><span className="t-gold">ของแรงไม่ได้มีไว้โชว์</span></p>
              <p className="s-line s2"><span className="t-gold">แต่มีไว้ให้คุณ</span> <span className="t-cyan">แบกทีมได้ทุกตา</span></p>
              <p className="s-line s3"><span className="s-banner"><span>จบครบที่ JNPG IT</span></span><span className="s-slashes" aria-hidden="true" /></p>
            </div>
            <form className="hero-search" role="search" onSubmit={(e) => { e.preventDefault(); navigate(`/products?q=${encodeURIComponent(q.trim())}`); }}>
              <label className="hero-search-field">
                <SearchIcon size={20} />
                <span className="visually-hidden">ค้นหาสินค้า</span>
                <input type="search" placeholder="ค้นหาอุปกรณ์คู่ใจของคุณ..." value={q} onChange={(e) => setQ(e.target.value)} />
              </label>
              <button className="btn btn-glow" type="submit">ค้นหา</button>
            </form>
          </div>
          <div className="hero-media"><PromoCarousel /></div>
        </div>
      </header>

      <div className="container-xxl py-5">
        {error && <ErrorBox message={error} onRetry={load} />}
        {loading ? <Loading /> : !error && (
          <>
            <div className="section-head">
              {/* No sales data exists yet, so "สินค้าขายดี" would be unsupported; use "สินค้าแนะนำ". */}
              <h2 className="section-title">สินค้าแนะนำ</h2>
              <Link to="/products" className="see-all">ดูทั้งหมด <ArrowRight /></Link>
            </div>
            {featured.length === 0 ? <p className="text-soft">ยังไม่มีสินค้า</p> : (
              <div className="row row-cols-2 row-cols-md-3 row-cols-xl-5 g-3 g-lg-4 mb-5">
                {featured.map((p) => <div className="col" key={p.id}><ProductCard product={p} /></div>)}
              </div>
            )}
            <div className="section-head"><h2 className="section-title">เลือกตามหมวดหมู่</h2></div>
            <div className="row row-cols-2 row-cols-md-3 row-cols-lg-5 g-3">
              {categories.map((c) => (
                <div className="col" key={c.id}>
                  <Link to={`/products?category=${c.slug}`} className="card category-tile h-100 text-center text-decoration-none">
                    <div className="card-body">
                      <CategoryIcon slug={c.slug} className="cat-icon" />
                      <div className="fw-semibold text-light mt-2">{c.name}</div>
                      <div className="text-soft small">{c.productCount} รายการ</div>
                    </div>
                  </Link>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </>
  );
}
