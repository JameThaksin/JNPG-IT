// API smoke tests against a REAL MongoDB replica set (no mocks).
// Requires MONGODB_URI (local replica set or Atlas); uses database `jnpg_test_smoke`, which it drops before and after.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import mongoose from 'mongoose';
import { connectDb, disconnectDb } from '../src/config/db.js';
import { createApp } from '../src/app.js';
import { seed } from '../src/seed/run.js';
import { importImages } from '../src/seed/images.js';

const uri = process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017/?replicaSet=rs0&directConnection=true';
const TEST_DB = 'jnpg_test_smoke';
const app = createApp();

// Safety guard: refuse to drop anything unless connected to a *_test* database (never jnpg_dev / jnpg_prod).
async function dropTestDatabase() {
  const name = mongoose.connection.name;
  if (name !== TEST_DB || !/_test(_|$)/.test(name)) {
    throw new Error(`Refusing to drop database "${name}": tests may only drop a *_test* database`);
  }
  await mongoose.connection.dropDatabase();
}

before(async () => {
  await connectDb(uri, TEST_DB);
  await dropTestDatabase();
  await seed();
  await importImages();
});
after(async () => { await dropTestDatabase(); await disconnectDb(); });

test('GET /api/health reports db up', async () => {
  const res = await request(app).get('/api/health').expect(200);
  assert.equal(res.body.status, 'ok');
  assert.equal(res.body.db, 'up');
});

test('seed inserted at least 30 active products and is repeatable', async () => {
  const res = await request(app).get('/api/products?limit=48').expect(200);
  assert.ok(res.body.meta.total >= 30, `total ${res.body.meta.total}`);
  const again = await seed();
  assert.equal(again.productsInserted, 0);
  assert.equal(again.categoriesInserted, 0);
  const res2 = await request(app).get('/api/products?limit=48').expect(200);
  assert.equal(res2.body.meta.total, res.body.meta.total);
});

test('category counters match active products', async () => {
  const cats = (await request(app).get('/api/categories').expect(200)).body.data as { slug: string; productCount: number }[];
  assert.ok(cats.length >= 5);
  for (const c of cats) {
    const r = await request(app).get(`/api/products?category=${c.slug}&limit=48`).expect(200);
    assert.equal(r.body.meta.total, c.productCount, c.slug);
  }
});

test('search and category filter', async () => {
  const kb = await request(app).get('/api/products?category=keyboards&limit=48').expect(200);
  assert.ok(kb.body.data.length > 0);
  assert.ok(kb.body.data.every((p: { category: { slug: string } }) => p.category.slug === 'keyboards'));
  const q = await request(app).get('/api/products?q=hyperx').expect(200);
  assert.equal(q.body.meta.total, 3);
  assert.ok(q.body.data.every((p: { name: string; brand: string }) => /hyperx/i.test(p.name + p.brand)));
  const none = await request(app).get('/api/products?q=zzzz-no-match').expect(200);
  assert.equal(none.body.meta.total, 0);
  const regexSafe = await request(app).get('/api/products?q=' + encodeURIComponent('.*(')).expect(200);
  assert.equal(regexSafe.body.meta.total, 0);
});

test('sorting, pagination and money as integer satang', async () => {
  const r = await request(app).get('/api/products?sort=price_asc&limit=5&page=1').expect(200);
  const prices = r.body.data.map((p: { priceSatang: number }) => p.priceSatang);
  assert.deepEqual(prices, [...prices].sort((a: number, b: number) => a - b));
  assert.ok(prices.every(Number.isInteger));
  assert.equal(r.body.data.length, 5);
});

test('strict query validation rejects unknown params', async () => {
  const r = await request(app).get('/api/products?foo=1').expect(400);
  assert.equal(r.body.error.code, 'VALIDATION_ERROR');
  await request(app).get('/api/products?limit=1000').expect(400);
});

test('product detail by sku and 404', async () => {
  const r = await request(app).get('/api/products/JNPG-KBD-001').expect(200);
  assert.equal(r.body.data.sku, 'JNPG-KBD-001');
  await request(app).get('/api/products/NOPE-0000').expect(404);
  await request(app).get('/api/nope').expect(404);
});

test('JNPG catalog: 30 products in 5 categories, 6 each', async () => {
  const all = await request(app).get('/api/products?limit=48').expect(200);
  assert.equal(all.body.meta.total, 30);
  const cats = (await request(app).get('/api/categories').expect(200)).body.data as { slug: string; productCount: number }[];
  assert.deepEqual(cats.map((c) => c.slug), ['monitors', 'mice', 'keyboards', 'headsets', 'microphones']);
  assert.ok(cats.every((c) => c.productCount === 6));
  const fictional = all.body.data.filter((p: { dataSource: string }) => p.dataSource === 'fictional');
  assert.equal(fictional.length, 5);
  assert.ok(all.body.data.some((p: { stock: number }) => p.stock === 0), 'has out-of-stock items');
});

test('GridFS: product images are stored, served, and the import is idempotent', async () => {
  const p = (await request(app).get('/api/products/JNPG-MON-005').expect(200)).body.data;
  assert.match(p.imageUrl, /^\/api\/images\/[a-f0-9]{24}$/);
  const img = await request(app).get(p.imageUrl).expect(200);
  assert.equal(img.headers['content-type'], 'image/jpeg');
  assert.ok(Number(img.headers['content-length']) > 1000);
  const placeholder = (await request(app).get('/api/products/JNPG-MON-006').expect(200)).body.data;
  assert.equal(placeholder.imageUrl, '');
  const again = await importImages();
  assert.equal(again.stored, 0);
  assert.equal(again.linked, 0);
  const files = await mongoose.connection.db!.collection('images.files').countDocuments();
  assert.equal(files, 26); // 25 product images + 1 promotion
  await request(app).get('/api/images/000000000000000000000000').expect(404);
  await request(app).get('/api/images/not-an-id').expect(404);
});

test('GET /api/promotions returns enabled banners from MongoDB', async () => {
  const r = await request(app).get('/api/promotions').expect(200);
  assert.equal(r.body.data.length, 1);
  assert.match(r.body.data[0].imageUrl, /^\/api\/images\/[a-f0-9]{24}$/);
  await mongoose.connection.db!.collection('promotions').updateOne({ key: 'promotion-1' }, { $set: { isEnabled: false } });
  assert.equal((await request(app).get('/api/promotions').expect(200)).body.data.length, 0);
  await mongoose.connection.db!.collection('promotions').updateOne({ key: 'promotion-1' }, { $set: { isEnabled: true } });
});
