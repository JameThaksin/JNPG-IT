import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAdmin } from './auth';
import { IBox, IClose, ICollapse, IDashboard, ILogout, IMegaphone, IMenu, IReceipt, IStore, ITag } from './AdminIcons';

const LINKS = [
  { to: '/admin', label: 'Dashboard', end: true, icon: <IDashboard /> },
  { to: '/admin/products', label: 'Products', icon: <IBox /> },
  { to: '/admin/categories', label: 'Categories', icon: <ITag /> },
  { to: '/admin/promotions', label: 'Promotions', icon: <IMegaphone /> },
  { to: '/admin/orders', label: 'Orders', icon: <IReceipt /> },
];

/** Admin layout: its own design system (scoped under .adm), never the storefront chrome/logo styles. */
export default function AdminLayout() {
  const { user, logout } = useAdmin();
  const [drawer, setDrawer] = useState(false);       // < 768px: off-canvas drawer
  const [collapsed, setCollapsed] = useState(false); // 768–1199px: icon rail toggle
  const navigate = useNavigate();
  const { pathname } = useLocation();
  useEffect(() => { setDrawer(false); }, [pathname]);
  useEffect(() => {
    if (!drawer) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setDrawer(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawer]);
  const doLogout = async () => { await logout(); navigate('/admin/login'); };
  return (
    <div className={`adm${collapsed ? ' adm-collapsed' : ''}${drawer ? ' adm-drawer-open' : ''}`}>
      <aside className="adm-sidebar" id="adm-sidebar" aria-label="เมนูผู้ดูแล">
        <div className="adm-brand">
          <div className="adm-brand-text"><span className="adm-brand-name">JNPG IT</span><span className="adm-brand-sub">ADMIN PANEL</span></div>
          <span className="adm-brand-mini" aria-hidden="true">JN</span>
          <button type="button" className="adm-icon-btn adm-drawer-close" onClick={() => setDrawer(false)} aria-label="ปิดเมนู"><IClose /></button>
        </div>
        <nav className="adm-nav">
          {LINKS.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.end} title={l.label}>{l.icon}<span>{l.label}</span></NavLink>
          ))}
        </nav>
        <div className="adm-side-foot">
          <button type="button" className="adm-side-link adm-logout" onClick={doLogout} data-testid="admin-logout" title="Logout"><ILogout /><span>Logout</span></button>
        </div>
        <Link to="/" className="adm-side-link adm-store-link" title="ไปหน้าร้าน"><IStore /><span>ไปหน้าร้าน</span></Link>
      </aside>
      <div className="adm-backdrop" onClick={() => setDrawer(false)} aria-hidden="true" />
      <div className="adm-main">
        <header className="adm-topbar">
          <button type="button" className="adm-icon-btn adm-hamburger" onClick={() => setDrawer(true)} aria-label="เปิดเมนู" aria-controls="adm-sidebar" aria-expanded={drawer}><IMenu /></button>
          <button type="button" className="adm-icon-btn adm-collapse-btn" onClick={() => setCollapsed((c) => !c)} aria-label={collapsed ? 'ขยายเมนู' : 'ย่อเมนู'} aria-pressed={collapsed}><ICollapse /></button>
          <span className="adm-topbar-title">JNPG IT · Admin</span>
          <span className="adm-topbar-user">{user?.username}</span>
        </header>
        <main className="adm-content"><Outlet /></main>
      </div>
    </div>
  );
}
