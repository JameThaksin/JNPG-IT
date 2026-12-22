// R05 end-to-end API tests against a REAL MongoDB (Atlas or local replica set): auth, admin CRUD, GridFS upload,
// cart, transactional checkout, orders. Own database `jnpg_test_r05` (drop guard below) so it can run in parallel.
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
import { Product } from '../src/models/Product.js';
import { Order } from '../src/models/Order.js';

const TEST_DB = 'jnpg_test_r05';
const uri = process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017/?replicaSet=rs0&directConnection=true';
const app = createApp();
// Generated per run; never a real credential.
const ADMIN = { username: 'test-admin', password: `T3st-${crypto.randomBytes(9).toString('base64url')}` };

async function dropTestDatabase() {
  const name = mongoose.connection.db?.databaseName;
  if (name !== TEST_DB || !/_test_/.test(name)) throw new Error(`refusing to drop database "${name}"`);
  await mongoose.connection.dropDatabase();
}

const PNG_1x1 = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');
let csrf = '';
const adminAgent = request.agent(app);
const keyboardsId = async () => String((await mongoose.connection.db!.collection('categories').findOne({ slug: 'keyboards' }))!._id);
const idem = () => crypto.randomUUID();
const customer = { name: 'ผู้ทดสอบ ระบบ', email: 'tester@example.com', phone: '0812345678' };
const shipping = { address: '123 ถนนทดสอบ', district: 'เมือง', province: 'กรุงเทพมหานคร', postalCode: '10200' };

before(async () => {
  await connectDb(uri, TEST_DB);
  await dropTestDatabase();
  await seed();
  await importImages();
  await applyValidators();
  await Promise.all(mongoose.modelNames().map((m) => mongoose.model(m).syncIndexes()));
  await createAdmin(ADMIN.username, ADMIN.password);
});
after(async () => { await dropTestDatabase(); await disconnectDb(); });

test('1/2 admin login: correct password works, wrong password is rejected', async () => {
  await request(app).post('/api/auth/login').send({ username: ADMIN.username, password: 'wrong-Password-1' }).expect(401);
  await request(app).post('/api/auth/login').send({ username: 'nobody', password: 'wrong-Password-1' }).expect(401);
  const res = await adminAgent.post('/api/auth/login').send(ADMIN).expect(200);
  csrf = res.body.data.csrfToken;
  assert.ok(csrf.length > 20);
  const cookie = String(res.headers['set-cookie']);
  assert.match(cookie, /jnpg_admin=/); assert.match(cookie, /HttpOnly/i); assert.match(cookie, /SameSite=Strict/i);
  assert.equal((await adminAgent.get('/api/auth/me').expect(200)).body.data.user.username, ADMIN.username);
  const stored = await mongoose.connection.db!.collection('admin_users').findOne({ username: ADMIN.username });
  assert.match(stored!.passwordHash, /^scrypt\$/); assert.ok(!stored!.passwordHash.includes(ADMIN.password));
});

test('3 public users cannot reach admin APIs; CSRF token required for writes', async () => {
  await request(app).get('/api/admin/dashboard').expect(401);
  await request(app).post('/api/admin/products').send({}).expect(401);
  await adminAgent.post('/api/admin/categories').send({ name: 'X', slug: 'x' }).expect(403); // no CSRF header
  await adminAgent.post('/api/admin/categories').set('x-csrf-token', 'bogus').send({ name: 'X', slug: 'x' }).expect(403);
});

let newProductId = '';
test('4 create product (+GridFS image upload) is stored in MongoDB; duplicate SKU refused', async () => {
  await adminAgent.post('/api/admin/images').set('x-csrf-token', csrf).set('content-type', 'image/png').send(Buffer.from('not an image')).expect(415);
  await adminAgent.post('/api/admin/images').set('x-csrf-token', csrf).set('content-type', 'image/jpeg').send(PNG_1x1).expect(415); // declared ≠ actual
  const img = await adminAgent.post('/api/admin/images').set('x-csrf-token', csrf).set('content-type', 'image/png').set('x-filename', 'test.png').send(PNG_1x1).expect(201);
  const body = { sku: 'JNPG-TST-001', name: 'Test Keyboard', brand: 'JNPG', description: 'Integration test product', specs: ['USB-C'], priceSatang: 123400, stock: 3, categoryId: await keyboardsId(), imageFileId: img.body.data.id };
  const res = await adminAgent.post('/api/admin/products').set('x-csrf-token', csrf).send(body).expect(201);
  newProductId = res.body.data.id;
  const doc = await Product.findById(newProductId).lean();
  assert.equal(doc!.priceSatang, 123400); assert.equal(String(doc!.imageFileId), img.body.data.id);
  await adminAgent.post('/api/admin/products').set('x-csrf-token', csrf).send(body).expect(409);
  await adminAgent.post('/api/admin/products').set('x-csrf-token', csrf).send({ ...body, sku: 'JNPG-TST-002', priceSatang: -5 }).expect(400);
  const pub = await request(app).get('/api/products/JNPG-TST-001').expect(200);
  assert.equal(pub.body.data.imageUrl, `/api/images/${img.body.data.id}`);
  await request(app).get(pub.body.data.imageUrl).expect(200).expect('content-type', 'image/png');
  const kb = (await request(app).get('/api/categories').expect(200)).body.data.find((c: { slug: string }) => c.slug === 'keyboards');
  assert.equal(kb.productCount, 7);
});

