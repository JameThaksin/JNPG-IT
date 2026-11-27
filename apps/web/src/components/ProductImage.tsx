import { useState } from 'react';
import { type Product } from '../api/client';
import { CategoryIcon } from './Icons';

/** Product image from GridFS (/api/images/:id), or a clearly labelled placeholder. */
export default function ProductImage({ product, className }: { product: Product; className: string }) {
  const [broken, setBroken] = useState(false);
  if (!product.imageUrl || broken) {
    return (
      <div className={`${className} placeholder-thumb`} role="img" aria-label="ยังไม่มีรูปสินค้า (placeholder)">
        <CategoryIcon slug={product.category?.slug} size={44} />
        <small>ภาพตัวอย่าง (placeholder)</small>
      </div>
    );
  }
  return <div className={className}><img src={product.imageUrl} alt={product.name} loading="lazy" onError={() => setBroken(true)} /></div>;
}
