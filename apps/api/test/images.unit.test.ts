// Unit tests that need no database.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { sniffImageType } from '../src/services/images.js';
import { products, categories, promotions } from '../src/seed/data.js';
import { DEFAULT_ASSETS } from '../src/seed/images.js';

test('sniffImageType detects JPEG, PNG, WebP and rejects others', () => {
  assert.equal(sniffImageType(Buffer.from([0xff, 0xd8, 0xff, 0xe0])), 'image/jpeg');
  assert.equal(sniffImageType(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])), 'image/png');
  assert.equal(sniffImageType(Buffer.from('RIFF\0\0\0\0WEBPVP8 ', 'ascii')), 'image/webp');
  assert.equal(sniffImageType(Buffer.from('<svg></svg>')), null);
  assert.equal(sniffImageType(Buffer.from('GIF89a')), null);
});

test('seed data: 30 unique SKUs, 5 categories, integer satang, sample stock incl. out-of-stock', () => {
  assert.equal(products.length, 30);
  assert.equal(new Set(products.map((p) => p.sku)).size, 30);
  assert.equal(categories.length, 5);
  for (const c of categories) assert.equal(products.filter((p) => p.category === c.slug).length, 6, c.slug);
  assert.ok(products.every((p) => Number.isInteger(p.priceSatang) && p.priceSatang > 0));
  assert.ok(products.some((p) => p.stock === 0) && products.some((p) => p.stock > 0));
  assert.equal(products.filter((p) => p.dataSource === 'fictional').length, 5);
  assert.ok(products.filter((p) => p.dataSource === 'fictional').every((p) => p.image === null));
});

test('every referenced seed image exists and is a real image', () => {
  for (const p of products.filter((x) => x.image)) {
    const buf = fs.readFileSync(path.join(DEFAULT_ASSETS, 'products', p.image!));
    assert.ok(sniffImageType(buf), p.image!);
  }
  for (const pr of promotions) assert.ok(sniffImageType(fs.readFileSync(path.join(DEFAULT_ASSETS, 'promotions', pr.image))));
  assert.equal(new Set(products.filter((p) => p.image).map((p) => p.image)).size, 25, 'each image used once');
});
