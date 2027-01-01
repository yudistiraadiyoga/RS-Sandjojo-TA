/**
 * Visualisasi 3D: the model of the whole complex, the floor view, and the detail of an Instalasi, with the
 * background, the gallery and the profile below. Built once and then kept: see `pause` and `resume`.
 * Connects the data and configuration to the components, which only talk through callbacks.
 */

import { buildings, cameraPresets, model, sectionViews, viewMenu } from '../config/projectConfig.js';
import * as siteContext from '../config/siteContext.js';
import { FLOORS, getFloorById, getFloorByMeshName, getFloorsByBuilding } from '../data/index.js';
import { renderLandingBelow } from '../components/editorial.js';
import { createFloorExplorer } from '../components/floorExplorer.js';
import { createFloorRail } from '../components/floorRail.js';
import { createHoverCard } from '../components/hoverCard.js';
import { createInstalasiModal } from '../components/instalasiModal.js';
import { createInteriorViewer } from '../components/interiorViewer.js';
import { BuildingScene3D } from '../components/scene3D.js';
import { createSectionView } from '../components/sectionView.js';
import { createViewMenu } from '../components/viewMenu.js';
import { asset } from '../utils/assets.js';
import { byId, whenIdle } from '../utils/dom.js';

export async function mount(host, ctx) {
  // On its way before anything else is set up, because everything in 3D waits for it.
  const modelFile = fetch(asset(model.url)).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`${model.url}: ${r.status}`))));
  modelFile.catch(() => {}); // reported by the scene
  // The page at `/` brings this markup along; a visitor from another page gets it here.
  if (!byId('hero')) host.innerHTML = (await import('./landing.html?raw')).default;

  const loader = byId('loader3d');
  const hero = byId('hero');
  renderLandingBelow(byId('landingBelow'));

  let active = true; // this page is the one on show
  let heroVisible = true;

  // While a floor is open, the tab key stays in it.
  const behind = [byId('topbar'), hero, byId('landingBelow')];
  const setBehind = (on) => behind.forEach((el) => { el.inert = on; });

  const hoverCard = createHoverCard();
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
      setBehind(true);
      hero.classList.add('is-entered');
      return heroVisible ? scene.enterFloor(floor.meshName) : Promise.resolve();
    },
    onCovered: syncScenePause,
    onLeave: (floor, { covered }) => {
      setBehind(false);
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
    onPreset: (id) => views.mark(id),
  });
  // For scripts/makeExternalView.js, which takes pictures of this scene from the dev server.
  if (import.meta.env.DEV) window.sandjojoScene = scene;

  const section = createSectionView(byId('sectionHost'), scene);
  const views = createViewMenu(byId('viewMenu'), {
    views: viewMenu,
    sections: sectionViews,
    first: cameraPresets[0].id,
    onSelectView: (id) => scene.setCameraPreset(id),
    onSelectSection: showSection,
  });

  async function showSection(id) {
    hero.classList.toggle('is-section', Boolean(id));
    if (!id) {
      section.hide();
      return;
    }
    hoverCard.show(null);
    scene.highlightFloorFromUI(null);
    try {
      await section.show(id);
    } catch (err) {
      console.error(`Potongan ${id} gagal dibuka:`, err);
      views.closeSection();
      return;
    }
  }

  const rail = createFloorRail(
    { tabs: byId('railTabs'), list: byId('railList') },
    {
      buildings,
      getFloors: getFloorsByBuilding,
      onPointFloor: (floor) => scene.highlightFloorFromUI(floor?.meshName ?? null),
      onSelectFloor: (floor) => explorer.open(floor),
      onSelectBuilding: (building) => views.select(building.camera),
    }
  );

  // Fetched one after the other while the browser has nothing else to do, so a floor that is opened goes first.
  async function fetchAhead() {
    if (navigator.connection?.saveData) return;
    await whenIdle();
    const { warmUp } = await import('../three/interior/floorModel.js');
    await warmUp(model.floorsAhead);
    // As images, so a sheet the page shows in the meantime shares the download.
    for (const src of new Set(FLOORS.map((f) => f.planImage))) {
      // Another page has the connection to itself.
      if (!active) return;
      await whenIdle();
      await new Promise((done) => {
        const img = new Image();
        img.onload = img.onerror = done;
        img.fetchPriority = 'low';
        img.src = src;
      });
    }
  }

  // Stop drawing the 3D scene while something covers it, the page is scrolled past it, or another page is open.
  function syncScenePause() {
    scene.setPaused(!active || !heroVisible || explorer.isCovering());
  }
  new IntersectionObserver(([entry]) => {
    heroVisible = entry.isIntersecting;
    syncScenePause();
  }).observe(hero);

  /** `/?lantai=GF` opens a floor and `/?tampilan=parking` a view, for links from the other pages. */
  function follow({ lantai, tampilan, potongan }) {
    if (!lantai && !tampilan && !potongan) return;
    history.replaceState(history.state, '', location.pathname);
    const floor = getFloorById(lantai);
    if (floor) explorer.open(floor);
    else if (viewMenu.some((v) => v.preset === tampilan)) views.select(tampilan);
    else if (sectionViews.some((s) => s.id === potongan)) views.openSection(potongan);
  }
  follow(ctx.params);

  const size = () => `${window.innerWidth}x${window.innerHeight}`;
  let pausedAt = size();

  return {
    unmount() {},
    update: (next) => follow(next.params),
    pause() {
      active = false;
      pausedAt = size();
      if (modal.isOpen()) modal.close();
      if (explorer.isOpen()) explorer.close();
      syncScenePause();
    },
    resume(next) {
      active = true;
      // The canvas had no size while it was hidden, so a window that changed in between is measured now.
      if (size() !== pausedAt) window.dispatchEvent(new Event('resize'));
      syncScenePause();
      follow(next.params);
    },
    // Keys go to the topmost open layer: Escape closes it, arrows step through floors or Instalasi.
    onKey(e) {
      const layer = [modal, explorer].find((l) => l.isOpen());
      if (layer) {
        if (e.key === 'Escape') layer.close();
        else layer.onKey?.(e);
      } else if (e.key === 'Escape') views.closeSection();
    },
  };
}
