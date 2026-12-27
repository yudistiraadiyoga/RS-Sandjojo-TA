/**
 * Floor plan viewer: draws every Instalasi as an SVG contour over its CAD sheet, with pan, zoom,
 * and the paper or blueprint mode. Also draws the plan detail and empty render slot in the modal.
 */

import { buildings, drawing } from '../config/projectConfig.js';
import { PLAN_LEVELS } from '../data/planLevels.js';
import { SECTION_SHAPES } from '../data/sectionShapes.js';
import { painted, prefersReducedMotion } from '../utils/dom.js';

const SHEET = drawing.sheet;

const SHEET_PATH = `M0 0H${SHEET.w}V${SHEET.h}H0Z`;
const MAX_ZOOM = 5;
const MIN_ZOOM = 0.5;
const DRAG_THRESHOLD = 5;
// Same length as the opacity transition of .cad-layer.
const FADE_MS = 280;
const SETTLE_MS = 90;
// Moving in on an Instalasi: length, share after which its detail may open, and the frame around it.
const ENTER_MS = 420;
const LEAVE_MS = 460;
const APPROACH = 0.62;
const ROOM_MARGIN = 1.18;
const MIN_ROOM_ZOOM = 1.5;

// Kept across floors and shared with the modal, so the presenter picks a mode once.
let blueprintMode = false;

function getRings(inst) {
  if (SECTION_SHAPES[inst.id]) return SECTION_SHAPES[inst.id];
  const s = inst.section || { x: inst.hx - 8, y: inst.hy - 8, w: 16, h: 16 };
  const x0 = (s.x / 100) * SHEET.w;
  const y0 = (s.y / 100) * SHEET.h;
  const x1 = x0 + (s.w / 100) * SHEET.w;
  const y1 = y0 + (s.h / 100) * SHEET.h;
  return [[[x0, y0], [x1, y0], [x1, y1], [x0, y1]]];
}

const toPath = (rings) => rings.map((r) => `M${r.map((p) => p.join(' ')).join('L')}Z`).join('');

function getBounds(rings) {
  const pts = rings.flat();
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}

/** Four L-shaped registration marks around a bounding box. */
function cornerPath({ x, y, w, h }, gap, len) {
  const l = x - gap;
  const t = y - gap;
  const r = x + w + gap;
  const b = y + h + gap;
  return (
    `M${l} ${t + len}V${t}H${l + len}M${r - len} ${t}H${r}V${t + len}` +
    `M${r} ${b - len}V${b}H${r - len}M${l + len} ${b}H${l}V${b - len}`
  );
}

const SHELL = `
  <div class="cad-toolbar">
    <div class="cad-tool-group" role="group" aria-label="Mode warna denah">
      <button type="button" class="cad-btn" data-mode="paper">Kertas CAD</button>
      <button type="button" class="cad-btn" data-mode="blueprint">Blueprint</button>
    </div>
    <div class="cad-tool-group" role="group" aria-label="Zoom denah">
      <button type="button" class="cad-btn cad-btn-icon" data-zoom="out" aria-label="Perkecil denah"><svg class="icon" aria-hidden="true"><use href="#i-minus" /></svg></button>
      <span class="cad-zoom-val" id="cadZoomVal">100%</span>
      <button type="button" class="cad-btn cad-btn-icon" data-zoom="in" aria-label="Perbesar denah"><svg class="icon" aria-hidden="true"><use href="#i-plus" /></svg></button>
      <button type="button" class="cad-btn" data-zoom="reset">Reset</button>
    </div>
  </div>

  <div class="cad-plate" id="cadPlate">
    <div class="cad-viewport" id="cadViewport"></div>
    <div class="cad-caption">
      <div class="cap-text" id="cadCaption"></div>
      <div class="cap-scale" id="cadScale"><span class="cap-scale-bar"></span><span class="cap-scale-val"></span></div>
    </div>
  </div>
`;

