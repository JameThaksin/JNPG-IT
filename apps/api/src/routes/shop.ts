import { Router, type Request, type Response } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { Order } from '../models/Order.js';
import { CART_COOKIE, CART_TTL_MS, checkout, CheckoutSchema, isCartId, newCartId, orderDto, setCartQty, ShopError, viewCart } from '../services/shop.js';
import { readCookie } from '../services/auth.js';
import { parse, wrap } from './util.js';

export const shop = Router();

const cartCookie = { httpOnly: true, sameSite: 'lax' as const, secure: process.env.NODE_ENV === 'production', path: '/', maxAge: CART_TTL_MS };
function cartId(req: Request, res: Response, create: boolean): string | undefined {
  const c = readCookie(req, CART_COOKIE);
  if (isCartId(c)) return c;
  if (!create) return undefined;
  const id = newCartId();
  res.cookie(CART_COOKIE, id, cartCookie);
  return id;
}
// Cart/checkout mutations accept JSON only: a cross-site HTML form cannot send application/json without a CORS preflight,
// and the cart cookie is SameSite=Lax, so cross-site POSTs carry no cart.
function requireJson(req: Request) {
  if (!req.is('application/json')) throw new ShopError(415, 'UNSUPPORTED_MEDIA_TYPE', 'JSON required');
}

const ProductId = z.string().regex(/^[a-f0-9]{24}$/);
const QtyBody = z.object({ productId: ProductId, qty: z.number().int().min(1).max(99) }).strict();
const SetQtyBody = z.object({ qty: z.number().int().min(0).max(99) }).strict();

shop.get('/cart', wrap(async (req, res) => res.json({ data: await viewCart(cartId(req, res, false)) })));

shop.post('/cart/items', wrap(async (req, res) => {
  requireJson(req);
  const b = parse(QtyBody, req.body);
  return res.json({ data: await setCartQty(cartId(req, res, true)!, b.productId, b.qty, 'add') });
}));

shop.put('/cart/items/:productId', wrap(async (req, res) => {
  requireJson(req);
  const id = parse(ProductId, req.params.productId);
  const b = parse(SetQtyBody, req.body);
  return res.json({ data: await setCartQty(cartId(req, res, true)!, id, b.qty, 'set') });
}));

shop.delete('/cart/items/:productId', wrap(async (req, res) => {
  const id = parse(ProductId, req.params.productId);
  const c = cartId(req, res, false);
  return res.json({ data: c ? await setCartQty(c, id, 0, 'set') : await viewCart(undefined) });
}));

const checkoutLimiter = rateLimit({ windowMs: 10 * 60 * 1000, limit: 20, standardHeaders: 'draft-7', legacyHeaders: false });
shop.post('/checkout', checkoutLimiter, wrap(async (req, res) => {
  requireJson(req);
  const c = cartId(req, res, false);
  if (!c) throw new ShopError(400, 'CART_EMPTY', 'ตะกร้าว่าง');
  const input = parse(CheckoutSchema, req.body);
  const r = await checkout(c, input);
  return res.status(r.duplicate ? 200 : 201).json({ data: r.order, meta: { duplicate: r.duplicate } });
}));

// A shopper can read only orders placed from their own cart cookie.
shop.get('/orders/:orderNo', wrap(async (req, res) => {
  const c = cartId(req, res, false);
  const no = String(req.params.orderNo);
  const o = c && /^JNPG-\d{8}-[A-F0-9]{6}$/.test(no) ? await Order.findOne({ orderNo: no, cartId: c }).lean() : null;
  if (!o) throw new ShopError(404, 'NOT_FOUND', 'Order not found');
  return res.json({ data: orderDto(o) });
}));
