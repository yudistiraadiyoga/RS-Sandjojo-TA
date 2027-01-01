/** Ground cover of the hospital plots: one bar, a small plan in the same colours, and the ratios that follow. */

import { boundaries, cover, green, paved, ratios, roofGardens, site } from '../data/landUse.js';
import { sheetById } from '../data/sheets.js';

const NORTH = sheetById('A-03').north;
const number = (n) => Math.round(n).toLocaleString('id-ID');
const percent = (share) => `${(share * 100).toFixed(1).replace('.', ',')}%`;
const pathOf = (rings) => rings.map((ring) => `M${ring.map((p) => p.join(' ')).join('L')}Z`).join('');

/** @param {HTMLElement} host */
export function createLandUse(host) {
  const gardens = roofGardens.reduce((sum, [, area]) => sum + area, 0);
  const most = Math.max(...roofGardens.map(([, area]) => area));
  host.innerHTML = `
    <div class="lu-sums">
      <p><b>${number(green.all)} m²</b>Lahan hijau, ${percent(green.all / site.all)} tapak</p>
      <p><b>${number(paved)} m²</b>${cover.find((k) => k.id === 'paved').name}, ${percent(paved / site.all)} tapak</p>
      <p><b>${number(site.all)} m²</b>Luas tapak rumah sakit dan Gedung Parkir</p>
    </div>
    <div class="lu-ground-pair">
      <svg class="lu-plan" viewBox="-1 -1 125 83" role="img" aria-label="Denah kecil tapak rumah sakit dan parkir dengan warna penutup lahan">
        ${cover.map((k) => `<path data-kind="${k.id}" d="${pathOf(k.shapes)}" fill="${k.color}" fill-rule="evenodd" />`).join('')}
        <path class="lu-edge" d="${pathOf(boundaries)}" />
        <text x="19" y="35">Gedung Parkir</text><text x="90" y="45">Rumah Sakit</text><text x="57.5" y="63">Garden</text>
        <g class="lu-north" transform="translate(6 72) rotate(${NORTH})"><path d="M0 -5.5L2.1 3.4L0 2L-2.1 3.4Z" /><text transform="translate(0 -8.4) rotate(${-NORTH})" y="1.1">U</text></g>
      </svg>
      <div>
        <div class="lu-strip" aria-hidden="true">${cover.map((k) => `<span data-kind="${k.id}" style="flex:${k.area}; background:${k.color}"></span>`).join('')}</div>
        <ul class="lu-cover">
          ${cover.map((k) => `<li data-kind="${k.id}"><i style="background:${k.color}"></i><div><b>${k.name}</b><span>${k.method}</span></div><em>${number(k.area)} m²</em><em>${percent(k.share)}</em></li>`).join('')}
        </ul>
      </div>
    </div>
    <p class="kp-caption">Diukur dari poligon lembar A-03 pada skala 1:400, di dalam garis tapak merah: rumah sakit ${number(site.hospital)} m² dan parkir ${number(site.parking)} m². Tapak Gedung FK belum termasuk.</p>
    <div class="lu-two">
      <div>
        <h3 class="kp-h3">Rasio terukur</h3>
        <dl class="lu-ratios">
          ${ratios.map((r) => `<div><dt>${r.name} (${r.short})<span>${r.how}</span></dt><dd>${r.unit ? percent(r.value) : r.value.toFixed(2).replace('.', ',')}</dd></div>`).join('')}
        </dl>
        <p class="kp-caption">Hasil pengukuran gambar. Batas KDB, KLB, dan KDH yang berlaku tidak tertulis pada gambar kerja.</p>
      </div>
      <div>
        <h3 class="kp-h3">Taman di lantai atas</h3>
        <ul class="lu-gardens">
          ${[...roofGardens].reverse().map(([floor, area]) => `<li><span>${floor}</span><i style="width:${(area / most) * 62}%"></i><em>${area} m²</em></li>`).join('')}
        </ul>
        <p class="kp-caption">Jumlah ${number(gardens)} m², diukur dari arsiran hijau lembar A-05 sampai A-10. Tidak ikut dihitung dalam KDH.</p>
      </div>
    </div>`;
  const marked = [...host.querySelectorAll('[data-kind]')];
  const light = (e) => {
    const kind = e.type === 'pointerleave' ? null : e.target.closest('[data-kind]')?.dataset.kind;
    host.classList.toggle('is-filtered', Boolean(kind));
    marked.forEach((el) => el.classList.toggle('is-lit', el.dataset.kind === kind));
  };
  host.querySelector('.lu-ground-pair').addEventListener('pointerover', light);
  host.querySelector('.lu-ground-pair').addEventListener('pointerleave', light);
}
