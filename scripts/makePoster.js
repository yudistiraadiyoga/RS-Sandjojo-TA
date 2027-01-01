/**
 * Memotret tampilan awal model 3D menjadi public/hero/poster.webp, yang tampil selama model disiapkan.
 * Jalankan setelah `npm run build`, lalu bangun sekali lagi: npm run poster
 */

import { writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { preview } from 'vite';
import { model } from '../src/config/projectConfig.js';

// Wider than any usual screen, so `object-fit: cover` always matches the height of the 3D view.
const SIZE = { width: 2200, height: 1000 };

const server = await preview({ preview: { port: 4174 }, logLevel: 'error' });
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: SIZE });
await page.goto(server.resolvedUrls.local[0]);
await page.locator('#loader3d.hidden').waitFor({ state: 'attached', timeout: 60000 });
await page.addStyleTag({ content: 'body *:not(#landing, #hero, #scene3d) { visibility: hidden !important }' });
await page.waitForTimeout(4000);
const shot = (await page.screenshot()).toString('base64');
const webp = await page.evaluate(async (png) => {
  const image = new Image();
  image.src = `data:image/png;base64,${png}`;
  await image.decode();
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [image.width, image.height];
  canvas.getContext('2d').drawImage(image, 0, 0);
  return canvas.toDataURL('image/webp', 0.84).split(',')[1];
}, shot);
const file = Buffer.from(webp, 'base64');
writeFileSync(new URL(`../public${model.poster}`, import.meta.url), file);
console.log(`public${model.poster}: ${SIZE.width} x ${SIZE.height}, ${(file.length / 1024).toFixed(0)} KB`);
await browser.close();
await server.close();
