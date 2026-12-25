import crypto from 'node:crypto';
import mongoose, { Types } from 'mongoose';
import { z } from 'zod';
import { Cart } from '../models/Cart.js';
import { Order, type OrderStatus } from '../models/Order.js';
import { Product } from '../models/Product.js';

export const CART_COOKIE = 'jnpg_cart';
export const CART_TTL_MS = 30 * 24 * 60 * 60 * 1000;
export const MAX_LINE_QTY = 99;

export class ShopError extends Error {
  constructor(public status: number, public code: string, message: string, public details?: unknown) { super(message); }
}

export const newCartId = () => crypto.randomBytes(24).toString('hex');
export const isCartId = (s: unknown): s is string => typeof s === 'string' && /^[a-f0-9]{48}$/.test(s);

export interface CartLine { productId: string; sku: string; name: string; imageUrl: string; priceSatang: number; qty: number; stock: number; lineTotalSatang: number; available: boolean }
export interface CartView { items: CartLine[]; itemCount: number; subtotalSatang: number; hasProblems: boolean }

/** Cart with LIVE prices and stock from the products collection. */
export async function viewCart(cartId: string | undefined): Promise<CartView> {
  const cart = cartId ? await Cart.findOne({ cartId }).lean() : null;
  if (!cart || cart.items.length === 0) return { items: [], itemCount: 0, subtotalSatang: 0, hasProblems: false };
  const products = await Product.find({ _id: { $in: cart.items.map((i) => i.productId) } }).lean();
  const byId = new Map(products.map((p) => [String(p._id), p]));
  // Lines whose product was hard-deleted (e.g. added in the instant before the delete committed) are pruned.
  const gone = cart.items.filter((i) => !byId.has(String(i.productId))).map((i) => i.productId);
  if (gone.length) await Cart.updateOne({ cartId }, { $pull: { items: { productId: { $in: gone } } } });
  const items: CartLine[] = [];
  for (const i of cart.items) {
    const p = byId.get(String(i.productId));
    if (!p) continue;
    const available = p.isActive && p.stock >= i.qty;
    items.push({
      productId: String(p._id), sku: p.sku, name: p.name, imageUrl: p.imageFileId ? `/api/images/${String(p.imageFileId)}` : '',
      priceSatang: p.priceSatang, qty: i.qty, stock: p.isActive ? p.stock : 0, lineTotalSatang: p.priceSatang * i.qty, available,
    });
  }
  return {
    items,
    itemCount: items.reduce((n, l) => n + l.qty, 0),
    subtotalSatang: items.reduce((n, l) => n + l.lineTotalSatang, 0),
    hasProblems: items.some((l) => !l.available),
  };
}

async function loadSellable(productId: string) {
  if (!Types.ObjectId.isValid(productId)) throw new ShopError(404, 'NOT_FOUND', 'Product not found');
  const p = await Product.findOne({ _id: productId, isActive: true }).lean();
  if (!p) throw new ShopError(404, 'NOT_FOUND', 'Product not found');
  return p;
}

/** Set a line's quantity (0 removes). Quantity is checked against current stock on the server. */
export async function setCartQty(cartId: string, productId: string, qty: number, mode: 'set' | 'add') {
  const p = await loadSellable(productId);
  const cart = await Cart.findOne({ cartId });
  const line = cart?.items.find((i) => String(i.productId) === String(p._id));
  const target = mode === 'add' ? (line?.qty ?? 0) + qty : qty;
  if (target > 0 && p.stock <= 0) throw new ShopError(409, 'OUT_OF_STOCK', 'สินค้าหมด');
  if (target > Math.min(p.stock, MAX_LINE_QTY)) throw new ShopError(409, 'EXCEEDS_STOCK', `เลือกได้สูงสุด ${Math.min(p.stock, MAX_LINE_QTY)} ชิ้น`, { max: Math.min(p.stock, MAX_LINE_QTY) });
  const expiresAt = new Date(Date.now() + CART_TTL_MS);
  if (!cart) {
    if (target > 0) await Cart.create({ cartId, items: [{ productId: p._id, qty: target }], expiresAt });
  } else if (target <= 0) {
    await Cart.updateOne({ cartId }, { $pull: { items: { productId: p._id } }, $set: { expiresAt } });
  } else if (line) {
    await Cart.updateOne({ cartId, 'items.productId': p._id }, { $set: { 'items.$.qty': target, expiresAt } });
  } else {
    await Cart.updateOne({ cartId }, { $push: { items: { productId: p._id, qty: target } }, $set: { expiresAt } });
  }
  return viewCart(cartId);
}

export const CheckoutSchema = z.object({
  idempotencyKey: z.string().regex(/^[A-Za-z0-9-]{16,64}$/),
  customer: z.object({
    name: z.string().trim().min(2).max(100),
    email: z.string().trim().email().max(120),
    phone: z.string().trim().regex(/^0\d{8,9}$/, 'เบอร์โทร 9–10 หลัก ขึ้นต้นด้วย 0'),
  }).strict(),
  shipping: z.object({
    address: z.string().trim().min(5).max(300),
    district: z.string().trim().min(2).max(80),
    province: z.string().trim().min(2).max(80),
    postalCode: z.string().regex(/^\d{5}$/),
  }).strict(),
  acceptSimulation: z.literal(true),
}).strict();
export type CheckoutInput = z.infer<typeof CheckoutSchema>;

