/**
 * Memotret model 3D untuk halaman Konsep, dan memproyeksikan jalur di src/config/siteContext.js ke potret itu:
 *   public/konsep/model-sirkulasi-eksternal.webp + src/data/conceptExternalFlow.js  (Orientasi & View)
 *   public/konsep/model-fasad-*.webp                                                (Fasad)
 *   public/konsep/model-terintegrasi-fk.webp, Potongan D-D                          (Orientasi & View)
 *   src/data/conceptMass.js, kontur tiap lantai untuk diagram massa                 (Bentuk)
 * Jalankan lagi setelah model eksterior atau jalurnya berubah: npm run build:views
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import { basementRamp, groundLevel, traffic, walks } from '../src/config/siteContext.js';
import { FLOORS } from '../src/data/index.js';
import { outlineOf } from './storeyOutline.js';

const PORT = 5190;
const FLOW = { width: 1920, height: 1200, pos: [128, 168, -232], target: [3, 0, 8] };
const SIDES = {
  subeno: { pos: [22, 27, -178], target: [4, 17, -18] },
  perkebunan: { pos: [178, 40, -14], target: [34, 15, 14] },
  belakang: { pos: [-64, 40, 160], target: [8, 15, 30] },
  lapangan: { pos: [-172, 42, 68], target: [-2, 15, 20] },
};
const SIDE_SIZE = { width: 1920, height: 1080 };

const LIFT = 0.25; // metres above the road or the pavement at which a route is drawn
const EVERY = 1.5; // metres between two points that are looked up
const CORNER = 5; // metres from a corner at which a vehicle starts to turn

const road = (name) => traffic.routes[name].path;
/** Part of a route from the corner nearest to `a` to the one nearest to `b`. */
function part(path, a, b) {
  const nearest = (p) => path.reduce((best, q, i) => (Math.hypot(q[0] - p[0], q[1] - p[1]) < Math.hypot(path[best][0] - p[0], path[best][1] - p[1]) ? i : best), 0);
  return path.slice(nearest(a), nearest(b) + 1);
}
const START = [73.7, 100]; // Jl. Perkebunan, south of the site
const [rx0, rz0, rx1, rz1] = basementRamp.box;
const ramp = (rx0 + rx1) / 2;
const leave = [-96, -51.4]; // on the inner lane, past the parking building
const gate = [30, -51.4]; // where the forecourt meets that lane
const arrive = [[150, -53.5], ...part(road('Halaman parkir'), [118, -53.5], [33.6, -37.8])];

/** `side` moves a route sideways in metres, so routes that share a lane stay apart. */
const KINDS = [
  { id: 'ambulans', label: 'Ambulans ke UGD', color: '#b83232', side: 0, routes: [[...part(road('Ambulans ke UGD'), START, gate), leave]] },
  { id: 'lobi', label: 'Pengantar ke drop-off lobby', color: '#16404d', side: 1.5, routes: [[...part(road('Drop-off lobi'), START, gate), leave]] },
  { id: 'parkir', label: 'Kendaraan ke gedung parkir', color: '#2f6fb0', side: -1.5, routes: [[[150, -53.5], ...part(road('Halaman parkir'), [118, -53.5], [-48.4, -51.4]), leave]] },
  // The loading dock lies in the Semi-Basement; the ramp to it starts at the forecourt.
  { id: 'servis', label: 'Servis ke Semi-Basement', color: '#8a5a2b', side: 0, routes: [[...arrive, [ramp, -37.8, basementRamp.from], [ramp, rz0, basementRamp.from], [ramp, rz1, basementRamp.to]]] },
  { id: 'fk', label: 'Kendaraan ke Gedung FK', color: '#74509c', side: 3, routes: [part(road('Halaman FK'), START, [73.7, 38.6])] },
  {
    id: 'pejalan', label: 'Pejalan kaki', color: '#3f7a3e', side: 0, walk: true,
    routes: walks.filter((w) => w.y < 1 && w.path.every(([x, z]) => x > -60 && x < 76 && z > -60 && z < 100)).map((w) => w.path.map(([x, z]) => [x, z, w.y - groundLevel])),
  },
];
const TAGS = [
  { text: 'UGD', at: [60, 6, 9.6] },
  { text: 'Lobby', at: [50, 7, -24] },
  { text: 'Gedung parkir', at: [-36, 26, -18] },
  { text: 'Semi-Basement', at: [ramp, 3, rz0] },
  { text: 'Gedung FK', at: [40, 38, 60] },
  { text: 'Jl. H. Subeno', at: [6, 0.3, -84], street: true },
  { text: 'Jl. Perkebunan', at: [97, 0.3, 30], street: true },
];

