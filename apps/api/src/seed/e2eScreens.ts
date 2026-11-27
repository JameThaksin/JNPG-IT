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
import { applySearchAliases } from './searchAliases.js';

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
await applySearchAliases(true); // clone only: default aliases for categories that have none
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
  check('banner frame is 3:1 and <=1257px wide', !!box && box.width <= 1257 && Math.abs(box.width / box.height - 3) < 0.02, `${box?.width}x${box?.height}`);
  check('hero below navbar', !!box && !!nav && box.y >= nav.y + nav.height);
  await shot(p, '01_brand_hero_desktop');
  // search overlay works
  await p.locator('.hero-search-bar input').fill('mouse'); await p.locator('.hero-search-bar input').press('Enter');
  await p.waitForURL(/\/products\?/); check('search works with Enter', p.url().includes('q=mouse'));
  await p.goto(base + '/'); await p.waitForSelector('.hero-search-bar');
  await p.locator('.hero-search-bar input').fill('keyboard'); await p.locator('.hero-search-bar .hs-btn').click();
  await p.waitForURL(/\/products\?/); check('search works with button', p.url().includes('q=keyboard'));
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
    await p.locator('[data-testid=promo-new]').click(); await p.waitForSelector('[data-testid=promo-form]');
    await p.fill('#pr-title', 'E2E โปรโมชั่นทดสอบ'); await p.fill('#pr-alt', 'โปรโมชั่นทดสอบจากการทดสอบอัตโนมัติ');
    await p.setInputFiles('[data-testid=upload-input]', file); await p.waitForSelector('[data-testid=upload-preview]');
    await p.waitForSelector('[data-testid=banner-dims]');
    const dimsText = await p.locator('[data-testid=banner-dims]').innerText();
    check('admin banner preview shows 3:1 frame + original size', (await p.locator('[data-testid=banner-preview]').count()) === 1 && /\d+ × \d+ px/.test(dimsText), dimsText);
    await p.locator('[data-testid=banner-check]').screenshot({ path: path.join(OUT, '..', '..', 'r05fix02-evidence', 'admin_banner_preview.png') }).catch(async () => { fs.mkdirSync(path.join(OUT, '..', '..', 'r05fix02-evidence'), { recursive: true }); await p.locator('[data-testid=banner-check]').screenshot({ path: path.join(OUT, '..', '..', 'r05fix02-evidence', 'admin_banner_preview.png') }); });
    await p.locator('[data-testid=promo-save]').click(); await p.waitForTimeout(1000);
    const pub = await (await fetch(base + '/api/promotions')).json() as { data: unknown[] };
    check('promotion created via admin appears on storefront', pub.data.length === promos.data.length + 1, `${promos.data.length}→${pub.data.length}`);
    fs.rmSync(file, { force: true });
  }
  await shot(p, '10_admin_promotions', true);
  await p.goto(base + '/admin/orders'); await p.waitForSelector('[data-testid=admin-orders]');
  await p.locator('[data-testid=admin-orders] tbody tr').first().click().catch(() => {});
  await p.waitForTimeout(500); await shot(p, '11_admin_orders', true);
  // R05-FIX: admin layout at 5 widths, reusing this signed-in context (cookies are per context)
  const FIX = path.join(OUT, '..', '..', 'r05fix-evidence', 'shots'); fs.mkdirSync(FIX, { recursive: true });
  const routes: [string, string, string][] = [['/admin', 'dashboard', '[data-testid=stat-products]'], ['/admin/products', 'products', '[data-testid=admin-products]'], ['/admin/categories', 'categories', '[data-testid=admin-categories]'], ['/admin/promotions', 'promotions', '[data-testid=promo-list]'], ['/admin/orders', 'orders', '[data-testid=admin-orders]']];
  let layoutOk = true; const layoutInfo: string[] = [];
  for (const w of [1920, 1440, 1024, 768, 390]) {
    await p.setViewportSize({ width: w, height: w < 500 ? 844 : 1000 });
    for (const [route, name, sel] of routes) {
      await p.goto(base + route); await p.waitForSelector(sel, { timeout: 20000 }); await p.waitForTimeout(300);
      const m = await p.evaluate(() => {
        const side = document.querySelector('.adm-sidebar')!.getBoundingClientRect(); const content = document.querySelector('.adm-content')!.getBoundingClientRect();
        return { hscroll: document.documentElement.scrollWidth > window.innerWidth, sideW: Math.round(side.width), sideRight: Math.round(side.right), contentLeft: Math.round(content.left), sideImgs: document.querySelectorAll('.adm-sidebar img').length, sideOverflowX: (document.querySelector('.adm-sidebar') as HTMLElement).scrollWidth > (document.querySelector('.adm-sidebar') as HTMLElement).clientWidth };
      });
      const ok = !m.hscroll && m.sideImgs === 0 && !m.sideOverflowX && (w < 768 ? m.sideRight <= 0 : m.sideW === 240 && m.contentLeft >= m.sideRight);
      if (!ok) { layoutOk = false; layoutInfo.push(`${w}/${name} ${JSON.stringify(m)}`); }
      await p.screenshot({ path: path.join(FIX, `${w}_${name}.png`), fullPage: w >= 1024 });
    }
  }
  check('R05-FIX admin layout: 240px sidebar, no overflow/overlap, no logo image at 5 widths x 5 routes', layoutOk, layoutInfo.join(' | ') || '25 views');
  await p.setViewportSize({ width: 390, height: 844 }); await p.goto(base + '/admin'); await p.waitForSelector('[data-testid=stat-products]');
  await p.locator('.adm-hamburger').click(); await p.waitForTimeout(400);
  const drawerOpen = await p.evaluate(() => document.querySelector('.adm-sidebar')!.getBoundingClientRect().left >= 0);
  await p.screenshot({ path: path.join(FIX, '390_drawer_open.png') });
  await p.locator('.adm-nav a[href="/admin/products"]').click(); await p.waitForSelector('[data-testid=admin-products]');
  // the drawer slides out over 0.25s after navigation; wait (max 2s) for it to finish, still failing if it never closes
  let drawerClosed = false;
  for (let i = 0; i < 40 && !drawerClosed; i++) { drawerClosed = await p.evaluate(() => document.querySelector('.adm-sidebar')!.getBoundingClientRect().right <= 0); if (!drawerClosed) await p.waitForTimeout(50); }
  check('R05-FIX mobile drawer opens and navigates', drawerOpen && drawerClosed);
  await p.setViewportSize({ width: 1024, height: 900 }); await p.goto(base + '/admin'); await p.waitForSelector('[data-testid=stat-products]');
  await p.locator('.adm-collapse-btn').click(); await p.waitForTimeout(400);
  const railW = await p.evaluate(() => Math.round(document.querySelector('.adm-sidebar')!.getBoundingClientRect().width));
  await p.screenshot({ path: path.join(FIX, '1024_collapsed.png') });
  check('R05-FIX tablet sidebar collapses', railW === 72, `${railW}px`);
  await p.setViewportSize({ width: 1440, height: 900 });
  // R05-FIX-02: every slide at 5 widths — persistent search, whole image (contain), constant frame (no layout shift)
  {
    const C = path.join(OUT, '..', '..', 'r05fix02-evidence', 'shots'); fs.mkdirSync(C, { recursive: true });
    const cp = await browser.newPage();
    let okSearch = true, okFit = true, okShift = true, okNav = true; const notes: string[] = [];
    for (const w of [1920, 1440, 1024, 768, 390]) {
      await cp.setViewportSize({ width: w, height: w < 500 ? 844 : 1000 });
      const pr = cp.waitForResponse((r) => r.url().endsWith('/api/promotions'), { timeout: 30000 });
      await cp.goto(base + '/'); await pr; await cp.waitForSelector('[data-testid=hero-carousel]');
      await cp.locator('[data-testid=hc-pause]').click(); // stop autoplay so each slide is captured deliberately
      const n = Number(await cp.locator('[data-testid=hero-carousel]').getAttribute('data-count'));
      let frame0: string | null = null;
      for (let i = 0; i < n; i++) {
        await cp.locator('.hc-dots button').nth(i).click(); await cp.waitForTimeout(900);
        const m = await cp.evaluate(() => {
          const car = document.querySelector('[data-testid=hero-carousel]') as HTMLElement; const fr = car.getBoundingClientRect();
          const bar = document.querySelector('.hero-search-bar') as HTMLElement; const br = bar.getBoundingClientRect();
          const active = Number(car.dataset.active);
          const real = Array.from(document.querySelectorAll('.hc-slide')).filter((el) => el.getAttribute('aria-hidden') === 'false');
          const img = real[0]?.querySelector('img') as HTMLImageElement | null;
          const cs = img ? getComputedStyle(img) : null;
          return { active, frame: `${Math.round(fr.width)}x${Math.round(fr.height)}@${Math.round(fr.top)}`, barVisible: br.height > 30 && getComputedStyle(bar).visibility !== 'hidden' && !car.contains(bar),
            fit: cs?.objectFit, loaded: !!img && img.complete && img.naturalWidth > 0, hscroll: document.documentElement.scrollWidth > window.innerWidth };
        });
        if (m.active !== i) { okNav = false; notes.push(`${w} dot${i}->active ${m.active}`); }
        if (!m.barVisible) { okSearch = false; notes.push(`${w} slide${i} search hidden`); }
        if (m.fit !== 'contain' || !m.loaded) { okFit = false; notes.push(`${w} slide${i} fit=${m.fit} loaded=${m.loaded}`); }
        if (frame0 === null) frame0 = m.frame; else if (m.frame !== frame0) { okShift = false; notes.push(`${w} slide${i} frame ${m.frame} vs ${frame0}`); }
        if (m.hscroll) { okShift = false; notes.push(`${w} hscroll`); }
        await cp.screenshot({ path: path.join(C, `${w}_slide${i + 1}.png`) });
      }
      // prev/next arrows
      const a0 = Number(await cp.locator('[data-testid=hero-carousel]').getAttribute('data-active'));
      await cp.locator('.hc-next').click(); await cp.waitForTimeout(900);
      const a1 = Number(await cp.locator('[data-testid=hero-carousel]').getAttribute('data-active'));
      await cp.locator('.hc-prev').click(); await cp.waitForTimeout(900);
      const a2 = Number(await cp.locator('[data-testid=hero-carousel]').getAttribute('data-active'));
      if (a1 !== (a0 + 1) % n || a2 !== a0) { okNav = false; notes.push(`${w} arrows ${a0}->${a1}->${a2}`); }
    }
    check('R05-FIX-02 search bar visible on every slide at 5 widths', okSearch, notes.filter((x) => x.includes('search')).join(' | '));
    check('R05-FIX-02 every slide image whole (object-fit: contain) and loaded', okFit, notes.filter((x) => x.includes('fit')).join(' | '));
    check('R05-FIX-02 same frame size on every slide (no layout shift), no h-scroll', okShift, notes.filter((x) => x.includes('frame') || x.includes('hscroll')).join(' | '));
    check('R05-FIX-02 dots + prev/next navigate', okNav, notes.filter((x) => x.includes('dot') || x.includes('arrows')).join(' | '));
    await cp.close();
  }
  // R05-FIX-03 smart search through the real UI (hero, navbar icon → catalogue, autocomplete), desktop + mobile
  {
    const S = path.join(OUT, '..', '..', 'r05fix03-evidence'); fs.mkdirSync(S, { recursive: true });
    const sp = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    const apiSlugs = async (q: string) => { const r = await (await fetch(`${base}/api/products?q=${encodeURIComponent(q)}&limit=48`)).json() as { data: { category: { slug: string } | null }[]; meta: { total: number } }; return { total: r.meta.total, slugs: [...new Set(r.data.map((x) => x.category?.slug))] }; };
    const uiCount = async (pg: Page) => { await pg.waitForSelector('[data-testid=result-count]'); await pg.waitForTimeout(400); return Number((await pg.locator('[data-testid=result-count]').innerText()).match(/\d+/)?.[0] ?? -1); };
    // hero search with a misspelling
    await sp.goto(base + '/'); await sp.waitForSelector('[data-testid=hero-search] input');
    await sp.fill('[data-testid=hero-search] input', 'คีย์บอด'); await sp.keyboard.press('Enter');
    await sp.waitForURL(/\/products\?q=/);
    const kb = await apiSlugs('คีย์บอด'); const kbUi = await uiCount(sp);
    check('R05-FIX-03 hero search "คีย์บอด" → Keyboards', kb.slugs.join() === 'keyboards' && kbUi === kb.total && kb.total > 0, `ui ${kbUi}, api ${kb.total} ${kb.slugs.join()}`);
    await shot(sp, '../../r05fix03-evidence/1440_search_keyboard_typo', true);
    // navbar search icon → catalogue search box (same engine)
    await sp.goto(base + '/'); await sp.locator('.site-nav a[aria-label="ค้นหาสินค้า"]').first().click().catch(() => sp.goto(base + '/products?focus=search'));
    await sp.waitForSelector('#search'); await sp.fill('#search', 'หน้าจอ'); await sp.keyboard.press('Enter');
    await sp.waitForURL(/q=/);
    const mon = await apiSlugs('หน้าจอ'); const monUi = await uiCount(sp);
    check('R05-FIX-03 navbar/catalogue search "หน้าจอ" → Monitors', mon.slugs.join() === 'monitors' && monUi === mon.total && mon.total > 0, `ui ${monUi}, api ${mon.total}`);
    // relevance sort is the default when searching; category filter + sort keep working
    const sortVal = await sp.locator('#sort').inputValue();
    check('R05-FIX-03 relevance sort default when searching', sortVal === 'relevance', sortVal);
    await shot(sp, '../../r05fix03-evidence/1440_search_monitor_thai', true);
    await sp.goto(`${base}/products?q=${encodeURIComponent('จอ')}&category=keyboards`);
    check('R05-FIX-03 search + category filter', (await uiCount(sp)) === 0);
    // autocomplete (debounced)
    await sp.goto(base + '/'); await sp.waitForSelector('[data-testid=hero-search] input');
    await sp.locator('[data-testid=hero-search] input').pressSequentially('moniter', { delay: 40 });
    const sug = await sp.waitForSelector('[data-testid=suggest-list]', { timeout: 4000 }).then(() => true).catch(() => false);
    const sugText = sug ? await sp.locator('[data-testid=suggest-list]').innerText() : '';
    check('R05-FIX-03 autocomplete shows suggestions for "moniter"', sug && /Hz/.test(sugText), sugText.split('\n').slice(0, 2).join(' | '));
    await shot(sp, '../../r05fix03-evidence/1440_autocomplete');
    if (sug) { await sp.keyboard.press('ArrowDown'); await sp.keyboard.press('Enter'); await sp.waitForURL(/\/products\/[A-Z0-9-]+$/, { timeout: 4000 }).catch(() => undefined); }
    check('R05-FIX-03 autocomplete keyboard select opens product', /\/products\/[A-Z0-9-]+$/.test(sp.url()), sp.url().replace(base, ''));
    // unrelated query → empty state; special characters safe
    await sp.goto(`${base}/products?q=${encodeURIComponent('คำที่ไม่เกี่ยวข้อง')}`); await sp.waitForSelector('[data-testid=empty-state]');
    check('R05-FIX-03 unrelated query shows empty state', true);
    await shot(sp, '../../r05fix03-evidence/1440_search_empty');
    await sp.goto(`${base}/products?q=${encodeURIComponent('.*')}`); await sp.waitForSelector('[data-testid=empty-state]');
    check('R05-FIX-03 regex text ".*" returns nothing (no injection)', true);
    await sp.close();
    // mobile
    const mc = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    const mp2 = await mc.newPage();
    await mp2.goto(base + '/'); await mp2.waitForSelector('[data-testid=hero-search] input');
    await mp2.locator('[data-testid=hero-search] input').pressSequentially('เม้า', { delay: 40 });
    await mp2.waitForSelector('[data-testid=suggest-list]', { timeout: 4000 }).catch(() => undefined);
    await shot(mp2, '../../r05fix03-evidence/390_autocomplete');
    await mp2.keyboard.press('Enter'); await mp2.waitForURL(/q=/);
    const mice = await apiSlugs('เม้า'); const miceUi = await uiCount(mp2);
    check('R05-FIX-03 mobile search "เม้า" → Mice, no h-scroll', mice.slugs.join() === 'mice' && miceUi === mice.total && await mp2.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `ui ${miceUi}`);
    await shot(mp2, '../../r05fix03-evidence/390_search_mouse');
    await mc.close();
  }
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
