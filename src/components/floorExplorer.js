import { buildings } from '../config/projectConfig.js';
import { getFloorsByBuilding } from '../data/index.js';
import { byId, focusWhenVisible, onPoint, reveal, setLayerOpen, transitionsDone } from '../utils/dom.js';
import { createPlanViewer } from './floorPlan2D.js';

/**
 * Full-screen floor view: the CAD plan on the left, the Instalasi list on the right.
 *
 * @param {object} on
 * @param {(floor: object) => Promise<void>} on.onEnter starts the flight to a floor; the plan fades in
 *   once it resolves
 * @param {() => void} on.onCovered the plan has fully covered the page
 * @param {(floor: object, state: { covered: boolean }) => void} on.onLeave `covered` tells whether
 *   the plan hid the page completely before it closed
 * @param {(floor: object, inst: object) => void} on.onSelectInst runs when the plan has zoomed in on it
 */
export function createFloorExplorer({ onEnter, onCovered, onLeave, onSelectInst }) {
  const overlay = byId('planOverlay');
  const list = byId('psInstList');
  const btnUp = byId('btnNextFloor');
  const btnDown = byId('btnPrevFloor');
  const btnClose = byId('btnClosePlan');
  const changing = ['poBuilding', 'poCode', 'poElev', 'psZoneBadge', 'psTitle', 'psArea', 'psInstCount', 'psDesc', 'psInstList'].map(byId);
  const planView = createPlanViewer(byId('planCanvas'), {
    onHoverInst: (inst) => point(inst?.id ?? null),
    onSelectInst: enterInst,
  });

  let floor = null;
  let pointedId = null;
  let phase = 'closed'; // then 'entering' while the camera flies in, 'open' and 'covering'
  let visit = 0; // tells a later visit from one that was cut short
  let zoomingTo = null; // the Instalasi the plan is moving in on, before its detail opens
  let opener = null;
  let warming = null;

  const isOpen = () => phase !== 'closed';

  async function open(target) {
    if (phase === 'entering') return;
    const wasOpen = isOpen();
    if (!wasOpen) opener = document.activeElement;
    zoomingTo = null;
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
    phase = 'entering';
    // Lets the browser paint the plan during the flight, so it is there when it has to fade in.
    overlay.classList.add('is-arriving');
    visit += 1;
    const current = visit;
    planView.show(floor, { fresh: true });
    await onEnter(floor);
    if (visit !== current || !isOpen()) return;
    overlay.classList.remove('is-arriving');
    phase = 'open';
    setLayerOpen(overlay, true);
    focusWhenVisible(btnClose);
    await transitionsDone(overlay);
    if (visit !== current || !isOpen()) return;
    phase = 'covering';
    onCovered();
  }

  function close() {
    if (zoomingTo) {
      leaveInst(zoomingTo);
      return;
    }
    const covered = phase === 'covering';
    phase = 'closed';
    visit += 1;
    document.body.style.overflow = '';
    overlay.classList.remove('is-arriving');
    onLeave(floor, { covered });
    setLayerOpen(overlay, false);
    opener?.focus?.({ preventScroll: true });
  }

  async function enterInst(inst) {
    if (zoomingTo) return;
    zoomingTo = inst;
    point(inst.id);
    await planView.enter(inst);
    if (zoomingTo !== inst) return;
    zoomingTo = null;
    onSelectInst(floor, inst);
  }

  /** Moves the plan back to where it was before the visitor entered an Instalasi. */
  function leaveInst(inst) {
    zoomingTo = null;
    planView.leave(inst);
    point(null);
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
      row.addEventListener('click', () => enterInst(inst));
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
  byId('btnOpenFirstInst').addEventListener('click', () => enterInst(floor.installations[0]));

  return {
    open,
    close,
    isOpen,
    leaveInst,
    /** Decodes the sheet of a floor the visitor points at, which is the one likely to open next. */
    warm(target) {
      clearTimeout(warming);
      if (target && !isOpen()) warming = setTimeout(() => planView.keepReady([target.planImage]), 90);
    },
    isCovering: () => phase === 'covering',
    /** Keeps keyboard focus out of the explorer while the modal covers it. */
    setInert(on) {
      overlay.inert = on;
    },
    onKey(e) {
      if (phase === 'entering' || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
      e.preventDefault();
      step(e.key === 'ArrowUp' ? -1 : 1);
    },
  };
}
