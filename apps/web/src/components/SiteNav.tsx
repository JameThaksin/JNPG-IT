import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { api, type Category } from '../api/client';
import { useCart } from '../state/cart';
import { CartIcon, ChevronDown, SearchIcon, UserIcon } from './Icons';

/**
 * Fixed navbar. Its real height is measured and published as --nav-h so every route
 * (body padding-top) and in-page anchors (scroll-padding-top) are offset correctly at any width.
 */
export default function SiteNav() {
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const [cats, setCats] = useState<Category[]>([]);
  const loc = useLocation();
  const dd = useRef<HTMLLIElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const { cart } = useCart();
  const count = cart?.itemCount ?? 0;

  useEffect(() => {
    const el = navRef.current;
    if (!el) return;
    const set = () => document.documentElement.style.setProperty('--nav-h', `${Math.ceil(el.getBoundingClientRect().height)}px`);
    set();
    const ro = new ResizeObserver(() => { if (!el.querySelector('.navbar-collapse.show')) set(); });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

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
    <nav ref={navRef} className="site-nav navbar navbar-expand-lg navbar-dark fixed-top" aria-label="เมนูหลัก">
      <div className="container-xxl site-nav-inner">
        <Link className="navbar-brand site-logo" to="/" aria-label="JNPG IT หน้าแรก">
          <img src="/brand/logo-nav.webp" alt="JNPG IT" width={640} height={402} />
        </Link>
        <Link to="/cart" className="icon-btn cart-btn d-lg-none ms-auto me-2" aria-label={`ตะกร้าสินค้า ${count} ชิ้น`}>
          <CartIcon size={26} /><span className="cart-badge" aria-hidden="true">{count > 99 ? '99+' : count}</span>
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
            <Link to="/cart" className="icon-btn cart-btn d-none d-lg-inline-flex" aria-label={`ตะกร้าสินค้า ${count} ชิ้น`} data-testid="nav-cart">
              <CartIcon size={26} />
              <span className="cart-badge" data-testid="cart-count" aria-hidden="true">{count > 99 ? '99+' : count}</span>
            </Link>
            <Link to="/admin/login" className="login-btn"><UserIcon size={20} /> <span>เข้าสู่ระบบ</span></Link>
          </div>
        </div>
      </div>
    </nav>
  );
}
