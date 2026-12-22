import { setPressed } from '../utils/dom.js';

/** Buttons for the camera presets. The first preset starts active. */
export function createCameraBar(container, { presets, onSelect }) {
  container.innerHTML = presets
    .map((p) => `<button type="button" class="cam-btn" data-cam="${p.id}">${p.label}</button>`)
    .join('');
  const buttons = [...container.children];

  const mark = (id) => buttons.forEach((b) => setPressed(b, b.dataset.cam === id));

  function select(id) {
    mark(id);
    onSelect(id);
  }

  mark(presets[0].id);
  buttons.forEach((b) => b.addEventListener('click', () => select(b.dataset.cam)));
  return {
    select,
    /** Shows a preset as active without moving the camera. */
    mark,
  };
}
