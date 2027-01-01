/** Slides of the coloured plans, from the block plan to the roof. An official picture takes the place of the drawn one. */

import { coloredPlan } from '../data/coloredPlans.js';
import { asset } from '../utils/assets.js';
import { setPressed, whenIdle } from '../utils/dom.js';
import { openLightbox } from './lightbox.js';
import { pictureOf } from './pendingAsset.js';
import { createSheetViewer, loadSheet } from './sheetViewer.js';

const CODES = { B1: 'B1', SB: 'SB', GF: 'GF', RF: 'Roof Top' };
const codeOf = (floor) => (floor ? CODES[floor] ?? `${floor.slice(1)}F` : 'Block Plan');
const icon = (name) => `<svg class="icon" aria-hidden="true"><use href="#i-${name}" /></svg>`;

const pathOf = (rings) => {
  const path = new Path2D();
  rings.forEach((ring) => {
    ring.forEach(([x, y], i) => path[i ? 'lineTo' : 'moveTo'](x, y));
    path.closePath();
  });
  return path;
};

/**
 * @param {HTMLElement} host
 * @param {object[]} entries `coloredPlans` of src/data/pendingAssetsConfig.js
 */
export function createColoredPlans(host, entries) {
  host.innerHTML = `
    <div class="kp-switch tr-floors" role="group" aria-label="Denah">
      ${entries.map((e, i) => `<button type="button" data-slide="${i}" aria-label="${e.title}">${codeOf(e.floor)}</button>`).join('')}
    </div>
    <figure class="tr-slide">
      <div class="tr-stage">
        <div class="tr-sheet" role="img"></div>
        <button type="button" class="tr-official" hidden><img alt="" decoding="async" /></button>
        <div class="tr-zoom">
          <button type="button" data-zoom="1.6" aria-label="Perbesar">+</button>
          <button type="button" data-zoom="0.625" aria-label="Perkecil">−</button>
        </div>
      </div>
      <figcaption class="tr-bar">
        <div aria-live="polite"><p class="tr-name"></p><p class="tr-facts"></p></div>
        <div class="tr-steps">
          <button type="button" data-step="-1" aria-label="Denah sebelumnya">${icon('left')}</button>
          <span class="tr-count"></span>
          <button type="button" data-step="1" aria-label="Denah berikutnya">${icon('right')}</button>
        </div>
      </figcaption>
    </figure>
    <div class="tr-legend"></div>
    <p class="kp-caption tr-source"></p>
    <div class="kp-links"><a class="kp-link tr-full"></a></div>`;
  const get = (name) => host.querySelector(`.tr-${name}`);
  const buttons = [...host.querySelectorAll('[data-slide]')];
  const [sheetHost, official, legend] = [get('sheet'), get('official'), get('legend')];
  const viewer = createSheetViewer(sheetHost, { wheel: false, onSwipe: (by) => show(at + by) });
  const pictures = entries.filter((e) => e.src).map(pictureOf);

  let at = -1;
  let plan = null;
  let lit = -1;

  const paintOf = (zone, i) => ({ path: zone.path, fill: zone.color, opacity: lit < 0 ? zone.opacity : i === lit ? Math.min(0.85, zone.opacity + 0.25) : zone.opacity * 0.28 });
  const marksOf = () => plan.zones.flatMap((z, i) => (z.mark ? [{ x: z.mark[0], y: z.mark[1], text: z.number, faint: lit >= 0 && lit !== i }] : []));
  function light(index) {
    if (!plan || lit === index) return;
    lit = index;
    legend.querySelectorAll('[data-zone]').forEach((row) => row.classList.toggle('is-lit', Number(row.dataset.zone) === lit));
    viewer.paint(plan.zones.map(paintOf), marksOf());
  }

  const row = (zone) => `
    <li data-zone="${plan.zones.indexOf(zone)}">
      <i style="background:${zone.color}; opacity:${Math.min(1, zone.opacity + 0.2)}"></i>
      ${zone.number ? `<b>${zone.number}</b>` : ''}<span>${zone.name}</span>
    </li>`;

  function show(index) {
    if (index < 0 || index >= entries.length || index === at) return;
    at = index;
    const entry = entries[at];
    plan = coloredPlan(entry.floor, sheetHost.clientWidth < 560 ? 16 : 64);
    plan.zones.forEach((zone) => { zone.path ??= pathOf(zone.rings); });
    lit = -1;
    buttons.forEach((b, i) => setPressed(b, i === at));
    const strip = buttons[at].parentElement;
    strip.scrollTo({ left: buttons[at].offsetLeft - strip.clientWidth / 2 + buttons[at].offsetWidth / 2, behavior: 'smooth' });
    host.querySelectorAll('[data-step]').forEach((b) => { b.disabled = !entries[at + Number(b.dataset.step)]; });
    get('count').textContent = `${at + 1} / ${entries.length}`;
    get('name').textContent = entry.title;
    const levels = plan.sheet.levels.map(([of, level]) => `${of ? `${of} ` : ''}${level} m`);
    get('facts').textContent = [`Lembar ${plan.sheet.code}`, ...levels].join('  ·  ');
    legend.innerHTML = plan.groups.map((g) => `<div>${g.name ? `<p class="tr-legend-name">${g.name}</p>` : ''}<ul>${g.items.map(row).join('')}</ul></div>`).join('');
    get('source').textContent = entry.src
      ? entry.caption
      : `Garis dari gambar kerja lembar ${plan.sheet.code}. ${entry.floor ? 'Warna menandai instalasi.' : 'Warna dari Master Plan dan arsiran lembar.'} Denah berwarna resmi menyusul.`;
    const full = get('full');
    full.href = `/arsitektural?lembar=${plan.sheet.id}`;
    full.textContent = `Buka lembar ${plan.sheet.code} ukuran penuh`;

    official.hidden = !entry.src;
    sheetHost.hidden = Boolean(entry.src);
    get('zoom').hidden = Boolean(entry.src);
    if (entry.src) {
      const img = official.firstElementChild;
      img.alt = entry.alt ?? entry.title;
      img.src = asset(entry.src);
      return;
    }
    sheetHost.setAttribute('aria-label', `Denah berwarna ${entry.title}`);
    viewer.show(plan.sheet, { zones: plan.zones.map(paintOf), marks: marksOf() })
      .then(whenIdle)
      .then(() => [at + 1, at - 1].forEach((i) => entries[i] && !entries[i].src && loadSheet(coloredPlan(entries[i].floor).sheet.file).catch(() => {})))
      .catch((err) => {
        console.error(err);
        get('source').textContent = 'Lembar belum bisa dimuat. Periksa sambungan internet, lalu pilih denah ini lagi.';
        at = -1;
      });
  }

  host.addEventListener('click', (e) => {
    const slide = e.target.closest('[data-slide]');
    const step = e.target.closest('[data-step]');
    const zoom = e.target.closest('[data-zoom]');
    if (slide) show(Number(slide.dataset.slide));
    else if (step) show(at + Number(step.dataset.step));
    else if (zoom) viewer.zoomBy(Number(zoom.dataset.zoom));
  });
  official.addEventListener('click', () => openLightbox(pictures.find((p) => p.src === entries[at].src), { items: pictures }));
  legend.addEventListener('pointerover', (e) => light(Number(e.target.closest('[data-zone]')?.dataset.zone ?? -1)));
  legend.addEventListener('pointerleave', () => light(-1));
  sheetHost.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse' && !e.buttons && plan) light(viewer.pick(e.clientX, e.clientY));
  });
  sheetHost.addEventListener('pointerleave', () => light(-1));

  // The first plan is fetched when the reader comes near.
  const near = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    near.disconnect();
    show(0);
  }, { rootMargin: '600px' });
  near.observe(host);

  return {
    step: (by) => show(at + by),
    dispose() {
      near.disconnect();
      viewer.dispose();
    },
  };
}
