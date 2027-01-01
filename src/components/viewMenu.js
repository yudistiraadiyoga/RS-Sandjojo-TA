import { onPoint, setPressed } from '../utils/dom.js';

/**
 * The View Menu over the 3D model: one button per view, then Section View with the four sections.
 * @param {HTMLElement} container
 * @param {object} options
 * @param {{ preset: string, label: string }[]} options.views
 * @param {{ id: string, label: string }[]} options.sections
 * @param {string} options.first preset that is on show at the start
 * @param {(preset: string) => void} options.onSelectView
 * @param {(id: string|null) => void} options.onSelectSection null closes the section
 */
export function createViewMenu(container, { views, sections, first, onSelectView, onSelectSection }) {
  const icon = (name) => `<svg class="icon" aria-hidden="true"><use href="#i-${name}" /></svg>`;
  container.innerHTML = `
    <button type="button" class="vi-back" hidden>${icon('left')}Kembali ke model 3D</button>
    <div class="vi-menu">
      ${views.map((v) => `<button type="button" class="vi-view" data-view="${v.preset}">${v.label}</button>`).join('')}
      <div class="vi-drop">
        <button type="button" class="vi-view vi-drop-btn" aria-expanded="false" aria-controls="sectionList"><span>Section View</span>${icon('chevron')}</button>
        <ul class="vi-drop-list" id="sectionList" hidden>
          ${sections.map((s) => `<li><button type="button" class="vi-drop-item" data-section="${s.id}">${s.label}</button></li>`).join('')}
        </ul>
      </div>
    </div>`;
  const back = container.querySelector('.vi-back');
  const buttons = [...container.querySelectorAll('[data-view]')];
  const drop = container.querySelector('.vi-drop');
  const toggle = container.querySelector('.vi-drop-btn');
  const label = toggle.querySelector('span');
  const list = container.querySelector('.vi-drop-list');
  const items = [...list.querySelectorAll('button')];
  let view = first;
  let section = null;

  function paint() {
    buttons.forEach((b) => setPressed(b, !section && b.dataset.view === view));
    items.forEach((b) => setPressed(b, b.dataset.section === section));
    toggle.classList.toggle('active', Boolean(section));
    label.textContent = sections.find((s) => s.id === section)?.label ?? 'Section View';
    back.hidden = !section;
  }

  const isOpen = () => !list.hidden;
  function setOpen(open) {
    list.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    drop.classList.toggle('is-open', open);
  }

  function chooseSection(id) {
    if (section === id) return;
    section = id;
    paint();
    onSelectSection(id);
  }

  toggle.addEventListener('click', () => setOpen(!isOpen()));
  items.forEach((b) =>
    b.addEventListener('click', () => {
      setOpen(false);
      toggle.focus({ preventScroll: true });
      chooseSection(b.dataset.section);
    })
  );
  back.addEventListener('click', () => {
    chooseSection(null);
    toggle.focus({ preventScroll: true });
  });
  drop.addEventListener('focusout', (e) => {
    if (!drop.contains(e.relatedTarget)) setOpen(false);
  });
  document.addEventListener('pointerdown', (e) => {
    if (isOpen() && !drop.contains(e.target)) setOpen(false);
  });
  drop.addEventListener('keydown', (e) => {
    const at = items.indexOf(document.activeElement);
    const go = (i) => {
      e.preventDefault();
      e.stopPropagation();
      setOpen(true);
      items[(i + items.length) % items.length].focus();
    };
    // The list opens upwards, so both arrows lead into it.
    if (e.key === 'ArrowDown') go(at + 1);
    else if (e.key === 'ArrowUp') go(at < 0 ? items.length - 1 : at - 1);
    else if (e.key === 'Escape' && isOpen()) {
      e.stopPropagation();
      setOpen(false);
      toggle.focus({ preventScroll: true });
    }
  });

  buttons.forEach((b) => {
    b.addEventListener('click', () => select(b.dataset.view));
    onPoint(b, (on) => on && setOpen(false));
  });

  function select(preset) {
    view = preset;
    if (section) chooseSection(null);
    paint();
    onSelectView(preset);
  }

  paint();
  return {
    select,
    /** Shows a view as chosen without moving the camera. */
    mark(preset) {
      view = preset;
      paint();
    },
    /** Goes back from a section to the model. */
    closeSection: () => chooseSection(null),
    /** Opens a section as if it was chosen from the list. */
    openSection: chooseSection,
  };
}
