import { buildings, model } from '../config/projectConfig.js';
import { getFloorsByBuilding } from '../data/index.js';
import { byId, focusWhenVisible, setLayerOpen } from '../utils/dom.js';

/** Instructions for swapping the model, plans and renders, opened from the footer. */
export function createGuideModal() {
  const modal = byId('guideModal');
  const btnOpen = byId('btnOpenGuide');
  const btnClose = byId('btnCloseGuide');

  const names = (building) =>
    getFloorsByBuilding(building.id)
      .map((f) => `<code>${f.meshName}</code>`)
      .join(' ');
  byId('guideNodes').innerHTML = [
    ...buildings.map((b) => `${b.name}: ${names(b)}`),
    `Tapak: <code>${model.siteNode}</code>`,
  ].join('<br />');

  const isOpen = () => modal.classList.contains('open');
  function close() {
    setLayerOpen(modal, false);
    btnOpen.focus({ preventScroll: true });
  }

  btnOpen.addEventListener('click', () => {
    setLayerOpen(modal, true);
    focusWhenVisible(btnClose);
  });
  btnClose.addEventListener('click', close);
  modal.addEventListener('click', (e) => {
    if (e.target === modal) close();
  });
  return { close, isOpen };
}
