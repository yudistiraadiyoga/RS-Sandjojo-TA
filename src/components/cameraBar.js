import { setPressed } from '../utils/dom.js';

/** Buttons for the camera presets. The first preset starts active. */
export function createCameraBar(container, { presets, onSelect }) {
  container.innerHTML = presets
    .map((p) => `<button type="button" class="cam-btn" data-cam="${p.id}">${p.label}</button>`)
    .join('');
  const buttons = [...container.children];

  function select(id) {
    buttons.forEach((b) => setPressed(b, b.dataset.cam === id));
    onSelect(id);
  }

  buttons.forEach((b) => {
    setPressed(b, b.dataset.cam === presets[0].id);
    b.addEventListener('click', () => select(b.dataset.cam));
  });
  return { select };
}
