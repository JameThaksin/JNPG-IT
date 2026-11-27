// JNPG-R05-FIX-03 smart product search.
// Atlas Search ($search) needs a search index managed in Atlas and does not handle Thai spelling variants
// (e.g. คีย์บอร์ด / คีย์บอด / คีบอร์ด) well. The catalogue is small (tens to a few thousand items), so the
// engine below keeps a compact in-memory index of active products built from MongoDB and refreshed on
// every admin write (and at most every INDEX_TTL_MS for multi-instance safety). Synonyms/aliases live in
// MongoDB (categories.searchAliases, products.searchKeywords) so new words need no code change.
// No user input is ever turned into a RegExp or a query operator.
import { Types } from 'mongoose';
import { Category } from '../models/Category.js';
import { Product } from '../models/Product.js';

const INDEX_TTL_MS = 60_000;
export const MAX_QUERY_LEN = 100;

/** Thai/English normalisation: NFC, lowercase, drop tone marks, drop silent letters (consonant+์), maitaikhu. */
export function normalize(s: string): string {
  return s
    .normalize('NFC')
    .toLowerCase()
    .replace(/[ก-ฮ][ิุ]?์/g, '') // silent consonant (+ optional vowel) + thanthakhat: ร์ ย์ ส์ ทร์ ...
    .replace(/[็-๎]/g, '') // tone marks, maitaikhu, remaining thanthakhat etc.
    .replace(/\s+/g, ' ')
    .trim();
}

/** Split into word tokens (letters, digits, combining marks). Everything else is a separator. */
export function tokenize(s: string): string[] {
  return normalize(s).split(/[^\p{L}\p{N}\p{M}]+/u).filter(Boolean);
}

const compact = (s: string) => normalize(s).replace(/[^\p{L}\p{N}\p{M}]+/gu, '');

/** Damerau-Levenshtein (optimal string alignment) with early exit above max. */
export function editDistance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const A = [...a]; const B = [...b];
  let prev2: number[] = []; let prev = Array.from({ length: B.length + 1 }, (_, j) => j);
  for (let i = 1; i <= A.length; i++) {
    const cur = [i]; let rowMin = i;
    for (let j = 1; j <= B.length; j++) {
      const cost = A[i - 1] === B[j - 1] ? 0 : 1;
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && A[i - 1] === B[j - 2] && A[i - 2] === B[j - 1]) v = Math.min(v, prev2[j - 2] + 1);
      cur[j] = v; if (v < rowMin) rowMin = v;
    }
    if (rowMin > max) return max + 1;
    prev2 = prev; prev = cur;
  }
  return prev[B.length];
}

type FieldKey = 'sku' | 'name' | 'brand' | 'keywords' | 'category' | 'specs' | 'description';
/** Field weights: identifiers and names beat descriptions. */
const WEIGHT: Record<FieldKey, number> = { sku: 10, name: 8, brand: 7, keywords: 6, category: 6, specs: 2, description: 2 };
/** Long-text fields only take substring hits for longer tokens (Thai has no spaces; short tokens are noisy). */
const LONG_TEXT: ReadonlySet<FieldKey> = new Set(['specs', 'description']);

interface Field { text: string; terms: string[] }
export interface IndexedProduct {
  id: string; name: string; sku: string; brand: string; priceSatang: number; createdAt: number;
  categoryId: string; categoryName: string; categorySlug: string; imageFileId: string | null;
  skuCompact: string; nameNorm: string;
  fields: Record<FieldKey, Field>;
}

function field(parts: string[]): Field {
  const text = parts.map(normalize).join(' | ');
  const terms = new Set<string>();
  for (const p of parts) {
    const n = normalize(p);
    if (n) terms.add(n); // whole phrase (aliases like "หน้าจอ", "แป้นพิมพ์")
    for (const t of tokenize(p)) terms.add(t);
  }
  return { text, terms: [...terms] };
}

let cache: { at: number; items: IndexedProduct[] } | null = null;
let building: Promise<IndexedProduct[]> | null = null;

/** Called by admin CRUD after any product/category write so search sees changes immediately. */
export function invalidateSearchIndex(): void { cache = null; }

async function build(): Promise<IndexedProduct[]> {
  const [cats, prods] = await Promise.all([
    Category.find({ isActive: true }, { name: 1, slug: 1, description: 1, searchAliases: 1 }).lean(),
    Product.find({ isActive: true }, { sku: 1, name: 1, brand: 1, description: 1, specs: 1, searchKeywords: 1, priceSatang: 1, categoryId: 1, imageFileId: 1, createdAt: 1 }).lean(),
  ]);
  const catMap = new Map(cats.map((c) => [String(c._id), c]));
  return prods.flatMap((p) => {
    const c = catMap.get(String(p.categoryId));
    // product in an inactive category is not listed on the storefront either
    return c ? [indexProduct({ ...p, id: String(p._id), imageFileId: p.imageFileId ? String(p.imageFileId) : null }, { ...c, id: String(c._id) })] : [];
  });
}

export interface IndexInputProduct { id: string; sku: string; name: string; brand: string; description: string; specs?: string[] | null; searchKeywords?: string[] | null; priceSatang: number; imageFileId?: string | null; createdAt?: Date | string | null }
export interface IndexInputCategory { id: string; name: string; slug: string; description?: string | null; searchAliases?: string[] | null }

