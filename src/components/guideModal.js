import { pendingImages } from '../data/pendingAssetsConfig.js';
import { FLOORS } from '../data/index.js';

let dialog = null;

const row = ({ title, expected, src }) => `
  <li><span>${title}</span><code>${expected}</code><span class="vi-guide-state ${src ? 'is-there' : ''}">${src ? 'terpasang' : 'menunggu'}</span></li>`;

function build() {
  const rooms = FLOORS.flatMap((f) => f.installations.map((i) => ({ title: `${f.code} ${i.num} ${i.name}`, expected: i.suggestedFile, src: i.renderImage })));
  dialog = document.createElement('dialog');
  dialog.className = 'vi-guide';
  dialog.setAttribute('aria-labelledby', 'guideTitle');
  dialog.innerHTML = `
    <header class="vi-guide-head">
      <h2 id="guideTitle">Panduan mengganti aset</h2>
      <button type="button" class="vi-btn" data-close><svg class="icon" aria-hidden="true"><use href="#i-close" /></svg>Tutup</button>
    </header>
    <div class="vi-guide-body" tabindex="0" role="region" aria-labelledby="guideTitle">
      <p>Simpan gambar dengan nama persis seperti di daftar ini. Jenisnya boleh .webp, .jpg, atau .png. Gambar terpasang pada build berikutnya, tanpa mengubah kode.</p>
      <p>Teks latar belakang dan profil arsitek diisi di <code>src/data/pendingAssetsConfig.js</code>. Model, denah, dan gambar kerja dijelaskan di <code>README.md</code>.</p>
      ${pendingImages.map(({ place, entries }) => `<h3>${place.replace('&', '&amp;')}</h3><ul>${entries.map(row).join('')}</ul>`).join('')}
      <h3>Hasil render tiap instalasi</h3>
      <ul>${rooms.map(row).join('')}</ul>
    </div>`;
  document.body.append(dialog);
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog || e.target.closest('[data-close]')) dialog.close();
  });
  dialog.addEventListener('keydown', (e) => e.stopPropagation());
  dialog.addEventListener('close', () => document.documentElement.classList.remove('is-locked'));
}

/** Names every file the site waits for, and what is in place already. */
export function openGuide() {
  if (!dialog) build();
  document.documentElement.classList.add('is-locked');
  dialog.showModal();
}
