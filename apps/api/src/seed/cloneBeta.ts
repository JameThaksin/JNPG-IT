/**
 * R07-BETA: copy the catalogue from the source DB (default jnpg_dev, READ ONLY) into jnpg_beta.
 * Copies categories (incl. searchAliases), products, promotions and GridFS images. Never copies orders, carts,
 * sessions or admin users: create the beta admin afterwards with `MONGODB_DB_NAME=jnpg_beta npm run admin:create -- <user>`.
 * Refuses any target other than jnpg_beta, and refuses a non-empty target unless --replace is given.
 *   npm run db:clone-beta            (dry run: prints counts)
 *   npm run db:clone-beta -- --apply
 */
import mongoose from 'mongoose';
import { loadEnv } from '../config/env.js';
import { applyValidators } from './validators.js';

const env = loadEnv();
const SOURCE = process.env.CLONE_SOURCE_DB ?? 'jnpg_dev';
const TARGET = 'jnpg_beta';
const COLLS = ['categories', 'products', 'promotions', 'images.files', 'images.chunks'];
const apply = process.argv.includes('--apply');
const replace = process.argv.includes('--replace');

await mongoose.connect(env.MONGODB_URI, { dbName: TARGET, serverSelectionTimeoutMS: 10000 });
try {
  const client = mongoose.connection.getClient();
  const src = client.db(SOURCE); const dst = mongoose.connection.db!;
  if (dst.databaseName !== TARGET || SOURCE === TARGET) throw new Error('target mismatch');
  const counts = async (db: typeof src) => Object.fromEntries(await Promise.all(COLLS.map(async (c) => [c, await db.collection(c).countDocuments()] as const)));
  const before = await counts(src);
  const dstNow = await counts(dst);
  console.log(`[clone-beta] source ${SOURCE}: ${JSON.stringify(before)}`);
  console.log(`[clone-beta] target ${TARGET} now: ${JSON.stringify(dstNow)}`);
  const nonEmpty = Object.values(dstNow).some((n) => n > 0);
  if (!apply) { console.log('[clone-beta] DRY RUN (use --apply)'); }
  else if (nonEmpty && !replace) { throw new Error(`${TARGET} is not empty; rerun with --replace to rebuild the catalogue`); }
  else {
    for (const c of COLLS) {
      if (replace) await dst.collection(c).deleteMany({});
      const docs = await src.collection(c).find().toArray();
      if (docs.length) await dst.collection(c).insertMany(docs, { ordered: true });
    }
    await import('../models/Category.js'); await import('../models/Product.js'); await import('../models/Promotion.js');
    await import('../models/Order.js'); await import('../models/Cart.js'); await import('../models/Session.js'); await import('../models/AdminUser.js');
    await Promise.all(mongoose.modelNames().map((m) => mongoose.model(m).syncIndexes()));
    await applyValidators();
    const after = await counts(dst);
    const srcAfter = await counts(src);
    console.log(`[clone-beta] target ${TARGET} after: ${JSON.stringify(after)}`);
    console.log(`[clone-beta] copy matches source: ${JSON.stringify(after) === JSON.stringify(before)}; source unchanged: ${JSON.stringify(srcAfter) === JSON.stringify(before)}`);
  }
} finally { await mongoose.disconnect(); }
