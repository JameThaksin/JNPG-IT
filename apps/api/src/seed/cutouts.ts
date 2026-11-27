import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { Types } from 'mongoose';
import { loadEnv } from '../config/env.js';
import { connectDb, disconnectDb } from '../config/db.js';
import { Product } from '../models/Product.js';
import { bucket, storeImageOnce } from '../services/images.js';
import { products } from './data.js';
import { DEFAULT_ASSETS } from './images.js';

/**
 * Switch product images to transparent cut-outs (assets/seed-images/products-cutout, made by
 * scripts/cutout_products.py) and back again. Nothing is ever deleted:
 * - originals stay in GridFS; each cut-out file records `metadata.variantOf` = original file id;
 * - apply only re-links a product whose image is still the original seed image (an admin's choice is kept);
 * - rollback re-links any product showing a cut-out back to its `variantOf` original.
 * Both directions are idempotent.
 */
export async function applyCutouts(assetsDir = DEFAULT_ASSETS) {
  const out = { stored: 0, reused: 0, switched: 0, skipped: 0 };
  const b = bucket();
  for (const p of products) {
    if (!p.image) continue;
    const original = await b.find({ 'metadata.sourceKey': `product:${p.sku}` }).limit(1).next();
    const file = path.join(assetsDir, 'products-cutout', p.image.replace(/\.[a-z]+$/i, '.webp'));
    if (!original || !fs.existsSync(file)) { out.skipped++; continue; }
    const r = await storeImageOnce(file, `product-cutout:${p.sku}`, { variantOf: original._id });
    r.created ? out.stored++ : out.reused++;
    const u = await Product.updateOne({ sku: p.sku, imageFileId: original._id }, { $set: { imageFileId: r.id } });
    out.switched += u.modifiedCount;
  }
  return out;
}

export async function rollbackCutouts() {
  let restored = 0;
  const cutouts = await bucket().find({ 'metadata.variantOf': { $exists: true } }).toArray();
  for (const f of cutouts) {
    const u = await Product.updateOne({ imageFileId: f._id }, { $set: { imageFileId: f.metadata!.variantOf as Types.ObjectId } });
    restored += u.modifiedCount;
  }
  return { restored };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const env = loadEnv();
  await connectDb(env.MONGODB_URI, env.MONGODB_DB_NAME);
  try {
    if (process.argv.includes('--rollback')) {
      const r = await rollbackCutouts();
      console.log(`[cutouts] rollback: products restored to original image: ${r.restored}`);
    } else {
      const r = await applyCutouts();
      console.log(`[cutouts] stored: ${r.stored}; already stored: ${r.reused}; products switched: ${r.switched}; skipped: ${r.skipped}`);
    }
  } finally {
    await disconnectDb();
  }
}