test('5 update product is reflected on the storefront', async () => {
  await adminAgent.patch(`/api/admin/products/${newProductId}`).set('x-csrf-token', csrf).send({ priceSatang: 99900, name: 'Test Keyboard v2' }).expect(200);
  const pub = (await request(app).get('/api/products/JNPG-TST-001').expect(200)).body.data;
  assert.equal(pub.priceSatang, 99900); assert.equal(pub.name, 'Test Keyboard v2');
  const list = (await request(app).get('/api/products?q=Test%20Keyboard%20v2').expect(200)).body;
  assert.equal(list.meta.total, 1);
});

test('7/8 promotion CRUD drives the carousel (enable, disable, reorder, delete)', async () => {
  const before = (await request(app).get('/api/promotions').expect(200)).body.data.length;
  const img = await adminAgent.post('/api/admin/images').set('x-csrf-token', csrf).set('content-type', 'image/png').send(PNG_1x1).expect(201);
  const p = (await adminAgent.post('/api/admin/promotions').set('x-csrf-token', csrf).send({ title: 'Test promo', alt: 'Test promo banner', imageFileId: img.body.data.id, sortOrder: 0, linkUrl: '/products?category=mice' }).expect(201)).body.data;
  let live = (await request(app).get('/api/promotions').expect(200)).body.data;
  assert.equal(live.length, before + 1); assert.equal(live[0].id, p.id, 'sortOrder 0 shows first');
  await adminAgent.post('/api/admin/promotions').set('x-csrf-token', csrf).send({ title: 'Bad', alt: 'Bad', imageFileId: null, linkUrl: 'https://evil.example' }).expect(400);
  await adminAgent.patch(`/api/admin/promotions/${p.id}`).set('x-csrf-token', csrf).send({ isEnabled: false }).expect(200);
  live = (await request(app).get('/api/promotions').expect(200)).body.data;
  assert.equal(live.length, before); assert.ok(!live.some((x: { id: string }) => x.id === p.id));
  await adminAgent.delete(`/api/admin/promotions/${p.id}`).set('x-csrf-token', csrf).expect(204);
  await request(app).get(img.body.data.url).expect(200); // image kept in GridFS
});

test('category delete is refused while products reference it', async () => {
  const r = await adminAgent.delete(`/api/admin/categories/${await keyboardsId()}`).set('x-csrf-token', csrf).expect(409);
  assert.equal(r.body.error.code, 'CATEGORY_IN_USE');
  const c = (await adminAgent.post('/api/admin/categories').set('x-csrf-token', csrf).send({ name: 'Webcams', slug: 'webcams' }).expect(201)).body.data;
  await adminAgent.post('/api/admin/categories').set('x-csrf-token', csrf).send({ name: 'Webcams 2', slug: 'webcams' }).expect(409);
  await adminAgent.patch(`/api/admin/categories/${c.id}`).set('x-csrf-token', csrf).send({ name: 'เว็บแคม' }).expect(200);
  await adminAgent.delete(`/api/admin/categories/${c.id}`).set('x-csrf-token', csrf).expect(204);
});

