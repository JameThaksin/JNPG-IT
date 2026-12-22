import mongoose, { Types } from 'mongoose';
import { z } from 'zod';
import { Cart } from '../models/Cart.js';
import { Category } from '../models/Category.js';
import { invalidateSearchIndex } from './search.js';
import { Order, ORDER_STATUSES } from '../models/Order.js';
import { Product } from '../models/Product.js';
import { Promotion } from '../models/Promotion.js';
import { deleteImageIfUnreferenced, findImage } from './images.js';
import { ShopError } from './shop.js';

export const LOW_STOCK_THRESHOLD = 5;
const oid = (s: string) => { if (!/^[a-f0-9]{24}$/.test(s)) throw new ShopError(404, 'NOT_FOUND', 'Not found'); return new Types.ObjectId(s); };
const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const imgUrl = (id: unknown) => (id ? `/api/images/${String(id)}` : '');

async function assertImage(id: string | null | undefined) {
  if (!id) return null;
  const _id = oid(id);
  if (!(await findImage(_id))) throw new ShopError(400, 'VALIDATION_ERROR', 'Image not found in GridFS');
  return _id;
}

/* ---------------- Dashboard: aggregation pipelines ---------------- */
export async function dashboard() {
  const [productFacets] = await Product.aggregate([
    { $facet: {
      totals: [{ $group: {
        _id: null,
        active: { $sum: { $cond: ['$isActive', 1, 0] } },
        archived: { $sum: { $cond: ['$isActive', 0, 1] } },
        lowStock: { $sum: { $cond: [{ $and: ['$isActive', { $gt: ['$stock', 0] }, { $lte: ['$stock', LOW_STOCK_THRESHOLD] }] }, 1, 0] } },
        outOfStock: { $sum: { $cond: [{ $and: ['$isActive', { $eq: ['$stock', 0] }] }, 1, 0] } },
        unitsInStock: { $sum: { $cond: ['$isActive', '$stock', 0] } },
        stockValueSatang: { $sum: { $cond: ['$isActive', { $multiply: ['$stock', '$priceSatang'] }, 0] } },
      } }],
      byCategory: [
        { $match: { isActive: true } },
        { $group: { _id: '$categoryId', products: { $sum: 1 }, units: { $sum: '$stock' }, valueSatang: { $sum: { $multiply: ['$stock', '$priceSatang'] } } } },
        { $lookup: { from: 'categories', localField: '_id', foreignField: '_id', as: 'cat' } },
        { $unwind: '$cat' },
        { $project: { _id: 0, category: '$cat.name', slug: '$cat.slug', products: 1, units: 1, valueSatang: 1 } },
        { $sort: { valueSatang: -1 } },
      ],
      lowStockList: [
        { $match: { isActive: true, stock: { $lte: LOW_STOCK_THRESHOLD } } },
        { $sort: { stock: 1, name: 1 } }, { $limit: 8 },
        { $project: { _id: 0, id: { $toString: '$_id' }, sku: 1, name: 1, stock: 1 } },
      ],
    } },
  ]);
  const [orderFacets] = await Order.aggregate([
    { $facet: {
      totals: [{ $group: {
        _id: null, orders: { $sum: 1 },
        revenueSatang: { $sum: { $cond: [{ $ne: ['$status', 'cancelled'] }, '$totalSatang', 0] } },
        units: { $sum: { $cond: [{ $ne: ['$status', 'cancelled'] }, '$itemCount', 0] } },
      } }],
      byStatus: [{ $group: { _id: '$status', count: { $sum: 1 } } }, { $project: { _id: 0, status: '$_id', count: 1 } }],
      topProducts: [
        { $match: { status: { $ne: 'cancelled' } } }, { $unwind: '$items' },
        { $group: { _id: '$items.sku', name: { $first: '$items.name' }, qty: { $sum: '$items.qty' }, revenueSatang: { $sum: '$items.lineTotalSatang' } } },
        { $sort: { qty: -1 } }, { $limit: 5 }, { $project: { _id: 0, sku: '$_id', name: 1, qty: 1, revenueSatang: 1 } },
      ],
      recent: [{ $sort: { createdAt: -1 } }, { $limit: 5 }, { $project: { _id: 0, orderNo: 1, status: 1, totalSatang: 1, createdAt: 1, customer: '$customer.name' } }],
    } },
  ]);
  const now = new Date();
  const [categories, activePromotions] = await Promise.all([
    Category.countDocuments({ isActive: true }),
    Promotion.countDocuments({ isEnabled: true, imageFileId: { $ne: null }, $and: [{ $or: [{ startsAt: null }, { startsAt: { $lte: now } }] }, { $or: [{ endsAt: null }, { endsAt: { $gt: now } }] }] }),
  ]);
  const p = productFacets.totals[0] ?? { active: 0, archived: 0, lowStock: 0, outOfStock: 0, unitsInStock: 0, stockValueSatang: 0 };
  const o = orderFacets.totals[0] ?? { orders: 0, revenueSatang: 0, units: 0 };
  return {
    products: { active: p.active, archived: p.archived, lowStock: p.lowStock, outOfStock: p.outOfStock, unitsInStock: p.unitsInStock, stockValueSatang: p.stockValueSatang, lowStockThreshold: LOW_STOCK_THRESHOLD },
    categories, activePromotions,
    orders: { count: o.orders, revenueSatang: o.revenueSatang, units: o.units, byStatus: orderFacets.byStatus, topProducts: orderFacets.topProducts, recent: orderFacets.recent },
    byCategory: productFacets.byCategory, lowStockList: productFacets.lowStockList,
  };
}

