/**
 * JNPG-R05-FIX-03: add default search aliases to EXISTING categories (additive, idempotent).
 * Only categories that have no `searchAliases` field yet are touched, so aliases edited in Admin are never overwritten.
 * Nothing is deleted. Dry run by default; pass --apply to write.
 *   npm run db:search-aliases            (dry run)
 *   npm run db:search-aliases -- --apply
 */
import { pathToFileURL } from 'node:url';
import { loadEnv } from '../config/env.js';
import { connectDb, disconnectDb } from '../config/db.js';
import { Category } from '../models/Category.js';
import { invalidateSearchIndex } from '../services/search.js';
import { categories } from './data.js';

export async function applySearchAliases(apply: boolean): Promise<{ slug: string; action: 'set' | 'kept' | 'missing' }[]> {
  const out: { slug: string; action: 'set' | 'kept' | 'missing' }[] = [];
  for (const c of categories) {
    const doc = await Category.findOne({ slug: c.slug }, { searchAliases: 1 }).lean();
    if (!doc) { out.push({ slug: c.slug, action: 'missing' }); continue; }
    const has = Array.isArray((doc as { searchAliases?: unknown }).searchAliases) && (doc as { searchAliases: string[] }).searchAliases.length > 0;
    if (has) { out.push({ slug: c.slug, action: 'kept' }); continue; }
    if (apply) await Category.updateOne({ _id: doc._id }, { $set: { searchAliases: c.searchAliases } }, { runValidators: true });
    out.push({ slug: c.slug, action: 'set' });
  }
  invalidateSearchIndex();
  return out;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const env = loadEnv();
  const apply = process.argv.includes('--apply');
  await connectDb(env.MONGODB_URI, env.MONGODB_DB_NAME);
  try {
    const r = await applySearchAliases(apply);
    console.log(`[search-aliases] db=${env.MONGODB_DB_NAME} ${apply ? 'APPLIED' : 'DRY RUN (use --apply)'}`);
    for (const x of r) console.log(`  ${x.slug}: ${x.action}`);
  } finally { await disconnectDb(); }
}
