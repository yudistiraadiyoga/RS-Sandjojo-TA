import { byId, crossFade, focusWhenVisible, reveal, setLayerOpen, setPressed, transitionsDone } from '../utils/dom.js';
import { renderRenderPlaceholder, renderSectionFloorPlan } from './floorPlan2D.js';

/**
 * Detail of one Instalasi: plan section beside its render, then the explanation.
 * `onLeave` names the Instalasi that was on show when the detail closed.
 */
export function createInstalasiModal({ onToggle, onLeave }) {
  const modal = byId('instModal');
  const dialog = modal.querySelector('.inst-dialog');
  const visualStack = byId('imVisualStack');
  const sectionFrame = byId('imSectionFrame');
  const renderFrame = byId('imRenderFrame');
  const content = modal.querySelector('.im-content');
  const btnClose = byId('btnCloseInst');
  const viewTabs = [...modal.querySelectorAll('[data-im-view]')];

  let floor = null;
  let inst = null;
  let opener = null;

  const isOpen = () => modal.classList.contains('open');

  function open(nextFloor, nextInst) {
    const wasOpen = isOpen();
    // Texts differ in length; the dialog may grow but never shrinks while stepping through them.
    content.style.minHeight = wasOpen ? `${content.offsetHeight}px` : '';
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

    byId('imPlanTag').textContent = `Potongan denah ${floor.code}, elevasi ${floor.elevation}`;
    if (wasOpen) {
      showImages();
      reveal(content.querySelectorAll('.im-title, .im-meta-row, .im-desc, .im-info-blocks p, .im-specs'));
      return;
    }
    setView('split');
    opener = document.activeElement;
    setLayerOpen(modal, true);
    showImages(transitionsDone(dialog));
    focusWhenVisible(btnClose);
    onToggle(true);
  }

  function showImages(entrance) {
    crossFade(sectionFrame, (layer) => renderSectionFloorPlan(layer, floor, inst), { sources: [floor.planImage], entrance });
    const { name, renderImage } = inst;
    const build = renderImage
      ? (layer) => {
          layer.innerHTML = `<img src="${renderImage}" alt="Render ${name}" class="im-render-img" />`;
        }
      : (layer) => renderRenderPlaceholder(layer, inst);
    crossFade(renderFrame, build, { sources: renderImage ? [renderImage] : [], entrance });
    byId('imMediaTag').textContent = renderImage ? 'Contoh render, bukan hasil akhir' : '';
  }

  function setView(view) {
    visualStack.className = `im-visual-stack view-${view}`;
    viewTabs.forEach((tab) => setPressed(tab, tab.dataset.imView === view));
  }

  function close() {
    setLayerOpen(modal, false);
    onToggle(false);
    onLeave(inst);
    opener?.focus?.({ preventScroll: true });
  }

  function step(delta) {
    const list = floor.installations;
    open(floor, list[(list.indexOf(inst) + delta + list.length) % list.length]);
  }

  viewTabs.forEach((tab) =>
    tab.addEventListener('click', () => {
      setView(tab.dataset.imView);
      reveal([visualStack]);
    })
  );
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
