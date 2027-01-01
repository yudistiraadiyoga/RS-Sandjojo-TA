import { createMassDiagram } from '../../components/massDiagram.js';
import { pendingFigure } from '../../components/pendingAsset.js';
import { createStepFigure } from '../../components/stepFigure.js';
import { bentuk } from '../../data/conceptText.js';
import { conceptImages, massingSteps } from '../../data/pendingAssetsConfig.js';

const paragraphs = (list) => list.map((p) => `<p>${p}</p>`).join('');

export async function mount(host) {
  host.innerHTML = `
    <section class="kp-section" id="transformasi-kawasan">
      <h2 class="kp-h2">Transformasi Kawasan</h2>
      <div class="kp-pair">
        <div data-slot="kawasan"></div>
        <div>${paragraphs(bentuk.kawasan)}</div>
      </div>
    </section>
    <section class="kp-section" id="transformasi-massa">
      <h2 class="kp-h2">Transformasi Massa</h2>
      ${paragraphs(bentuk.massa)}
      <div class="kp-stepper" data-slot="langkah"></div>
    </section>
    <section class="kp-section" id="konsep-massa">
      <h2 class="kp-h2">Konsep Massa</h2>
      <div class="ms-frame" data-slot="massa"></div>
      <p class="kp-caption">${bentuk.sumber}</p>
      <div class="kp-after" data-slot="gambar-massa"></div>
      <div class="kp-links"><a class="kp-link" href="/">Lihat ketiga gedung di model 3D</a></div>
    </section>`;
  const slot = (name) => host.querySelector(`[data-slot="${name}"]`);
  slot('kawasan').append(pendingFigure(conceptImages.transformasiKawasan, { lazy: false }));
  createStepFigure(slot('langkah'), massingSteps, { label: 'Langkah transformasi massa' });
  createMassDiagram(slot('massa'), bentuk.views);
  slot('gambar-massa').append(pendingFigure(conceptImages.konsepMassa));
  return { unmount() {} };
}
