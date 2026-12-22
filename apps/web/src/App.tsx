import { useEffect } from 'react';
import { Link, Route, Routes, useLocation } from 'react-router-dom';
import SiteNav from './components/SiteNav';
import { LockIcon } from './components/Icons';
import HomePage from './pages/HomePage';
import CatalogPage from './pages/CatalogPage';
import ProductPage from './pages/ProductPage';
import AboutPage from './pages/AboutPage';
import CartPage from './pages/CartPage';
import CheckoutPage from './pages/CheckoutPage';
import OrderPage from './pages/OrderPage';
import { CartProvider } from './state/cart';
import { AdminAuthProvider, RequireAdmin } from './admin/auth';
import AdminLayout from './admin/AdminLayout';
import LoginPage from './admin/LoginPage';
import DashboardPage from './admin/DashboardPage';
import ProductsPage, { ProductFormPage } from './admin/ProductsPage';
import CategoriesPage from './admin/CategoriesPage';
import PromotionsPage from './admin/PromotionsPage';
import OrdersPage from './admin/OrdersPage';

function ScrollToHash() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (!hash) { window.scrollTo(0, 0); return; }
    const t = window.setTimeout(() => document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'start' }), 50);
    return () => window.clearTimeout(t);
  }, [pathname, hash]);
  return null;
}

function Storefront() {
  return (
    <div className="d-flex flex-column min-vh-100 storefront">
      <SiteNav />
      <main className="flex-grow-1">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/products" element={<CatalogPage />} />
          <Route path="/products/:id" element={<ProductPage />} />
          <Route path="/cart" element={<CartPage />} />
          <Route path="/checkout" element={<CheckoutPage />} />
          <Route path="/orders/:orderNo" element={<OrderPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="*" element={<div className="container py-5"><h1 className="h3">ไม่พบหน้านี้</h1><Link to="/">กลับหน้าแรก</Link></div>} />
        </Routes>
      </main>
      <footer className="footer py-4 mt-5">
        <div className="container-xxl small d-flex flex-column flex-md-row justify-content-between gap-2">
          <span>© 2026 JNPG IT. All rights reserved.</span>
          <span className="d-flex gap-3">
            <Link to="/about" className="footer-link">เกี่ยวกับเว็บไซต์นี้</Link>
            <Link to="/admin/login" className="footer-link d-inline-flex align-items-center gap-1" data-testid="footer-admin"><LockIcon size={14} /> Admin Login</Link>
          </span>
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <AdminAuthProvider>
      <CartProvider>
        <ScrollToHash />
        <Routes>
          <Route path="/admin/login" element={<LoginPage />} />
          <Route path="/admin" element={<RequireAdmin><AdminLayout /></RequireAdmin>}>
            <Route index element={<DashboardPage />} />
            <Route path="products" element={<ProductsPage />} />
            <Route path="products/new" element={<ProductFormPage />} />
            <Route path="products/:id/edit" element={<ProductFormPage />} />
            <Route path="categories" element={<CategoriesPage />} />
            <Route path="promotions" element={<PromotionsPage />} />
            <Route path="orders" element={<OrdersPage />} />
          </Route>
          <Route path="/*" element={<Storefront />} />
        </Routes>
      </CartProvider>
    </AdminAuthProvider>
  );
}
