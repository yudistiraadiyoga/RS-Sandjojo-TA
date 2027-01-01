import { buildings } from '../config/projectConfig.js';
import { getFloorsByBuilding } from '../data/index.js';
import { byId, focusWhenVisible, onPoint, reveal, setLayerOpen, setPressed, transitionsDone } from '../utils/dom.js';
import { createPlanViewer } from './floorPlan2D.js';
import { hasInterior } from './interiorViewer.js';

/**
 * Full-screen floor view: the 3D cutaway or the CAD plan on the left, the Instalasi list on the right.
 *
 * @param {object} interior the 3D viewer, shared with the detail of an Instalasi
 * @param {object} on
 * @param {(floor: object) => Promise<void>} on.onEnter starts the flight to a floor; the plan fades in
 *   once it resolves
 * @param {() => void} on.onCovered the plan has fully covered the page
 * @param {(floor: object, state: { covered: boolean }) => void} on.onLeave `covered` tells whether
 *   the plan hid the page completely before it closed
 * @param {(floor: object, inst: object) => void} on.onSelectInst runs when the plan has zoomed in on it
 */
export function createFloorExplorer(interior, { onEnter, onCovered, onLeave, onSelectInst }) {
  const overlay = byId('planOverlay');
  const list = byId('psInstList');
  const btnUp = byId('btnNextFloor');
  const btnDown = byId('btnPrevFloor');
  const btnClose = byId('btnClosePlan');
  const changing = ['poBuilding', 'poCode', 'poElev', 'psZoneBadge', 'psTitle', 'psArea', 'psGrid', 'psInstCount', 'psDesc', 'psInstList'].map(byId);
  const stage = overlay.querySelector('.plan-stage');
  const modelSlot = byId('floorModel');
  const viewTabs = [...byId('poViews').children];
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
  let wanted = 'model'; // the presenter's choice, kept across floors until the view is closed
  let view = 'cad'; // what is on show: floors without a model fall back to the plan

  const isOpen = () => phase !== 'closed';

  /** Coming from the page a floor always starts in 3D, unless the button asks for the plan with `view: 'cad'`. */
  async function open(target, { view: asked } = {}) {
    if (phase === 'entering') return;
    const wasOpen = isOpen();
    wanted = asked ?? (wasOpen ? wanted : 'model');
    if (!wasOpen) opener = document.activeElement;
    zoomingTo = null;
    floor = target;
    pointedId = null;

    const building = buildings.find((b) => b.id === floor.building);
    byId('poBuilding').textContent = building.name;
    byId('psGrid').textContent = building.grid;
    byId('psUnit').textContent = building.unit;
    byId('psListHeading').textContent = `Daftar ${building.unit}`;
    byId('poCode').textContent = floor.code;
    byId('poElev').textContent = floor.elevation;
    byId('psZoneBadge').textContent = floor.zone;
    byId('psTitle').textContent = floor.title;
    byId('psArea').textContent = floor.area;
    byId('psAreaLabel').textContent = ['luas lantai', floor.areaNote].filter(Boolean).join(' ');
    byId('psInstCount').textContent = floor.installations.length;
    byId('psDesc').textContent = floor.description;
    renderList();

    const next = [neighbour(-1), neighbour(1)];
    btnUp.disabled = !next[0];
    btnDown.disabled = !next[1];
    planView.keepReady(next.filter(Boolean).map((f) => f.planImage));
    const nextView = hasInterior(floor) ? wanted : 'cad';
    markViews(nextView);
    if (wasOpen) {
      planView.show(floor);
      reveal(changing);
      if (nextView === 'model') await interior.show(floor);
      if (floor === target && isOpen()) setView(nextView);
      return;
    }
    setView(nextView, { still: true });
    document.body.style.overflow = 'hidden';
    phase = 'entering';
    // Lets the browser paint the plan during the flight, so it is there when it has to fade in.
    overlay.classList.add('is-arriving');
    visit += 1;
    const current = visit;
    planView.show(floor, { fresh: true });
    const loaded = view === 'model' ? interior.show(floor) : null;
    await onEnter(floor);
    if (visit !== current || !isOpen()) return;
    loaded?.then((ready) => {
      if (!ready || visit !== current || view !== 'model') return;
      interior.run(true);
      interior.arrive();
    });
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
    interior.run(false);
    setLayerOpen(overlay, false);
    opener?.focus?.({ preventScroll: true });
  }

  async function enterInst(inst) {
    if (zoomingTo) return;
    zoomingTo = inst;
    point(inst.id);
    const inModel = view === 'model' && interior.isReady(floor);
    await (inModel ? interior.enter(inst) : planView.enter(inst));
    if (zoomingTo !== inst) return;
    zoomingTo = null;
    // The canvas moves on into the detail; a still keeps its place here.
    if (inModel) modelSlot.append(interior.still());
    onSelectInst(floor, inst, { view: inModel ? 'model' : 'plan' });
  }

  /** Moves the plan back to where it was before the visitor entered an Instalasi. */
  function leaveInst(inst) {
    zoomingTo = null;
    modelSlot.prepend(interior.root);
    modelSlot.querySelectorAll(':scope > .interior-still').forEach((el) => el.remove());
    if (view === 'model') {
      interior.run(true);
      if (interior.isReady(floor)) interior.leave();
    } else {
      interior.run(false);
      planView.leave(inst);
    }
    point(null);
  }

  function markViews(on) {
    const available = hasInterior(floor);
    viewTabs.forEach((tab) => {
      setPressed(tab, tab.dataset.poView === on);
      const missing = tab.dataset.poView === 'model' && !available;
      tab.disabled = missing;
      tab.title = missing ? 'Model 3D lantai ini belum dibuat' : '';
    });
  }

  /** `still` only puts the view in place; the drawing starts when the floor view fades in. */
  function setView(next, { still = false } = {}) {
    view = next;
    stage.classList.toggle('is-model', next === 'model');
    markViews(next);
    if (!still) interior.run(next === 'model');
  }

  /** Cross-fades between plan and model from the same point of view: straight above the floor. */
  async function switchView(next) {
    if (next === view || zoomingTo || phase === 'entering') return;
    wanted = next;
    markViews(next);
    const target = floor;
    if (next === 'model') {
      const ready = await interior.show(target, { rise: true });
      if (!ready || floor !== target || wanted !== 'model' || !isOpen()) return;
      setView('model');
      interior.rise();
    } else {
      if (interior.isReady(target)) await interior.lower();
      if (floor !== target || wanted !== 'cad') return;
      setView('cad');
    }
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
    interior.setActive(id);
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

  modelSlot.prepend(interior.root);
  viewTabs.forEach((tab) => tab.addEventListener('click', () => switchView(tab.dataset.poView)));
  byId('btnResetModel').addEventListener('click', () => interior.reset());
  btnClose.addEventListener('click', close);
  btnUp.addEventListener('click', () => step(-1));
  btnDown.addEventListener('click', () => step(1));
  byId('btnOpenFirstInst').addEventListener('click', () => enterInst(floor.installations[0]));

  return {
    open,
    close,
    isOpen,
    leaveInst,
    point,
    enterInst,
    /** Fetches the floor the visitor points at, which is the one likely to open next. */
    warm(target) {
      clearTimeout(warming);
      if (!target || isOpen()) return;
      warming = setTimeout(() => {
        planView.keepReady([target.planImage]);
        interior.fetchFloor(target);
      }, 90);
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
