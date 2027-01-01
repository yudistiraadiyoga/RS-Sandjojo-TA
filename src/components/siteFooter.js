import { project } from '../config/projectConfig.js';
import { institutionLogo } from '../data/pendingAssetsConfig.js';
import { CHAPTERS } from '../routes.js';
import { asset } from '../utils/assets.js';

const PAGES = [['/', 'Visualisasi 3D'], ['/arsitektural', 'Arsitektural'], ['/struktural', 'Struktural'], ['/mep', 'MEP']];
const links = (list) => list.map(([path, label]) => `<li><a href="${path}">${label.replace('&', '&amp;')}</a></li>`).join('');

/** The foot of the landing and of the Konsep pages. */
export function createSiteFooter() {
  const footer = document.createElement('footer');
  footer.className = 'ld-footer';
  const logo = institutionLogo.src
    ? `<img class="ld-logo" src="${asset(institutionLogo.src)}" alt="Logo ${project.university}" width="88" height="88" loading="lazy" />`
    : `<div class="ld-logo is-empty"><span>Logo UKDW menyusul</span></div>`;
  footer.innerHTML = `
    <div class="ld-foot-main">
      ${logo}
      <div class="ld-foot-name">
        <p class="ld-foot-title">${project.officialName}</p>
        <p>Tugas akhir ${project.architect}, ${project.studentId}</p>
        <p>${project.program}<br />${project.university}</p>
      </div>
      <nav class="ld-foot-nav" aria-label="Halaman lain">
        <ul>${links(PAGES)}</ul>
        <ul>${links(CHAPTERS.map((c) => [c.path, `Konsep ${c.label}`]))}</ul>
      </nav>
    </div>
    <button type="button" class="ld-guide">Panduan mengganti aset</button>`;
  footer.querySelector('.ld-guide').addEventListener('click', async () => (await import('./guideModal.js')).openGuide());
  return footer;
}
