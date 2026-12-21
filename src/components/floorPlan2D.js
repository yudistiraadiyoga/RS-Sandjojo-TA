/**
 * Floor plan viewer: draws every Instalasi as an SVG contour over its CAD sheet, with pan, zoom,
 * and the paper or blueprint mode. Also draws the plan detail and empty render slot in the modal.
 */

import { drawing } from '../config/projectConfig.js';
import { SECTION_SHAPES } from '../data/sectionShapes.js';

const SHEET = drawing.sheet;

const SHEET_PATH = `M0 0H${SHEET.w}V${SHEET.h}H0Z`;
const MAX_ZOOM = 5;
const MIN_ZOOM = 0.5;
const DRAG_THRESHOLD = 5;

// Kept across floors and shared with the modal, so the presenter picks a mode once.
let blueprintMode = false;
let disposeView = null;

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

export function renderFloorPlan2D(container, floor, { activeInstId, onHoverInst, onSelectInst }) {
  disposeView?.();
  const listeners = new AbortController();
  const { signal } = listeners;

  const shapes = floor.installations.map((inst) => {
    const rings = getRings(inst);
    return { inst, path: toPath(rings), bounds: getBounds(rings) };
  });

  container.innerHTML = `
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
      <div class="cad-viewport" id="cadViewport">
        <div class="cad-sheet" id="cadSheet">
          <img src="${floor.planImage}" alt="Denah 2D ${floor.title}" class="cad-img" width="${SHEET.w}" height="${SHEET.h}" draggable="false" />
          <svg class="cad-sections" id="cadSections" viewBox="0 0 ${SHEET.w} ${SHEET.h}">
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
          ${floor.installations
            .map(
              (inst) =>
                `<span class="sec-num" data-inst="${inst.id}" style="left:${inst.hx}%; top:${inst.hy}%;">${inst.num}</span>`
            )
            .join('')}
        </div>
      </div>
      <div class="cad-caption">
        <div class="cap-text" id="cadCaption"></div>
        <div class="cap-scale" id="cadScale"><span class="cap-scale-bar"></span><span class="cap-scale-val"></span></div>
      </div>
    </div>
  `;

  const plate = container.querySelector('#cadPlate');
  const viewport = container.querySelector('#cadViewport');
  const sheetEl = container.querySelector('#cadSheet');
  const zoomValEl = container.querySelector('#cadZoomVal');
  const veilEl = container.querySelector('.cad-veil');
  const cornersEl = container.querySelector('.cad-corners');
  const captionEl = container.querySelector('#cadCaption');
  const scaleBarEl = container.querySelector('.cap-scale-bar');
  const scaleValEl = container.querySelector('.cap-scale-val');

  // --- View: `fit` frames the building, `zoom` is relative to it
  const all = shapes.map((s) => s.bounds);
  const x0 = Math.min(...all.map((b) => b.x));
  const y0 = Math.min(...all.map((b) => b.y));
  const frame = {
    x: x0,
    y: y0,
    w: Math.max(...all.map((b) => b.x + b.w)) - x0,
    h: Math.max(...all.map((b) => b.y + b.h)) - y0,
  };
  let fit = 1;
  let zoom = 1;
  let panX = 0;
  let panY = 0;
  let touched = false;

  function applyView() {
    // Resizing the sheet (rather than CSS scale) keeps CAD lines crisp at every zoom.
    sheetEl.style.width = `${SHEET.w * fit * zoom}px`;
    sheetEl.style.transform = `translate(${panX}px, ${panY}px)`;
    zoomValEl.textContent = `${Math.round(zoom * 100)}%`;
    const pxPerM = drawing.pxPerMetre * fit * zoom;
    const metres = [1, 2, 5, 10, 20, 50].find((m) => m * pxPerM >= 56) || 50;
    scaleBarEl.style.width = `${metres * pxPerM}px`;
    scaleValEl.textContent = `${metres} m`;
  }

  function resetView() {
    const w = viewport.clientWidth;
    const h = viewport.clientHeight;
    if (!w || !h) return;
    fit = Math.min(w / (frame.w * 1.16), h / (frame.h * 1.14));
    zoom = 1;
    panX = w / 2 - (frame.x + frame.w / 2) * fit;
    panY = h / 2 - (frame.y + frame.h / 2) * fit;
    touched = false;
    applyView();
  }

  function zoomAt(factor, px = viewport.clientWidth / 2, py = viewport.clientHeight / 2) {
    const next = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom * factor));
    panX = px - ((px - panX) * next) / zoom;
    panY = py - ((py - panY) * next) / zoom;
    zoom = next;
    touched = true;
    applyView();
  }

  container.querySelector('.cad-img').addEventListener('error', () => {
    captionEl.innerHTML = `<span class="cap-name">Gambar denah tidak ditemukan</span>
      <span class="cap-meta">Periksa public${floor.planImage}</span>`;
  });

  const resizeObserver = new ResizeObserver(() => {
    if (!touched) resetView();
  });
  resizeObserver.observe(viewport);

  let smoothTimer = null;
  function animateViewChange() {
    sheetEl.classList.add('is-animating');
    clearTimeout(smoothTimer);
    smoothTimer = setTimeout(() => sheetEl.classList.remove('is-animating'), 340);
  }

  container.querySelectorAll('[data-zoom]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const action = btn.getAttribute('data-zoom');
      animateViewChange();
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
  const modeBtns = container.querySelectorAll('[data-mode]');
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
  let suppressClick = false;
  viewport.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    suppressClick = false;
    drag = { x: e.clientX, y: e.clientY, panX, panY, moved: false };
  });
  window.addEventListener(
    'pointermove',
    (e) => {
      if (!drag) return;
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
      drag.moved = true;
      touched = true;
      viewport.classList.add('dragging');
      panX = drag.panX + dx;
      panY = drag.panY + dy;
      applyView();
    },
    { signal }
  );
  const endDrag = () => {
    if (!drag) return;
    suppressClick = drag.moved;
    drag = null;
    viewport.classList.remove('dragging');
  };
  window.addEventListener('pointerup', endDrag, { signal });
  window.addEventListener('pointercancel', endDrag, { signal });

  // --- Highlight
  function setActive(id) {
    const active = shapes.find((s) => s.inst.id === id);
    plate.classList.toggle('has-hover', Boolean(active));
    container.querySelectorAll('[data-inst]').forEach((el) => {
      el.classList.toggle('active', el.getAttribute('data-inst') === id);
    });
    if (active) {
      veilEl.setAttribute('d', SHEET_PATH + active.path);
      cornersEl.setAttribute('d', cornerPath(active.bounds, 14, 34));
      captionEl.innerHTML = `
        <span class="cap-num">${active.inst.num}</span>
        <span class="cap-name">${active.inst.name}</span>
        <span class="cap-meta">Klik untuk denah dan render</span>`;
    } else {
      captionEl.innerHTML = `
        <span class="cap-num">${floor.code}</span>
        <span class="cap-name">Denah ${floor.shortLabel}</span>
        <span class="cap-meta">Arahkan kursor ke area instalasi</span>`;
    }
  }

  container.querySelectorAll('.section-zone').forEach((el) => {
    const inst = floor.installations.find((x) => x.id === el.getAttribute('data-inst'));
    el.addEventListener('mouseenter', () => onHoverInst?.(inst));
    el.addEventListener('mouseleave', () => onHoverInst?.(null));
    el.addEventListener('focus', () => {
      if (el.matches(':focus-visible')) onHoverInst?.(inst);
    });
    el.addEventListener('blur', () => {
      // A mouse press moves focus between zones; only clear a highlight this zone owns.
      if (el.classList.contains('active')) onHoverInst?.(null);
    });
    el.addEventListener('click', () => {
      if (!suppressClick) onSelectInst?.(inst);
    });
    el.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      onSelectInst?.(inst);
    });
  });

  disposeView = () => {
    clearTimeout(smoothTimer);
    listeners.abort();
    resizeObserver.disconnect();
  };

  applyMode();
  resetView();
  setActive(activeInstId);
  return { setActive };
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
    </svg>
  `;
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