/** Points [x, z, height above the road] every few metres along a route, with its corners rounded and moved sideways. */
function dense(path, side, rounded) {
  const moved = path.map((p, i) => {
    const before = path[i - 1];
    const after = path[i + 1];
    const normals = [before && [before, p], after && [p, after]].filter(Boolean).map(([a, b]) => {
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
    });
    const sum = normals.reduce((m, n) => [m[0] + n[0], m[1] + n[1]], [0, 0]);
    const dot = normals.length > 1 ? 1 + normals[0][0] * normals[1][0] + normals[0][1] * normals[1][1] : 1;
    // The mitre of both sides, kept short at a sharp corner.
    const k = side / Math.max(dot, 0.6);
    return [p[0] + sum[0] * k, p[1] + sum[1] * k, p[2] ?? 0];
  });
  const points = [moved[0]];
  const to = (b) => {
    const a = points.at(-1);
    const steps = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / EVERY));
    for (let i = 1; i <= steps; i += 1) points.push([0, 1, 2].map((k) => a[k] + ((b[k] - a[k]) * i) / steps));
  };
  for (let i = 1; i < moved.length; i += 1) {
    const [a, b, c] = [moved[i - 1], moved[i], moved[i + 1]];
    if (!c || !rounded) {
      to(b);
      continue;
    }
    const lengths = [a, c].map((p) => Math.hypot(p[0] - b[0], p[1] - b[1]));
    const r = Math.min(CORNER, lengths[0] / 2, lengths[1] / 2);
    const [into, out] = [a, c].map((p, k) => p.map((v, axis) => b[axis] + ((v - b[axis]) * r) / lengths[k]));
    to(into);
    for (let t = 0.2; t < 1.01; t += 0.2) {
      points.push([0, 1, 2].map((k) => (1 - t) ** 2 * into[k] + 2 * t * (1 - t) * b[k] + t ** 2 * out[k]));
    }
  }
  return points;
}

