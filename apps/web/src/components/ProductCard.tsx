import { Link } from 'react-router-dom';
import { formatTHB, type Product } from '../api/client';
import ProductImage from './ProductImage';

export default function ProductCard({ product }: { product: Product }) {
  return (
    <div className="card h-100 product-card" data-testid="product-card">
      <ProductImage product={product} className="product-thumb" />
      <div className="card-body d-flex flex-column">
        <div className="small text-soft mb-1">{product.brand} · {product.category?.name}</div>
        <h2 className="h6 card-title">
          <Link className="stretched-link text-decoration-none text-light" to={`/products/${product.sku}`}>{product.name}</Link>
        </h2>
        {product.dataSource === 'fictional' && <span className="badge badge-demo align-self-start mb-2">สินค้าสมมติ</span>}
        <div className="mt-auto d-flex justify-content-between align-items-center">
          <span className="price">{formatTHB(product.priceSatang)}</span>
          {product.inStock
            ? <span className="badge text-bg-success">คงเหลือ {product.stock}</span>
            : <span className="badge text-bg-secondary">สินค้าหมด</span>}
        </div>
      </div>
    </div>
  );
}
