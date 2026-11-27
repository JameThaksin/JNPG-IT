import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { api, type Category } from '../api/client';
import { ChevronDown, SearchIcon } from './Icons';

/**
 * Navbar per the approved R04-UI design. Only working features are linked:
 * Cart and Login are not built yet (no checkout/auth in this phase), so they are intentionally not shown.
 */
export default function SiteNav() {
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const [cats, setCats] = useState<Category[]>([]);
  const loc = useLocation();
  const dd = useRef<HTMLLIElement>(null);

  useEffect(() => { api.categories().then(setCats).catch(() => setCats([])); }, []);
  useEffect(() => { setOpen(false); setMenu(false); }, [loc.pathname, loc.search, loc.hash]);
  useEffect(() => {
    if (!menu) return;
    const close = (e: MouseEvent) => { if (!dd.current?.contains(e.target as Node)) setMenu(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenu(false); };
    document.addEventListener('click', close); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('click', close); document.removeEventListener('keydown', esc); };
  }, [menu]);

  return (
    <nav className="site-nav navbar navbar-expand-lg navbar-dark sticky-top" aria-label="เมนูหลัก">
      <div className="container-xxl site-nav-inner">
        <Link className="navbar-brand site-logo" to="/" aria-label="JNPG IT หน้าแรก">
          <img src="/brand/logo-nav.webp" alt="JNPG IT" width={640} height={402} />
        </Link>
        <button className="navbar-toggler" type="button" aria-controls="main-nav" aria-expanded={open} aria-label="เปิด/ปิดเมนู" onClick={() => setOpen((o) => !o)}>
          <span className="navbar-toggler-icon" />
        </button>
        <div className={`collapse navbar-collapse${open ? ' show' : ''}`} id="main-nav">
          <ul className="navbar-nav site-links mx-lg-auto">
            <li className="nav-item"><NavLink className="nav-link" to="/" end>หน้าแรก</NavLink></li>
            <li className="nav-item dropdown" ref={dd}>
              <button type="button" className={`nav-link dropdown-toggle-plain${loc.pathname.startsWith('/products') ? ' active' : ''}`} aria-expanded={menu} aria-haspopup="true" onClick={() => setMenu((m) => !m)}>
                สินค้า <ChevronDown />
              </button>
              <ul className={`dropdown-menu site-dropdown${menu ? ' show' : ''}`}>
                <li><Link className="dropdown-item" to="/products">สินค้าทั้งหมด</Link></li>
                {cats.map((c) => <li key={c.id}><Link className="dropdown-item" to={`/products?category=${c.slug}`}>{c.name}</Link></li>)}
              </ul>
            </li>
            <li className="nav-item"><Link className="nav-link" to="/#promotions">โปรโมชั่น</Link></li>
            <li className="nav-item"><NavLink className="nav-link" to="/about">เกี่ยวกับเรา</NavLink></li>
          </ul>
          <div className="site-actions">
            <Link to="/products?focus=search" className="icon-btn" aria-label="ค้นหาสินค้า"><SearchIcon size={24} /></Link>
          </div>
        </div>
      </div>
    </nav>
  );
}
