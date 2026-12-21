import { byId, focusWhenVisible, setLayerOpen, setPressed } from '../utils/dom.js';
import { renderRenderPlaceholder, renderSectionFloorPlan } from './floorPlan2D.js';

/** Detail of one Instalasi: plan section beside its render, then the explanation. */
export function createInstalasiModal({ onToggle }) {
  const modal = byId('instModal');
  const visualStack = byId('imVisualStack');
  const renderFrame = byId('imRenderFrame');
  const btnClose = byId('btnCloseInst');
  const viewTabs = [...modal.querySelectorAll('[data-im-view]')];

  let floor = null;
  let inst = null;
  let opener = null;

  const isOpen = () => modal.classList.contains('open');

  function open(nextFloor, nextInst) {
    floor = nextFloor;
    inst = nextInst;

    byId('imNum').textContent = inst.num;
    byId('imCategory').textContent = inst.category;
    byId('imArea').textContent = inst.area;
    byId('imTitle').textContent = inst.name;
    byId('imDesc').textContent = inst.description;
    byId('imCirc').textContent = inst.circulation;
    byId('imAcad').textContent = inst.academicRole;
    byId('imSpecs').innerHTML = inst.specs.map((s) => `<li>${s}</li>`).join('');

    renderSectionFloorPlan(byId('imSectionFrame'), floor, inst);
    byId('imPlanTag').textContent = `Potongan denah ${floor.code}, elevasi ${floor.elevation}`;
    showRender();
    setView('split');

    if (isOpen()) return;
    opener = document.activeElement;
    setLayerOpen(modal, true);
    focusWhenVisible(btnClose);
    onToggle(true);
  }

  function showRender() {
    if (inst.renderImage) {
      renderFrame.innerHTML = `<img src="${inst.renderImage}" alt="Render ${inst.name}" class="im-render-img" />`;
    } else {
      renderRenderPlaceholder(renderFrame, inst);
    }
    byId('imMediaTag').textContent = inst.renderImage ? 'Contoh render, bukan hasil akhir' : '';
  }

  function setView(view) {
    visualStack.className = `im-visual-stack view-${view}`;
    viewTabs.forEach((tab) => setPressed(tab, tab.dataset.imView === view));
  }

  function close() {
    setLayerOpen(modal, false);
    onToggle(false);
    opener?.focus?.({ preventScroll: true });
  }

  function step(delta) {
    const list = floor.installations;
    open(floor, list[(list.indexOf(inst) + delta + list.length) % list.length]);
  }

  viewTabs.forEach((tab) => tab.addEventListener('click', () => setView(tab.dataset.imView)));
  btnClose.addEventListener('click', close);
  modal.addEventListener('click', (e) => {
    if (e.target === modal) close();
  });
  byId('btnPrevInst').addEventListener('click', () => step(-1));
  byId('btnNextInst').addEventListener('click', () => step(1));

  return {
    open,
    close,
    isOpen,
    onKey(e) {
      if (e.key === 'ArrowLeft') step(-1);
      else if (e.key === 'ArrowRight') step(1);
    },
  };
}
