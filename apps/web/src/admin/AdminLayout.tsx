import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAdmin } from './auth';

const LINKS = [
  { to: '/admin', label: 'Dashboard', end: true },
  { to: '/admin/products', label: 'Products' },
  { to: '/admin/categories', label: 'Categories' },
  { to: '/admin/promotions', label: 'Promotions' },
  { to: '/admin/orders', label: 'Orders' },
];

export default function AdminLayout() {
  const { user, logout } = useAdmin();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  return (
    <div className="admin-shell">
      <aside className={`admin-sidebar${open ? ' open' : ''}`} aria-label="เมนูผู้ดูแล">
        <Link to="/" className="admin-brand"><img src="/brand/logo-nav.webp" alt="JNPG IT" width={640} height={402} /><span>Admin</span></Link>
        <nav className="admin-nav">
          {LINKS.map((l) => <NavLink key={l.to} to={l.to} end={l.end} onClick={() => setOpen(false)}>{l.label}</NavLink>)}
          <button type="button" onClick={async () => { await logout(); navigate('/admin/login'); }} data-testid="admin-logout">Logout</button>
        </nav>
        <div className="admin-user small text-soft">เข้าสู่ระบบเป็น <strong>{user?.username}</strong></div>
      </aside>
      <div className="admin-main">
        <div className="admin-topbar d-lg-none">
          <button className="btn btn-outline-info btn-sm" onClick={() => setOpen((o) => !o)} aria-expanded={open}>เมนู</button>
          <span className="small text-soft">JNPG IT Admin</span>
        </div>
        <Outlet />
      </div>
    </div>
  );
}
