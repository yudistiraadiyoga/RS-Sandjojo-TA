/**
 * Membuka setiap halaman di Chrome pada lebar 1440 dan 390, lalu memakai menu, Section View, Select Instalasi,
 * dan tombol di halaman Konsep seperti pengunjung. Gagal bila ada error, gambar rusak, HTTP 4xx/5xx, atau
 * halaman yang melebar ke samping. Jalankan setelah `npm run build`:
 *   npm run check:routes                                   memeriksa folder dist/
 *   npm run check:routes -- https://rsa-sandjojo.my.id     memeriksa situs yang sudah tayang
 *   npm run check:routes -- http://localhost:5173 390      satu lebar saja
 */

import { chromium } from 'playwright-core';
import { preview } from 'vite';
import { sectionViews, viewMenu } from '../src/config/projectConfig.js';
import { CHAPTERS, ROUTES } from '../src/routes.js';

const args = process.argv.slice(2);
const site = args.find((a) => a.startsWith('http'));
const widths = args.filter((a) => /^\d+$/.test(a)).map(Number);
const HEIGHTS = { 1440: 900, 390: 844 };
const WAIT = 60000;

const server = site ? null : await preview({ preview: { port: 4175 }, logLevel: 'error' });
const base = (site ?? server.resolvedUrls.local[0]).replace(/\/$/, '');
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--ignore-gpu-blocklist'] });
const problems = [];

