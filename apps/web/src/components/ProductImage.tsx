import { useState } from 'react';
import { categoryIcon, type Product } from '../api/client';

/** Product image from GridFS (/api/images/:id), or a clearly labelled placeholder. */
export default function ProductImage({ product, className }: { product: Product; className: string }) {
  const [broken, setBroken] = useState(false);
  if (!product.imageUrl || broken) {
    return (
      <div className={`${className} placeholder-thumb`} role="img" aria-label="ยังไม่มีรูปสินค้า (placeholder)">
        <span aria-hidden="true">{categoryIcon(product.category?.slug)}</span>
        <small>ภาพตัวอย่าง (placeholder)</small>
      </div>
    );
  }
  return <div className={className}><img src={product.imageUrl} alt={product.name} loading="lazy" onError={() => setBroken(true)} /></div>;
}
