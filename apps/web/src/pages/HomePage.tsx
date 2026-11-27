import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, type Category, type Product } from '../api/client';
import ProductCard from '../components/ProductCard';
import HeroCarousel from '../components/HeroCarousel';
import { ErrorBox, Loading } from '../components/Status';
import { ArrowRight, CategoryIcon } from '../components/Icons';

export default function HomePage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [featured, setFeatured] = useState<Product[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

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
      <div className="container-xxl pt-3 pt-lg-4"><HeroCarousel /></div>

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
