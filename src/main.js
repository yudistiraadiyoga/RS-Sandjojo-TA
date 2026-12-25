/** Connects the data and configuration to the components, which only talk through callbacks. */

import { buildings, cameraPresets, floorStack, model } from './config/projectConfig.js';
import * as siteContext from './config/siteContext.js';
import { cutaways, cutawaySection } from './data/cutaways.js';
import { concept, stackSection } from './data/editorial.js';
import { FLOORS, getFloorById, getFloorByMeshName, getFloorsByBuilding } from './data/index.js';
import { createCameraBar } from './components/cameraBar.js';
import { createCutawayViewer } from './components/cutawayViewer.js';
import { renderConcept, renderStackSection } from './components/editorial.js';
import { createFloorExplorer } from './components/floorExplorer.js';
import { createFloorRail } from './components/floorRail.js';
import { renderFloorStack } from './components/floorStack.js';
import { createGuideModal } from './components/guideModal.js';
import { createHoverCard } from './components/hoverCard.js';
import { createInstalasiModal } from './components/instalasiModal.js';
import { createInteriorViewer } from './components/interiorViewer.js';
import { BuildingScene3D } from './components/scene3D.js';
import { asset } from './utils/assets.js';
import { byId, whenIdle } from './utils/dom.js';

// On its way before anything else is set up, because everything in 3D waits for it.
const modelFile = fetch(asset(model.url)).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`${model.url}: ${r.status}`))));

const topbar = byId('topbar');
const loader = byId('loader3d');
const hero = byId('hero');

renderConcept(byId('conceptContent'), concept);
renderStackSection(byId('stackContent'), stackSection);
renderFloorStack(byId('floorStack'), floorStack, getFloorsByBuilding);

createCutawayViewer(byId('cutawayContent'), {
  section: cutawaySection,
  drawings: cutaways,
  getFloor: getFloorById,
  onSelectFloor: (floor) => explorer.open(floor),
});

const hoverCard = createHoverCard();
const guide = createGuideModal();
const interior = createInteriorViewer({
  onHoverInst: (inst) => explorer.point(inst?.id ?? null),
  onSelectInst: (inst) => explorer.enterInst(inst),
  onSelectFloor: (floor) => explorer.open(floor),
});
const modal = createInstalasiModal(interior, {
  onToggle: (open) => explorer.setInert(open),
  onLeave: (inst) => explorer.leaveInst(inst),
});
const explorer = createFloorExplorer(interior, {
  onSelectInst: modal.open,
  onEnter: (floor) => {
    hero.classList.add('is-entered');
    return heroVisible ? scene.enterFloor(floor.meshName) : Promise.resolve();
  },
  onCovered: syncScenePause,
  onLeave: (floor, { covered }) => {
    hero.classList.remove('is-entered');
    scene.leaveFloor(floor.meshName, { covered, visible: heroVisible });
    syncScenePause();
  },
});

const scene = new BuildingScene3D(byId('scene3d'), {
  modelFile,
  siteNode: model.siteNode,
  site: siteContext,
  undergroundNodes: model.undergroundNodes,
  presets: cameraPresets,
  getFloor: getFloorByMeshName,
  onLoaded: () => {
    loader.classList.add('hidden');
    hero.classList.add('is-live');
    fetchAhead();
  },
  onError: () => {
    loader.textContent = `Model 3D gagal dimuat. Muat ulang halaman, atau periksa public${model.url}.`;
  },
  onHoverFloor: (floor) => {
    hoverCard.show(floor);
    rail.highlight(floor?.id ?? null);
    explorer.warm(floor);
  },
  onSelectFloor: (floor) => explorer.open(floor),
  onPreset: (id) => cameraBar.mark(id),
});

const cameraBar = createCameraBar(byId('camBar'), {
  presets: cameraPresets,
  onSelect: (id) => scene.setCameraPreset(id),
});

const rail = createFloorRail(
  { tabs: byId('railTabs'), list: byId('railList') },
  {
    buildings,
    getFloors: getFloorsByBuilding,
    onPointFloor: (floor) => scene.highlightFloorFromUI(floor?.meshName ?? null),
    onSelectFloor: (floor) => explorer.open(floor),
    onSelectBuilding: (building) => cameraBar.select(building.camera),
  }
);

// Fetched one after the other while the browser has nothing else to do, so a floor that is opened goes first.
async function fetchAhead() {
  if (navigator.connection?.saveData) return;
  await whenIdle();
  const { warmUp } = await import('./three/interior/floorModel.js');
  await warmUp(model.floorsAhead);
  // As images, so a sheet the page shows in the meantime shares the download.
  for (const src of new Set(FLOORS.map((f) => f.planImage))) {
    await whenIdle();
    await new Promise((done) => {
      const img = new Image();
      img.onload = img.onerror = done;
      img.fetchPriority = 'low';
      img.src = src;
    });
  }
}

// Stop drawing the 3D scene once the plan has fully covered it or the page is scrolled past it.
let heroVisible = true;
function syncScenePause() {
  scene.setPaused(!heroVisible || explorer.isCovering());
}
new IntersectionObserver(([entry]) => {
  heroVisible = entry.isIntersecting;
  syncScenePause();
}).observe(hero);

document.addEventListener('click', (e) => {
  const button = e.target.closest('[data-jump-floor]');
  if (button) explorer.open(getFloorById(button.dataset.jumpFloor), { view: button.dataset.jumpView });
});

window.addEventListener(
  'scroll',
  () => {
    topbar.classList.toggle('is-scrolled', window.scrollY > 4);
    topbar.classList.toggle('light-mode', window.scrollY > window.innerHeight - topbar.offsetHeight);
  },
  { passive: true }
);

// Keys go to the topmost open layer: Escape closes it, arrows step through floors or Instalasi.
window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const layer = [guide, modal, explorer].find((l) => l.isOpen());
  if (e.key === 'Escape') layer?.close();
  else layer?.onKey?.(e);
});