const orderNo = () => `JNPG-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

type Party = Record<string, string | undefined> | null | undefined;
export interface OrderLike { orderNo: string; status: string; createdAt?: Date; items: { sku: string; name: string; priceSatang: number; qty: number; lineTotalSatang: number }[]; totalSatang: number; itemCount: number; customer?: Party; shipping?: Party; statusHistory?: { status?: string | null; at?: Date | null }[]; isSimulated?: boolean }
export function orderDto(o: OrderLike) {
  return {
    orderNo: o.orderNo, status: o.status, createdAt: o.createdAt, items: o.items.map((i) => ({ sku: i.sku, name: i.name, priceSatang: i.priceSatang, qty: i.qty, lineTotalSatang: i.lineTotalSatang })),
    totalSatang: o.totalSatang, itemCount: o.itemCount, customer: o.customer ?? null, shipping: o.shipping ?? null, statusHistory: o.statusHistory ?? [], isSimulated: o.isSimulated ?? true,
  };
}

/**
 * Place a simulated order in ONE MongoDB transaction:
 *  - every line's stock is decremented with a conditional update (stock >= qty), so stock never goes negative
 *    and two concurrent checkouts cannot both take the last unit (the loser aborts);
 *  - prices come from the products collection, never from the client;
 *  - the order (with a price snapshot) is inserted and the cart emptied in the same transaction;
 *  - a unique idempotencyKey makes double-submits return the first order instead of creating a duplicate.
 */
export async function checkout(cartId: string, input: CheckoutInput) {
  const existing = await Order.findOne({ idempotencyKey: input.idempotencyKey }).lean();
  if (existing) {
    if (existing.cartId !== cartId) throw new ShopError(409, 'IDEMPOTENCY_CONFLICT', 'Duplicate request');
    return { order: orderDto(existing), duplicate: true };
  }
  const session = await mongoose.startSession();
  try {
    let created: OrderLike | null = null;
    await session.withTransaction(async () => {
      const cart = await Cart.findOne({ cartId }).session(session);
      if (!cart || cart.items.length === 0) throw new ShopError(400, 'CART_EMPTY', 'ตะกร้าว่าง');
      const items = [];
      for (const line of cart.items) {
        const p = await Product.findOneAndUpdate(
          { _id: line.productId, isActive: true, stock: { $gte: line.qty } },
          { $inc: { stock: -line.qty, inventoryRevision: 1 } },
          { session, new: false },
        ).lean();
        if (!p) {
          const cur = await Product.findById(line.productId, { name: 1, stock: 1, isActive: 1 }).session(session).lean();
          if (!cur) throw new ShopError(409, 'PRODUCT_REMOVED', 'สินค้าบางรายการถูกลบออกจากร้านแล้ว ระบบนำออกจากตะกร้าให้แล้ว กรุณาตรวจสอบตะกร้าอีกครั้ง', { productId: String(line.productId) });
          throw new ShopError(409, 'INSUFFICIENT_STOCK', `${cur?.name ?? 'สินค้า'} มีไม่พอ (คงเหลือ ${cur?.isActive ? cur.stock : 0})`, { productId: String(line.productId) });
        }
        items.push({ productId: p._id, sku: p.sku, name: p.name, priceSatang: p.priceSatang, qty: line.qty, lineTotalSatang: p.priceSatang * line.qty });
      }
      const now = new Date();
      const [order] = await Order.create([{
        orderNo: orderNo(), idempotencyKey: input.idempotencyKey, cartId, customer: input.customer, shipping: input.shipping,
        items, itemCount: items.reduce((n, i) => n + i.qty, 0), totalSatang: items.reduce((n, i) => n + i.lineTotalSatang, 0),
        status: 'pending', statusHistory: [{ status: 'pending', at: now }], isSimulated: true,
      }], { session });
      await Cart.updateOne({ cartId }, { $set: { items: [] } }, { session });
      created = order.toObject() as unknown as OrderLike;
    });
    return { order: orderDto(created!), duplicate: false };
  } catch (e) {
    // A concurrent double-submit with the same key loses on the unique index: return the winner.
    // It can also lose earlier: the winner committed and emptied the cart first (CART_EMPTY / stock error).
    const code = (e as { code?: number | string }).code;
    if (code === 11000 || code === 'CART_EMPTY' || code === 'INSUFFICIENT_STOCK') {
      const o = await Order.findOne({ idempotencyKey: input.idempotencyKey }).lean();
      if (o && o.cartId === cartId) return { order: orderDto(o), duplicate: true };
    }
    if (code === 'PRODUCT_REMOVED') {
      const pid = ((e as ShopError).details as { productId: string }).productId;
      await Cart.updateOne({ cartId }, { $pull: { items: { productId: new Types.ObjectId(pid) } } });
    }
    throw e;
  } finally {
    await session.endSession();
  }
}

const TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['shipped', 'cancelled'],
  shipped: ['completed'],
  completed: [],
  cancelled: [],
};

/** Admin status change. Cancelling returns the stock in the same transaction. */
export async function updateOrderStatus(orderNo: string, next: OrderStatus) {
  const session = await mongoose.startSession();
  try {
    let result: OrderLike | null = null;
    await session.withTransaction(async () => {
      const o = await Order.findOne({ orderNo }).session(session);
      if (!o) throw new ShopError(404, 'NOT_FOUND', 'Order not found');
      if (!TRANSITIONS[o.status as OrderStatus].includes(next)) throw new ShopError(409, 'BAD_TRANSITION', `Cannot change ${o.status} → ${next}`);
      if (next === 'cancelled') {
        for (const i of o.items) await Product.updateOne({ _id: i.productId }, { $inc: { stock: i.qty, inventoryRevision: 1 } }, { session });
      }
      o.status = next;
      o.statusHistory.push({ status: next, at: new Date() });
      await o.save({ session });
      result = o.toObject() as unknown as OrderLike;
    });
    return orderDto(result!);
  } finally {
    await session.endSession();
  }
}
