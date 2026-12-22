// R05-FIX-03 smart search against a REAL MongoDB: acceptance table through the public API, filters + sorting,
// autocomplete, admin-created/edited products, DB-stored aliases, injection attempts and latency before/after.
// Own database `jnpg_test_search` (drop guard below).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import request from 'supertest';
import mongoose from 'mongoose';
import { connectDb, disconnectDb } from '../src/config/db.js';
import { createApp } from '../src/app.js';
import { seed } from '../src/seed/run.js';
import { applyValidators } from '../src/seed/validators.js';
import { applySearchAliases } from '../src/seed/searchAliases.js';
import { createAdmin } from '../src/seed/createAdmin.js';
import { Category } from '../src/models/Category.js';
import { Product } from '../src/models/Product.js';
import { listProducts } from '../src/services/catalog.js';
import { invalidateSearchIndex } from '../src/services/search.js';

const TEST_DB = 'jnpg_test_search';
const uri = process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017/?replicaSet=rs0&directConnection=true';
const app = createApp();
const ADMIN = { username: 'search-admin', password: `T3st-${crypto.randomBytes(9).toString('base64url')}` };
const adminAgent = request.agent(app);
let csrf = '';

async function dropTestDatabase() {
  const name = mongoose.connection.db?.databaseName;
  if (name !== TEST_DB || !/_test_/.test(name)) throw new Error(`refusing to drop database "${name}"`);
  await mongoose.connection.dropDatabase();
}
const find = async (q: string, extra = '') => (await request(app).get(`/api/products?q=${encodeURIComponent(q)}&limit=48${extra}`).expect(200)).body;
const slugs = (body: { data: { category: { slug: string } | null }[] }) => [...new Set(body.data.map((p) => p.category?.slug))];

before(async () => {
  await connectDb(uri, TEST_DB);
  await dropTestDatabase();
  await seed();
  await applyValidators();
  await Promise.all(mongoose.modelNames().map((m) => mongoose.model(m).syncIndexes()));
  await createAdmin(ADMIN.username, ADMIN.password);
  csrf = (await adminAgent.post('/api/auth/login').send(ADMIN).expect(200)).body.data.csrfToken;
});
after(async () => { await dropTestDatabase(); await disconnectDb(); });

test('S1 acceptance table (Owner spec) via GET /api/products?q=', async () => {
  const counts = Object.fromEntries(await Promise.all(['monitors', 'keyboards', 'mice', 'headsets', 'microphones'].map(async (s) => {
    const cat = await Category.findOne({ slug: s }).lean();
    return [s, await Product.countDocuments({ categoryId: cat!._id, isActive: true })] as const;
  })));
  const table: [string, string][] = [
    ['จอ', 'monitors'], ['หน้าจอ', 'monitors'], ['monitor', 'monitors'], ['moniter', 'monitors'],
    ['คีย์บอร์ด', 'keyboards'], ['คีย์บอด', 'keyboards'], ['คีบอร์ด', 'keyboards'], ['keybord', 'keyboards'], ['แป้นพิมพ์', 'keyboards'],
    ['เม้า', 'mice'], ['mouse', 'mice'], ['หูฟัง', 'headsets'], ['ไมค์', 'microphones'],
  ];
  const rows: string[] = [];
  for (const [q, slug] of table) {
    const b = await find(q);
    const [legacyTotal] = await legacyRegexSearch(q);
    rows.push(`${q}: before ${legacyTotal} → after ${b.meta.total} ${slugs(b).join(',')}`);
    assert.deepEqual(slugs(b), [slug], q);
    assert.equal(b.meta.total, counts[slug], q);
  }
  const g = await find('Gigabyte');
  assert.ok(g.meta.total >= 1 && g.data.every((p: { brand: string }) => p.brand === 'Gigabyte'));
  const mk = await find('MK770');
  assert.equal(mk.meta.total, 1); assert.match(mk.data[0].name, /MK770/);
  assert.equal((await find('คำที่ไม่เกี่ยวข้อง')).meta.total, 0);
  console.log(`SEARCH_ACCEPTANCE ${JSON.stringify(rows)}`);
});

test('S2 search + category filter + sorting + paging', async () => {
  assert.equal((await find('จอ', '&category=keyboards')).meta.total, 0);
  const kb = await find('rgb', '&category=keyboards');
  assert.ok(kb.meta.total > 0 && slugs(kb).every((s) => s === 'keyboards'));
  const asc = (await find('คีย์บอร์ด', '&sort=price_asc')).data.map((p: { priceSatang: number }) => p.priceSatang);
  assert.deepEqual(asc, [...asc].sort((a, b) => a - b));
  const desc = (await find('คีย์บอร์ด', '&sort=price_desc')).data.map((p: { priceSatang: number }) => p.priceSatang);
  assert.deepEqual(desc, [...desc].sort((a, b) => b - a));
  const p1 = (await request(app).get('/api/products?q=keyboard&limit=2&page=1').expect(200)).body;
  const p2 = (await request(app).get('/api/products?q=keyboard&limit=2&page=2').expect(200)).body;
  assert.equal(p1.meta.total, p2.meta.total); assert.notEqual(p1.data[0].id, p2.data[0].id);
  // no q: unchanged listing behaviour
  const all = (await request(app).get('/api/products?limit=48').expect(200)).body;
  assert.equal(all.meta.total, await Product.countDocuments({ isActive: true }));
});

test('S3 relevance: exact SKU / name first', async () => {
  const sku = (await Product.findOne({ name: /MK770/ }).lean())!.sku;
  assert.equal((await find(sku)).data[0].sku, sku);
  const r = await find('Gigabyte 240Hz');
  assert.match(r.data[0].name, /Gigabyte.*240Hz/);
});

