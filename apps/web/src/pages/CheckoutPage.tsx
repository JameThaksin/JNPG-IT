import { useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ApiError, formatTHB, newIdempotencyKey, shopApi } from '../api/client';
import { useCart } from '../state/cart';
import { Loading } from '../components/Status';

const EMPTY = { name: '', email: '', phone: '', address: '', district: '', province: '', postalCode: '' };
type Field = keyof typeof EMPTY;
const LABELS: Record<Field, string> = { name: 'ชื่อ-นามสกุล', email: 'อีเมล', phone: 'เบอร์โทรศัพท์', address: 'ที่อยู่', district: 'เขต/อำเภอ', province: 'จังหวัด', postalCode: 'รหัสไปรษณีย์' };

export default function CheckoutPage() {
  const { cart, refresh } = useCart();
  const navigate = useNavigate();
  const [f, setF] = useState(EMPTY);
  const [accept, setAccept] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [fieldErr, setFieldErr] = useState<Record<string, string>>({});
  // One idempotency key per checkout attempt: double clicks / retries cannot create a second order.
  const key = useRef(newIdempotencyKey());
  const missing = useMemo(() => (Object.keys(EMPTY) as Field[]).filter((k) => !f[k].trim()), [f]);

  if (!cart) return <Loading />;
  if (cart.items.length === 0 && !busy) return <Navigate to="/cart" replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true); setError(''); setFieldErr({});
    try {
      const r = await shopApi.checkout({
        idempotencyKey: key.current, acceptSimulation: accept,
        customer: { name: f.name, email: f.email, phone: f.phone.replace(/[\s-]/g, '') },
        shipping: { address: f.address, district: f.district, province: f.province, postalCode: f.postalCode },
      });
      await refresh();
      navigate(`/orders/${r.data.orderNo}`, { replace: true, state: { justPlaced: true } });
    } catch (err) {
      if (err instanceof ApiError && Array.isArray(err.details)) {
        const m: Record<string, string> = {};
        for (const d of err.details as { path: string; message: string }[]) m[d.path.split('.').pop()!] = d.message;
        setFieldErr(m);
      }
      setError(err instanceof ApiError ? err.message : 'สั่งซื้อไม่สำเร็จ');
      if (err instanceof ApiError && err.code === 'INSUFFICIENT_STOCK') await refresh();
      setBusy(false);
    }
  };

  const input = (k: Field, type = 'text', extra: Record<string, unknown> = {}) => (
    <div className={k === 'address' ? 'col-12' : 'col-md-6'}>
      <label className="form-label" htmlFor={`co-${k}`}>{LABELS[k]}</label>
      <input id={`co-${k}`} name={k} type={type} className={`form-control${fieldErr[k] ? ' is-invalid' : ''}`} value={f[k]} required
        onChange={(e) => setF({ ...f, [k]: e.target.value })} {...extra} />
      {fieldErr[k] && <div className="invalid-feedback">{fieldErr[k]}</div>}
    </div>
  );

  return (
    <div className="container-xxl py-4" style={{ maxWidth: 1100 }}>
      <h1 className="section-title mb-4">ชำระเงิน (จำลอง)</h1>
      <div className="notice p-3 mb-4" role="note" data-testid="sim-notice">
        <strong>นี่คือคำสั่งซื้อจำลองสำหรับโครงงาน</strong> — ไม่มีการชำระเงินจริงและจะไม่มีการจัดส่งสินค้า ระบบจะบันทึกคำสั่งซื้อและตัดสต็อกในฐานข้อมูลเพื่อการสาธิตเท่านั้น
      </div>
      <form className="row g-4" onSubmit={submit} noValidate>
        <div className="col-lg-7">
          <div className="card p-3 p-md-4">
            <h2 className="h5 mb-3">ข้อมูลผู้สั่งซื้อ</h2>
            <div className="row g-3">
              {input('name', 'text', { autoComplete: 'name' })}
              {input('email', 'email', { autoComplete: 'email' })}
              {input('phone', 'tel', { autoComplete: 'tel', placeholder: '0812345678' })}
            </div>
            <h2 className="h5 mt-4 mb-3">ที่อยู่จัดส่ง</h2>
            <div className="row g-3">
              {input('address', 'text', { autoComplete: 'street-address' })}
              {input('district')}
              {input('province')}
              {input('postalCode', 'text', { inputMode: 'numeric', maxLength: 5, pattern: '\\d{5}' })}
            </div>
          </div>
        </div>
        <div className="col-lg-5">
          <div className="card p-3 p-md-4 summary-card">
            <h2 className="h5 mb-3">รายการสินค้า</h2>
            {cart.items.map((l) => (
              <div key={l.productId} className="d-flex justify-content-between small py-1 border-bottom border-secondary-subtle">
                <span className="me-2">{l.name} × {l.qty}<br /><span className="text-soft">{formatTHB(l.priceSatang)} / ชิ้น</span></span>
                <span className="text-nowrap">{formatTHB(l.lineTotalSatang)}</span>
              </div>
            ))}
            <div className="d-flex justify-content-between fs-5 fw-bold mt-3"><span>ยอดรวม</span><span className="price" data-testid="checkout-total">{formatTHB(cart.subtotalSatang)}</span></div>
            <div className="form-check mt-3">
              <input className="form-check-input" type="checkbox" id="co-accept" checked={accept} onChange={(e) => setAccept(e.target.checked)} />
              <label className="form-check-label small" htmlFor="co-accept">ฉันเข้าใจว่านี่เป็นคำสั่งซื้อจำลอง ไม่มีการชำระเงินจริง</label>
            </div>
            {error && <div className="alert alert-danger small mt-3 mb-0" role="alert" data-testid="checkout-error">{error}</div>}
            <button className="btn btn-glow w-100 mt-3" type="submit" disabled={busy || !accept || missing.length > 0 || cart.hasProblems} data-testid="place-order">
              {busy ? 'กำลังบันทึกคำสั่งซื้อ…' : 'ยืนยันคำสั่งซื้อจำลอง'}
            </button>
            <Link to="/cart" className="d-block text-center small mt-2">กลับไปแก้ไขตะกร้า</Link>
          </div>
        </div>
      </form>
    </div>
  );
}