// Without a watcher, or every picture that is written here would reload the page that takes them.
const server = await createServer({ cacheDir: 'node_modules/.vite-views', server: { port: PORT, strictPort: true, hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--ignore-gpu-blocklist'] });
mkdirSync(new URL('../public/konsep/', import.meta.url), { recursive: true });
try {
  const page = await browser.newPage({ viewport: { width: FLOW.width, height: FLOW.height } });
  page.on('pageerror', (err) => console.error(err.message));
  page.on('console', (m) => m.type() === 'error' && console.error(m.text()));
  await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'commit', timeout: 120000 });
  await page.locator('#loader3d.hidden').waitFor({ state: 'attached', timeout: 120000 });
  await page.addStyleTag({ content: 'body *:not(#landing, #hero, #scene3d) { visibility: hidden !important }' });
  // A picture of the buildings: no traffic and no people.
  await page.evaluate(() => {
    const { living } = window.sandjojoScene;
    living.setOpacity(0);
    living.setOpacity = () => {};
  });

  const look = async ({ width, height, pos, target }) => {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(300);
    await page.evaluate(({ pos: p, target: t }) => {
      const scene = window.sandjojoScene;
      const vector = (v) => scene.camera.position.clone().set(...v);
      scene.travel.jump({ pos: vector(p), target: vector(t), shift: 0 });
    }, { pos, target });
    // The picture sharpens once the camera rests.
    await page.waitForTimeout(3500);
  };
  const save = async (name, quality) => {
    const png = (await page.screenshot()).toString('base64');
    const webp = await page.evaluate(async ({ data, q }) => {
      const image = new Image();
      image.src = `data:image/png;base64,${data}`;
      await image.decode();
      const canvas = document.createElement('canvas');
      [canvas.width, canvas.height] = [image.width, image.height];
      canvas.getContext('2d').drawImage(image, 0, 0);
      return canvas.toDataURL('image/webp', q).split(',')[1];
    }, { data: png, q: quality });
    const file = Buffer.from(webp, 'base64');
    writeFileSync(new URL(`../public/konsep/${name}.webp`, import.meta.url), file);
    console.log(`public/konsep/${name}.webp: ${(file.length / 1024).toFixed(0)} KB`);
  };

  await look(FLOW);
  await save('model-sirkulasi-eksternal', 0.82);
  /** Where points of the site lie in the picture, and whether the building stands in front of them. */
  const project = (points) =>
    page.evaluate(({ points: list, width, height }) => {
      const scene = window.sandjojoScene;
      const { camera, raycaster } = scene;
      const walls = [...scene.floors.values()].flatMap((f) => f.targets);
      return list.map((p) => {
        const at = camera.position.clone().set(...p);
        const way = at.clone().sub(camera.position);
        const distance = way.length();
        raycaster.set(camera.position, way.normalize());
        const [hit] = raycaster.intersectObjects(walls, false);
        const view = at.project(camera);
        return [((view.x + 1) / 2) * width, ((1 - view.y) / 2) * height, hit && hit.distance < distance - 0.6 ? 1 : 0];
      });
    }, { points, width: FLOW.width, height: FLOW.height });

  const kinds = [];
  for (const { id, label, color, side, walk, routes } of KINDS) {
    const paths = [];
    for (const route of routes) {
      const points = await project(dense(route, side, !walk).map(([x, z, h]) => [x, groundLevel + h + LIFT, z]));
      const number = (v) => Math.round(v * 10) / 10;
      const draw = (list) => list.map(([x, y], i) => `${i ? 'L' : 'M'}${number(x)} ${number(y)}`).join('');
      // Runs of points that are in sight, and runs that are not.
      const runs = [];
      points.forEach((p, i) => {
        if (!i || p[2] !== points[i - 1][2]) runs.push({ hidden: p[2], points: i ? [points[i - 1]] : [] });
        runs.at(-1).points.push(p);
      });
      const of = (hidden) => runs.filter((r) => r.hidden === hidden && r.points.length > 1).map((r) => draw(r.points)).join('');
      if (!walk) paths.push({ line: draw(points), seen: of(0), hidden: of(1) });
      // People also walk behind the buildings, which would only be dots over a roof.
      else runs.filter((r) => !r.hidden && r.points.length > 5).forEach((r) => paths.push({ line: draw(r.points), seen: draw(r.points), hidden: '' }));
    }
    kinds.push({ id, label, color, ...(walk ? { walk } : {}), paths });
  }
  const tags = (await project(TAGS.map((t) => t.at))).map(([x, y], i) => ({
    text: TAGS[i].text,
    x: Math.round((x / FLOW.width) * 1000) / 10,
    y: Math.round((y / FLOW.height) * 1000) / 10,
    ...(TAGS[i].street ? { street: true } : {}),
  }));
  writeFileSync(
    new URL('../src/data/conceptExternalFlow.js', import.meta.url),
    `/** Ditulis oleh \`npm run build:views\` dari jalur di src/config/siteContext.js. Jangan disunting dengan tangan. */\nexport const EXTERNAL_FLOW = ${JSON.stringify(
      { image: '/konsep/model-sirkulasi-eksternal.webp', width: FLOW.width, height: FLOW.height, tags, kinds }, null, 1
    )};\n`
  );

  // The plain volume of every storey, as the scene uses it for pointing.
  const volumes = await page.evaluate(() =>
    Object.fromEntries([...window.sandjojoScene.floors].map(([name, { targets }]) => [name, targets.map((mesh) => {
      mesh.updateWorldMatrix(true, false);
      const position = mesh.geometry.getAttribute('position');
      const corner = mesh.position.clone();
      return {
        points: Array.from({ length: position.count }, (_, i) => corner.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld).toArray()),
        index: Array.from(mesh.geometry.index?.array ?? { length: position.count }, (v, i) => v ?? i),
      };
    })]))
  );
  const storeys = FLOORS.map(({ id, building, meshName }) => {
    const parts = volumes[meshName];
    const heights = parts.flatMap((v) => v.points.map((p) => p[1]));
    const metres = (v, digits) => Math.round(v * 10 ** digits) / 10 ** digits;
    const [low, high] = [Math.min, Math.max].map((f) => metres(heights.reduce((a, b) => f(a, b)), 2));
    return { id, building, base: low, top: high, rings: parts.flatMap(outlineOf).map((ring) => ring.map((p) => p.map((v) => metres(v, 1)))) };
  });
  const without = storeys.filter((s) => !s.rings.length).map((s) => s.id);
  if (without.length) throw new Error(`Kontur lantai ${without.join(', ')} tidak ditemukan pada model`);
  writeFileSync(
    new URL('../src/data/conceptMass.js', import.meta.url),
    `/** Ditulis oleh \`npm run build:views\` dari volume lantai pada model eksterior. Jangan disunting dengan tangan. Meter, [x, z]. */\nexport const MASS = [\n${storeys.map((s) => `  ${JSON.stringify(s)},`).join('\n')}\n];\n`
  );
  console.log(`src/data/conceptMass.js: ${storeys.length} lantai`);

  for (const [name, view] of Object.entries(SIDES)) {
    await look({ ...SIDE_SIZE, ...view });
    await save(`model-fasad-${name}`, 0.82);
  }

  await page.goto(`http://localhost:${PORT}/?potongan=D`, { waitUntil: 'commit' });
  await page.locator('.sv-caption').waitFor({ timeout: 120000 });
  await page.addStyleTag({ content: 'body *:not(#landing, #hero, #scene3d) { visibility: hidden !important }' });
  await page.waitForTimeout(5000);
  await save('model-terintegrasi-fk', 0.86);
} finally {
  await browser.close();
  await server.close();
}
