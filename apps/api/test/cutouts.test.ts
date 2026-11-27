// Cut-out image switch + rollback against a REAL MongoDB (no mocks). Uses its own database
// `jnpg_test_cutouts` so it can run in parallel with api.test.ts.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { connectDb, disconnectDb } from '../src/config/db.js';
import { seed } from '../src/seed/run.js';
import { importImages } from '../src/seed/images.js';
import { applyCutouts, rollbackCutouts } from '../src/seed/cutouts.js';
import { Product } from '../src/models/Product.js';
import { bucket } from '../src/services/images.js';

const TEST_DB = 'jnpg_test_cutouts';
const uri = process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017/?replicaSet=rs0&directConnection=true';

async function dropTestDatabase() {
  const name = mongoose.connection.db?.databaseName;
  if (name !== TEST_DB || !/_test_/.test(name)) throw new Error(`refusing to drop database "${name}"`);
  await mongoose.connection.dropDatabase();
}

before(async () => { await connectDb(uri, TEST_DB); await dropTestDatabase(); await seed(); await importImages(); });
after(async () => { await dropTestDatabase(); await disconnectDb(); });

test('cut-outs switch product images, are idempotent, and roll back without deleting', async () => {
  const originals = new Map((await Product.find({ imageFileId: { $ne: null } }).lean()).map((p) => [p.sku, String(p.imageFileId)]));
  assert.equal(originals.size, 25);

  const first = await applyCutouts();
  assert.equal(first.stored, 25);
  assert.equal(first.switched, 25);
  const again = await applyCutouts();
  assert.equal(again.stored, 0);
  assert.equal(again.switched, 0);
  assert.equal(await bucket().find({}).toArray().then((f) => f.length), 26 + 25);

  for (const p of await Product.find({ imageFileId: { $ne: null } }).lean()) {
    const f = await bucket().find({ _id: p.imageFileId! }).next();
    assert.equal(f?.metadata?.contentType, 'image/webp', p.sku);
    assert.equal(String(f?.metadata?.variantOf), originals.get(p.sku), p.sku);
  }

  const rb = await rollbackCutouts();
  assert.equal(rb.restored, 25);
  for (const p of await Product.find({ imageFileId: { $ne: null } }).lean()) assert.equal(String(p.imageFileId), originals.get(p.sku), p.sku);
  assert.equal((await rollbackCutouts()).restored, 0);
  assert.equal(await bucket().find({}).toArray().then((f) => f.length), 51, 'nothing deleted');
});
