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
