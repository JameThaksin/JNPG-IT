import { useEffect } from 'react';
import { Link, Route, Routes, useLocation } from 'react-router-dom';
import SiteNav from './components/SiteNav';
import HomePage from './pages/HomePage';
import CatalogPage from './pages/CatalogPage';
import ProductPage from './pages/ProductPage';
import AboutPage from './pages/AboutPage';

function ScrollToHash() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (!hash) { window.scrollTo(0, 0); return; }
    const t = window.setTimeout(() => document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'start' }), 50);
    return () => window.clearTimeout(t);
  }, [pathname, hash]);
  return null;
}

export default function App() {
  return (
    <div className="d-flex flex-column min-vh-100">
      <ScrollToHash />
      <SiteNav />
      <main className="flex-grow-1">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/products" element={<CatalogPage />} />
          <Route path="/products/:id" element={<ProductPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="*" element={<div className="container py-5"><h1 className="h3">ไม่พบหน้านี้</h1><Link to="/">กลับหน้าแรก</Link></div>} />
        </Routes>
      </main>
      <footer className="footer py-4 mt-5">
        <div className="container-xxl small d-flex flex-column flex-md-row justify-content-between gap-2">
          <span>© 2026 JNPG IT. All rights reserved.</span>
          <Link to="/about" className="footer-link">เกี่ยวกับเว็บไซต์นี้</Link>
        </div>
      </footer>
    </div>
  );
}
