import { buildings } from '../config/projectConfig.js';
import { getFloorsByBuilding } from '../data/index.js';
import { byId, focusWhenVisible, onPoint, setLayerOpen } from '../utils/dom.js';
import { renderFloorPlan2D } from './floorPlan2D.js';

/** Full-screen floor view: the CAD plan on the left, the Instalasi list on the right. */
export function createFloorExplorer({ onToggle, onSelectInst }) {
  const overlay = byId('planOverlay');
  const canvas = byId('planCanvas');
  const list = byId('psInstList');
  const btnUp = byId('btnNextFloor');
  const btnDown = byId('btnPrevFloor');
  const btnClose = byId('btnClosePlan');

  let floor = null;
  let pointedId = null;
  let planView = null;
  let opener = null;

  const isOpen = () => overlay.classList.contains('open');

  function open(next) {
    const wasOpen = isOpen();
    if (!wasOpen) opener = document.activeElement;
    floor = next;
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

    // The plan measures its container, so the layer has to be laid out first.
    setLayerOpen(overlay, true);
    planView = renderFloorPlan2D(canvas, floor, {
      activeInstId: null,
      onHoverInst: (inst) => point(inst?.id ?? null),
      onSelectInst: (inst) => onSelectInst(floor, inst),
    });

    btnUp.disabled = !neighbour(-1);
    btnDown.disabled = !neighbour(1);
    document.body.style.overflow = 'hidden';
    if (!wasOpen) {
      focusWhenVisible(btnClose);
      onToggle(true);
    }
  }

  function close() {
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
    planView?.setActive(id);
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
