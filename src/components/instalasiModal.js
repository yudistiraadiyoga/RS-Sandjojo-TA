import { byId, crossFade, focusWhenVisible, reveal, setLayerOpen, setPressed, transitionsDone } from '../utils/dom.js';
import { renderRenderPlaceholder, renderSectionFloorPlan } from './floorPlan2D.js';
import { hasInterior } from './interiorViewer.js';

/**
 * Detail of one Instalasi: its room in 3D, plan section, or render, then the explanation.
 * `interior` is the 3D viewer it borrows from the floor view.
 * `onLeave` names the Instalasi that was on show when the detail closed.
 */
export function createInstalasiModal(interior, { onToggle, onLeave }) {
  const modal = byId('instModal');
  const dialog = modal.querySelector('.inst-dialog');
  const visualStack = byId('imVisualStack');
  const sectionFrame = byId('imSectionFrame');
  const renderFrame = byId('imRenderFrame');
  const modelFrame = byId('imModelFrame');
  const content = modal.querySelector('.im-content');
  const btnClose = byId('btnCloseInst');
  const viewTabs = [...modal.querySelectorAll('[data-im-view]')];

  let floor = null;
  let inst = null;
  let opener = null;
  let view = 'plan';

  const isOpen = () => modal.classList.contains('open');

  function open(nextFloor, nextInst, { view: firstView = 'plan' } = {}) {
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

    if (wasOpen) {
      showImages();
      if (view === 'model') interior.stepSection(inst);
      setCaption();
      reveal(content.querySelectorAll('.im-title, .im-meta-row, .im-desc, .im-info-blocks p, .im-specs'));
      return;
    }
    clearStills();
    viewTabs.find((tab) => tab.dataset.imView === 'model').hidden = !hasInterior(floor);
    setView(firstView, { arrived: firstView === 'model' });
    opener = document.activeElement;
    setLayerOpen(modal, true);
    showImages(transitionsDone(dialog));
    focusWhenVisible(btnClose);
    onToggle(true);
  }

  const clearStills = () => modelFrame.querySelectorAll(':scope > .interior-still').forEach((el) => el.remove());

  function showImages(entrance) {
    crossFade(sectionFrame, (layer) => renderSectionFloorPlan(layer, floor, inst), { sources: [floor.planImage], entrance });
    const { name, renderImage } = inst;
    const build = renderImage
      ? (layer) => {
          layer.innerHTML = `<img src="${renderImage}" alt="Render ${name}" class="im-render-img" />`;
        }
      : (layer) => renderRenderPlaceholder(layer, inst);
    crossFade(renderFrame, build, { sources: renderImage ? [renderImage] : [], entrance });
  }

  function setCaption() {
    byId('imPlanTag').textContent =
      view === 'model' ? `Ruang ${floor.code} dari gambar kerja; warna, cahaya, dan aktivitas indikatif` : `Potongan denah ${floor.code}, elevasi ${floor.elevation}`;
    byId('imMediaTag').textContent = view === 'render' && inst.renderImage ? 'Contoh render, bukan hasil akhir' : '';
  }

  /** `arrived`: the 3D viewer has already moved in on this Instalasi. */
  async function setView(next, { arrived = false } = {}) {
    view = next;
    visualStack.className = `im-visual-stack view-${next}`;
    viewTabs.forEach((tab) => setPressed(tab, tab.dataset.imView === next));
    setCaption();
    if (next !== 'model') {
      interior.run(false);
      return;
    }
    const [target, targetInst] = [floor, inst];
    modelFrame.append(interior.root);
    if (!arrived) {
      if (!interior.isReady(target) && !(await interior.show(target))) return;
      if (view !== 'model' || inst !== targetInst || !isOpen()) return;
      interior.placeSection(targetInst);
    }
    interior.run(true);
  }

  function close() {
    // The picture stays in the closing dialog while the viewer returns to the floor view.
    if (view === 'model' && interior.isReady(floor)) modelFrame.append(interior.still());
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
