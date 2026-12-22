// Full Stack compliance tests against a REAL MongoDB: REST resource /api/admin/products with GET, POST, PUT, DELETE
// (path parameter + req.body), hard delete invariants (carts, orders, search, GridFS, checkout race) and persistence
// across a reconnect. Own database `jnpg_test_fullstack` (drop guard below); never touches dev/beta/prod data.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import request from 'supertest';
import mongoose from 'mongoose';
import { connectDb, disconnectDb } from '../src/config/db.js';
import { createApp } from '../src/app.js';
import { seed } from '../src/seed/run.js';
import { importImages } from '../src/seed/images.js';
import { applyValidators } from '../src/seed/validators.js';
import { createAdmin } from '../src/seed/createAdmin.js';
import { Cart } from '../src/models/Cart.js';
import { Order } from '../src/models/Order.js';
import { Product } from '../src/models/Product.js';

const TEST_DB = 'jnpg_test_fullstack';
const uri = process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017/?replicaSet=rs0&directConnection=true';
const app = createApp();
const ADMIN = { username: 'fs-admin', password: `T3st-${crypto.randomBytes(9).toString('base64url')}` };
const adminAgent = request.agent(app);
let csrf = '';
let categoryId = '';
const PNG_1x1 = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');
const customer = { name: 'ผู้ทดสอบ ระบบ', email: 'tester@example.com', phone: '0812345678' };
const shipping = { address: '123 ถนนทดสอบ', district: 'เมือง', province: 'กรุงเทพมหานคร', postalCode: '10200' };
const sku = (tag: string) => `FS-${tag}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
const body = (s: string, extra: Record<string, unknown> = {}) => ({
  sku: s, name: `Full Stack ${s}`, brand: 'JNPG', description: 'สินค้าทดสอบ Full Stack', specs: ['spec A'], searchKeywords: [],
  priceSatang: 129000, stock: 10, categoryId, imageFileId: null, ...extra,
});

async function dropTestDatabase() {
  const name = mongoose.connection.db?.databaseName;
  if (name !== TEST_DB || !/_test_/.test(name)) throw new Error(`refusing to drop database "${name}"`);
  await mongoose.connection.dropDatabase();
}
async function create(s: string, extra: Record<string, unknown> = {}) {
  return (await adminAgent.post('/api/admin/products').set('x-csrf-token', csrf).send(body(s, extra)).expect(201)).body.data as { id: string; sku: string };
}

before(async () => {
  await connectDb(uri, TEST_DB);
  await dropTestDatabase();
  await seed();
  await importImages();
  await applyValidators();
  await Promise.all(mongoose.modelNames().map((m) => mongoose.model(m).syncIndexes()));
  await createAdmin(ADMIN.username, ADMIN.password);
  csrf = (await adminAgent.post('/api/auth/login').send(ADMIN).expect(200)).body.data.csrfToken;
  categoryId = String((await mongoose.connection.db!.collection('categories').findOne({ slug: 'keyboards' }))!._id);
});
after(async () => { await dropTestDatabase(); await disconnectDb(); });

test('FS1 admin product API stays protected: no session → 401, no CSRF token → 403 (GET/POST/PUT/DELETE)', async () => {
  const id = new mongoose.Types.ObjectId().toHexString();
  await request(app).get('/api/admin/products').expect(401);
  await request(app).post('/api/admin/products').send(body(sku('ANON'))).expect(401);
  await request(app).put(`/api/admin/products/${id}`).send(body(sku('ANON'))).expect(401);
  await request(app).delete(`/api/admin/products/${id}`).expect(401);
  await adminAgent.put(`/api/admin/products/${id}`).send(body(sku('NOCSRF'))).expect(403);
  await adminAgent.delete(`/api/admin/products/${id}`).expect(403);
});

test('FS2 CRUD on one resource: POST → GET /:id → PUT /:id (full update) → DELETE /:id, MongoDB changes each time', async () => {
  const s = sku('CRUD');
  const created = await create(s);
  assert.equal((await adminAgent.get(`/api/admin/products/${created.id}`).expect(200)).body.data.sku, s);
  const list = (await adminAgent.get(`/api/admin/products?q=${s}`).expect(200)).body;
  assert.equal(list.meta.total, 1);

  const before = await Product.findById(created.id).lean();
  const put = await adminAgent.put(`/api/admin/products/${created.id}`).set('x-csrf-token', csrf)
    .send(body(s, { name: 'Updated by PUT', brand: 'JNPG2', priceSatang: 99000, stock: 7, specs: [] })).expect(200);
  assert.equal(put.headers['content-type'].split(';')[0], 'application/json');
  assert.equal(put.body.data.name, 'Updated by PUT');
  const after = await Product.findById(created.id).lean();
  assert.equal(after!.name, 'Updated by PUT'); assert.equal(after!.priceSatang, 99000); assert.equal(after!.stock, 7);
  assert.deepEqual(after!.specs, []);
  assert.equal(Number(after!.inventoryRevision), Number(before!.inventoryRevision) + 1, 'stock change bumps inventoryRevision');
  assert.equal(String(after!._id), created.id);
  assert.equal((await request(app).get(`/api/products/${s}`).expect(200)).body.data.name, 'Updated by PUT', 'storefront sees the update');

  await adminAgent.delete(`/api/admin/products/${created.id}`).set('x-csrf-token', csrf).expect(200);
  assert.equal(await Product.countDocuments({ _id: created.id }), 0);
  await adminAgent.get(`/api/admin/products/${created.id}`).expect(404);
});

test('FS3 PUT validation: missing field 400, server-owned/unknown field 400, bad id 400, unknown id 404, duplicate SKU 409', async () => {
  const a = await create(sku('VALA'));
  const b = await create(sku('VALB'));
  const { brand: _omit, ...missing } = body(a.sku);
  await adminAgent.put(`/api/admin/products/${a.id}`).set('x-csrf-token', csrf).send(missing).expect(400);
  await adminAgent.put(`/api/admin/products/${a.id}`).set('x-csrf-token', csrf).send({ ...body(a.sku), inventoryRevision: 0 }).expect(400);
  await adminAgent.put(`/api/admin/products/${a.id}`).set('x-csrf-token', csrf).send({ ...body(a.sku), deletedAt: null }).expect(400);
  await adminAgent.put(`/api/admin/products/${a.id}`).set('x-csrf-token', csrf).send({ ...body(a.sku), priceSatang: 10.5 }).expect(400);
  await adminAgent.put('/api/admin/products/not-an-id').set('x-csrf-token', csrf).send(body(a.sku)).expect(400);
  await adminAgent.put(`/api/admin/products/${new mongoose.Types.ObjectId().toHexString()}`).set('x-csrf-token', csrf).send(body(sku('GONE'))).expect(404);
  const dup = await adminAgent.put(`/api/admin/products/${a.id}`).set('x-csrf-token', csrf).send(body(b.sku)).expect(409);
  assert.equal(dup.body.error.code, 'DUPLICATE_SKU');
  await adminAgent.put(`/api/admin/products/${a.id}`).set('x-csrf-token', csrf).type('form').send('name=x').expect(400);
  // PATCH (partial) still works for backward compatibility
  await adminAgent.patch(`/api/admin/products/${a.id}`).set('x-csrf-token', csrf).send({ stock: 3 }).expect(200);
});

test('FS4 hard delete: carts lose the line, orders keep snapshots, search and storefront forget it, SKU can be reused', async () => {
  const p = await create(sku('HARD'), { searchKeywords: ['ฮาร์ดดีลีตทดสอบ'] });
  const buyer = request.agent(app);
  await buyer.post('/api/cart/items').send({ productId: p.id, qty: 2 }).expect(200);
  const order = (await buyer.post('/api/checkout').send({ idempotencyKey: crypto.randomUUID(), customer, shipping, acceptSimulation: true }).expect(201)).body.data;
  const holder = request.agent(app);
  await holder.post('/api/cart/items').send({ productId: p.id, qty: 1 }).expect(200);
  assert.equal((await request(app).get('/api/products?q=ฮาร์ดดีลีตทดสอบ').expect(200)).body.meta.total, 1);

  const del = (await adminAgent.delete(`/api/admin/products/${p.id}`).set('x-csrf-token', csrf).expect(200)).body.data;
  assert.equal(del.deleted, true); assert.ok(del.cartsUpdated >= 1);

  assert.equal(await Product.countDocuments({ _id: p.id }), 0);
  await request(app).get(`/api/products/${p.sku}`).expect(404);
  await request(app).get(`/api/products/${p.id}`).expect(404);
  assert.equal((await request(app).get('/api/products?q=ฮาร์ดดีลีตทดสอบ').expect(200)).body.meta.total, 0);
  assert.equal(await Cart.countDocuments({ 'items.productId': new mongoose.Types.ObjectId(p.id) }), 0);
  assert.equal((await holder.get('/api/cart').expect(200)).body.data.itemCount, 0);
  await holder.post('/api/cart/items').send({ productId: p.id, qty: 1 }).expect(404);
  const hist = (await buyer.get(`/api/orders/${order.orderNo}`).expect(200)).body.data;
  assert.equal(hist.items[0].sku, p.sku); assert.equal(hist.items[0].qty, 2); assert.equal(hist.totalSatang, 2 * 129000);
  assert.equal((await adminAgent.get(`/api/admin/orders/${order.orderNo}`).expect(200)).body.data.items[0].name, `Full Stack ${p.sku}`);
  // cancelling an order of a deleted product is still possible (no stock to return)
  await adminAgent.patch(`/api/admin/orders/${order.orderNo}`).set('x-csrf-token', csrf).send({ status: 'cancelled' }).expect(200);
  await create(p.sku); // SKU is free again
});

test('FS5 a cart line left behind for a deleted product is pruned; checkout of the rest still works', async () => {
  const keep = await create(sku('KEEP'));
  const gone = await create(sku('GONE'));
  const shopper = request.agent(app);
  await shopper.post('/api/cart/items').send({ productId: keep.id, qty: 1 }).expect(200);
  await shopper.post('/api/cart/items').send({ productId: gone.id, qty: 1 }).expect(200);
  // simulate the add-to-cart / delete race: product removed without the cart cleanup
  await Product.deleteOne({ _id: gone.id });
  const cartId = (await Cart.findOne({ 'items.productId': new mongoose.Types.ObjectId(gone.id) }).lean())!.cartId;
  const fail = await shopper.post('/api/checkout').send({ idempotencyKey: crypto.randomUUID(), customer, shipping, acceptSimulation: true }).expect(409);
  assert.equal(fail.body.error.code, 'PRODUCT_REMOVED');
  assert.equal((await Cart.findOne({ cartId }).lean())!.items.length, 1, 'stale line removed, other line kept');
  await shopper.post('/api/checkout').send({ idempotencyKey: crypto.randomUUID(), customer, shipping, acceptSimulation: true }).expect(201);
});

test('FS6 concurrent checkout and delete never leave inconsistent data', async () => {
  for (let round = 0; round < 4; round++) {
    const p = await create(sku(`RACE${round}`), { stock: 5 });
    const shopper = request.agent(app);
    await shopper.post('/api/cart/items').send({ productId: p.id, qty: 2 }).expect(200);
    const key = crypto.randomUUID();
    const [co, del] = await Promise.all([
      shopper.post('/api/checkout').send({ idempotencyKey: key, customer, shipping, acceptSimulation: true }),
      adminAgent.delete(`/api/admin/products/${p.id}`).set('x-csrf-token', csrf),
    ]);
    assert.equal(del.status, 200);
    assert.equal(await Product.countDocuments({ _id: p.id }), 0);
    assert.equal(await Cart.countDocuments({ 'items.productId': new mongoose.Types.ObjectId(p.id) }), 0);
    const orders = await Order.find({ idempotencyKey: key }).lean();
    if (co.status === 201) {
      assert.equal(orders.length, 1); assert.equal(orders[0].items[0].qty, 2); assert.equal(orders[0].items[0].sku, p.sku);
    } else {
      assert.ok([400, 409].includes(co.status), `checkout status ${co.status}`);
      assert.equal(orders.length, 0);
    }
  }
});

test('FS7 GridFS: an Admin-uploaded image used only by the deleted product is removed; shared or seed images are kept', async () => {
  const files = mongoose.connection.db!.collection('images.files');
  const upload = async () => (await adminAgent.post('/api/admin/images').set('x-csrf-token', csrf).set('content-type', 'image/png').set('x-filename', 'fs.png').send(PNG_1x1).expect(201)).body.data.id as string;
  const own = await upload();
  const p1 = await create(sku('IMG1'), { imageFileId: own });
  assert.equal((await adminAgent.delete(`/api/admin/products/${p1.id}`).set('x-csrf-token', csrf).expect(200)).body.data.imageDeleted, true);
  assert.equal(await files.countDocuments({ _id: new mongoose.Types.ObjectId(own) }), 0);

  const shared = await upload();
  const a = await create(sku('IMG2'), { imageFileId: shared });
  await create(sku('IMG3'), { imageFileId: shared });
  assert.equal((await adminAgent.delete(`/api/admin/products/${a.id}`).set('x-csrf-token', csrf).expect(200)).body.data.imageDeleted, false);
  assert.equal(await files.countDocuments({ _id: new mongoose.Types.ObjectId(shared) }), 1);

  const seeded = await Product.findOne({ imageFileId: { $ne: null }, sku: /^JNPG-/ }).lean();
  assert.ok(seeded, 'seed product with image');
  const del = (await adminAgent.delete(`/api/admin/products/${seeded!._id}`).set('x-csrf-token', csrf).expect(200)).body.data;
  assert.equal(del.imageDeleted, false);
  assert.equal(await files.countDocuments({ _id: seeded!.imageFileId! }), 1, 'seed original kept');
});

test('FS8 data survives a reconnect (server restart) without reseeding', async () => {
  const p = await create(sku('KEEP-RESTART'));
  await adminAgent.put(`/api/admin/products/${p.id}`).set('x-csrf-token', csrf).send(body(p.sku, { name: 'Persisted name' })).expect(200);
  await disconnectDb();
  await connectDb(uri, TEST_DB);
  assert.equal((await Product.findById(p.id).lean())!.name, 'Persisted name');
  assert.equal((await request(app).get(`/api/products/${p.sku}`).expect(200)).body.data.name, 'Persisted name');
});
