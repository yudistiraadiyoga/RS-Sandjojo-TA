/**
 * Cutaway drawings: one tab per drawing, with pan and zoom, and a contour over every storey that
 * opens its floor. A light image shows first; the detailed one replaces it once the visitor zooms in.
 */

import { CUTAWAY_SHAPES } from '../data/cutawayShapes.js';
import { asset } from '../utils/assets.js';
import { onPoint, prefersReducedMotion, setPressed } from '../utils/dom.js';

const MAX_ZOOM = 6;
const DRAG_THRESHOLD = 5;
const DETAIL_FROM = 1.25;
const SCALE = 1000; // the shapes are written in thousandths of the image
const SHEET_RATIO = 420 / 297; // the section sheets are A3

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const path = (rings) => rings.map((r) => `M${r.map((p) => p.join(' ')).join('L')}Z`).join('');

export function createCutawayViewer(container, { section, drawings, getFloor, onSelectFloor }) {
  container.innerHTML = `
    <header class="ed-header">
      <h2 class="ed-title">${section.title}</h2>
      <div class="ed-lead">${section.lead.map((p) => `<p>${p}</p>`).join('')}</div>
    </header>
    <div class="cut-bar">
      <div class="cut-tabs" role="group" aria-label="Pilih potongan">
        ${drawings.map((d) => `<button type="button" class="cut-tab" data-cut="${d.id}">${d.label}</button>`).join('')}
      </div>
      <div class="cut-tools cut-kinds" role="group" aria-label="Jenis gambar">
        <button type="button" class="cut-tool" data-kind="cut">Potongan 3D</button>
        <button type="button" class="cut-tool" data-kind="sheet">Lembar 2D</button>
      </div>
      <div class="cut-tools" role="group" aria-label="Zoom potongan">
        <button type="button" class="cut-tool" data-zoom="out" aria-label="Perkecil"><svg class="icon" aria-hidden="true"><use href="#i-minus" /></svg></button>
        <span class="cut-zoom">100%</span>
        <button type="button" class="cut-tool" data-zoom="in" aria-label="Perbesar"><svg class="icon" aria-hidden="true"><use href="#i-plus" /></svg></button>
        <button type="button" class="cut-tool" data-zoom="reset">Reset</button>
      </div>
    </div>
    <div class="cut-stage"></div>
    <p class="cut-caption" aria-live="polite"></p>`;

  const stage = container.querySelector('.cut-stage');
  const caption = container.querySelector('.cut-caption');
  const zoomValue = container.querySelector('.cut-zoom');
  const tabs = [...container.querySelectorAll('.cut-tab')];
  const kinds = container.querySelector('.cut-kinds');
  const sheets = new Map();
  let current = null;
  let asSheet = false; // kept from one section to the next
  const now = { k: 1, x: 0, y: 0 };
  const goal = { k: 1, x: 0, y: 0 };
  let frameId = 0;
  let lastTime = 0;
  let near = false;

  const describe = (floor) => {
    caption.innerHTML = floor
      ? `<b>${floor.shortLabel}</b><span class="cut-elev">${floor.elevation}</span><span>${floor.title}</span>`
      : `<b>${current.drawing.name}</b><span>${current.drawing.text}</span>`;
  };

  function build(drawing, file) {
    const { ratio, floors } = file === drawing.id ? CUTAWAY_SHAPES[drawing.id] : { ratio: SHEET_RATIO, floors: {} };
    const el = document.createElement('div');
    el.className = 'cut-sheet';
    const height = Math.round(SCALE / ratio);
    const known = Object.entries(floors).filter(([id]) => getFloor(id));
    el.innerHTML = `
      <img class="cut-img" src="${asset(`/potongan/${file}.webp`)}" alt="${drawing.name}. ${drawing.text}" width="${SCALE}" height="${height}" decoding="async" draggable="false" />
      <svg class="cut-zones" viewBox="0 0 ${SCALE} ${SCALE}" preserveAspectRatio="none">
        ${known.map(([id, rings]) => `<path class="cut-zone" d="${path(rings)}" data-floor="${id}" role="button" tabindex="0" aria-label="Buka ${getFloor(id).shortLabel}, ${getFloor(id).title}" />`).join('')}
      </svg>`;
    const sheet = { drawing, file, ratio, el, img: el.querySelector('.cut-img'), detailed: false };
    el.querySelectorAll('.cut-zone').forEach((zone) => {
      const floor = getFloor(zone.dataset.floor);
      onPoint(zone, (on) => describe(on ? floor : null));
      zone.addEventListener('click', () => dragged || onSelectFloor(floor));
      zone.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        onSelectFloor(floor);
      });
    });
    stage.append(el);
    return sheet;
  }

  function detail() {
    const sheet = current;
    if (sheet.detailed || goal.k < DETAIL_FROM) return;
    sheet.detailed = true;
    const img = new Image();
    img.src = asset(`/potongan/${sheet.file}_hd.webp`);
    img.decode().then(
      () => { sheet.img.src = img.src; },
      () => { sheet.detailed = false; }
    );
  }

  // --- View: `k` is 1 when the whole drawing fits the stage, x and y are pixels
  const size = () => {
    const w = Math.min(stage.clientWidth, stage.clientHeight * current.ratio);
    return { w, h: w / current.ratio };
  };

  /** Keeps the drawing over the stage, and in its middle along a side where it is smaller. */
  function bound(view) {
    const { w, h } = size();
    [['x', w, stage.clientWidth], ['y', h, stage.clientHeight]].forEach(([key, length, room]) => {
      const free = room - length * view.k;
      view[key] = free > 0 ? free / 2 : clamp(view[key], free, 0);
    });
  }

  function place() {
    const { w, h } = size();
    current.el.style.width = `${w}px`;
    current.el.style.height = `${h}px`;
    current.el.style.transform = `translate(${now.x}px, ${now.y}px) scale(${now.k})`;
  }

  function show() {
    zoomValue.textContent = `${Math.round(goal.k * 100)}%`;
    stage.classList.toggle('is-zoomed', goal.k > 1.01);
  }

  function tick(time) {
    const share = 1 - Math.exp(-Math.min(time - lastTime, 40) / 70);
    lastTime = time;
    let left = 0;
    ['k', 'x', 'y'].forEach((key) => {
      now[key] += (goal[key] - now[key]) * share;
      left = Math.max(left, Math.abs(goal[key] - now[key]) * (key === 'k' ? 1000 : 1));
    });
    if (left < 0.4) Object.assign(now, goal);
    place();
    frameId = left < 0.4 ? 0 : requestAnimationFrame(tick);
    if (!frameId) stage.classList.remove('is-moving');
  }

  function move({ smooth = true } = {}) {
    bound(goal);
    show();
    detail();
    if (!smooth || prefersReducedMotion()) {
      cancelAnimationFrame(frameId);
      frameId = 0;
      Object.assign(now, goal);
      place();
    } else if (!frameId) {
      lastTime = performance.now();
      stage.classList.add('is-moving');
      frameId = requestAnimationFrame(tick);
    }
  }

  function zoomAt(factor, px = stage.clientWidth / 2, py = stage.clientHeight / 2) {
    const k = clamp(goal.k * factor, 1, MAX_ZOOM);
    goal.x = px - ((px - goal.x) * k) / goal.k;
    goal.y = py - ((py - goal.y) * k) / goal.k;
    goal.k = k;
    move();
  }

  function reset(options) {
    Object.assign(goal, { k: 1, x: 0, y: 0 });
    move(options);
  }

  function open(id) {
    const drawing = drawings.find((d) => d.id === id);
    const file = drawing.sheet && asSheet ? `${id}_2d` : id;
    if (!sheets.has(file)) sheets.set(file, build(drawing, file));
    current?.el.classList.remove('is-shown');
    current = sheets.get(file);
    kinds.hidden = !drawing.sheet;
    [...kinds.children].forEach((b) => setPressed(b, (b.dataset.kind === 'sheet') === (file !== id)));
    current.el.classList.add('is-shown');
    tabs.forEach((tab) => setPressed(tab, tab.dataset.cut === id));
    describe(null);
    reset({ smooth: false });
  }

  tabs.forEach((tab) => tab.addEventListener('click', () => open(tab.dataset.cut)));
  [...kinds.children].forEach((button) =>
    button.addEventListener('click', () => {
      asSheet = button.dataset.kind === 'sheet';
      open(current.drawing.id);
    })
  );
  container.querySelectorAll('[data-zoom]').forEach((button) =>
    button.addEventListener('click', () => {
      const { zoom } = button.dataset;
      if (zoom === 'reset') reset();
      else zoomAt(zoom === 'in' ? 1.5 : 1 / 1.5);
    })
  );

  // The page keeps scrolling over a drawing at rest. Zoomed in, or with Ctrl, the wheel zooms.
  stage.addEventListener(
    'wheel',
    (e) => {
      if (!e.ctrlKey && (goal.k <= 1.01 || (goal.k >= MAX_ZOOM && e.deltaY < 0))) return;
      e.preventDefault();
      const box = stage.getBoundingClientRect();
      zoomAt(Math.exp(-clamp(e.deltaY, -120, 120) * 0.0022), e.clientX - box.left, e.clientY - box.top);
    },
    { passive: false }
  );

  // --- Drag to pan, two fingers to zoom
  const pointers = new Map();
  let dragged = false;
  let start = null;
  const spread = () => {
    const [a, b] = [...pointers.values()];
    return { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  };
  stage.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    if (!pointers.size) dragged = false;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    start = { x: e.clientX, y: e.clientY, view: { ...goal }, pinch: pointers.size === 2 ? spread() : null };
  });
  window.addEventListener('pointermove', (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (start.pinch && pointers.size === 2) {
      dragged = true;
      const box = stage.getBoundingClientRect();
      const s = spread();
      const k = clamp((start.view.k * s.d) / start.pinch.d, 1, MAX_ZOOM);
      goal.x = s.x - box.left - ((start.pinch.x - box.left - start.view.x) * k) / start.view.k;
      goal.y = s.y - box.top - ((start.pinch.y - box.top - start.view.y) * k) / start.view.k;
      goal.k = k;
      move({ smooth: false });
      return;
    }
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (!dragged && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
    dragged = true;
    if (goal.k <= 1.01) return;
    stage.classList.add('is-dragging');
    goal.x = start.view.x + dx;
    goal.y = start.view.y + dy;
    move({ smooth: false });
  });
  const release = (e) => {
    if (!pointers.delete(e.pointerId)) return;
    const [rest] = pointers.values();
    if (rest) start = { ...rest, view: { ...goal }, pinch: null };
    else stage.classList.remove('is-dragging');
  };
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);
  stage.addEventListener('dblclick', (e) => {
    const box = stage.getBoundingClientRect();
    if (!e.target.closest('.cut-zone')) zoomAt(2, e.clientX - box.left, e.clientY - box.top);
  });

  new ResizeObserver(() => near && move({ smooth: false })).observe(stage);
  // The first drawing is fetched when the section comes near the window.
  const watch = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) return;
      watch.disconnect();
      near = true;
      open(drawings[0].id);
    },
    { rootMargin: '900px' }
  );
  watch.observe(stage);
  setPressed(tabs[0], true);
}
