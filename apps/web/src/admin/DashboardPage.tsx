import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ORDER_STATUS_TH, type OrderStatus } from '../api/client';
import { Loading, ErrorBox } from '../components/Status';
import { useAdmin } from './auth';
import { errText, thb, PageHeader } from './shared';
import { IBox, ITag, IAlert, IBag, IMegaphone, ICoins } from './AdminIcons';

interface Dash {
  products: { active: number; archived: number; lowStock: number; outOfStock: number; unitsInStock: number; stockValueSatang: number; lowStockThreshold: number };
  categories: number; activePromotions: number;
  orders: { count: number; revenueSatang: number; units: number; byStatus: { status: OrderStatus; count: number }[]; topProducts: { sku: string; name: string; qty: number; revenueSatang: number }[]; recent: { orderNo: string; status: OrderStatus; totalSatang: number; createdAt: string; customer: string }[] };
  byCategory: { category: string; products: number; units: number; valueSatang: number }[];
  lowStockList: { id: string; sku: string; name: string; stock: number }[];
}

function Bars({ rows }: { rows: { label: string; value: number; text: string }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return <div className="adm-bars">{rows.map((r) => (
    <div className="adm-bar-row" key={r.label}>
      <div className="adm-bar-top"><span className="adm-bar-label" title={r.label}>{r.label}</span><span className="adm-bar-val">{r.text}</span></div>
      <div className="adm-bar-track" role="img" aria-label={`${r.label} ${r.text}`}><div className="adm-bar-fill" style={{ width: `${(r.value / max) * 100}%` }} /></div></div>))}</div>;
}

export default function DashboardPage() {
  const { call } = useAdmin();
  const [d, setD] = useState<Dash | null>(null);
  const [err, setErr] = useState('');
  useEffect(() => { call<{ data: Dash }>('GET', '/api/admin/dashboard').then((r) => setD(r.data)).catch((e) => setErr(errText(e))); }, [call]);
  if (err) return <ErrorBox message={err} />;
  if (!d) return <Loading />;
  const tiles = [
    { k: 'products', label: 'สินค้า (ขายอยู่)', v: d.products.active, sub: `เก็บถาวร ${d.products.archived}`, icon: <IBox /> },
    { k: 'categories', label: 'หมวดหมู่', v: d.categories, icon: <ITag /> },
    { k: 'low', label: `สต็อกน้อย (≤${d.products.lowStockThreshold})`, v: d.products.lowStock, warn: d.products.lowStock > 0, icon: <IAlert /> },
    { k: 'out', label: 'สินค้าหมด', v: d.products.outOfStock, warn: d.products.outOfStock > 0, icon: <IAlert /> },
    { k: 'orders', label: 'คำสั่งซื้อ', v: d.orders.count, sub: `${d.orders.units} ชิ้น`, icon: <IBag /> },
    { k: 'revenue', label: 'ยอดรวมคำสั่งซื้อจำลอง', v: thb(d.orders.revenueSatang), sub: 'ไม่รวมที่ยกเลิก', icon: <ICoins /> },
    { k: 'promos', label: 'Promotion ที่ Active', v: d.activePromotions, icon: <IMegaphone /> },
  ];
  return (
    <div>
      <PageHeader title="Dashboard" sub="Store performance overview · คำนวณสดจาก MongoDB Aggregation ($facet, $group, $lookup)" />
      <div className="row row-cols-2 row-cols-md-4 g-3 mb-4">
        {tiles.map((t) => (
          <div className="col" key={t.k}><div className={`card stat-tile p-3 h-100${t.warn ? ' warn' : ''}`} data-testid={`stat-${t.k}`}>
            <div className="stat-head"><span>{t.label}</span>{t.icon}</div><div className="stat-value">{t.v}</div>{t.sub && <div className="small text-soft">{t.sub}</div>}
          </div></div>
        ))}
      </div>
      <div className="row g-3">
        <div className="col-lg-6"><div className="card p-3 h-100">
          <h2 className="h6">มูลค่าสต็อกตามหมวดหมู่ (Inventory Value)</h2>
          <Bars rows={d.byCategory.map((c) => ({ label: c.category, value: c.valueSatang, text: thb(c.valueSatang) }))} />
          <div className="table-responsive mt-3">
          <table className="table table-sm mb-0"><thead><tr><th>หมวดหมู่</th><th className="text-end">สินค้า</th><th className="text-end">ชิ้น</th><th className="text-end">มูลค่า</th></tr></thead>
            <tbody>{d.byCategory.map((c) => <tr key={c.category}><td>{c.category}</td><td className="text-end">{c.products}</td><td className="text-end">{c.units}</td><td className="text-end">{thb(c.valueSatang)}</td></tr>)}</tbody>
            <tfoot><tr><th>รวม</th><th /><th className="text-end">{d.products.unitsInStock}</th><th className="text-end">{thb(d.products.stockValueSatang)}</th></tr></tfoot></table></div>
        </div></div>
        <div className="col-lg-6"><div className="card p-3 h-100">
          <h2 className="h6">สต็อกน้อย / หมด</h2>
          {d.lowStockList.length === 0 ? <p className="text-soft small mb-0">ไม่มี</p> : (
            <ul className="list-unstyled mb-0">{d.lowStockList.map((p) => <li key={p.id} className="d-flex justify-content-between small py-1"><Link to={`/admin/products?edit=${p.id}`}>{p.name}</Link><span className={p.stock === 0 ? 'text-danger' : 'text-warning'}>{p.stock}</span></li>)}</ul>
          )}
        </div></div>
        <div className="col-lg-6"><div className="card p-3 h-100">
          <h2 className="h6">สถานะคำสั่งซื้อ</h2>
          {d.orders.byStatus.length === 0 ? <p className="text-soft small mb-0">ยังไม่มีคำสั่งซื้อ</p> : <Bars rows={d.orders.byStatus.map((s) => ({ label: ORDER_STATUS_TH[s.status], value: s.count, text: `${s.count} รายการ` }))} />}
          <h2 className="h6 mt-4">สินค้าขายดี (จากคำสั่งซื้อจริง)</h2>
          {d.orders.topProducts.length === 0 ? <p className="text-soft small mb-0">ยังไม่มีข้อมูล</p> : d.orders.topProducts.map((t) => <div key={t.sku} className="d-flex justify-content-between small"><span>{t.name}</span><span>{t.qty} ชิ้น · {thb(t.revenueSatang)}</span></div>)}
        </div></div>
        <div className="col-lg-6"><div className="card p-3 h-100">
          <h2 className="h6">คำสั่งซื้อล่าสุด</h2>
          {d.orders.recent.length === 0 ? <p className="text-soft small mb-0">ยังไม่มีคำสั่งซื้อ</p> : d.orders.recent.map((o) => <div key={o.orderNo} className="d-flex justify-content-between small py-1"><Link to={`/admin/orders?view=${o.orderNo}`}>{o.orderNo}</Link><span>{o.customer}</span><span>{ORDER_STATUS_TH[o.status]}</span><span>{thb(o.totalSatang)}</span></div>)}
        </div></div>
      </div>
    </div>
  );
}
