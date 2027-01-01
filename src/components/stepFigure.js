import { setPressed } from '../utils/dom.js';
import { pendingFigure, pictureOf } from './pendingAsset.js';

/** A picture that changes with a button per step. The arrow keys step as well while a button has focus. */
export function createStepFigure(host, steps, { label }) {
  const items = steps.filter((s) => s.src).map(pictureOf);
  host.innerHTML = `
    <div class="kp-switch" role="group" aria-label="${label}">
      ${steps.map((s, i) => `<button type="button" data-step="${i}">${s.title}</button>`).join('')}
    </div>
    <div class="kp-step-stage"></div>
    <p class="kp-step-text" aria-live="polite"></p>`;
  const buttons = [...host.querySelectorAll('[data-step]')];
  const stage = host.querySelector('.kp-step-stage');
  const text = host.querySelector('.kp-step-text');
  // All steps lie in one place, so the page does not move when they change.
  const figures = steps.map((s) => pendingFigure(s, { items, lazy: false }));
  stage.append(...figures);

  function show(index) {
    buttons.forEach((b, i) => setPressed(b, i === index));
    figures.forEach((f, i) => {
      f.classList.toggle('is-shown', i === index);
      f.inert = i !== index;
    });
    text.textContent = steps[index].text ?? '';
    text.hidden = !steps[index].text;
  }
  buttons.forEach((b, i) => {
    b.addEventListener('click', () => show(i));
    b.addEventListener('keydown', (e) => {
      const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (!by) return;
      e.stopPropagation();
      const next = (i + by + buttons.length) % buttons.length;
      buttons[next].focus();
      show(next);
    });
  });
  show(0);
}
