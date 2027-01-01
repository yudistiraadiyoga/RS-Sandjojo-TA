import { project } from '../config/projectConfig.js';
import { architect, background, galleryRenders } from '../data/pendingAssetsConfig.js';
import { pendingFigure, pictureOf } from './pendingAsset.js';
import { createSiteFooter } from './siteFooter.js';

/** An element with a class and, when given, text or children. */
const el = (tag, className, ...content) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...content);
  return node;
};

function section(id, title, className) {
  const node = el('section', `ld-section ${className}`);
  node.id = id;
  node.setAttribute('aria-labelledby', `${id}-judul`);
  const heading = el('h2', 'ld-h2', title);
  heading.id = `${id}-judul`;
  node.append(heading);
  return node;
}

function renderBackground() {
  const node = section('latar-belakang', background.title, 'ld-background');
  const text = el('div', 'ld-text');
  if (background.paragraphs.length) text.append(...background.paragraphs.map((p) => el('p', '', p)));
  else {
    text.classList.add('is-waiting');
    text.append(el('p', 'ld-wait-title', `Teks ${background.source} menyusul`), el('p', 'ld-wait-note', 'Bagian ini terisi setelah naskah latar belakang diterima.'));
  }
  node.append(text);
  return node;
}

function renderGallery() {
  const node = section('galeri-render', 'Galeri Render', 'ld-gallery');
  const items = galleryRenders.filter((r) => r.src).map(pictureOf);
  const grid = el('div', 'ld-grid', ...galleryRenders.map((r) => pendingFigure(r, { items, note: 'Render A3 menyusul' })));
  node.append(grid);
  return node;
}

function renderArchitect() {
  const node = section('profil-arsitek', 'Profil Arsitek', 'ld-architect');
  const photo = pendingFigure(architect.photo, { note: 'Foto hitam putih menyusul' });
  photo.classList.add('ld-photo');
  const facts = el('dl', 'ld-facts');
  [
    ['Nomor induk mahasiswa', project.studentId],
    ['Program studi', `${project.program}, ${project.university}`],
    ['Judul tugas akhir', project.thesisTitle],
    ['Pembimbing', project.supervisor],
  ].forEach(([term, value]) => facts.append(el('div', '', el('dt', '', term), el('dd', '', value))));
  const text = el('div', 'ld-profile', el('p', 'ld-name', project.architect), ...architect.bio.map((p) => el('p', 'ld-bio', p)), facts);
  node.append(photo, text);
  return node;
}

/** Everything below the 3D model: the background, the gallery, the architect, and the foot of the page. */
export function renderLandingBelow(container) {
  container.replaceChildren(renderBackground(), renderGallery(), renderArchitect(), createSiteFooter());
}
