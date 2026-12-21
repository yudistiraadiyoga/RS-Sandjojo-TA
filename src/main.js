/** Connects the data and configuration to the components, which only talk through callbacks. */

import { buildings, cameraPresets, floorStack, model } from './config/projectConfig.js';
import * as siteContext from './config/siteContext.js';
import { concept, stackSection } from './data/editorial.js';
import { FLOORS, getFloorById, getFloorByMeshName, getFloorsByBuilding } from './data/index.js';
import { createCameraBar } from './components/cameraBar.js';
import { renderConcept, renderStackSection } from './components/editorial.js';
import { createFloorExplorer } from './components/floorExplorer.js';
import { createFloorRail } from './components/floorRail.js';
import { renderFloorStack } from './components/floorStack.js';
import { createGuideModal } from './components/guideModal.js';
import { createHoverCard } from './components/hoverCard.js';
import { createInstalasiModal } from './components/instalasiModal.js';
import { BuildingScene3D } from './components/scene3D.js';
import { byId } from './utils/dom.js';

const topbar = byId('topbar');
const loader = byId('loader3d');

renderConcept(byId('conceptContent'), concept);
renderStackSection(byId('stackContent'), stackSection);
renderFloorStack(byId('floorStack'), floorStack, getFloorsByBuilding);

const hoverCard = createHoverCard();
const guide = createGuideModal();
const modal = createInstalasiModal({ onToggle: (open) => explorer.setInert(open) });
const explorer = createFloorExplorer({
  onSelectInst: modal.open,
  onToggle: (open) => {
    if (!open) scene.highlightFloorFromUI(null);
    syncScenePause();
  },
});

const scene = new BuildingScene3D(byId('scene3d'), {
  modelUrl: model.url,
  siteNode: model.siteNode,
  site: siteContext,
  gardenMaterial: model.gardenMaterial,
  undergroundNodes: model.undergroundNodes,
  presets: cameraPresets,
  getFloor: getFloorByMeshName,
  onLoaded: () => {
    loader.classList.add('hidden');
    preloadPlans();
  },
  onError: () => {
    loader.textContent = `Model 3D gagal dimuat. Periksa public${model.url}.`;
  },
  onHoverFloor: (floor) => {
    hoverCard.show(floor);
    rail.highlight(floor?.id ?? null);
  },
  onSelectFloor: explorer.open,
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
    onSelectFloor: explorer.open,
    onSelectBuilding: (building) => cameraBar.select(building.camera),
  }
);

// Fetch the sheets one at a time once the 3D scene is ready, so floors open without a blank plate.
async function preloadPlans() {
  for (const src of new Set(FLOORS.map((f) => f.planImage))) {
    const img = new Image();
    img.src = src;
    await img.decode().catch(() => {});
  }
}

// Stop drawing the 3D scene while the plan covers it or the page is scrolled past it.
let heroVisible = true;
function syncScenePause() {
  scene.setPaused(!heroVisible || explorer.isOpen());
}
new IntersectionObserver(([entry]) => {
  heroVisible = entry.isIntersecting;
  syncScenePause();
}).observe(byId('hero'));

document.addEventListener('click', (e) => {
  const id = e.target.closest('[data-jump-floor]')?.dataset.jumpFloor;
  if (id) explorer.open(getFloorById(id));
});

window.addEventListener(
  'scroll',
  () => topbar.classList.toggle('light-mode', window.scrollY > window.innerHeight - topbar.offsetHeight),
  { passive: true }
);

// Keys go to the topmost open layer: Escape closes it, arrows step through floors or Instalasi.
window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const layer = [guide, modal, explorer].find((l) => l.isOpen());
  if (e.key === 'Escape') layer?.close();
  else layer?.onKey?.(e);
});
