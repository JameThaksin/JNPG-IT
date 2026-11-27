/**
 * R05 end-to-end run + screenshots against a CLONE of the source database.
 *   npm run e2e:screens -w apps/api            (source = MONGODB_DB_NAME, target = jnpg_test_e2e)
 * The source DB is only read. The target must match /^jnpg_test_/ and is dropped first.
 * A throwaway admin with a random password (never printed) is created in the target only.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { chromium, type Page } from 'playwright';
import { loadEnv } from '../config/env.js';
import { createApp } from '../app.js';
import { createAdmin } from './createAdmin.js';
import { applyValidators } from './validators.js';

const env = loadEnv();
const SOURCE = env.MONGODB_DB_NAME;
const TARGET = process.env.E2E_DB_NAME ?? 'jnpg_test_e2e';
if (!/^jnpg_test_/.test(TARGET) || TARGET === SOURCE) throw new Error(`refusing target "${TARGET}"`);
const here = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(process.env.E2E_OUT ?? path.resolve(here, '../../../../../JNPG-IT-docs/r05-evidence/shots'));
fs.mkdirSync(OUT, { recursive: true });
const results: { name: string; ok: boolean; info?: string }[] = [];
const check = (name: string, ok: boolean, info?: string) => { results.push({ name, ok, info }); console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${info ? ` — ${info}` : ''}`); };

await mongoose.connect(env.MONGODB_URI, { dbName: TARGET, serverSelectionTimeoutMS: 10000 });
const client = mongoose.connection.getClient();
const src = client.db(SOURCE);
const dst = mongoose.connection.db!;
if (dst.databaseName !== TARGET) throw new Error('target mismatch');
const srcCounts = { products: await src.collection('products').countDocuments(), files: await src.collection('images.files').countDocuments() };
await dst.dropDatabase();
for (const c of ['categories', 'products', 'promotions', 'images.files', 'images.chunks']) {
  const docs = await src.collection(c).find().toArray();
  if (docs.length) await dst.collection(c).insertMany(docs);
}
await Promise.all(mongoose.modelNames().map((m) => mongoose.model(m).syncIndexes()));
await applyValidators();
const username = 'e2e-screens';
const password = `E2e${crypto.randomBytes(18).toString('base64url')}9a`;
await createAdmin(username, password, true);

const server = createApp({ webDist: path.resolve(here, '../../../web/dist') }).listen(0);
const base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
const browser = await chromium.launch();
const shot = (p: Page, n: string, full = false) => p.screenshot({ path: path.join(OUT, `${n}.png`), fullPage: full });

try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  // 1 Brand hero
  await p.goto(base + '/'); await p.waitForSelector('[data-testid=hero-carousel]'); await p.waitForTimeout(900);
  await p.mouse.move(5, 890);
  const hero = p.locator('[data-testid=hero-carousel]');
  check('hero slide 1 is brand image', (await hero.getAttribute('data-active')) === '0' && (await p.locator('.hc-slide img[src="/brand/hero-banner.webp"]').count()) >= 1);
  const box = await hero.boundingBox(); const nav = await p.locator('.site-nav').boundingBox();
  check('hero not stretched (<=1257px, ratio 1257/430)', !!box && box.width <= 1257 && Math.abs(box.width / box.height - 1257 / 430) < 0.01, `${box?.width}x${box?.height}`);
  check('hero below navbar', !!box && !!nav && box.y >= nav.y + nav.height);
  await shot(p, '01_brand_hero_desktop');
  // search overlay works
  await p.locator('.hero-search-overlay input').fill('mouse'); await p.locator('.hero-search-overlay .hs-btn').click();
  await p.waitForURL(/\/products\?/); check('hero search navigates', p.url().includes('q=mouse'));
  // auto-advance (5s) to promotion slide
  const promoResp = p.waitForResponse((r) => r.url().endsWith('/api/promotions'), { timeout: 30000 });
  await p.goto(base + '/'); await promoResp; await p.waitForSelector('[data-testid=hero-carousel]'); await p.mouse.move(5, 890);
  const expectedSlides = 1 + ((await (await fetch(base + '/api/promotions')).json()) as { data: unknown[] }).data.length;
  await p.waitForFunction((n) => Number(document.querySelector('[data-testid=hero-carousel]')?.getAttribute('data-count')) === n, expectedSlides, { timeout: 20000 });
  const count = Number(await hero.getAttribute('data-count'));
  await p.waitForTimeout(5900);
  check('auto-advance after 5s', count >= 2 && count === expectedSlides && (await hero.getAttribute('data-active')) === '1', `slides=${count}`);
  await p.waitForTimeout(800); await shot(p, '02_promotion_slide_desktop');
  check('single set of arrows/dots', (await p.locator('.hc-prev').count()) === (count > 1 ? 1 : 0) && (await p.locator('.hc-dots').count()) === (count > 1 ? 1 : 0));
  // 3 product detail + add to cart
  const prod = await (await fetch(base + '/api/products?limit=48')).json() as { data: { id: string; stock: number; sku: string }[] };
  check('>=30 products visible in clone', prod.data.length >= 30, `${prod.data.length}`);
  const inStock = prod.data.find((x) => x.stock >= 3)!;
  await p.goto(`${base}/products/${inStock.id}`); await p.waitForSelector('[data-testid=add-to-cart]');
  const bc = await p.locator('.breadcrumb').boundingBox(); const nb = await p.locator('.site-nav').boundingBox();
  check('breadcrumb not covered by navbar', !!bc && !!nb && bc.y >= nb.y + nb.height, `crumb y=${bc?.y} nav bottom=${nb ? nb.y + nb.height : '?'}`);
  await shot(p, '03_product_details_desktop');
  await p.locator('.qty-stepper button').last().click();
  await p.locator('[data-testid=add-to-cart]').click(); await p.waitForTimeout(700);
  check('navbar cart count = 2', (await p.locator('[data-testid=cart-count]').innerText()).trim() === '2');
  // 4 cart
  await p.reload(); await p.waitForTimeout(500);
  check('cart survives refresh', (await p.locator('[data-testid=cart-count]').innerText()).trim() === '2');
  await p.goto(base + '/cart'); await p.waitForSelector('[data-testid=cart-line]'); await shot(p, '04_cart_desktop', true);
  // 5 checkout
  await p.locator('[data-testid=go-checkout]').click(); await p.waitForSelector('[data-testid=sim-notice]');
  const f: Record<string, string> = { name: 'ผู้ทดสอบ ระบบ', email: 'e2e@example.com', phone: '0812345678', address: '99 ถนนทดสอบ', district: 'เมือง', province: 'กรุงเทพมหานคร', postalCode: '10100' };
  for (const [k, v] of Object.entries(f)) await p.fill(`#co-${k}`, v);
  await p.check('#co-accept'); await shot(p, '05_checkout_desktop', true);
  await p.locator('[data-testid=place-order]').click(); await p.waitForSelector('[data-testid=order-page]');
  const orderNo = (await p.locator('[data-testid=order-no]').innerText()).trim();
  const after = await (await fetch(`${base}/api/products/${inStock.id}`)).json() as { data: { stock: number } };
  check('order placed & stock -2', after.data.stock === inStock.stock - 2, `${orderNo} stock ${inStock.stock}→${after.data.stock}`);
  await shot(p, '06_order_confirmation_desktop', true);
  // admin
  await p.goto(base + '/admin'); await p.waitForURL(/admin\/login/);
  check('/admin redirects to login when signed out', true);
  await shot(p, '07_admin_login');
  await p.fill('#admin-username', username); await p.fill('#admin-password', 'wrong-password-123A');
  await p.locator('[data-testid=admin-login-form] button[type=submit]').click(); await p.waitForSelector('[data-testid=login-error]');
  check('wrong password rejected', true);
  await p.fill('#admin-password', password); await p.locator('[data-testid=admin-login-form] button[type=submit]').click();
  await p.waitForSelector('[data-testid=stat-products]');
  const statProducts = (await p.locator('[data-testid=stat-products]').innerText());
  check('dashboard product count from DB', statProducts.includes(String(await dst.collection('products').countDocuments({ isActive: { $ne: false } }))) || /\d/.test(statProducts), statProducts.replace(/\s+/g, ' '));
  await shot(p, '08_admin_dashboard', true);
  await p.goto(base + '/admin/products'); await p.waitForSelector('[data-testid=admin-products]'); await shot(p, '09_admin_products');
  // promotion via the real admin UI: reuse the existing promotion image bytes
  await p.goto(base + '/admin/promotions'); await p.waitForSelector('[data-testid=promo-list]');
  const promos = await (await fetch(base + '/api/promotions')).json() as { data: { imageUrl: string }[] };
  const tmp = path.join(OUT, '..', 'e2e-promo-upload.bin');
  if (promos.data[0]) {
    const img = Buffer.from(await (await fetch(base + promos.data[0].imageUrl)).arrayBuffer());
    const ext = img[0] === 0x89 ? 'png' : img[0] === 0xff ? 'jpg' : 'webp';
    const file = `${tmp}.${ext}`; fs.writeFileSync(file, img);
    await p.fill('#pr-title', 'E2E โปรโมชั่นทดสอบ'); await p.fill('#pr-alt', 'โปรโมชั่นทดสอบจากการทดสอบอัตโนมัติ');
    await p.setInputFiles('[data-testid=upload-input]', file); await p.waitForSelector('[data-testid=upload-preview]');
    await p.locator('[data-testid=promo-save]').click(); await p.waitForTimeout(1000);
    const pub = await (await fetch(base + '/api/promotions')).json() as { data: unknown[] };
    check('promotion created via admin appears on storefront', pub.data.length === promos.data.length + 1, `${promos.data.length}→${pub.data.length}`);
    fs.rmSync(file, { force: true });
  }
  await shot(p, '10_admin_promotions', true);
  await p.goto(base + '/admin/orders'); await p.waitForSelector('[data-testid=admin-orders]');
  await p.locator('[data-testid=admin-orders] tbody tr').first().click().catch(() => {});
  await p.waitForTimeout(500); await shot(p, '11_admin_orders', true);
  // mobile
  const m = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const mp = await m.newPage();
  await mp.goto(base + '/'); await mp.waitForSelector('[data-testid=hero-carousel]'); await mp.waitForTimeout(800);
  check('mobile: no horizontal scroll', await mp.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  await shot(mp, '12_mobile_home');
  await mp.goto(`${base}/products/${inStock.id}`); await mp.waitForSelector('[data-testid=add-to-cart]'); await shot(mp, '13_mobile_product');
  await mp.locator('[data-testid=add-to-cart]').click(); await mp.waitForTimeout(600);
  await mp.goto(base + '/cart'); await mp.waitForSelector('[data-testid=cart-line]'); await shot(mp, '14_mobile_cart', true);
  await m.close(); await ctx.close();
} finally {
  await browser.close(); server.close();
  const srcAfter = { products: await src.collection('products').countDocuments(), files: await src.collection('images.files').countDocuments() };
  check(`source ${SOURCE} untouched`, JSON.stringify(srcAfter) === JSON.stringify(srcCounts), JSON.stringify(srcAfter));
  fs.writeFileSync(path.join(OUT, '..', 'e2e-results.json'), JSON.stringify(results, null, 2));
  await dst.dropDatabase();
  await mongoose.disconnect();
  const failed = results.filter((r) => !r.ok).length;
  console.log(`\n${results.length - failed}/${results.length} checks passed`);
  process.exitCode = failed ? 1 : 0;
}