test('9/10/11 cart: add, change qty, remove, cannot exceed stock, live server prices', async () => {
  const shopper = request.agent(app);
  assert.equal((await shopper.get('/api/cart').expect(200)).body.data.itemCount, 0);
  await shopper.post('/api/cart/items').send({ productId: newProductId, qty: 2 }).expect(200);
  let cart = (await shopper.post('/api/cart/items').send({ productId: newProductId, qty: 1 }).expect(200)).body.data;
  assert.equal(cart.items[0].qty, 3); assert.equal(cart.subtotalSatang, 3 * 99900);
  const over = await shopper.post('/api/cart/items').send({ productId: newProductId, qty: 1 }).expect(409);
  assert.equal(over.body.error.code, 'EXCEEDS_STOCK');
  await shopper.put(`/api/cart/items/${newProductId}`).send({ qty: 4 }).expect(409);
  await shopper.post('/api/cart/items').send({ productId: newProductId, qty: 1, priceSatang: 1 }).expect(400); // client price rejected
  await shopper.post('/api/cart/items').type('form').send(`productId=${newProductId}&qty=1`).expect(415);
  cart = (await shopper.put(`/api/cart/items/${newProductId}`).send({ qty: 1 }).expect(200)).body.data;
  assert.equal(cart.itemCount, 1);
  cart = (await shopper.delete(`/api/cart/items/${newProductId}`).expect(200)).body.data;
  assert.equal(cart.itemCount, 0);
  const out = await Product.findOne({ stock: 0, isActive: true }).lean();
  assert.equal((await shopper.post('/api/cart/items').send({ productId: String(out!._id), qty: 1 }).expect(409)).body.error.code, 'OUT_OF_STOCK');
  // admin price change shows up in an existing cart (prices are never stored in the cart)
  await shopper.post('/api/cart/items').send({ productId: newProductId, qty: 1 }).expect(200);
  await adminAgent.patch(`/api/admin/products/${newProductId}`).set('x-csrf-token', csrf).send({ priceSatang: 88800 }).expect(200);
  assert.equal((await shopper.get('/api/cart').expect(200)).body.data.subtotalSatang, 88800);
});

let orderNo = '';
test('12/13/14/15 checkout: order saved, stock decremented, duplicate submit returns the same order', async () => {
  const shopper = request.agent(app);
  const kbd = await Product.findOne({ sku: 'JNPG-KBD-001' }).lean();
  await shopper.post('/api/cart/items').send({ productId: String(kbd!._id), qty: 2 }).expect(200);
  await shopper.post('/api/cart/items').send({ productId: newProductId, qty: 1 }).expect(200);
  const key = idem();
  await shopper.post('/api/checkout').send({ idempotencyKey: key, customer, shipping }).expect(400); // must accept simulation notice
  await shopper.post('/api/checkout').send({ idempotencyKey: key, customer, shipping, acceptSimulation: true, totalSatang: 1 }).expect(400); // client total rejected
  const [a, b] = await Promise.all([
    shopper.post('/api/checkout').send({ idempotencyKey: key, customer, shipping, acceptSimulation: true }),
    shopper.post('/api/checkout').send({ idempotencyKey: key, customer, shipping, acceptSimulation: true }),
  ]);
  assert.deepEqual([a.status, b.status].sort(), [200, 201]);
  assert.equal(a.body.data.orderNo, b.body.data.orderNo);
  orderNo = a.body.data.orderNo;
  assert.match(orderNo, /^JNPG-\d{8}-[A-F0-9]{6}$/);
  assert.equal(await Order.countDocuments({ idempotencyKey: key }), 1);
  const o = await Order.findOne({ orderNo }).lean();
  assert.equal(o!.totalSatang, kbd!.priceSatang * 2 + 88800);
  assert.equal(o!.status, 'pending'); assert.equal(o!.isSimulated, true);
  assert.equal((await Product.findById(kbd!._id).lean())!.stock, kbd!.stock - 2);
  assert.equal((await Product.findById(newProductId).lean())!.stock, 2);
  assert.equal((await shopper.get('/api/cart').expect(200)).body.data.itemCount, 0);
  await shopper.get(`/api/orders/${orderNo}`).expect(200);
  await request(app).get(`/api/orders/${orderNo}`).expect(404); // other shoppers cannot read it
  await shopper.post('/api/checkout').send({ idempotencyKey: idem(), customer, shipping, acceptSimulation: true }).expect(400); // empty cart
});