/** Levels from the section drawings, by the name of the sheet: hospital and parking share one. */
const levelsOf = (floor) => PLAN_LEVELS[floor.planImage.match(/denah_(\w+)\.webp/)?.[1]] ?? [];

const layerMarkup = (floor, shapes) => `
  <div class="cad-sheet">
    <img src="${floor.planImage}" alt="Denah 2D ${floor.title}" class="cad-img" width="${SHEET.w}" height="${SHEET.h}" draggable="false" />
    <svg class="cad-sections" viewBox="0 0 ${SHEET.w} ${SHEET.h}">
      <path class="cad-veil" d="" fill-rule="evenodd" />
      ${shapes
        .map(
          ({ inst, path }) => `
        <path
          class="section-zone"
          d="${path}"
          fill-rule="evenodd"
          style="--sec-color:${inst.color};"
          data-inst="${inst.id}"
          role="button"
          tabindex="0"
          aria-label="Buka detail ${inst.name}" />`
        )
        .join('')}
      <path class="cad-corners" d="" />
    </svg>
  </div>
  ${levelsOf(floor).map(([text, , , cut]) => `<span class="plan-level" data-cut="${cut}">${text}</span>`).join('')}
  ${shapes.map(({ inst }) => `<span class="sec-num" data-inst="${inst.id}">${inst.num}</span>`).join('')}
`;

/** Bounding box of the building on the sheet, which the view is framed on. */
function frameOf(shapes) {
  const all = shapes.map((s) => s.bounds);
  const x = Math.min(...all.map((b) => b.x));
  const y = Math.min(...all.map((b) => b.y));
  return { x, y, w: Math.max(...all.map((b) => b.x + b.w)) - x, h: Math.max(...all.map((b) => b.y + b.h)) - y };
}

/**
 * The viewer stays in place while floors come and go: every floor is a layer of its own that fades
 * in over the last one once its sheet is decoded. Zooming scales the finished layer, and the sheet
 * is only laid out again, for crisp CAD lines, when the movement has stopped.
 */
