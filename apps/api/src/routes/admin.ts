import express, { Router } from 'express';
import { z } from 'zod';
import { Order, ORDER_STATUSES } from '../models/Order.js';
import { requireRole } from '../services/auth.js';
import * as A from '../services/admin.js';
import { storeImageBuffer } from '../services/images.js';
import { orderDto, ShopError, updateOrderStatus } from '../services/shop.js';
import { parse, wrap } from './util.js';

export const admin = Router();
admin.use(requireRole('admin'));
admin.use((_req, res, next) => { res.setHeader('Cache-Control', 'no-store'); next(); });

const Id = z.string().regex(/^[a-f0-9]{24}$/);

admin.get('/dashboard', wrap(async (_req, res) => res.json({ data: await A.dashboard() })));

// Images: raw body upload, type checked from magic bytes, max 5 MB, stored in GridFS.
admin.post('/images', express.raw({ type: ['image/jpeg', 'image/png', 'image/webp'], limit: '5mb' }), wrap(async (req, res) => {
  if (!Buffer.isBuffer(req.body)) throw new ShopError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Send image/jpeg, image/png or image/webp');
  const name = String(req.get('x-filename') ?? 'upload');
  const r = await storeImageBuffer(req.body, name, req.get('content-type'), { uploadedBy: res.locals.admin.username });
  return res.status(201).json({ data: { id: String(r.id), url: `/api/images/${String(r.id)}`, contentType: r.contentType, bytes: r.bytes } });
}));

admin.get('/products', wrap(async (req, res) => res.json(await A.adminListProducts(parse(A.AdminProductQuery, req.query)))));
admin.get('/products/:id', wrap(async (req, res) => res.json({ data: await A.adminGetProduct(parse(Id, req.params.id)) })));
admin.post('/products', wrap(async (req, res) => res.status(201).json({ data: await A.adminCreateProduct(parse(A.ProductCreate, req.body)) })));
// PUT = full update (every editable field required); PATCH = partial update (kept for backward compatibility).
admin.put('/products/:id', wrap(async (req, res) => res.json({ data: await A.adminReplaceProduct(parse(Id, req.params.id), parse(A.ProductReplace, req.body)) })));
admin.patch('/products/:id', wrap(async (req, res) => res.json({ data: await A.adminUpdateProduct(parse(Id, req.params.id), parse(A.ProductUpdate, req.body)) })));
// DELETE = hard delete (document removed from MongoDB; order snapshots are kept).
admin.delete('/products/:id', wrap(async (req, res) => res.json({ data: await A.adminDeleteProduct(parse(Id, req.params.id)) })));
// Restores products archived by the former soft delete.
admin.post('/products/:id/restore', wrap(async (req, res) => res.json({ data: await A.adminRestoreProduct(parse(Id, req.params.id)) })));

admin.get('/categories', wrap(async (_req, res) => res.json({ data: await A.adminListCategories() })));
admin.post('/categories', wrap(async (req, res) => res.status(201).json({ data: await A.adminCreateCategory(parse(A.CategoryCreate, req.body)) })));
admin.patch('/categories/:id', wrap(async (req, res) => res.json({ data: await A.adminUpdateCategory(parse(Id, req.params.id), parse(A.CategoryUpdate, req.body)) })));
admin.delete('/categories/:id', wrap(async (req, res) => { await A.adminDeleteCategory(parse(Id, req.params.id)); res.status(204).end(); }));

admin.get('/promotions', wrap(async (_req, res) => res.json({ data: await A.adminListPromotions() })));
admin.post('/promotions', wrap(async (req, res) => res.status(201).json({ data: await A.adminCreatePromotion(parse(A.PromotionCreate, req.body)) })));
admin.patch('/promotions/:id', wrap(async (req, res) => res.json({ data: await A.adminUpdatePromotion(parse(Id, req.params.id), parse(A.PromotionUpdate, req.body)) })));
admin.delete('/promotions/:id', wrap(async (req, res) => { await A.adminDeletePromotion(parse(Id, req.params.id)); res.status(204).end(); }));

admin.get('/orders', wrap(async (req, res) => res.json(await A.adminListOrders(parse(A.AdminOrderQuery, req.query)))));
admin.get('/orders/:orderNo', wrap(async (req, res) => {
  const o = await Order.findOne({ orderNo: String(req.params.orderNo) }).lean();
  if (!o) throw new ShopError(404, 'NOT_FOUND', 'Order not found');
  return res.json({ data: orderDto(o) });
}));
admin.patch('/orders/:orderNo', wrap(async (req, res) => {
  const b = parse(z.object({ status: z.enum(ORDER_STATUSES) }).strict(), req.body);
  return res.json({ data: await updateOrderStatus(String(req.params.orderNo), b.status) });
}));
