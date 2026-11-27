import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, formatTHB, type Product } from '../api/client';
import ProductImage from '../components/ProductImage';
import { ErrorBox, Loading } from '../components/Status';

export default function ProductPage() {
  const { id = '' } = useParams();
  const [product, setProduct] = useState<Product | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    setProduct(null); setError('');
    api.product(id).then(setProduct).catch(() => setError('Product not found.'));
  }, [id]);

  if (error) return <div className="container py-5"><ErrorBox message={error} /><Link to="/products">Back to products</Link></div>;
  if (!product) return <Loading />;
  const slug = product.category?.slug;
  return (
    <div className="container py-4">
      <nav aria-label="breadcrumb"><ol className="breadcrumb">
        <li className="breadcrumb-item"><Link to="/products">Products</Link></li>
        {product.category && <li className="breadcrumb-item"><Link to={`/products?category=${slug}`}>{product.category.name}</Link></li>}
        <li className="breadcrumb-item active" aria-current="page">{product.name}</li>
      </ol></nav>
      <div className="row g-4">
        <div className="col-md-5">
          <ProductImage product={product} className="detail-image" />
        </div>
        <div className="col-md-7">
          <div className="text-soft">{product.brand} · SKU {product.sku}</div>
          {product.dataSource === 'fictional' && <span className="badge badge-demo mb-2">สินค้าสมมติ (fictional)</span>}
          <h1 className="h2">{product.name}</h1>
          <div className="fs-3 price my-3">{formatTHB(product.priceSatang)}</div>
          <p>{product.description}</p>
          {product.specs.length > 0 && <ul>{product.specs.map((s) => <li key={s}>{s}</li>)}</ul>}
          <p>{product.inStock ? <span className="badge text-bg-success">คงเหลือ {product.stock} ชิ้น</span> : <span className="badge text-bg-secondary">สินค้าหมด</span>}</p>
          <p className="small text-soft">ราคาและสต็อกเป็นข้อมูลสมมติสำหรับทดสอบ</p>
          <button className="btn btn-primary btn-lg" disabled title="ตะกร้าและการสั่งซื้อจะพัฒนาในรอบถัดไป">เพิ่มลงตะกร้า (เร็ว ๆ นี้)</button>
        </div>
      </div>
    </div>
  );
}