export function createPlanViewer(container, { onHoverInst, onSelectInst }) {
  container.innerHTML = SHELL;
  const plate = container.querySelector('#cadPlate');
  const viewport = container.querySelector('#cadViewport');
  const zoomValEl = container.querySelector('#cadZoomVal');
  const captionEl = container.querySelector('#cadCaption');
  const scaleBarEl = container.querySelector('.cap-scale-bar');
  const scaleValEl = container.querySelector('.cap-scale-val');
  const modeBtns = container.querySelectorAll('[data-mode]');

  let layer = null; // the newest floor: it takes all input, even while its sheet is still decoding
  let shown = null; // the floor on the plate
  let suppressClick = false;
  const sheets = new Map(); // keeps neighbouring sheets in memory

  // --- View: `fit` frames the building, `now.k` and `goal.k` are pixels per sheet unit
  let frameId = 0;
  let lastTime = 0;
  let settleTimer = null;
  let glide = null; // a timed move, instead of the pull that follows wheel and buttons
  let before = null; // the view to return to from an Instalasi

  function place() {
    const { now, sheetEl, width, nums, levels } = layer;
    sheetEl.style.transform = `translate(${now.x}px, ${now.y}px) scale(${(SHEET.w * now.k) / width})`;
    // Numbers keep their size, so they travel on their own instead of with the sheet.
    nums.forEach(({ el, x, y }) => {
      el.style.transform = `translate(${now.x + x * now.k}px, ${now.y + y * now.k}px) translate(-50%, -50%)`;
    });
    // The tip of the level mark stands on its point.
    levels.forEach(({ el, x, y }) => {
      el.style.transform = `translate(${now.x + x * now.k}px, ${now.y + y * now.k}px) translate(-50%, -100%)`;
    });
  }

  /** Lays the sheet out at its real size, which redraws the CAD lines sharp. */
  function sharpen() {
    clearTimeout(settleTimer);
    layer.width = SHEET.w * layer.now.k;
    layer.sheetEl.style.width = `${layer.width}px`;
    place();
    if (layer.width * window.devicePixelRatio > SHEET.w * 1.05) enlarge(layer);
  }

  /** Puts the large sheet in place of the small one, which it matches line for line. */
  function enlarge(target) {
    if (target.large) return;
    target.large = true;
    const img = new Image();
    img.src = target.floor.planImageLarge;
    img.decode().then(
      () => { target.el.querySelector('.cad-img').src = img.src; },
      () => { target.large = false; }
    );
  }

  function tick(time) {
    if (glide) stepGlide(time);
    else follow(time);
  }

  function stepGlide(time) {
    const { from, ms, start, onApproach, onEnd } = glide;
    const { now, goal } = layer;
    const t = Math.min(1, (time - start) / ms);
    const share = t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2;
    ['k', 'x', 'y'].forEach((key) => {
      now[key] = from[key] + (goal[key] - from[key]) * share;
    });
    place();
    if (t >= APPROACH) onApproach?.();
    if (t < 1) {
      frameId = requestAnimationFrame(tick);
      return;
    }
    glide = null;
    frameId = 0;
    onEnd?.();
  }

  /** Moves to a view in a fixed time, evenly eased. */
  function glideTo(goal, ms, { onApproach, onEnd } = {}) {
    stopMoving();
    Object.assign(layer.goal, goal);
    showScale();
    if (prefersReducedMotion()) {
      Object.assign(layer.now, layer.goal);
      place();
      onApproach?.();
      onEnd?.();
      return;
    }
    glide = { from: { ...layer.now }, ms, start: performance.now(), onApproach, onEnd };
    frameId = requestAnimationFrame(tick);
  }

  function follow(time) {
    const { now, goal } = layer;
    const share = 1 - Math.exp(-Math.min(time - lastTime, 40) / 62);
    lastTime = time;
    // One share for all three numbers keeps the point under the cursor in place.
    ['k', 'x', 'y'].forEach((key) => {
      now[key] += (goal[key] - now[key]) * share;
    });
    const left = Math.max(Math.abs(goal.x - now.x), Math.abs(goal.y - now.y), Math.abs(goal.k - now.k) * SHEET.w);
    if (left < 0.4) {
      Object.assign(now, goal);
      frameId = 0;
      place();
      settleTimer = setTimeout(sharpen, SETTLE_MS);
      return;
    }
    place();
    frameId = requestAnimationFrame(tick);
  }

  function stopMoving() {
    cancelAnimationFrame(frameId);
    clearTimeout(settleTimer);
    frameId = 0;
    glide = null;
  }

  function moveTo(goal, { smooth = true } = {}) {
    if (glide) stopMoving();
    Object.assign(layer.goal, goal);
    showScale();
    clearTimeout(settleTimer);
    if (!smooth || prefersReducedMotion()) {
      stopMoving();
      Object.assign(layer.now, layer.goal);
      sharpen();
    } else if (!frameId) {
      lastTime = performance.now();
      frameId = requestAnimationFrame(tick);
    }
  }

  function showScale() {
    const { goal, fit } = layer;
    zoomValEl.textContent = `${Math.round((goal.k / fit) * 100)}%`;
    const pxPerM = layer.pxPerMetre * goal.k;
    const metres = [1, 2, 5, 10, 20, 50].find((m) => m * pxPerM >= 56) || 50;
    scaleBarEl.style.width = `${metres * pxPerM}px`;
    scaleValEl.textContent = `${metres} m`;
  }

  /** View at scale `k` with a box of the sheet in the middle of the plate. */
  const centred = ({ x, y, w, h }, k) => ({
    k, x: viewport.clientWidth / 2 - (x + w / 2) * k, y: viewport.clientHeight / 2 - (y + h / 2) * k,
  });

  function fitted() {
    const { frame } = layer;
    layer.fit = Math.min(viewport.clientWidth / (frame.w * 1.16), viewport.clientHeight / (frame.h * 1.14));
    return centred(frame, layer.fit);
  }

  function resetView(options) {
    if (!viewport.clientWidth || !viewport.clientHeight) return;
    layer.touched = false;
    moveTo(fitted(), options);
  }

  function roomView(inst) {
    const { bounds } = layer.shapes.find((s) => s.inst.id === inst.id);
    const k = Math.min(viewport.clientWidth / (bounds.w * ROOM_MARGIN), viewport.clientHeight / (bounds.h * ROOM_MARGIN));
    return centred(bounds, Math.min(MAX_ZOOM * layer.fit, Math.max(MIN_ROOM_ZOOM * layer.fit, k)));
  }

  /** @returns {Promise<void>} resolves shortly before arrival, when the detail may start to fade in */
  function enter(inst) {
    drag = null;
    before = { layer, touched: layer.touched, view: { ...layer.goal } };
    layer.touched = true;
    viewport.classList.add('is-gliding');
    return new Promise((resolve) => {
      glideTo(roomView(inst), ENTER_MS, { onApproach: resolve });
    });
  }

  /** Goes back to the view before `enter`, starting at the Instalasi the visitor looked at last. */
  function leave(inst) {
    viewport.classList.remove('is-gliding');
    if (before?.layer !== layer) return;
    const { touched, view } = before;
    before = null;
    if (!glide) {
      Object.assign(layer.now, roomView(inst));
      place();
    }
    // The plate may have changed size meanwhile, so an untouched view is framed anew.
    glideTo(touched ? view : fitted(), LEAVE_MS, { onEnd: sharpen });
    layer.touched = touched;
  }

  function zoomAt(factor, px = viewport.clientWidth / 2, py = viewport.clientHeight / 2) {
    const { goal, fit } = layer;
    const k = Math.min(MAX_ZOOM * fit, Math.max(MIN_ZOOM * fit, goal.k * factor));
    layer.touched = true;
    moveTo({ k, x: px - ((px - goal.x) * k) / goal.k, y: py - ((py - goal.y) * k) / goal.k });
  }

  new ResizeObserver(() => {
    if (layer && !layer.touched) resetView({ smooth: false });
  }).observe(viewport);

  container.querySelectorAll('[data-zoom]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const action = btn.getAttribute('data-zoom');
      if (action === 'reset') resetView();
      else zoomAt(action === 'in' ? 1.25 : 0.8);
    });
  });

  viewport.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      const box = viewport.getBoundingClientRect();
      zoomAt(e.deltaY < 0 ? 1.12 : 1 / 1.12, e.clientX - box.left, e.clientY - box.top);
    },
    { passive: false }
  );

  // --- Paper / blueprint
  function applyMode() {
    plate.classList.toggle('blueprint-mode', blueprintMode);
    modeBtns.forEach((b) => {
      const on = (b.getAttribute('data-mode') === 'blueprint') === blueprintMode;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', String(on));
    });
  }
  modeBtns.forEach((b) =>
    b.addEventListener('click', () => {
      blueprintMode = b.getAttribute('data-mode') === 'blueprint';
      applyMode();
    })
  );

  // --- Drag to pan. Zones cover most of the plan, so a drag may start on one.
  let drag = null;
  viewport.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    suppressClick = false;
    drag = { x: e.clientX, y: e.clientY, moved: false };
  });
  window.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    if (!drag.moved) {
      if (Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
      drag = { ...drag, moved: true, viewX: layer.now.x, viewY: layer.now.y };
      stopMoving();
      layer.touched = true;
      viewport.classList.add('dragging');
    }
    const { now, goal } = layer;
    now.x = goal.x = drag.viewX + dx;
    now.y = goal.y = drag.viewY + dy;
    goal.k = now.k;
    place();
  });
  const endDrag = () => {
    if (!drag) return;
    suppressClick = drag.moved;
    if (drag.moved) {
      showScale();
      sharpen();
    }
    drag = null;
    viewport.classList.remove('dragging');
  };
  window.addEventListener('pointerup', endDrag);
  window.addEventListener('pointercancel', endDrag);

  // --- Highlight
  function setActive(id) {
    if (!layer) return;
    const { el, floor, shapes, veilEl, cornersEl } = layer;
    const active = shapes.find((s) => s.inst.id === id);
    el.classList.toggle('has-hover', Boolean(active));
    el.querySelectorAll('[data-inst]').forEach((node) => {
      node.classList.toggle('active', node.getAttribute('data-inst') === id);
    });
    if (active) {
      veilEl.setAttribute('d', SHEET_PATH + active.path);
      cornersEl.setAttribute('d', cornerPath(active.bounds, 14, 34));
    }
    if (layer.failed) return;
    captionEl.innerHTML = active
      ? `<span class="cap-num">${active.inst.num}</span>
        <span class="cap-name">${active.inst.name}</span>
        <span class="cap-meta">Klik untuk denah dan render</span>`
      : `<span class="cap-num">${floor.code}</span>
        <span class="cap-name">Denah ${floor.shortLabel}</span>
        <span class="cap-meta">Arahkan kursor ke salah satu area</span>`;
  }

  function bindZones({ el, shapes }) {
    el.querySelectorAll('.section-zone').forEach((zone) => {
      const { inst } = shapes.find((s) => s.inst.id === zone.getAttribute('data-inst'));
      zone.addEventListener('mouseenter', () => onHoverInst(inst));
      zone.addEventListener('mouseleave', () => onHoverInst(null));
      zone.addEventListener('focus', () => {
        if (zone.matches(':focus-visible')) onHoverInst(inst);
      });
      zone.addEventListener('blur', () => {
        // A mouse press moves focus between zones; only clear a highlight this zone owns.
        if (zone.classList.contains('active') && !el.inert) onHoverInst(null);
      });
      zone.addEventListener('click', () => {
        if (!suppressClick) onSelectInst(inst);
      });
      zone.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        onSelectInst(inst);
      });
    });
  }

  function createLayer(floor) {
    const shapes = floor.installations.map((inst) => {
      const rings = getRings(inst);
      return { inst, path: toPath(rings), bounds: getBounds(rings) };
    });
    const el = document.createElement('div');
    el.className = 'cad-layer';
    el.innerHTML = layerMarkup(floor, shapes);
    const numEls = [...el.querySelectorAll('.sec-num')];
    const levelEls = [...el.querySelectorAll('.plan-level')];
    return {
      el, floor, shapes,
      sheetEl: el.querySelector('.cad-sheet'),
      veilEl: el.querySelector('.cad-veil'),
      cornersEl: el.querySelector('.cad-corners'),
      nums: shapes.map(({ inst }, i) => ({ el: numEls[i], x: (inst.hx / 100) * SHEET.w, y: (inst.hy / 100) * SHEET.h })),
      levels: levelsOf(floor).map(([, x, y], i) => ({ el: levelEls[i], x, y })),
      frame: floor.frame ?? frameOf(shapes),
      pxPerMetre: buildings.find((b) => b.id === floor.building).pxPerMetre,
      fit: 1, width: SHEET.w, touched: false, failed: false, large: false,
      now: { k: 1, x: 0, y: 0 },
      goal: { k: 1, x: 0, y: 0 },
    };
  }

  function dismiss(old) {
    old.el.classList.remove('is-in');
    setTimeout(() => old.el.remove(), FADE_MS + 40);
  }

  /** @param {boolean} [fresh] the plate is coming into view, so no earlier floor may show on it */
  async function show(floor, { fresh = false } = {}) {
    stopMoving();
    viewport.classList.remove('is-gliding');
    if (layer) layer.el.inert = true;
    if (layer && layer !== shown) layer.el.remove();
    drag = null;
    const next = createLayer(floor);
    layer = next;
    viewport.append(next.el);
    bindZones(next);
    resetView({ smooth: false });
    setActive(null);
    if (fresh) {
      shown?.el.remove();
      shown = null;
    }

    const img = next.el.querySelector('.cad-img');
    // A sheet that still has to come over the network must not leave the last floor below the new title.
    if (shown && !img.complete) {
      dismiss(shown);
      shown = null;
    }
    try {
      await img.decode();
    } catch {
      next.failed = true;
    }
    if (layer !== next) return;
    if (next.failed) {
      captionEl.innerHTML = `<span class="cap-name">Gambar denah tidak ditemukan</span>
        <span class="cap-meta">Periksa public${floor.planImage.split('?')[0]}</span>`;
    }
    // Painting a sheet takes several frames, so that is over before the fade begins.
    next.el.classList.add('is-ready');
    await painted();
    if (layer !== next) return;
    next.el.classList.add('is-in');
    if (shown) dismiss(shown);
    shown = next;
  }

  applyMode();

  return {
    show,
    setActive,
    enter,
    leave,
    /** Decodes the sheets that are one step away and lets go of the others. */
    keepReady(sources) {
      [...sheets.keys()].filter((src) => !sources.includes(src)).forEach((src) => sheets.delete(src));
      sources.filter((src) => !sheets.has(src)).forEach((src) => {
        const img = new Image();
        img.src = src;
        img.decode().catch(() => {});
        sheets.set(src, img);
      });
    },
  };
}