/* ---------------- Products ---------------- */
export const AdminProductQuery = z.object({
  q: z.string().trim().max(100).optional(),
  category: z.string().regex(/^[a-f0-9]{24}$/).optional(),
  status: z.enum(['active', 'archived', 'all']).default('active'),
  stock: z.enum(['low', 'out']).optional(),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
}).strict();

const productAdminDto = (p: Record<string, any>) => ({
  id: String(p._id), sku: p.sku, name: p.name, brand: p.brand, description: p.description, specs: p.specs ?? [], searchKeywords: p.searchKeywords ?? [],
  priceSatang: p.priceSatang, stock: p.stock, isActive: p.isActive, dataSource: p.dataSource,
  imageFileId: p.imageFileId ? String(p.imageFileId) : null, imageUrl: imgUrl(p.imageFileId),
  category: p.categoryId && typeof p.categoryId === 'object' && 'name' in p.categoryId ? { id: String(p.categoryId._id), name: p.categoryId.name, slug: p.categoryId.slug } : null,
  categoryId: p.categoryId ? String(p.categoryId._id ?? p.categoryId) : null, updatedAt: p.updatedAt,
});

export async function adminListProducts(q: z.infer<typeof AdminProductQuery>) {
  const filter: Record<string, unknown> = {};
  if (q.status !== 'all') filter.isActive = q.status === 'active';
  if (q.category) filter.categoryId = new Types.ObjectId(q.category);
  if (q.stock === 'low') filter.stock = { $gt: 0, $lte: LOW_STOCK_THRESHOLD };
  if (q.stock === 'out') filter.stock = 0;
  if (q.q) { const rx = new RegExp(escapeRegex(q.q), 'i'); filter.$or = [{ name: rx }, { sku: rx }, { brand: rx }]; }
  const [total, docs] = await Promise.all([
    Product.countDocuments(filter),
    Product.find(filter).sort({ updatedAt: -1, _id: 1 }).skip((q.page - 1) * q.limit).limit(q.limit).populate('categoryId', 'name slug').lean(),
  ]);
  return { data: docs.map(productAdminDto), meta: { page: q.page, limit: q.limit, total, totalPages: Math.ceil(total / q.limit) } };
}

export async function adminGetProduct(id: string) {
  const p = await Product.findById(oid(id)).populate('categoryId', 'name slug').lean();
  if (!p) throw new ShopError(404, 'NOT_FOUND', 'Product not found');
  return productAdminDto(p);
}

