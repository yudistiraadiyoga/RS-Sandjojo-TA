import { onPoint, setPressed } from '../utils/dom.js';

/** Building tabs and the floor list beside the 3D model. */
export function createFloorRail({ tabs, list }, { buildings, getFloors, onPointFloor, onSelectFloor, onSelectBuilding }) {
  tabs.innerHTML = buildings
    .map((b) => `<button type="button" class="rail-tab" data-rail="${b.id}">${b.label}</button>`)
    .join('');

  function showBuilding(id) {
    [...tabs.children].forEach((tab) => setPressed(tab, tab.dataset.rail === id));
    const floors = getFloors(id);
    list.innerHTML = floors
      .map(
        (f) => `
        <button type="button" class="rail-item" data-floor-id="${f.id}">
          <span class="rail-code">${f.code}</span>
          <span class="rail-name">${f.shortLabel}</span>
        </button>`
      )
      .join('');
    [...list.children].forEach((item, i) => {
      onPoint(item, (on) => onPointFloor(on ? floors[i] : null));
      item.addEventListener('click', () => onSelectFloor(floors[i]));
    });
  }

  [...tabs.children].forEach((tab, i) => {
    tab.addEventListener('click', () => {
      showBuilding(buildings[i].id);
      onSelectBuilding(buildings[i]);
    });
  });
  showBuilding(buildings[0].id);

  return {
    highlight(floorId) {
      [...list.children].forEach((item) => {
        item.classList.toggle('highlighted', item.dataset.floorId === floorId);
      });
    },
  };
}
