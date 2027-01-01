import { pendingFigure } from '../../components/pendingAsset.js';
import { createStepFigure } from '../../components/stepFigure.js';
import { fasad } from '../../data/conceptText.js';
import { conceptImages } from '../../data/pendingAssetsConfig.js';

export async function mount(host) {
  host.innerHTML = `
    <section class="kp-section" id="fasad" aria-label="Fasad">
      <p>${fasad.pembuka}</p>
      <div class="kp-stepper" data-slot="sisi"></div>
      <p class="kp-caption">${fasad.sumber}</p>
      <div class="kp-after" data-slot="konsep"></div>
      <div class="kp-links">
        <a class="kp-link" href="/?tampilan=hospital">Lihat rumah sakit di model 3D</a>
        <a class="kp-link" href="/?tampilan=faculty">Lihat Gedung FK di model 3D</a>
      </div>
    </section>`;
  createStepFigure(host.querySelector('[data-slot="sisi"]'), fasad.sisi, { label: 'Sisi bangunan' });
  host.querySelector('[data-slot="konsep"]').append(pendingFigure(conceptImages.fasad));
  return { unmount() {} };
}