const ProductBody = z.object({
  sku: z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{3,40}$/, 'SKU: A–Z, 0–9, - (3–40)'),
  name: z.string().trim().min(1).max(120),
  brand: z.string().trim().min(1).max(60),
  description: z.string().trim().min(1).max(2000),
  specs: z.array(z.string().trim().min(1).max(200)).max(30).default([]),
  searchKeywords: z.array(z.string().trim().min(1).max(60)).max(30).default([]),
  priceSatang: z.number().int().min(1).max(10_000_000),
  stock: z.number().int().min(0).max(1_000_000),
  categoryId: z.string().regex(/^[a-f0-9]{24}$/),
  imageFileId: z.string().regex(/^[a-f0-9]{24}$/).nullable().optional(),
}).strict();
export const ProductCreate = ProductBody;
export const ProductUpdate = ProductBody.partial().strict();
/** PUT = full replacement of every editable field. Server-owned fields (_id, inventoryRevision, isActive, deletedAt, dataSource, timestamps) are not accepted (.strict()). */
export const ProductReplace = ProductBody.extend({ imageFileId: z.string().regex(/^[a-f0-9]{24}$/).nullable() }).strict();

async function assertCategory(id: string) {
  if (!(await Category.exists({ _id: oid(id) }))) throw new ShopError(400, 'VALIDATION_ERROR', 'Category not found');
}
const dupSku = (e: unknown) => { if ((e as { code?: number }).code === 11000) throw new ShopError(409, 'DUPLICATE_SKU', 'SKU นี้มีอยู่แล้ว'); throw e; };

export async function adminCreateProduct(body: z.infer<typeof ProductCreate>) {
  await assertCategory(body.categoryId);
  const imageFileId = await assertImage(body.imageFileId);
  const doc = await Product.create({ ...body, categoryId: new Types.ObjectId(body.categoryId), imageFileId, dataSource: 'owner-pdf', isActive: true }).catch(dupSku);
  invalidateSearchIndex();
  return adminGetProduct(String(doc._id));
}

export async function adminUpdateProduct(id: string, body: z.infer<typeof ProductUpdate>) {
  const set: Record<string, unknown> = { ...body };
  if (body.categoryId) { await assertCategory(body.categoryId); set.categoryId = new Types.ObjectId(body.categoryId); }
  if (body.imageFileId !== undefined) set.imageFileId = await assertImage(body.imageFileId);
  const update: Record<string, unknown> = { $set: set };
  if (body.stock !== undefined) update.$inc = { inventoryRevision: 1 };
  const r = await Product.updateOne({ _id: oid(id) }, update, { runValidators: true }).catch(dupSku);
  if (r.matchedCount === 0) throw new ShopError(404, 'NOT_FOUND', 'Product not found');
  invalidateSearchIndex();
  return adminGetProduct(id);
}

/** PUT: replaces all editable fields at once (missing fields are a 400, not "keep the old value"). Reuses the PATCH path. */
export async function adminReplaceProduct(id: string, body: z.infer<typeof ProductReplace>) {
  return adminUpdateProduct(id, body);
}

/**
 * DELETE = HARD delete: the product document is removed from MongoDB (deleteOne via findOneAndDelete).
 * In ONE transaction the product is deleted and its lines are pulled from every cart, so a concurrent checkout
 * (which writes the same product and cart inside its own transaction) either commits first and keeps its order,
 * or retries after the delete and no longer sees the line. Orders are never touched: they keep their sku/name/price
 * snapshots. The search index is invalidated after commit. The GridFS image is removed only when it was uploaded
 * in Admin and nothing else (another product, a promotion, a cut-out variant) references it.
 */
