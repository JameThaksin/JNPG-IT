import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ApiError, type Product } from '../api/client';
import { useCart } from '../state/cart';
import { CartIcon } from './Icons';

/** Quantity picker + add button. The server re-checks stock; the UI just prevents obvious over-selection. */
export default function AddToCart({ product }: { product: Product }) {
  const { cart, add } = useCart();
  const inCart = cart?.items.find((l) => l.productId === product.id)?.qty ?? 0;
  const max = Math.max(0, Math.min(product.stock, 99) - inCart);
  const [qty, setQty] = useState(1);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  if (!product.inStock) return <button className="btn btn-secondary btn-lg" disabled data-testid="add-to-cart">สินค้าหมด</button>;
  const q = Math.min(Math.max(1, qty), Math.max(1, max));
  const submit = async () => {
    setBusy(true); setMsg(null);
    try {
      await add(product.id, q);
      setMsg({ ok: true, text: `เพิ่ม ${q} ชิ้นลงตะกร้าแล้ว` });
      setQty(1);
    } catch (e) {
      setMsg({ ok: false, text: e instanceof ApiError ? e.message : 'เพิ่มลงตะกร้าไม่สำเร็จ' });
    } finally { setBusy(false); }
  };
  return (
    <div className="add-to-cart">
      <div className="d-flex flex-wrap align-items-center gap-3">
        <div className="qty-stepper" role="group" aria-label="จำนวน">
          <button type="button" onClick={() => setQty(q - 1)} disabled={q <= 1} aria-label="ลดจำนวน">−</button>
          <input type="number" min={1} max={Math.max(1, max)} value={q} aria-label="จำนวนสินค้า" data-testid="qty-input"
            onChange={(e) => setQty(Number(e.target.value) || 1)} />
          <button type="button" onClick={() => setQty(q + 1)} disabled={q >= max} aria-label="เพิ่มจำนวน">+</button>
        </div>
        <button className="btn btn-glow btn-lg" onClick={submit} disabled={busy || max === 0} data-testid="add-to-cart">
          <CartIcon size={20} /> เพิ่มลงตะกร้า
        </button>
      </div>
      <div className="small text-soft mt-2">
        {max === 0 ? `คุณมีสินค้านี้ในตะกร้าครบจำนวนที่มีแล้ว (${inCart} ชิ้น)` : `เลือกได้อีกสูงสุด ${max} ชิ้น${inCart ? ` · ในตะกร้า ${inCart} ชิ้น` : ''}`}
      </div>
      {msg && <div className={`small mt-2 ${msg.ok ? 'text-success' : 'text-danger'}`} role="status" data-testid="cart-msg">{msg.text}{msg.ok && <> · <Link to="/cart">ดูตะกร้า</Link></>}</div>}
    </div>
  );
}