test('race: two shoppers cannot both buy the last unit (stock never negative)', async () => {
  await adminAgent.patch(`/api/admin/products/${newProductId}`).set('x-csrf-token', csrf).send({ stock: 1 }).expect(200);
  const s1 = request.agent(app), s2 = request.agent(app);
  await s1.post('/api/cart/items').send({ productId: newProductId, qty: 1 }).expect(200);
  await s2.post('/api/cart/items').send({ productId: newProductId, qty: 1 }).expect(200);
  const rs = await Promise.all([s1, s2].map((s) => s.post('/api/checkout').send({ idempotencyKey: idem(), customer, shipping, acceptSimulation: true })));
  assert.deepEqual(rs.map((r) => r.status).sort(), [201, 409]);
  assert.equal((await Product.findById(newProductId).lean())!.stock, 0);
});

test('16 admin sees orders, updates status; cancel returns stock; history survives product edits', async () => {
  const list = (await adminAgent.get('/api/admin/orders?status=pending').expect(200)).body;
  assert.ok(list.data.some((o: { orderNo: string }) => o.orderNo === orderNo));
  await adminAgent.patch(`/api/admin/orders/${orderNo}`).set('x-csrf-token', csrf).send({ status: 'completed' }).expect(409); // pending → completed not allowed
  await adminAgent.patch(`/api/admin/orders/${orderNo}`).set('x-csrf-token', csrf).send({ status: 'confirmed' }).expect(200);
  const kbd = await Product.findOne({ sku: 'JNPG-KBD-001' }).lean();
  await adminAgent.patch(`/api/admin/orders/${orderNo}`).set('x-csrf-token', csrf).send({ status: 'cancelled' }).expect(200);
  assert.equal((await Product.findById(kbd!._id).lean())!.stock, kbd!.stock + 2);
  await adminAgent.patch(`/api/admin/products/${kbd!._id}`).set('x-csrf-token', csrf).send({ name: 'Renamed later' }).expect(200);
  const detail = (await adminAgent.get(`/api/admin/orders/${orderNo}`).expect(200)).body.data;
  assert.notEqual(detail.items.find((i: { sku: string }) => i.sku === 'JNPG-KBD-001').name, 'Renamed later');
  assert.deepEqual(detail.statusHistory.map((h: { status: string }) => h.status), ['pending', 'confirmed', 'cancelled']);
});

test('6 delete (hard delete) removes the product document but keeps its orders (snapshots)', async () => {
  const del = await adminAgent.delete(`/api/admin/products/${newProductId}`).set('x-csrf-token', csrf).expect(200);
  assert.equal(del.body.data.deleted, true);
  assert.equal(await Product.countDocuments({ _id: newProductId }), 0);
  await request(app).get('/api/products/JNPG-TST-001').expect(404);
  await adminAgent.get(`/api/admin/products/${newProductId}`).expect(404);
  await adminAgent.delete(`/api/admin/products/${newProductId}`).set('x-csrf-token', csrf).expect(404);
  const orders = await Order.find({ 'items.productId': new mongoose.Types.ObjectId(newProductId) }).lean();
  assert.ok(orders.length >= 1);
  assert.ok(orders.every((o) => o.items.some((i) => i.sku === 'JNPG-TST-001' && i.name.length > 0)), 'order snapshot kept');
});

test('dashboard numbers come from aggregation over real data', async () => {
  const d = (await adminAgent.get('/api/admin/dashboard').expect(200)).body.data;
  assert.equal(d.products.active, await Product.countDocuments({ isActive: true }));
  assert.equal(d.products.outOfStock, await Product.countDocuments({ isActive: true, stock: 0 }));
  assert.equal(d.products.lowStock, await Product.countDocuments({ isActive: true, stock: { $gt: 0, $lte: 5 } }));
  assert.equal(d.orders.count, await Order.countDocuments());
  const agg = await Order.aggregate([{ $match: { status: { $ne: 'cancelled' } } }, { $group: { _id: null, t: { $sum: '$totalSatang' } } }]);
  assert.equal(d.orders.revenueSatang, agg[0]?.t ?? 0);
  assert.equal(d.categories, 5);
  assert.equal(d.activePromotions, (await request(app).get('/api/promotions')).body.data.length);
});

test('MongoDB $jsonSchema validator rejects invalid documents written directly', async () => {
  await assert.rejects(mongoose.connection.db!.collection('products').insertOne({ sku: 'bad sku', name: 'x' }), /Document failed validation/);
  await assert.rejects(mongoose.connection.db!.collection('orders').insertOne({ orderNo: 'X', items: [] }), /Document failed validation/);
});

test('logout ends the session', async () => {
  await adminAgent.post('/api/auth/logout').set('x-csrf-token', csrf).expect(204);
  await adminAgent.get('/api/admin/dashboard').expect(401);
});