export async function adminDeleteProduct(id: string) {
  const _id = oid(id);
  const session = await mongoose.startSession();
  let removed: { sku: string; imageFileId: Types.ObjectId | null } | null = null;
  let cartsUpdated = 0;
  try {
    await session.withTransaction(async () => {
      const p = await Product.findOneAndDelete({ _id }, { session }).select({ sku: 1, imageFileId: 1 }).lean();
      if (!p) throw new ShopError(404, 'NOT_FOUND', 'Product not found');
      const c = await Cart.updateMany({ 'items.productId': _id }, { $pull: { items: { productId: _id } } }, { session });
      removed = { sku: p.sku, imageFileId: (p.imageFileId as Types.ObjectId | null) ?? null };
      cartsUpdated = c.modifiedCount;
    });
  } finally {
    await session.endSession();
  }
  invalidateSearchIndex();
  const r = removed as { sku: string; imageFileId: Types.ObjectId | null } | null;
  const imageDeleted = r?.imageFileId ? await deleteImageIfUnreferenced(r.imageFileId) : false;
  return { id, sku: r?.sku ?? '', deleted: true, cartsUpdated, imageDeleted };
}

/** Restore a product archived by the old soft-delete (pre-hard-delete data only; DELETE no longer archives). */
export async function adminRestoreProduct(id: string) {
  const r = await Product.updateOne({ _id: oid(id) }, { $set: { isActive: true, deletedAt: null } });
  if (r.matchedCount === 0) throw new ShopError(404, 'NOT_FOUND', 'Product not found');
  invalidateSearchIndex();
  return adminGetProduct(id);
}

/* ---------------- Categories ---------------- */
const CategoryBody = z.object({
  name: z.string().trim().min(1).max(60),
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(60),
  description: z.string().trim().max(300).default(''),
  sortOrder: z.number().int().min(0).max(1000).default(0),
  isActive: z.boolean().default(true),
  searchAliases: z.array(z.string().trim().min(1).max(60)).max(30).default([]),
}).strict();
export const CategoryCreate = CategoryBody;
export const CategoryUpdate = CategoryBody.partial().strict();
const dupSlug = (e: unknown) => { if ((e as { code?: number }).code === 11000) throw new ShopError(409, 'DUPLICATE_SLUG', 'Slug นี้มีอยู่แล้ว'); throw e; };

export async function adminListCategories() {
  return Category.aggregate([
    { $lookup: { from: 'products', localField: '_id', foreignField: 'categoryId', as: 'p' } },
    { $project: { _id: 0, id: { $toString: '$_id' }, name: 1, slug: 1, description: 1, sortOrder: 1, isActive: 1, searchAliases: { $ifNull: ['$searchAliases', []] },
      activeProducts: { $size: { $filter: { input: '$p', cond: '$$this.isActive' } } }, totalProducts: { $size: '$p' } } },
    { $sort: { sortOrder: 1, name: 1 } },
  ]);
}
export async function adminCreateCategory(body: z.infer<typeof CategoryCreate>) {
  const c = await Category.create(body).catch(dupSlug);
  invalidateSearchIndex();
  return { id: String(c._id) };
}
export async function adminUpdateCategory(id: string, body: z.infer<typeof CategoryUpdate>) {
  const r = await Category.updateOne({ _id: oid(id) }, { $set: body }, { runValidators: true }).catch(dupSlug);
  if (r.matchedCount === 0) throw new ShopError(404, 'NOT_FOUND', 'Category not found');
  invalidateSearchIndex();
  return { id };
}
/** Refuses while any product (active or archived) still references the category. */
export async function adminDeleteCategory(id: string) {
  const _id = oid(id);
  const refs = await Product.countDocuments({ categoryId: _id });
  if (refs > 0) throw new ShopError(409, 'CATEGORY_IN_USE', `หมวดหมู่นี้ยังมีสินค้า ${refs} รายการ ย้ายสินค้าหรือปิดการใช้งานหมวดหมู่แทน`, { products: refs });
  const r = await Category.deleteOne({ _id });
  if (r.deletedCount === 0) throw new ShopError(404, 'NOT_FOUND', 'Category not found');
  invalidateSearchIndex();
}

