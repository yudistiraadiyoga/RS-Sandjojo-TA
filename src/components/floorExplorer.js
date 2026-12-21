import { buildings } from '../config/projectConfig.js';
import { getFloorsByBuilding } from '../data/index.js';
import { byId, focusWhenVisible, onPoint, reveal, setLayerOpen, transitionsDone } from '../utils/dom.js';
import { createPlanViewer } from './floorPlan2D.js';

/**
 * Full-screen floor view: the CAD plan on the left, the Instalasi list on the right.
 * `onToggle` also runs once more when the entrance has ended and the page below is fully covered.
 */
export function createFloorExplorer({ onToggle, onSelectInst }) {
  const overlay = byId('planOverlay');
  const list = byId('psInstList');
  const btnUp = byId('btnNextFloor');
  const btnDown = byId('btnPrevFloor');
  const btnClose = byId('btnClosePlan');
  const changing = ['poBuilding', 'poCode', 'poElev', 'psZoneBadge', 'psTitle', 'psArea', 'psInstCount', 'psDesc', 'psInstList'].map(byId);
  const planView = createPlanViewer(byId('planCanvas'), {
    onHoverInst: (inst) => point(inst?.id ?? null),
    onSelectInst: (inst) => onSelectInst(floor, inst),
  });

  let floor = null;
  let pointedId = null;
  let covering = false;
  let opener = null;

  const isOpen = () => overlay.classList.contains('open');

  function open(target) {
    const wasOpen = isOpen();
    if (!wasOpen) opener = document.activeElement;
    floor = target;
    pointedId = null;

    byId('poBuilding').textContent = buildings.find((b) => b.id === floor.building).name;
    byId('poCode').textContent = floor.code;
    byId('poElev').textContent = floor.elevation;
    byId('psZoneBadge').textContent = floor.zone;
    byId('psTitle').textContent = floor.title;
    byId('psArea').textContent = floor.area;
    byId('psInstCount').textContent = floor.installations.length;
    byId('psDesc').textContent = floor.description;
    renderList();

    const next = [neighbour(-1), neighbour(1)];
    btnUp.disabled = !next[0];
    btnDown.disabled = !next[1];
    planView.keepReady(next.filter(Boolean).map((f) => f.planImage));
    if (wasOpen) {
      planView.show(floor);
      reveal(changing);
      return;
    }
    document.body.style.overflow = 'hidden';
    setLayerOpen(overlay, true);
    focusWhenVisible(btnClose);
    onToggle(true);
    const entrance = transitionsDone(overlay);
    planView.show(floor, { entrance });
    entrance.then(() => {
      if (!isOpen()) return;
      covering = true;
      onToggle(true);
    });
  }

  function close() {
    covering = false;
    setLayerOpen(overlay, false);
    document.body.style.overflow = '';
    onToggle(false);
    opener?.focus?.({ preventScroll: true });
  }

  function renderList() {
    list.innerHTML = floor.installations
      .map(
        (inst) => `
        <button type="button" class="ps-inst-row" data-inst-row="${inst.id}">
          <span class="ps-inst-num">${inst.num}</span>
          <span class="ps-inst-name">${inst.name}</span>
          <svg class="icon" aria-hidden="true"><use href="#i-right" /></svg>
        </button>`
      )
      .join('');
    [...list.children].forEach((row, i) => {
      const inst = floor.installations[i];
      onPoint(row, (on) => {
        if (on) point(inst.id);
        else if (pointedId === inst.id) point(null);
      });
      row.addEventListener('click', () => onSelectInst(floor, inst));
    });
  }

  function point(id) {
    pointedId = id;
    [...list.children].forEach((row) => row.classList.toggle('active', row.dataset.instRow === id));
    planView.setActive(id);
  }

  // Floors are listed from the top down.
  function neighbour(delta) {
    const floors = getFloorsByBuilding(floor.building);
    return floors[floors.indexOf(floor) + delta];
  }

  function step(delta) {
    const next = neighbour(delta);
    if (next) open(next);
  }

  btnClose.addEventListener('click', close);
  btnUp.addEventListener('click', () => step(-1));
  btnDown.addEventListener('click', () => step(1));
  byId('btnOpenFirstInst').addEventListener('click', () => onSelectInst(floor, floor.installations[0]));

  return {
    open,
    close,
    isOpen,
    isCovering: () => covering,
    /** Keeps keyboard focus out of the explorer while the modal covers it. */
    setInert(on) {
      overlay.inert = on;
    },
    onKey(e) {
      if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
      e.preventDefault();
      step(e.key === 'ArrowUp' ? -1 : 1);
    },
  };
}
