/** Konsep bab 3: coloured plans from the block plan to the roof, and the teaching rooms. */

import '../../styles/sheets.css';
import '../../styles/tataRuang.css';
import { createColoredPlans } from '../../components/coloredPlans.js';
import { createTeachingRooms } from '../../components/teachingRooms.js';
import { coloredPlans } from '../../data/pendingAssetsConfig.js';

export async function mount(host) {
  host.innerHTML = `
    <section class="kp-section" id="denah-berwarna">
      <h2 class="kp-h2">Denah Berwarna</h2>
      <div data-slot="denah"></div>
    </section>
    <section class="kp-section" id="ruang-pendidikan">
      <h2 class="kp-h2">Ruang Pendidikan</h2>
      <p class="tr-intro">Pilih ruang untuk melihat gambar dan keterangannya.</p>
      <div data-slot="pendidikan"></div>
    </section>`;
  const plans = createColoredPlans(host.querySelector('[data-slot="denah"]'), coloredPlans);
  const rooms = createTeachingRooms(host.querySelector('[data-slot="pendidikan"]'));
  return {
    onKey(e) {
      const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (!by || e.target.closest?.('input, select, textarea, [role="region"]')) return;
      plans.step(by);
    },
    unmount() {
      plans.dispose();
      rooms.dispose();
    },
  };
}