/**
 * Shows one Instalasi inside the detail modal. The viewBox is the shape's own bounds plus
 * context; `meet` keeps the drawing's true ratio and fills the rest of the frame with plan.
 */
export function renderSectionFloorPlan(container, floor, inst, { blueprint = blueprintMode } = {}) {
  const rings = getRings(inst);
  const b = getBounds(rings);
  const pad = Math.max(60, Math.max(b.w, b.h) * 0.1);
  const path = toPath(rings);

  container.innerHTML = `
    <svg
      class="sec-preview ${blueprint ? 'blueprint-mode' : ''}"
      viewBox="${b.x - pad} ${b.y - pad} ${b.w + pad * 2} ${b.h + pad * 2}"
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label="Potongan denah ${floor.code}, ${inst.name}"
      style="--sec-color:${inst.color};">
      <image class="cad-img" href="${floor.planImage}" width="${SHEET.w}" height="${SHEET.h}" />
      <path class="cad-veil" d="${SHEET_PATH}${path}" fill-rule="evenodd" />
      <path class="section-zone active" d="${path}" fill-rule="evenodd" />
      ${levelsOf(floor).filter(([, x, y]) => x > b.x - pad && x < b.x + b.w + pad && y > b.y - pad && y < b.y + b.h + pad).map(([text, x, y]) => `
      <g class="sec-level" transform="translate(${x} ${y}) scale(${(Math.max(b.w, b.h) + pad * 2) / 900})">
        <path d="M0 0l-5 -7h10z" /><text y="-10" text-anchor="middle">${text}</text>
      </g>`).join('')}
    </svg>
  `;
  const large = new Image();
  large.src = floor.planImageLarge;
  large.decode().then(() => container.querySelector('.cad-img')?.setAttribute('href', large.src), () => {});
}

/** Fills an empty render slot with the room's own outline, at its true proportions. */
export function renderRenderPlaceholder(container, inst) {
  const rings = getRings(inst);
  const b = getBounds(rings);
  const pad = Math.max(b.w, b.h) * 0.16;
  container.innerHTML = `
    <div class="im-render-placeholder" style="--sec-color:${inst.color};">
      <svg class="im-ph-plan" viewBox="${b.x - pad} ${b.y - pad} ${b.w + pad * 2} ${b.h + pad * 2}" aria-hidden="true">
        <path d="${toPath(rings)}" fill-rule="evenodd" />
      </svg>
      <div class="im-ph-text">
        <p class="im-ph-title">Render ruang belum dipasang</p>
        <p class="im-ph-desc">Simpan hasil Google Flow sebagai <code>${inst.suggestedFile}</code></p>
      </div>
    </div>
  `;
}
