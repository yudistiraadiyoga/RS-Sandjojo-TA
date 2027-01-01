import { createExternalFlow } from '../../components/externalFlow.js';
import { pendingFigure } from '../../components/pendingAsset.js';
import { buildings } from '../../config/projectConfig.js';
import { CONNECTIONS } from '../../data/bridges.js';
import { orientasi } from '../../data/conceptText.js';
import { getFloorById, getFloorsByBuilding } from '../../data/index.js';
import { conceptImages } from '../../data/pendingAssetsConfig.js';

/** Zones of one building from its roof down, as the floor data names them. */
const zones = (building) => `
  <table class="kp-table">
    <caption>${building.name}</caption>
    <tbody>
      ${getFloorsByBuilding(building.id).map((f) => `<tr><th scope="row"><a href="/?lantai=${f.id}" title="${f.shortLabel}">${f.code}</a></th><td>${f.title}</td></tr>`).join('')}
    </tbody>
  </table>`;

const connectionRows = () =>
  CONNECTIONS.map(({ floors: [a, b], place }) => {
    const [from, to] = [getFloorById(a), getFloorById(b)];
    return `<tr><th scope="row"><a href="/?lantai=${a}" title="${from.shortLabel}">${from.code}</a></th><td>${from.title}</td><td>${place}</td><td><a href="/?lantai=${b}" title="${to.shortLabel}">${to.code}</a></td><td>${to.title}</td></tr>`;
  }).join('');

export async function mount(host) {
  host.innerHTML = `
    <section class="kp-section" id="zoning">
      <h2 class="kp-h2">Zoning</h2>
      <p>${orientasi.zoning}</p>
      <div class="kp-after" data-slot="zoning"></div>
      <div class="kp-tables">${buildings.map(zones).join('')}</div>
    </section>
    <section class="kp-section" id="sirkulasi-eksternal">
      <h2 class="kp-h2">Sirkulasi Eksternal</h2>
      <p>${orientasi.eksternal}</p>
      <div class="xf" data-slot="eksternal"></div>
      <p class="kp-caption">${orientasi.eksternalSumber}</p>
    </section>
    <section class="kp-section" id="sirkulasi-internal-vertikal">
      <h2 class="kp-h2">Sirkulasi Internal Vertikal</h2>
      <p>${orientasi.vertikal}</p>
      <div class="kp-stage3d" data-slot="vertikal"></div>
    </section>
    <section class="kp-section" id="terintegrasi-fk">
      <h2 class="kp-h2">Terintegrasi FK</h2>
      <p>${orientasi.terintegrasi}</p>
      <div class="kp-after" data-slot="terintegrasi"></div>
      <figure class="kp-figure">
        <img src="/konsep/model-terintegrasi-fk.webp" alt="Potongan D-D: Gedung FK di kiri, rumah sakit di kanan, dan jembatan di antara keduanya" width="1920" height="1080" loading="lazy" decoding="async" />
        <figcaption class="kp-caption">${orientasi.terintegrasiSumber}</figcaption>
      </figure>
      <div class="kp-links"><a class="kp-link" href="/?potongan=D">Putar Potongan D-D di model 3D</a></div>
      <div class="kp-scroll">
        <table class="kp-table is-wide">
          <caption>Lantai yang tersambung</caption>
          <thead><tr><th scope="col">Lantai</th><th scope="col">Rumah sakit</th><th scope="col">Tersambung ke</th><th scope="col">Lantai</th><th scope="col">Isi lantai</th></tr></thead>
          <tbody>${connectionRows()}</tbody>
        </table>
      </div>
    </section>`;
  const slot = (name) => host.querySelector(`[data-slot="${name}"]`);
  slot('zoning').append(pendingFigure(conceptImages.zoning, { lazy: false }));
  slot('terintegrasi').append(pendingFigure(conceptImages.terintegrasiFk));
  const flow = createExternalFlow(slot('eksternal'));

  // The building of the vertical routes is a 3D scene, so it is fetched when the visitor comes near.
  let vertical = null;
  let gone = false;
  const near = new IntersectionObserver(async ([entry]) => {
    if (!entry.isIntersecting) return;
    near.disconnect();
    const stage = slot('vertikal');
    try {
      const { createVerticalFlow } = await import('../../components/verticalFlow.js');
      if (gone) return;
      vertical = createVerticalFlow(stage);
    } catch (err) {
      console.error('Sirkulasi vertikal gagal dibuka:', err);
      stage.innerHTML = '<p class="kp-stage-note">Model sirkulasi vertikal gagal dimuat. Muat ulang halaman untuk mencoba lagi.</p>';
    }
  }, { rootMargin: '500px 0px' });
  near.observe(slot('vertikal'));

  return {
    unmount() {
      gone = true;
      near.disconnect();
      flow.dispose();
      vertical?.dispose();
    },
  };
}