test('S4 autocomplete endpoint uses the same engine', async () => {
  const s = (await request(app).get(`/api/products/suggest?q=${encodeURIComponent('คีย์บอด')}`).expect(200)).body.data;
  assert.ok(s.length > 0 && s.length <= 6 && s.every((x: { category: string }) => x.category === 'Keyboards'));
  await request(app).get('/api/products/suggest').expect(400);
  await request(app).get('/api/products/suggest?q[$ne]=1').expect(400);
});

test('S5 products added / edited in Admin are searchable immediately (incl. DB-stored keywords)', async () => {
  const cat = await Category.findOne({ slug: 'keyboards' }).lean();
  const body = { sku: 'JNPG-TST-SRCH', name: 'Zorblax Ultra Board', brand: 'Zorblax', description: 'ทดสอบการค้นหา', specs: [], priceSatang: 99900, stock: 3, categoryId: String(cat!._id), searchKeywords: ['คีย์บอร์ดซอร์แบล็กซ์'] };
  const id = (await adminAgent.post('/api/admin/products').set('x-csrf-token', csrf).send(body).expect(201)).body.data.id;
  assert.equal((await find('zorblax')).data[0].id, id);
  assert.equal((await find('ซอร์แบล็กซ์')).data[0]?.id, id, 'keyword stored in DB is searchable');
  await adminAgent.patch(`/api/admin/products/${id}`).set('x-csrf-token', csrf).send({ name: 'Quuxly Pro Board' }).expect(200);
  assert.equal((await find('quuxly')).data[0].id, id);
  assert.equal((await find('zorblax pro')).meta.total, 1); // brand still Zorblax + "pro" from new name
  await adminAgent.delete(`/api/admin/products/${id}`).set('x-csrf-token', csrf).expect(200); // hard delete
  assert.equal((await find('quuxly')).meta.total, 0, 'deleted product leaves search results');
});

test('S6 category aliases live in MongoDB and are editable from Admin (no code change)', async () => {
  assert.equal((await find('กล้องเว็บแคม')).meta.total, 0);
  const cat = await Category.findOne({ slug: 'microphones' }).lean();
  await adminAgent.patch(`/api/admin/categories/${cat!._id}`).set('x-csrf-token', csrf)
    .send({ searchAliases: [...(cat!.searchAliases ?? []), 'กล้องเว็บแคม'] }).expect(200);
  assert.deepEqual(slugs(await find('กล้องเว็บแคม')), ['microphones']);
  // alias script is additive: does not overwrite an existing (edited) alias list
  const r = await applySearchAliases(true);
  assert.ok(r.every((x) => x.action === 'kept'));
  assert.ok((await Category.findById(cat!._id).lean())!.searchAliases!.includes('กล้องเว็บแคม'));
});

test('S7 security: NoSQL / regex injection and odd input', async () => {
  await request(app).get('/api/products?q[$ne]=x').expect(400);
  await request(app).get('/api/products?q[$regex]=.*').expect(400);
  await request(app).get(`/api/products?q=${'a'.repeat(101)}`).expect(400);
  for (const q of ['.*', '.+', '^', '[', '(', '\\', '{"$gt":""}', '$where', '(a+)+$', '   ', '!!!', '<script>']) {
    const t0 = performance.now();
    const b = (await request(app).get(`/api/products?q=${encodeURIComponent(q)}`).expect(200)).body;
    assert.ok(performance.now() - t0 < 1000, q);
    if (q !== '(a+)+$') assert.equal(b.meta.total, q.trim() ? 0 : await Product.countDocuments({ isActive: true }), q);
  }
  assert.equal((await find('  MK770 !!! ')).meta.total, 1);
});

/** The pre-FIX-03 implementation, reproduced verbatim for the latency comparison only. */
async function legacyRegexSearch(q: string) {
  const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  const filter = { isActive: true, $or: [{ name: rx }, { brand: rx }, { sku: rx }, { description: rx }] };
  return Promise.all([Product.countDocuments(filter), Product.find(filter).sort({ name: 1 }).limit(12).populate('categoryId', 'name slug').lean()]);
}
const pct = (xs: number[], p: number) => { const s = [...xs].sort((a, b) => a - b); return +s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))].toFixed(1); };

test('S8 latency before (regex) vs after (smart search)', async () => {
  const queries = ['คีย์บอร์ด', 'monitor', 'Gigabyte', 'MK770', 'หูฟัง', 'mouse'];
  const N = 5;
  const before: number[] = []; const afterWarm: number[] = []; const afterCold: number[] = [];
  for (let i = 0; i < N; i++) for (const q of queries) { const t = performance.now(); await legacyRegexSearch(q); before.push(performance.now() - t); }
  for (let i = 0; i < N; i++) for (const q of queries) { const t = performance.now(); await listProducts({ q, page: 1, limit: 12 }); afterWarm.push(performance.now() - t); }
  for (let i = 0; i < 3; i++) { invalidateSearchIndex(); const t = performance.now(); await listProducts({ q: 'monitor', page: 1, limit: 12 }); afterCold.push(performance.now() - t); }
  const result = {
    samples: before.length, before: { p50: pct(before, 50), p95: pct(before, 95) },
    after: { p50: pct(afterWarm, 50), p95: pct(afterWarm, 95) }, afterColdIndexRebuild: { p50: pct(afterCold, 50), max: pct(afterCold, 100) },
  };
  console.log(`SEARCH_BENCH ${JSON.stringify(result)}`);
  if (process.env.SEARCH_BENCH_OUT) fs.writeFileSync(process.env.SEARCH_BENCH_OUT, JSON.stringify(result, null, 2));
  assert.ok(result.after.p95 < 2000);
});
