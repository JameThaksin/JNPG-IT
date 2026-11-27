import { IReceipt } from './AdminIcons';
import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ORDER_STATUS_TH, type Order, type OrderStatus } from '../api/client';
import { Loading } from '../components/Status';
import { useAdmin } from './auth';
import { errText, Pager, thb , PageHeader } from './shared';

interface Row { orderNo: string; status: OrderStatus; totalSatang: number; itemCount: number; createdAt: string; customer: string }
const NEXT: Record<OrderStatus, OrderStatus[]> = { pending: ['confirmed', 'cancelled'], confirmed: ['shipped', 'cancelled'], shipped: ['completed'], completed: [], cancelled: [] };
const BADGE: Record<OrderStatus, string> = { pending: 'warning', confirmed: 'info', shipped: 'primary', completed: 'success', cancelled: 'secondary' };

function Detail({ orderNo, onChanged }: { orderNo: string; onChanged: () => void }) {
  const { call } = useAdmin();
  const [o, setO] = useState<Order | null>(null);
  const [err, setErr] = useState('');
  useEffect(() => { setO(null); call<{ data: Order }>('GET', `/api/admin/orders/${orderNo}`).then((r) => setO(r.data)).catch((e) => setErr(errText(e))); }, [call, orderNo]);
  const change = async (status: OrderStatus) => { setErr(''); try { const r = await call<{ data: Order }>('PATCH', `/api/admin/orders/${orderNo}`, { status }); setO(r.data); onChanged(); } catch (e) { setErr(errText(e)); } };
  if (err) return <div className="alert alert-danger small">{err}</div>;
  if (!o) return <Loading />;
  return (
    <div className="card p-3 p-md-4 mb-4" data-testid="order-detail">
      <div className="d-flex flex-wrap justify-content-between gap-2">
        <h2 className="h5 mb-0">{o.orderNo} <span className={`badge text-bg-${BADGE[o.status]}`} data-testid="order-detail-status">{ORDER_STATUS_TH[o.status]}</span></h2>
        <div className="d-flex gap-1">{NEXT[o.status].map((s) => <button key={s} className={`btn btn-sm ${s === 'cancelled' ? 'btn-outline-danger' : 'btn-glow'}`} onClick={() => change(s)} data-testid={`status-${s}`}>{s === 'cancelled' ? 'ยกเลิก (คืนสต็อก)' : `→ ${ORDER_STATUS_TH[s]}`}</button>)}</div>
      </div>
      <div className="small text-soft mb-2">{new Date(o.createdAt).toLocaleString('th-TH')} · คำสั่งซื้อจำลอง</div>
      <div className="row g-3">
        <div className="col-md-8"><table className="table table-sm mb-0"><thead><tr><th>สินค้า (ณ เวลาสั่ง)</th><th className="text-end">ราคา</th><th className="text-end">จำนวน</th><th className="text-end">รวม</th></tr></thead>
          <tbody>{o.items.map((i) => <tr key={i.sku}><td>{i.name}<div className="small text-soft">{i.sku}</div></td><td className="text-end">{thb(i.priceSatang)}</td><td className="text-end">{i.qty}</td><td className="text-end">{thb(i.lineTotalSatang)}</td></tr>)}</tbody>
          <tfoot><tr><th colSpan={3} className="text-end">ยอดรวม</th><th className="text-end">{thb(o.totalSatang)}</th></tr></tfoot></table></div>
        <div className="col-md-4 small">
          <strong>ผู้สั่งซื้อ</strong><div>{o.customer.name}<br />{o.customer.email}<br />{o.customer.phone}</div>
          <strong className="d-block mt-2">ที่อยู่</strong><div>{o.shipping.address} {o.shipping.district} {o.shipping.province} {o.shipping.postalCode}</div>
          <strong className="d-block mt-2">ประวัติสถานะ</strong>{o.statusHistory.map((h, i) => <div key={i}>{ORDER_STATUS_TH[h.status as OrderStatus]} · {new Date(h.at).toLocaleString('th-TH')}</div>)}
        </div>
      </div>
    </div>
  );
}

export default function OrdersPage() {
  const { call } = useAdmin();
  const [params, setParams] = useSearchParams();
  const [page, setPage] = useState<{ data: Row[]; meta: { page: number; total: number; totalPages: number } } | null>(null);
  const [err, setErr] = useState('');
  const status = params.get('status') ?? '';
  const view = params.get('view');
  const load = useCallback(() => {
    const qs = new URLSearchParams(); if (status) qs.set('status', status); qs.set('page', params.get('page') ?? '1');
    call<typeof page>('GET', `/api/admin/orders?${qs}`).then(setPage).catch((e) => setErr(errText(e)));
  }, [call, status, params]);
  useEffect(load, [load]);
  const set = (k: string, v: string) => { const n = new URLSearchParams(params); if (v) n.set(k, v); else n.delete(k); if (k !== 'view' && k !== 'page') n.delete('page'); setParams(n); };
  return (
    <div>
      <PageHeader title="Order Management" sub="Manage orders · คำสั่งซื้อจำลอง ไม่มีการชำระเงินจริง" />
      {view && <Detail orderNo={view} onChanged={load} />}
      <div className="d-flex flex-wrap gap-1 mb-3">
        {['', 'pending', 'confirmed', 'shipped', 'completed', 'cancelled'].map((s) => <button key={s || 'all'} className={`btn btn-sm ${status === s ? 'btn-info' : 'btn-outline-info'}`} onClick={() => set('status', s)}>{s ? ORDER_STATUS_TH[s as OrderStatus] : 'ทั้งหมด'}</button>)}
      </div>
      {err && <div className="alert alert-danger small">{err}</div>}
      {!page ? <Loading /> : page.data.length === 0 ? <div className="card adm-empty" data-testid="orders-empty"><IReceipt size={28} /><span>ยังไม่มีคำสั่งซื้อ</span></div> : (
        <>
          <div className="table-responsive"><table className="table table-hover align-middle admin-table" data-testid="admin-orders">
            <thead><tr><th>Order ID</th><th>Date</th><th>Customer</th><th className="text-end">Items</th><th className="text-end">Total</th><th>Status</th><th className="text-end">Action</th></tr></thead>
            <tbody>{page.data.map((o) => (
              <tr key={o.orderNo} role="button" onClick={() => set('view', o.orderNo)} className={view === o.orderNo ? 'table-active' : ''}>
                <td className="small">{o.orderNo}</td><td className="small">{new Date(o.createdAt).toLocaleString('th-TH')}</td><td>{o.customer}</td>
                <td className="text-end">{o.itemCount}</td><td className="text-end">{thb(o.totalSatang)}</td><td><span className={`badge text-bg-${BADGE[o.status]}`}>{ORDER_STATUS_TH[o.status]}</span></td>
                <td className="text-end"><button type="button" className="adm-link" onClick={(e) => { e.stopPropagation(); set('view', o.orderNo); }}>View</button></td>
              </tr>
            ))}</tbody>
          </table></div>
          <Pager page={page.meta.page} totalPages={page.meta.totalPages} onPage={(p) => set('page', String(p))} />
        </>
      )}
    </div>
  );
}
