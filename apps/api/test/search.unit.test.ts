// R05-FIX-03 search engine unit tests (no database): acceptance table from the Owner's spec, run on the real seed catalogue.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { categories, products } from '../src/seed/data.js';
import { editDistance, indexProduct, normalize, rank } from '../src/services/search.js';

const items = products.map((p, i) => {
  const c = categories.find((x) => x.slug === p.category)!;
  return indexProduct({ ...p, id: String(i) }, { ...c, id: c.slug });
});
const search = (q: string) => rank(items, q).map((h) => h.item);
const slugsOf = (q: string) => [...new Set(search(q).map((i) => i.categorySlug))];

const CATEGORY_CASES: [string, string][] = [
  ['จอ', 'monitors'], ['หน้าจอ', 'monitors'], ['monitor', 'monitors'], ['moniter', 'monitors'], ['MONITOR', 'monitors'],
  ['คีย์บอร์ด', 'keyboards'], ['คีย์บอด', 'keyboards'], ['คีบอร์ด', 'keyboards'], ['keybord', 'keyboards'], ['แป้นพิมพ์', 'keyboards'],
  ['เม้า', 'mice'], ['mouse', 'mice'], ['เมาส์', 'mice'], ['หูฟัง', 'headsets'], ['ไมค์', 'microphones'],
];
for (const [q, slug] of CATEGORY_CASES) {
  test(`"${q}" → only ${slug}, all of them`, () => {
    const got = slugsOf(q);
    assert.deepEqual(got, [slug], `got ${got.join(',')}`);
    assert.equal(search(q).length, products.filter((p) => p.category === slug).length);
  });
}

test('"Gigabyte" → only Gigabyte products', () => {
  const r = search('Gigabyte');
  assert.ok(r.length >= 1);
  assert.ok(r.every((i) => i.brand === 'Gigabyte'), r.map((i) => i.name).join());
  assert.equal(r.length, products.filter((p) => p.brand === 'Gigabyte').length);
});

test('"MK770" → the matching product first and only', () => {
  const r = search('MK770');
  assert.equal(r.length, 1); assert.match(r[0].name, /MK770/);
  assert.equal(search('mk770')[0].sku, r[0].sku);
});

test('unrelated words → empty', () => {
  for (const q of ['คำที่ไม่เกี่ยวข้อง', 'ตู้เย็น', 'refrigerator', 'xyzzy', 'กระทะ']) assert.equal(search(q).length, 0, q);
});

test('exact SKU ranks first; multi-word AND; spaces and punctuation ignored', () => {
  const sku = products[0].sku;
  assert.equal(search(sku)[0].sku, sku);
  assert.equal(search(`  ${sku.toLowerCase()}  `)[0].sku, sku);
  const hx = search('hyperx หูฟัง');
  assert.ok(hx.length > 0 && hx.every((i) => i.brand === 'HyperX' && i.categorySlug === 'headsets'));
  assert.deepEqual(search('  MK770!!! '), search('MK770'));
});

test('ranking: name match beats description-only match', () => {
  const r = search('Gigabyte 240Hz');
  assert.match(r[0].name, /Gigabyte.*240Hz/);
});

test('regex / operator text is treated as plain text, fast', () => {
  for (const q of ['.*', '(a+)+$', '[', '\\', '{"$ne":null}', '$where', "'; db.dropDatabase()", 'a'.repeat(100), '(((((((((('.repeat(9)]) {
    const t0 = performance.now(); const r = search(q); const ms = performance.now() - t0;
    assert.ok(ms < 50, `${q} took ${ms}ms`);
    if (q !== '(a+)+$') assert.equal(r.length, 0, q); // "(a+)+$" is just the word "a"; it must not act as a pattern
  }
  assert.equal(search('.*').length, 0);
});

test('Thai normalisation', () => {
  assert.equal(normalize('คีย์บอร์ด'), normalize('คีบอด'));
  assert.equal(normalize('เม้าส์'), normalize('เมาส์'));
  assert.equal(editDistance('keybord', 'keyboard', 2), 1);
  assert.equal(editDistance('moniter', 'monitor', 2), 1);
});
