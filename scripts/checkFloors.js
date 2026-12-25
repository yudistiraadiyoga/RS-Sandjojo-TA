/**
 * Membuka setiap lantai di Chrome dan memastikan model 3D-nya tampil tanpa error. Lantai yang belum punya
 * model potongan diperiksa lewat denahnya. Jalankan setelah `npm run build`:
 *   npm run check:floors                                   memeriksa folder dist/
 *   npm run check:floors -- https://rsa-sandjojo.my.id     memeriksa situs yang sudah tayang
 * Id lantai boleh ditambahkan untuk memeriksa sebagian saja, misalnya `-- L3 B1` atau `-- potongan`.
 */

import { chromium } from 'playwright-core';
import { preview } from 'vite';
import { buildings, interiorFloors } from '../src/config/projectConfig.js';
import { cutaways } from '../src/data/cutaways.js';
import { getFloorById, getFloorsByBuilding } from '../src/data/index.js';

const FLOOR_TIMEOUT_MS = 20000;
const HEAVY_ASSET = /^\/(denah|draco|interior|models|potongan)\//;

const args = process.argv.slice(2);
const site = args.find((a) => a.startsWith('http'));
const only = args.filter((a) => a !== site);

const server = site ? null : await preview({ preview: { port: 4174 }, logLevel: 'error' });
const base = site ?? server.resolvedUrls.local[0];
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

const problems = [];
let opening = 'halaman pertama';
const report = (message) => problems.push(`${opening}: ${message}`);
page.on('pageerror', (err) => report(err.message));
page.on('console', (m) => m.type() === 'error' && report(m.text()));
page.on('response', (r) => r.status() >= 400 && report(`HTTP ${r.status()} ${r.url()}`));
page.on('requestfailed', (r) => r.failure()?.errorText !== 'net::ERR_ABORTED' && report(`${r.failure()?.errorText} ${r.url()}`));
page.on('request', (r) => {
  const { pathname, searchParams } = new URL(r.url());
  if (r.url().startsWith(base) && HEAVY_ASSET.test(pathname) && !searchParams.has('v')) report(`${pathname} diminta tanpa kode isi`);
});

await page.goto(base);
await page.locator('#loader3d.hidden').waitFor({ state: 'attached', timeout: 60000 });

// Lantai juga harus bisa dipilih langsung pada gedungnya, bukan hanya lewat daftar.
opening = 'klik pada gedung';
await page.mouse.move(900, 330);
await page.locator('#hoverCard.visible').waitFor({ timeout: 5000 }).catch(() => report('lantai tidak tersorot'));
const pointed = await page.locator('#hcCode').textContent();
await page.mouse.click(900, 330);
await page.locator('#planOverlay.open').waitFor({ timeout: 8000 }).catch(() => report('lantai tidak terbuka'));
const clicked = await page.locator('#poCode').textContent();
if (!pointed || pointed !== clicked) report(`tersorot ${pointed}, terbuka ${clicked}`);
else console.log(`Klik pada gedung membuka ${clicked}`);
await page.waitForTimeout(1500);
await page.keyboard.press('Escape');
await page.waitForTimeout(1500);

let opened = 0;
for (const building of buildings) {
  const floors = getFloorsByBuilding(building.id).filter((f) => !only.length || only.includes(f.id));
  if (!floors.length) continue;
  await page.locator(`[data-rail="${building.id}"]`).click();
  for (const floor of floors) {
    opening = `${building.label} ${floor.code}`;
    const started = Date.now();
    await page.locator(`[data-floor-id="${floor.id}"]`).click();
    const hasModel = interiorFloors.includes(floor.id);
    try {
      if (hasModel) {
        await page.locator(`.interior[data-shown="${floor.id}"]`).waitFor({ state: 'attached', timeout: FLOOR_TIMEOUT_MS });
      } else {
        await page.locator('.cad-layer.is-in .cad-img').waitFor({ state: 'attached', timeout: FLOOR_TIMEOUT_MS });
        const width = await page.locator('.cad-layer.is-in .cad-img').evaluate((img) => img.naturalWidth);
        if (!width) throw new Error('empty sheet');
      }
      opened += 1;
      const shown = Date.now() - started;
      if (hasModel) await page.locator(`.interior[data-furnished="${floor.id}"]`).waitFor({ state: 'attached', timeout: FLOOR_TIMEOUT_MS });
      console.log(`${opening}: ${hasModel ? 'model' : 'denah'} tampil dalam ${shown} ms${hasModel ? `, perabot lengkap ${Date.now() - started} ms` : ''}`);
    } catch {
      report(hasModel ? `model tidak tampil (${await page.locator('.interior-status').textContent()})` : 'denah tidak tampil');
    }
    await page.keyboard.press('Escape');
    await page.locator('#hero:not(.is-entered)').waitFor({ state: 'attached' });
    await page.waitForTimeout(700);
  }
}

// Setiap potongan harus tampil, dan setiap lantai di gambarnya membuka lantai yang benar.
if (!only.length || only.includes('potongan')) {
  await page.evaluate(() => document.querySelector('.cut-bar').scrollIntoView());
  for (const { id, sheet } of cutaways) {
    opening = `Potongan ${id}`;
    const started = Date.now();
    await page.locator(`[data-cut="${id}"]`).click();
    const image = page.locator('.cut-sheet.is-shown .cut-img');
    const ready = () => image.evaluate((img) => img.decode().then(() => img.naturalWidth, () => 0));
    if (!(await ready())) report('gambar tidak tampil');
    else console.log(`${opening}: gambar tampil dalam ${Date.now() - started} ms`);
    if (sheet) {
      await page.locator('[data-kind="sheet"]').click();
      if (!(await ready())) report('lembar 2D tidak tampil');
      await page.locator('[data-kind="cut"]').click();
    }
    const [zone] = await page.locator('.cut-sheet.is-shown .cut-zone').all();
    const wanted = await zone.getAttribute('data-floor');
    await zone.focus();
    await page.keyboard.press('Enter');
    await page.locator('#planOverlay.open').waitFor({ timeout: 8000 }).catch(() => report('lantai tidak terbuka'));
    const code = await page.locator('#poCode').textContent();
    if (code !== getFloorById(wanted).code) report(`memilih ${wanted}, terbuka ${code}`);
    await page.waitForTimeout(800);
    await page.keyboard.press('Escape');
    await page.locator('#hero:not(.is-entered)').waitFor({ state: 'attached' });
    await page.waitForTimeout(500);
  }
}

await browser.close();
await server?.close();
if (problems.length) {
  console.error(`Ditemukan ${problems.length} masalah:\n- ${problems.join('\n- ')}`);
  process.exitCode = 1;
} else {
  console.log(`${opened} lantai terbuka tanpa error.`);
}
