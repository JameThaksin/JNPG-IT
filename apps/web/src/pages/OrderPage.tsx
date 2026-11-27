import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { formatTHB, ORDER_STATUS_TH, shopApi, type Order } from '../api/client';
import { ErrorBox, Loading } from '../components/Status';

export default function OrderPage() {
  const { orderNo = '' } = useParams();
  const { state } = useLocation() as { state?: { justPlaced?: boolean } };
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState('');
  useEffect(() => { shopApi.order(orderNo).then(setOrder).catch(() => setError('ไม่พบคำสั่งซื้อนี้')); }, [orderNo]);
  if (error) return <div className="container-xxl py-5"><ErrorBox message={error} /></div>;
  if (!order) return <Loading />;
  return (
    <div className="container-xxl py-4" style={{ maxWidth: 900 }} data-testid="order-page">
      {state?.justPlaced && <div className="alert alert-success">บันทึกคำสั่งซื้อจำลองเรียบร้อยแล้ว</div>}
      <h1 className="section-title mb-3">คำสั่งซื้อ <span data-testid="order-no">{order.orderNo}</span></h1>
      <p className="text-soft">วันที่ {new Date(order.createdAt).toLocaleString('th-TH')} · สถานะ <span className="badge text-bg-info" data-testid="order-status">{ORDER_STATUS_TH[order.status]}</span> · คำสั่งซื้อจำลอง ไม่มีการชำระเงินจริง</p>
      <div className="card p-3 p-md-4">
        <table className="table table-dark table-sm align-middle mb-0">
          <thead><tr><th>สินค้า</th><th className="text-end">ราคา/ชิ้น</th><th className="text-end">จำนวน</th><th className="text-end">รวม</th></tr></thead>
          <tbody>{order.items.map((i) => <tr key={i.sku}><td>{i.name}<div className="small text-soft">{i.sku}</div></td><td className="text-end">{formatTHB(i.priceSatang)}</td><td className="text-end">{i.qty}</td><td className="text-end">{formatTHB(i.lineTotalSatang)}</td></tr>)}</tbody>
          <tfoot><tr><th colSpan={3} className="text-end">ยอดรวม</th><th className="text-end price" data-testid="order-total">{formatTHB(order.totalSatang)}</th></tr></tfoot>
        </table>
      </div>
      <div className="row g-3 mt-1">
        <div className="col-md-6"><div className="card p-3 h-100"><h2 className="h6">ผู้สั่งซื้อ</h2>{order.customer.name}<br />{order.customer.email}<br />{order.customer.phone}</div></div>
        <div className="col-md-6"><div className="card p-3 h-100"><h2 className="h6">ที่อยู่จัดส่ง</h2>{order.shipping.address}<br />{order.shipping.district} {order.shipping.province} {order.shipping.postalCode}</div></div>
      </div>
      <Link to="/products" className="btn btn-outline-info mt-4">เลือกซื้อสินค้าต่อ</Link>
    </div>
  );
}
