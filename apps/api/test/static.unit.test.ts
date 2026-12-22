// Static hosting (no database): the website is served from a folder named `public` with express.static,
// deep links fall back to index.html, and unknown /api paths still get a JSON 404 (never the HTML page).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { createApp } from '../src/app.js';

let publicDir = '';
before(() => {
  publicDir = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'jnpg-static-')), 'public');
  fs.mkdirSync(path.join(publicDir, 'assets'), { recursive: true });
  fs.writeFileSync(path.join(publicDir, 'index.html'), '<!doctype html><title>JNPG IT</title><div id="root"></div>');
  fs.writeFileSync(path.join(publicDir, 'assets', 'app.js'), 'console.log(1)');
});
after(() => fs.rmSync(path.dirname(publicDir), { recursive: true, force: true }));

test('express.static serves files from the public folder', async () => {
  const app = createApp({ publicDir });
  const js = await request(app).get('/assets/app.js').expect(200);
  assert.match(js.headers['content-type'], /javascript/);
  assert.match((await request(app).get('/').expect(200)).text, /<div id="root">/);
});

test('SPA deep links return index.html (/, /products, /admin/products/new, /admin/products/:id/edit)', async () => {
  const app = createApp({ publicDir });
  for (const p of ['/products', '/admin/products', '/admin/products/new', '/admin/products/0123456789abcdef01234567/edit']) {
    const r = await request(app).get(p).expect(200);
    assert.match(r.headers['content-type'], /text\/html/, p);
  }
});

test('unknown API routes stay a JSON 404 and are not swallowed by the SPA fallback', async () => {
  const app = createApp({ publicDir });
  const r = await request(app).get('/api/does-not-exist').expect(404);
  assert.match(r.headers['content-type'], /application\/json/);
  assert.equal(r.body.error.code, 'NOT_FOUND');
});

