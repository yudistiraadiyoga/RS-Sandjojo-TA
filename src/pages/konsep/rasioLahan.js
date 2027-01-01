/** Konsep bab 4: stacking diagram with the capacities, then green, paved and built ground. */

import '../../styles/tataRuang.css';
import { createLandUse } from '../../components/landUse.js';
import { createStackingDiagram } from '../../components/stackingDiagram.js';
import { LAND_USE_LABEL } from '../../data/landUse.js';

export async function mount(host) {
  host.innerHTML = `
    <section class="kp-section" id="stacking-diagram">
      <h2 class="kp-h2">Stacking Diagram &amp; Kapasitas</h2>
      <div data-slot="stack"></div>
    </section>
    <section class="kp-section" id="lahan-hijau">
      <h2 class="kp-h2">${LAND_USE_LABEL.replace('&', '&amp;')}</h2>
      <div class="lu-land" data-slot="land"></div>
    </section>`;
  const stack = createStackingDiagram(host.querySelector('[data-slot="stack"]'));
  createLandUse(host.querySelector('[data-slot="land"]'));
  return { unmount: () => stack.dispose() };
}