/* ---------------- Promotions ---------------- */
const PromotionBody = z.object({
  title: z.string().trim().min(1).max(120),
  alt: z.string().trim().min(1).max(200),
  imageFileId: z.string().regex(/^[a-f0-9]{24}$/).nullable(),
  linkUrl: z.string().trim().max(300).regex(/^(\/[^\s]*)?$/, 'Internal path only, e.g. /products?category=mice').default(''),
  isEnabled: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(1000).default(10),
  startsAt: z.coerce.date().nullable().default(null),
  endsAt: z.coerce.date().nullable().default(null),
}).strict();
export const PromotionCreate = PromotionBody;
export const PromotionUpdate = PromotionBody.partial().strict();

const promoDto = (d: Record<string, any>) => ({
  id: String(d._id), key: d.key, title: d.title, alt: d.alt, imageFileId: d.imageFileId ? String(d.imageFileId) : null, imageUrl: imgUrl(d.imageFileId),
  linkUrl: d.linkUrl ?? '', isEnabled: d.isEnabled, sortOrder: d.sortOrder, startsAt: d.startsAt, endsAt: d.endsAt, updatedAt: d.updatedAt,
});
export async function adminListPromotions() {
  return (await Promotion.find().sort({ sortOrder: 1, _id: 1 }).lean()).map(promoDto);
}
export async function adminCreatePromotion(body: z.infer<typeof PromotionCreate>) {
  const imageFileId = await assertImage(body.imageFileId);
  if (body.startsAt && body.endsAt && body.endsAt <= body.startsAt) throw new ShopError(400, 'VALIDATION_ERROR', 'endsAt must be after startsAt');
  const key = `promo-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  return promoDto((await Promotion.create({ ...body, key, imageFileId })).toObject());
}
export async function adminUpdatePromotion(id: string, body: z.infer<typeof PromotionUpdate>) {
  const set: Record<string, unknown> = { ...body };
  if (body.imageFileId !== undefined) set.imageFileId = await assertImage(body.imageFileId);
  const d = await Promotion.findOneAndUpdate({ _id: oid(id) }, { $set: set }, { new: true, runValidators: true }).lean();
  if (!d) throw new ShopError(404, 'NOT_FOUND', 'Promotion not found');
  if (d.startsAt && d.endsAt && d.endsAt <= d.startsAt) throw new ShopError(400, 'VALIDATION_ERROR', 'endsAt must be after startsAt');
  return promoDto(d);
}
/** Deletes the promotion record only; its GridFS image is kept (originals are never deleted). */
export async function adminDeletePromotion(id: string) {
  const r = await Promotion.deleteOne({ _id: oid(id) });
  if (r.deletedCount === 0) throw new ShopError(404, 'NOT_FOUND', 'Promotion not found');
}

/* ---------------- Orders ---------------- */
export const AdminOrderQuery = z.object({
  status: z.enum(ORDER_STATUSES).optional(),
  q: z.string().trim().max(60).optional(),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
}).strict();
export async function adminListOrders(q: z.infer<typeof AdminOrderQuery>) {
  const filter: Record<string, unknown> = {};
  if (q.status) filter.status = q.status;
  if (q.q) { const rx = new RegExp(escapeRegex(q.q), 'i'); filter.$or = [{ orderNo: rx }, { 'customer.name': rx }, { 'customer.email': rx }]; }
  const [total, docs] = await Promise.all([
    Order.countDocuments(filter),
    Order.find(filter, { orderNo: 1, status: 1, totalSatang: 1, itemCount: 1, createdAt: 1, 'customer.name': 1 }).sort({ createdAt: -1 }).skip((q.page - 1) * q.limit).limit(q.limit).lean(),
  ]);
  return { data: docs.map((d) => ({ orderNo: d.orderNo, status: d.status, totalSatang: d.totalSatang, itemCount: d.itemCount, createdAt: d.createdAt, customer: d.customer?.name })), meta: { page: q.page, limit: q.limit, total, totalPages: Math.ceil(total / q.limit) } };
}
