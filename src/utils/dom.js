export const byId = (id) => document.getElementById(id);

/** Marks one toggle button as on or off, for the eye and for screen readers. */
export function setPressed(button, on) {
  button.classList.toggle('active', on);
  button.setAttribute('aria-pressed', String(on));
}

export function setLayerOpen(layer, open) {
  layer.classList.toggle('open', open);
  layer.setAttribute('aria-hidden', String(!open));
}

/** Layers fade in from visibility:hidden, and hidden elements cannot take focus yet. */
export function focusWhenVisible(el) {
  requestAnimationFrame(() => requestAnimationFrame(() => el.focus({ preventScroll: true })));
}

/** Runs `onChange(true)` on hover or keyboard focus and `onChange(false)` when it ends. */
export function onPoint(el, onChange) {
  el.addEventListener('mouseenter', () => onChange(true));
  el.addEventListener('mouseleave', () => onChange(false));
  el.addEventListener('focus', () => {
    if (el.matches(':focus-visible')) onChange(true);
  });
  el.addEventListener('blur', () => onChange(false));
}

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
export const prefersReducedMotion = () => reducedMotion.matches;

/** Resolves when the running transitions of an element have ended or were interrupted. */
export const transitionsDone = (el) => Promise.allSettled(el.getAnimations().map((a) => a.finished));

/** Resolves once the browser has painted what was just changed. */
export const painted = () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));

/** Resolves when the browser is idle, or after two seconds at most. Safari has no idle callback yet. */
export const whenIdle = () =>
  new Promise((done) => (window.requestIdleCallback ? requestIdleCallback(done, { timeout: 2000 }) : setTimeout(done, 200)));

/** Lets freshly changed text appear softly. Opacity only, so nothing around it is laid out again. */
export function reveal(elements) {
  if (prefersReducedMotion()) return;
  elements.forEach((el) => el.animate([{ opacity: 0.15 }, { opacity: 1 }], { duration: 240, easing: 'ease-out' }));
}

/**
 * Fades new content in over the old one inside a positioned frame. `build(layer)` fills the new
 * layer; it is shown once the images in `sources` are decoded, so nothing pops in half-drawn.
 * `entrance` holds it back while the frame itself moves: painting a sheet costs several frames.
 */
export async function crossFade(frame, build, { sources = [], entrance } = {}) {
  const layer = document.createElement('div');
  layer.className = 'fade-layer';
  build(layer);
  frame.pendingLayer = layer;
  if (entrance) frame.replaceChildren();
  await Promise.all(
    sources.map((src) => {
      const img = new Image();
      img.src = src;
      return img.decode().catch(() => {});
    })
  );
  await entrance;
  if (frame.pendingLayer !== layer) return;
  const old = [...frame.children];
  layer.style.opacity = 0;
  frame.append(layer);
  await painted();
  layer.style.opacity = '';
  if (!prefersReducedMotion()) {
    await layer.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: 'ease-out' }).finished.catch(() => {});
  }
  old.forEach((el) => el.remove());
}
