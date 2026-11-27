import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ApiError, formatTHB, type CartLine } from '../api/client';
import { useCart } from '../state/cart';
import { Loading } from '../components/Status';
import { TrashIcon } from '../components/Icons';

function Line({ line }: { line: CartLine }) {
  const { setQty, remove } = useCart();
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const max = Math.min(line.stock, 99);
  const change = async (qty: number) => {
    setBusy(true); setErr('');
    try { await (qty <= 0 ? remove(line.productId) : setQty(line.productId, qty)); } catch (e) { setErr(e instanceof ApiError ? e.message : 'อัปเดตไม่สำเร็จ'); } finally { setBusy(false); }
  };
  return (
    <div className="cart-line" data-testid="cart-line" data-sku={line.sku}>
      <div className="cart-thumb">{line.imageUrl ? <img src={line.imageUrl} alt="" /> : <span className="text-soft small">ไม่มีรูป</span>}</div>
      <div className="flex-grow-1 min-w-0">
        <Link to={`/products/${line.sku}`} className="fw-semibold text-light text-decoration-none">{line.name}</Link>
        <div className="small text-soft">SKU {line.sku} · ราคาต่อชิ้น <span data-testid="unit-price">{formatTHB(line.priceSatang)}</span></div>
        {!line.available && <div className="small text-danger">{line.stock === 0 ? 'สินค้าหมดแล้ว กรุณาลบออก' : `คงเหลือเพียง ${line.stock} ชิ้น กรุณาลดจำนวน`}</div>}
        {err && <div className="small text-danger" role="alert">{err}</div>}
      </div>
      <div className="qty-stepper" role="group" aria-label={`จำนวน ${line.name}`}>
        <button type="button" onClick={() => change(line.qty - 1)} disabled={busy} aria-label="ลดจำนวน">−</button>
        <input type="number" value={line.qty} readOnly aria-label="จำนวน" data-testid="line-qty" />
        <button type="button" onClick={() => change(line.qty + 1)} disabled={busy || line.qty >= max} aria-label="เพิ่มจำนวน" data-testid="line-inc">+</button>
      </div>
      <div className="cart-total price" data-testid="line-total">{formatTHB(line.lineTotalSatang)}</div>
      <button className="btn btn-link text-soft p-1" onClick={() => change(0)} disabled={busy} aria-label={`ลบ ${line.name}`} data-testid="line-remove"><TrashIcon /></button>
    </div>
  );
}

export default function CartPage() {
  const { cart } = useCart();
  const navigate = useNavigate();
  if (!cart) return <Loading />;
  return (
    <div className="container-xxl py-4" style={{ maxWidth: 1100 }}>
      <h1 className="section-title mb-4">ตะกร้าสินค้า</h1>
      {cart.items.length === 0 ? (
        <div className="text-center py-5 text-soft" data-testid="cart-empty">ตะกร้าของคุณว่าง · <Link to="/products">เลือกซื้อสินค้า</Link></div>
      ) : (
        <div className="row g-4">
          <div className="col-lg-8"><div className="card p-2 p-md-3">{cart.items.map((l) => <Line key={l.productId} line={l} />)}</div></div>
          <div className="col-lg-4">
            <div className="card p-3 p-md-4 summary-card">
              <div className="d-flex justify-content-between"><span>จำนวนสินค้า</span><span data-testid="cart-items">{cart.itemCount} ชิ้น</span></div>
              <div className="d-flex justify-content-between fs-5 fw-bold mt-2"><span>ยอดรวม</span><span className="price" data-testid="cart-subtotal">{formatTHB(cart.subtotalSatang)}</span></div>
              <p className="small text-soft mt-2 mb-3">ราคาคำนวณจากฐานข้อมูลล่าสุด · ไม่มีค่าจัดส่ง (คำสั่งซื้อจำลอง)</p>
              <button className="btn btn-glow w-100" disabled={cart.hasProblems} onClick={() => navigate('/checkout')} data-testid="go-checkout">ดำเนินการสั่งซื้อ</button>
              {cart.hasProblems && <div className="small text-danger mt-2">กรุณาแก้ไขรายการที่สต็อกไม่พอก่อน</div>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
