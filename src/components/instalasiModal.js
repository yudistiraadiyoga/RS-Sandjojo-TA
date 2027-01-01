import { crossFade, byId, focusWhenVisible, reveal, setLayerOpen, transitionsDone } from '../utils/dom.js';
import { openLightbox } from './lightbox.js';

/**
 * Select Instalasi: the room in 3D over the whole screen, its render in the lower left corner and the
 * explanation in the lower right. `interior` is the 3D viewer it borrows from the floor view.
 * `onLeave` names the Instalasi that was on show when the detail closed.
 */
export function createInstalasiModal(interior, { onToggle, onLeave }) {
  const modal = byId('instModal');
  const stage = byId('imModelFrame');
  const info = byId('imInfo');
  const body = byId('imBody');
  const card = byId('imRenderCard');
  const btnInfo = byId('btnInfo');
  const btnClose = byId('btnCloseInst');
  const top = modal.querySelector('.vi-top');
  const narrow = window.matchMedia('(max-width: 760px)');

  let floor = null;
  let inst = null;
  let opener = null;
  let expanded = true;
  const pictures = new Map(); // pictures taken from the model, by Instalasi, as object URLs

  const isOpen = () => modal.classList.contains('open');

  /** @param {{ view?: 'model'|'plan' }} [from] 'model' when the viewer has already moved in on this Instalasi */
  function open(nextFloor, nextInst, { view = 'plan' } = {}) {
    const wasOpen = isOpen();
    floor = nextFloor;
    inst = nextInst;

    byId('imCode').textContent = floor.code;
    byId('imFloor').textContent = `${floor.shortLabel}, ${floor.elevation}`;
    byId('imNum').textContent = inst.num;
    byId('imCategory').textContent = inst.category;
    byId('imArea').textContent = inst.area;
    byId('imTitle').textContent = inst.name;
    byId('imDesc').textContent = inst.description;
    byId('imCirc').textContent = inst.circulation;
    byId('imAcad').textContent = inst.academicRole;
    byId('imSpecs').replaceChildren(...inst.specs.map((text) => Object.assign(document.createElement('li'), { textContent: text })));
    body.scrollTop = 0;
    renderCard();

    if (wasOpen) {
      // A model that is still loading goes to the Instalasi that is on show by then.
      if (interior.isReady(floor)) interior.stepSection(inst).then(takePicture);
      reveal([info.querySelector('.vi-info-head'), body]);
      return;
    }
    clearStills();
    setExpanded(!narrow.matches);
    opener = document.activeElement;
    setLayerOpen(modal, true);
    focusWhenVisible(btnClose);
    onToggle(true);
    placeModel(view === 'model');
  }

  const clearStills = () => stage.querySelectorAll(':scope > .interior-still').forEach((el) => el.remove());

  async function placeModel(arrived) {
    const target = floor;
    stage.append(interior.root);
    if (!arrived) {
      if (!interior.isReady(target) && !(await interior.show(target))) return;
      if (floor !== target || !isOpen()) return;
      interior.fit(covered());
      interior.placeSection(inst);
    } else {
      interior.fit(covered());
    }
    interior.run(true);
    takePicture();
  }

  /** The part of the picture that lies under the panels. */
  function covered() {
    const frame = stage.getBoundingClientRect();
    const right = info.getBoundingClientRect();
    const left = card.getBoundingClientRect();
    const bar = top.getBoundingClientRect();
    // The card makes way for the explanation on a narrow screen.
    if (narrow.matches) return { top: bar.bottom - frame.top, bottom: frame.bottom - (expanded ? right.top : left.top) };
    // The card is low and narrow: half its width keeps the room clear of it without making it small.
    return { top: bar.bottom - frame.top, bottom: 24, right: expanded ? frame.right - right.left : 0, left: (left.right - frame.left) / 2 };
  }

  // --- Explanation
  function setExpanded(on) {
    expanded = on;
    info.classList.toggle('is-folded', !on);
    btnInfo.setAttribute('aria-expanded', String(on));
    btnInfo.firstElementChild.textContent = on ? 'Ringkas penjelasan' : 'Baca penjelasan';
    body.inert = !on;
  }

  // --- Render
  function renderCard() {
    const { name, renderImage, suggestedFile } = inst;
    const picture = renderImage ?? pictures.get(inst.id);
    const build = (layer) => {
      layer.innerHTML = `
        <button type="button" class="vi-render-open" ${picture ? '' : 'disabled'}>
          <span class="vi-render-frame">${picture ? `<img src="${picture}" alt="" width="600" height="400" />` : ''}</span>
          <span class="vi-render-text">
            <span class="vi-render-title">Hasil Render</span>
            <span class="vi-render-note"></span>
          </span>
        </button>`;
      const button = layer.querySelector('button');
      button.setAttribute('aria-label', renderImage ? `Perbesar hasil render ${name}` : `Hasil render ${name} belum ada. Perbesar cuplikan model 3D`);
      layer.querySelector('.vi-render-note').innerHTML = renderImage
        ? 'Klik untuk memperbesar'
        : `${picture ? 'Render menyusul, ini cuplikan model 3D' : 'Render menyusul'}<code></code>`;
      const file = layer.querySelector('code');
      if (file) file.textContent = suggestedFile;
      button.addEventListener('click', () =>
        openLightbox({ src: picture, alt: name, caption: renderImage ? `Hasil render, ${name}` : `${name}, cuplikan model 3D. Hasil render menunggu ${suggestedFile}` })
      );
    };
    crossFade(card, build, { sources: picture ? [picture] : [] });
  }

  /** Until there is a render, the card shows the room in the model from another side. */
  async function takePicture() {
    const target = inst;
    if (target.renderImage || pictures.has(target.id)) return;
    const blob = await interior.picture(target);
    if (!blob) return;
    pictures.set(target.id, URL.createObjectURL(blob));
    if (isOpen() && inst === target) renderCard();
  }

  function close() {
    // The picture stays in the closing view while the viewer returns to the floor view.
    if (interior.isReady(floor)) stage.append(interior.still());
    setLayerOpen(modal, false);
    transitionsDone(modal).then(() => {
      if (!isOpen()) clearStills();
    });
    onToggle(false);
    onLeave(inst);
    opener?.focus?.({ preventScroll: true });
  }

  function step(delta) {
    const list = floor.installations;
    open(floor, list[(list.indexOf(inst) + delta + list.length) % list.length]);
  }

  btnInfo.addEventListener('click', () => {
    setExpanded(!expanded);
    transitionsDone(info).then(() => isOpen() && interior.fit(covered()));
  });
  btnClose.addEventListener('click', close);
  byId('btnPrevInst').addEventListener('click', () => step(-1));
  byId('btnNextInst').addEventListener('click', () => step(1));
  byId('btnResetInst').addEventListener('click', () => interior.reset());
  new ResizeObserver(() => isOpen() && interior.fit(covered())).observe(modal);
  // On a narrow screen the render lies on top of the explanation.
  new ResizeObserver(() => {
    modal.style.setProperty('--vi-info-height', `${info.offsetHeight + 20}px`);
    if (narrow.matches && isOpen()) interior.fit(covered());
  }).observe(info);

  return {
    open,
    close,
    isOpen,
    onKey(e) {
      // Inside the explanation the arrows scroll.
      if (e.key === 'ArrowLeft') step(-1);
      else if (e.key === 'ArrowRight') step(1);
    },
  };
}
