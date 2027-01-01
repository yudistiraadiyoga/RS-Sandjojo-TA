import { buildings } from '../config/projectConfig.js';
import { byId } from '../utils/dom.js';

/** Caption of the pointed floor. It takes the place of the hero title while visible. */
export function createHoverCard() {
  const card = byId('hoverCard');
  const title = byId('heroCopy');

  return {
    show(floor) {
      card.classList.toggle('visible', Boolean(floor));
      title.classList.toggle('yielded', Boolean(floor));
      if (!floor) return;
      byId('hcCode').textContent = floor.code;
      byId('hcElev').textContent = floor.elevation;
      byId('hcTitle').textContent = floor.title;
      byId('hcSummary').textContent = floor.summary;
      byId('hcArea').textContent = [floor.area, floor.areaNote].filter(Boolean).join(' ');
      byId('hcCount').textContent = `${floor.installations.length} ${buildings.find((b) => b.id === floor.building).unit}`;
    },
  };
}