/** Pure: build the searchable form of one product (exported for unit tests). */
export function indexProduct(p: IndexInputProduct, c: IndexInputCategory): IndexedProduct {
  return {
    id: p.id, name: p.name, sku: p.sku, brand: p.brand, priceSatang: p.priceSatang,
    createdAt: p.createdAt ? new Date(p.createdAt).getTime() : 0,
    categoryId: c.id, categoryName: c.name, categorySlug: c.slug, imageFileId: p.imageFileId ?? null,
    skuCompact: compact(p.sku), nameNorm: normalize(p.name),
    fields: {
      sku: field([p.sku]), name: field([p.name]), brand: field([p.brand]),
      keywords: field(p.searchKeywords ?? []),
      category: field([c.name, c.slug, ...(c.searchAliases ?? [])]),
      specs: field(p.specs ?? []), description: field([p.description, c.description ?? '']),
    },
  };
}

export async function getIndex(): Promise<IndexedProduct[]> {
  if (cache && Date.now() - cache.at < INDEX_TTL_MS) return cache.items;
  if (!building) {
    building = build()
      .then((items) => { cache = { at: Date.now(), items }; return items; })
      .finally(() => { building = null; });
  }
  return building;
}

/** Score of one query token against one field, 0 = no match. */
function matchField(tok: string, key: FieldKey, f: Field): number {
  const len = [...tok].length;
  let best = 0;
  for (const term of f.terms) {
    if (term === tok) return 1;
    if (len >= (LONG_TEXT.has(key) ? 4 : 2) && term.startsWith(tok)) best = Math.max(best, 0.8);
  }
  if (best < 0.6 && len >= (LONG_TEXT.has(key) ? 4 : 3) && f.text.includes(tok)) best = 0.6;
  if (best === 0 && len >= 4 && !LONG_TEXT.has(key)) {
    const max = len >= 8 ? 2 : 1;
    for (const term of f.terms) {
      if (editDistance(tok, term, max) <= max) { best = 0.45; break; }
      // typo inside a longer term's prefix, e.g. "keybo" vs "keyboard"
      if (term.length > len && editDistance(tok, term.slice(0, len), max) <= max && len >= 5) { best = Math.max(best, 0.35); }
    }
  }
  return best;
}

/** Weighted score at or above which a hit counts as strong (a full category/keyword match = 6 per token). */
const RELEVANCE_STRONG = 5;
/** Keep hits scoring at least this fraction of the best hit. */
const RELEVANCE_KEEP = 0.4;

export interface Hit { item: IndexedProduct; score: number }

/** Every token must match some field (AND). Score = sum over tokens of the best weighted field match + exact bonuses. */
export function rank(items: IndexedProduct[], q: string): Hit[] {
  const tokens = [...new Set(tokenize(q))].slice(0, 8);
  if (tokens.length === 0) return [];
  const qCompact = compact(q);
  const qNorm = normalize(q);
  const hits: Hit[] = [];
  for (const item of items) {
    let score = 0;
    let ok = true;
    for (const tok of tokens) {
      let best = 0;
      for (const key of Object.keys(WEIGHT) as FieldKey[]) {
        const m = matchField(tok, key, item.fields[key]);
        if (m) best = Math.max(best, m * WEIGHT[key]);
      }
      if (!best) { ok = false; break; }
      score += best;
    }
    if (!ok) continue;
    if (qCompact && item.skuCompact === qCompact) score += 100;
    if (item.nameNorm === qNorm) score += 50;
    else if (item.nameNorm.startsWith(qNorm)) score += 10;
    hits.push({ item, score });
  }
  hits.sort((a, b) => b.score - a.score || a.item.name.localeCompare(b.item.name));
  // Relevance cut-off: when there are strong hits (name/brand/category/keyword), drop weak description-only
  // mentions (e.g. a microphone whose description mentions a "monitor" jack when the user searched "monitor").
  const top = hits[0]?.score ?? 0;
  return top >= RELEVANCE_STRONG ? hits.filter((h) => h.score >= top * RELEVANCE_KEEP) : hits;
}

export type SearchSort = 'relevance' | 'name' | 'price_asc' | 'price_desc' | 'newest';

export async function searchProductIds(q: string, opts: { categoryId?: Types.ObjectId | string; sort: SearchSort }): Promise<string[]> {
  let items = await getIndex();
  if (opts.categoryId) { const cid = String(opts.categoryId); items = items.filter((i) => i.categoryId === cid); }
  const hits = rank(items, q);
  const cmp: Record<Exclude<SearchSort, 'relevance'>, (a: Hit, b: Hit) => number> = {
    name: (a, b) => a.item.name.localeCompare(b.item.name),
    price_asc: (a, b) => a.item.priceSatang - b.item.priceSatang || a.item.name.localeCompare(b.item.name),
    price_desc: (a, b) => b.item.priceSatang - a.item.priceSatang || a.item.name.localeCompare(b.item.name),
    newest: (a, b) => b.item.createdAt - a.item.createdAt,
  };
  if (opts.sort !== 'relevance') hits.sort(cmp[opts.sort]);
  return hits.map((h) => h.item.id);
}

export interface Suggestion { sku: string; name: string; brand: string; category: string; imageUrl: string }

export async function suggest(q: string, limit = 6): Promise<Suggestion[]> {
  return rank(await getIndex(), q).slice(0, limit).map(({ item }) => ({
    sku: item.sku, name: item.name, brand: item.brand, category: item.categoryName,
    imageUrl: item.imageFileId ? `/api/images/${item.imageFileId}` : '',
  }));
}