for (const width of widths.length ? widths : [1440, 390]) {
  const narrow = width < 900;
  const context = await browser.newContext({ viewport: { width, height: HEIGHTS[width] ?? 900 }, hasTouch: narrow, isMobile: narrow });
  const page = await context.newPage();
  page.setDefaultTimeout(WAIT);
  let doing = 'mulai';
  const report = (message) => {
    problems.push(`${width}px, ${doing}: ${message}`);
    console.log(`  GAGAL ${doing}: ${message}`);
  };
  page.on('pageerror', (err) => report(err.message));
  page.on('console', (m) => m.type() === 'error' && report(m.text()));
  page.on('response', (r) => r.status() >= 400 && report(`HTTP ${r.status()} ${r.url()}`));
  page.on('requestfailed', (r) => r.failure()?.errorText !== 'net::ERR_ABORTED' && report(`${r.failure()?.errorText} ${r.url()}`));

  const step = async (name, run) => {
    doing = name;
    try {
      await run();
      console.log(`${width}px ${name}`);
    } catch (err) {
      report(err.message.split('\n')[0]);
    }
  };
  const ensure = (ok, message) => ok || report(message);
  const pathIs = (path) => page.waitForFunction((p) => location.pathname === p && !document.getElementById('topbar').classList.contains('is-loading'), path);

  /** Scrolls through the page, so pictures that load late are there too, and then looks at all of it. */
  const inspect = async () => {
    const found = await page.evaluate(async () => {
      const wait = (ms) => new Promise((done) => setTimeout(done, ms));
      for (let y = 0; y < document.documentElement.scrollHeight; y += window.innerHeight * 0.8) {
        window.scrollTo({ top: y, behavior: 'instant' });
        await wait(120);
      }
      await wait(600);
      const shown = [...document.images].filter((img) => img.getClientRects().length && img.getAttribute('src'));
      await Promise.all(shown.map((img) => (img.complete ? null : Promise.race([img.decode().catch(() => {}), wait(15000)]))));
      const broken = shown.filter((img) => !img.complete || !img.naturalWidth).map((img) => img.currentSrc || img.src);
      const wide = document.documentElement.scrollWidth - document.documentElement.clientWidth;
      const visible = [...document.querySelectorAll('main')].filter((m) => m.getClientRects().length);
      const headings = visible.flatMap((m) => [...m.querySelectorAll('h1')]).filter((h) => h.getClientRects().length).length;
      const text = document.body.innerText;
      window.scrollTo({ top: 0, behavior: 'instant' });
      return { broken, wide, headings, filler: /lorem ipsum|\bundefined\b|\[object |\bNaN\b/i.exec(text)?.[0] };
    });
    found.broken.forEach((src) => report(`gambar rusak ${src}`));
    ensure(found.wide <= 0, `halaman melebar ${found.wide} px ke samping`);
    ensure(found.headings === 1, `${found.headings} judul h1 terlihat`);
    ensure(!found.filler, `teks "${found.filler}" terlihat`);
  };

  // Every page, opened by its address.
  for (const route of ROUTES.filter((r) => r.path !== '/')) {
    await step(`buka ${route.path}`, async () => {
      await page.goto(base + route.path, { waitUntil: 'load', timeout: 90000 });
      await pathIs(route.path);
      await page.locator('#page h1').first().waitFor();
      ensure((await page.title()) === route.title, `judul tab "${await page.title()}"`);
      ensure((await page.locator('#topnav [aria-current], #topnav .is-current').count()) > 0, 'halaman ini tidak ditandai di menu');
      await page.waitForTimeout(1200);
      await inspect();
    });
  }

  // From one page to another through the menu, as a visitor would.
  for (const chapter of CHAPTERS) {
    await step(`menu Konsep > ${chapter.label}`, async () => {
      if (narrow) await page.locator('#menuToggle').click();
      else if ((await page.locator('#konsepToggle').getAttribute('aria-expanded')) !== 'true') await page.locator('#konsepToggle').hover();
      await page.locator(`#konsepMenu a[href="${chapter.path}"]`).click();
      await pathIs(chapter.path);
      ensure((await page.locator('.kp-title').textContent()) === chapter.label, 'judul bab tidak berganti');
      if (!narrow) await page.mouse.move(width / 2, 700);
      await page.waitForTimeout(400);
      ensure(!(await page.locator('.is-menu-open').count()), 'menu tetap terbuka');
    });
  }
  if (!narrow) {
    await step('menu Konsep dengan papan tik', async () => {
      await page.locator('#konsepToggle').focus();
      await page.keyboard.press('ArrowDown');
      ensure(await page.locator('#konsepMenu a').first().evaluate((a) => a === document.activeElement), 'panah bawah tidak masuk ke daftar');
      await page.keyboard.press('ArrowDown');
      ensure(await page.locator('#konsepMenu a').nth(1).evaluate((a) => a === document.activeElement), 'panah bawah tidak pindah');
      await page.keyboard.press('Escape');
      ensure((await page.locator('#konsepToggle').getAttribute('aria-expanded')) === 'false', 'Escape tidak menutup');
      ensure(await page.locator('#konsepToggle').evaluate((b) => b === document.activeElement), 'fokus tidak kembali ke Konsep');
    });
  }
  await step('tombol mundur dan maju', async () => {
    const [, , , fourth, last] = CHAPTERS;
    await page.goBack();
    await pathIs(fourth.path);
    await page.goForward();
    await pathIs(last.path);
  });

  // Buttons of the Konsep pages.
  await step('langkah dan massa di Bentuk', async () => {
    await page.goto(`${base}/konsep/bentuk`, { timeout: 90000 });
    const steps = page.locator('[data-step]');
    await steps.first().waitFor();
    for (let i = 0; i < (await steps.count()); i += 1) {
      await steps.nth(i).click();
      ensure(await page.locator('.kp-step-stage > *').nth(i).evaluate((f) => f.classList.contains('is-shown')), `langkah ${i + 1} tidak tampil`);
    }
    for (const button of await page.locator('[data-mass]').all()) {
      await button.click();
      ensure((await button.getAttribute('aria-pressed')) === 'true', 'tombol massa tidak aktif');
    }
  });
  await step('jalur sirkulasi eksternal', async () => {
    await page.goto(`${base}/konsep/orientasi-view`, { timeout: 90000 });
    await page.locator('.xf-kind').first().waitFor();
    for (const box of await page.locator('.xf-kind input').all()) {
      const kind = await box.getAttribute('value');
      const hidden = () => page.locator(`[data-kind="${kind}"]`).evaluate((g) => g.classList.contains('is-off'));
      const before = await hidden();
      await box.click();
      ensure((await hidden()) !== before, `kotak "${kind}" tidak mengubah gambar`);
      await box.click();
    }
  });
  await step('Terintegrasi FK membuka Potongan D-D', async () => {
    await page.locator('#terintegrasi-fk a[href="/?potongan=D"]').click();
    await pathIs('/');
    await page.locator('.sv-caption').waitFor();
    ensure((await page.locator('.sv-caption').textContent()).includes('D-D'), 'potongan lain yang terbuka');
  });

  // The 3D page.
  await step('buka /', async () => {
    await page.goto(base, { timeout: 90000 });
    await page.locator('#loader3d.hidden').waitFor({ state: 'attached' });
    await page.waitForTimeout(1000);
    await inspect();
  });
  for (const view of viewMenu) {
    await step(`View Menu > ${view.label}`, async () => {
      const button = page.locator(`[data-view="${view.preset}"]`);
      await button.click();
      ensure((await button.getAttribute('aria-pressed')) === 'true', 'tombol tidak aktif');
      await page.waitForTimeout(1500);
    });
  }
  for (const section of sectionViews) {
    await step(`Section View > ${section.label}`, async () => {
      await page.locator('.vi-drop-btn').click();
      await page.locator(`[data-section="${section.id}"]`).click();
      await page.waitForTimeout(2500);
      ensure((await page.locator('#hero.is-section').count()) === 1, 'potongan tidak terbuka');
      ensure((await page.locator('.vi-drop-btn').textContent()).includes(section.label), 'nama potongan tidak tampil di tombol');
      // The name stands there once the model is cut; until then there is only a line that says it is loading.
      await page.locator('#sectionHost h2').waitFor({ timeout: 60000 }).catch(() => ensure(false, 'area potongan kosong'));
    });
  }
  await step('kembali dari potongan', async () => {
    await page.locator('.vi-back').click();
    await page.locator('#hero:not(.is-section)').waitFor();
  });

  // Select Instalasi.
  await step('Select Instalasi', async () => {
    await page.goto(`${base}/?lantai=GF`, { timeout: 90000 });
    await page.locator('#planOverlay.open').waitFor();
    await page.locator('.interior[data-furnished="GF"]').waitFor({ state: 'attached' });
    await page.locator('[data-inst-row]').first().click();
    await page.locator('#instModal.open').waitFor();
    const first = await page.locator('.vi-info-title').textContent();
    ensure(first.trim().length > 0, 'nama instalasi kosong');
    await page.waitForTimeout(3000);
    const { canvas, wide } = await page.evaluate(() => {
      const box = document.querySelector('#instModal canvas')?.getBoundingClientRect();
      return { canvas: box && box.width >= innerWidth - 1 && box.height >= innerHeight - 1, wide: document.documentElement.scrollWidth - innerWidth };
    });
    ensure(canvas, 'model 3D tidak memenuhi layar');
    ensure(wide <= 0, `layar melebar ${wide} px`);
    await page.locator('#btnNextInst').click();
    await page.waitForTimeout(2500);
    ensure((await page.locator('.vi-info-title').textContent()) !== first, 'tombol berikutnya tidak berganti instalasi');
    const folded = () => page.locator('#imInfo').evaluate((el) => el.classList.contains('is-folded'));
    const before = await folded();
    await page.locator('#btnInfo').click();
    ensure((await folded()) !== before, 'penjelasan tidak bisa dilipat');
    await page.locator('#btnInfo').click();
    await page.locator('.vi-render-open:not(:disabled)').first().click();
    await page.locator('.vi-lightbox[open]').waitFor();
    await page.waitForTimeout(400);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
    ensure(!(await page.locator('.vi-lightbox[open]').count()), 'gambar besar tidak tertutup');
    ensure((await page.locator('#instModal.open').count()) === 1, 'Escape pada gambar besar ikut menutup Select Instalasi');
    await page.locator('#btnCloseInst').click();
    await page.locator('#instModal:not(.open)').waitFor({ state: 'attached' });
  });

  // The model stays alive behind the other pages.
  await step('kembali ke model 3D tanpa memuat ulang', async () => {
    await page.goto(base, { timeout: 90000 });
    await page.locator('#loader3d.hidden').waitFor({ state: 'attached' });
    await page.evaluate(() => { window.sameDocument = true; });
    const through = async (href) => {
      if (narrow) await page.locator('#menuToggle').click();
      await page.locator(`#topnav .tb-link[href="${href}"]`).click();
      await pathIs(href);
    };
    await through('/arsitektural');
    ensure(!(await page.locator('#hero').isVisible()), 'model 3D masih terlihat di halaman lain');
    await through('/');
    ensure(await page.evaluate(() => window.sameDocument === true), 'halaman dimuat ulang');
    ensure(await page.locator('#scene3d').isVisible(), 'model 3D tidak kembali');
  });
  await step('alamat yang tidak ada', async () => {
    const before = problems.length;
    await page.goto(`${base}/tidak-ada`, { timeout: 90000 });
    await page.waitForTimeout(800);
    // A server may answer with 404 or with the site itself; either way the visitor gets a page with a way out.
    ensure(await page.locator('#page a[href="/"]').isVisible(), 'tidak ada jalan kembali');
    problems.splice(before, problems.length - before, ...problems.slice(before).filter((p) => !p.includes('404')));
  });
  await context.close();
}

await browser.close();
await server?.close();
if (problems.length) {
  console.error(`Ditemukan ${problems.length} masalah:\n- ${problems.join('\n- ')}`);
  process.exitCode = 1;
} else {
  console.log('Semua halaman dan menu berjalan tanpa error.');
}
