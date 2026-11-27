import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadEnv } from '../config/env.js';
import { connectDb, disconnectDb } from '../config/db.js';
import { Product } from '../models/Product.js';
import { Promotion } from '../models/Promotion.js';
import { storeImageOnce } from '../services/images.js';
import { products, promotions } from './data.js';

const here = path.dirname(fileURLToPath(import.meta.url));
export const DEFAULT_ASSETS = path.resolve(here, '../../../../assets/seed-images');

/**
 * Imports seed images into GridFS and links them. Safe to rerun:
 * - a file is stored once per sourceKey;
 * - a product/promotion is linked only while its imageFileId is still null (never overwrites an admin's choice);
 * - nothing is deleted.
 */
export async function importImages(assetsDir = DEFAULT_ASSETS) {
  const out = { stored: 0, reused: 0, linked: 0, placeholders: 0 };
  for (const p of products) {
    if (!p.image) { out.placeholders++; continue; }
    const r = await storeImageOnce(path.join(assetsDir, 'products', p.image), `product:${p.sku}`);
    r.created ? out.stored++ : out.reused++;
    const u = await Product.updateOne({ sku: p.sku, imageFileId: null }, { $set: { imageFileId: r.id } });
    out.linked += u.modifiedCount;
  }
  for (const pr of promotions) {
    const r = await storeImageOnce(path.join(assetsDir, 'promotions', pr.image), `promotion:${pr.key}`);
    r.created ? out.stored++ : out.reused++;
    const u = await Promotion.updateOne({ key: pr.key, imageFileId: null }, { $set: { imageFileId: r.id } });
    out.linked += u.modifiedCount;
  }
  return out;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const env = loadEnv();
  await connectDb(env.MONGODB_URI, env.MONGODB_DB_NAME);
  try {
    const r = await importImages(process.argv[2] ? path.resolve(process.argv[2]) : DEFAULT_ASSETS);
    console.log(`[images] stored: ${r.stored}; already stored: ${r.reused}; newly linked: ${r.linked}; placeholders (no image): ${r.placeholders}`);
  } finally {
    await disconnectDb();
  }
}
