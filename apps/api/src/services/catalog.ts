import { Types } from 'mongoose';
import { z } from 'zod';
import { Category } from '../models/Category.js';
import { Product } from '../models/Product.js';
import { MAX_QUERY_LEN, searchProductIds } from './search.js';

export const ProductQuerySchema = z
  .object({
    q: z.string().trim().max(MAX_QUERY_LEN).optional(),
    category: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(60).optional(),
    // Default: relevance when searching, otherwise name.
    sort: z.enum(['relevance', 'name', 'price_asc', 'price_desc', 'newest']).optional(),
    page: z.coerce.number().int().min(1).max(1000).default(1),
    limit: z.coerce.number().int().min(1).max(48).default(12),
  })
  .strict();

export type ProductQuery = z.infer<typeof ProductQuerySchema>;

const SORTS = {
  name: { name: 1 },
  price_asc: { priceSatang: 1, name: 1 },
  price_desc: { priceSatang: -1, name: 1 },
  newest: { createdAt: -1 },
} as const;


export interface CategoryDto { id: string; name: string; slug: string; description: string; productCount: number }

export interface ProductDto {
  id: string; sku: string; name: string; brand: string; description: string;
  priceSatang: number; stock: number; inStock: boolean; imageUrl: string; specs: string[]; dataSource: string;
  category: { id: string; name: string; slug: string } | null;
}

export async function listCategories(): Promise<CategoryDto[]> {
  // Live counts via aggregation ($lookup + $filter) so admin CRUD can never leave a stale counter.
  const cats = await Category.aggregate<{ _id: unknown; name: string; slug: string; description?: string; productCount: number }>([
    { $match: { isActive: true } },
    { $lookup: { from: 'products', let: { cid: '$_id' }, pipeline: [{ $match: { $expr: { $and: [{ $eq: ['$categoryId', '$$cid'] }, '$isActive'] } } }, { $project: { _id: 1 } }], as: 'p' } },
    { $project: { name: 1, slug: 1, description: 1, sortOrder: 1, productCount: { $size: '$p' } } },
    { $sort: { sortOrder: 1, name: 1 } },
  ]);
  return cats.map((c) => ({
    id: String(c._id), name: c.name, slug: c.slug, description: c.description ?? '', productCount: c.productCount,
  }));
}

export async function listProducts(query: ProductQuery) {
  const filter: Record<string, unknown> = { isActive: true };
  if (query.category) {
    const cat = await Category.findOne({ slug: query.category, isActive: true }).lean();
    if (!cat) return { items: [] as ProductDto[], page: query.page, limit: query.limit, total: 0, totalPages: 0 };
    filter.categoryId = cat._id;
  }
  type Populated = { categoryId: { _id: Types.ObjectId; name: string; slug: string } | null };
  let total: number;
  let docs: Awaited<ReturnType<typeof pageQuery>>;
  function pageQuery(f: Record<string, unknown>) {
    return Product.find(f).populate<Populated>('categoryId', 'name slug').lean();
  }
  if (query.q) {
    // Smart search (services/search.ts): ranked ids, then fetch only this page's documents.
    const ids = await searchProductIds(query.q, { categoryId: filter.categoryId as Types.ObjectId | undefined, sort: query.sort ?? 'relevance' });
    total = ids.length;
    const pageIds = ids.slice((query.page - 1) * query.limit, query.page * query.limit);
    const found = await pageQuery({ _id: { $in: pageIds.map((id) => new Types.ObjectId(id)) }, isActive: true });
    const byId = new Map(found.map((d) => [String(d._id), d]));
    docs = pageIds.flatMap((id) => byId.get(id) ?? []);
  } else {
    const sort = SORTS[query.sort && query.sort !== 'relevance' ? query.sort : 'name'];
    [total, docs] = await Promise.all([
      Product.countDocuments(filter),
      pageQuery(filter).sort(sort).skip((query.page - 1) * query.limit).limit(query.limit),
    ]);
  }
  const items: ProductDto[] = docs.map((p) => ({
    id: String(p._id), sku: p.sku, name: p.name, brand: p.brand, description: p.description,
    priceSatang: p.priceSatang, stock: p.stock, inStock: p.stock > 0, imageUrl: p.imageFileId ? `/api/images/${String(p.imageFileId)}` : '', specs: p.specs ?? [], dataSource: p.dataSource ?? 'owner-pdf',
    category: p.categoryId ? { id: String(p.categoryId._id), name: p.categoryId.name, slug: p.categoryId.slug } : null,
  }));
  return { items, page: query.page, limit: query.limit, total, totalPages: Math.ceil(total / query.limit) };
}

export async function getProduct(idOrSku: string): Promise<ProductDto | null> {
  const filter = Types.ObjectId.isValid(idOrSku) && /^[a-f0-9]{24}$/.test(idOrSku)
    ? { _id: new Types.ObjectId(idOrSku), isActive: true }
    : { sku: idOrSku.toUpperCase(), isActive: true };
  const p = await Product.findOne(filter)
    .populate<{ categoryId: { _id: Types.ObjectId; name: string; slug: string } | null }>('categoryId', 'name slug')
    .lean();
  if (!p) return null;
  return {
    id: String(p._id), sku: p.sku, name: p.name, brand: p.brand, description: p.description,
    priceSatang: p.priceSatang, stock: p.stock, inStock: p.stock > 0, imageUrl: p.imageFileId ? `/api/images/${String(p.imageFileId)}` : '', specs: p.specs ?? [], dataSource: p.dataSource ?? 'owner-pdf',
    category: p.categoryId ? { id: String(p.categoryId._id), name: p.categoryId.name, slug: p.categoryId.slug } : null,
  };
}
