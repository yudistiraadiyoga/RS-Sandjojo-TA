/**
 * Section View of the landing page: the 3D scene shows the building cut along one of the lines of the working
 * drawings, and this layer names the section and marks the level of every floor beside it.
 */

import '../styles/section.css';
import { sections } from '../config/sectionConfig.js';

const level = (y) => `${y < 0 ? '−' : '+'}${Math.abs(y).toFixed(2).replace('.', ',')}`;
// Closer than this, in pixels, two marks would run into each other.
const ROOM = 15;

export function createSectionView(host, scene) {
  let open = null;
  let marks = [];

  function place() {
    marks.forEach(({ column, at, title, rows }) => {
      const spots = rows.map(({ y, el }) => ({ el, ...scene.locate(at(y)) }));
      const tight = Math.abs(spots[0].y - spots[1].y) < ROOM;
      column.classList.toggle('is-tight', tight);
      let last = -Infinity;
      spots.forEach(({ el, x, y, hidden }) => {
        el.hidden = hidden || y - last < ROOM;
        if (el.hidden) return;
        last = y;
        el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      });
      const top = spots[0];
      title.style.transform = `translate(${top.x.toFixed(1)}px, ${(top.y - 24).toFixed(1)}px)`;
    });
  }

  function label(id) {
    const { title, note, axis, at, marks: columns } = sections[id];
    host.innerHTML = `
      <div class="sv-marks" aria-hidden="true">
        ${columns.map((c) => `<div class="sv-column"><span class="sv-side">${c.title}</span>${c.rows.map(([code, y]) => `<span class="sv-level"><b>${code}</b> ${level(y)}</span>`).join('')}</div>`).join('')}
      </div>
      <div class="sv-caption"><h2>${title}</h2><p>${note}</p></div>`;
    marks = [...host.querySelectorAll('.sv-column')].map((column, i) => {
      const [side, ...levels] = column.children;
      const along = columns[i].at;
      return {
        column, title: side,
        at: (y) => (axis === 'x' ? [at, y, along] : [along, y, at]),
        rows: levels.map((el, k) => ({ el, y: columns[i].rows[k][1] })),
      };
    });
  }

  return {
    /** @param {'A' | 'B' | 'C' | 'D'} id */
    async show(id) {
      open = id;
      const wait = setTimeout(() => {
        host.innerHTML = `<p class="sv-wait" role="status">Memuat ${sections[id].title}</p>`;
      }, 250);
      try {
        if (!(await scene.openSection(id, sections[id]))) return;
      } finally {
        clearTimeout(wait);
      }
      label(id);
      scene.onCamera = place;
      place();
    },
    hide() {
      open = null;
      marks = [];
      scene.onCamera = null;
      host.replaceChildren();
      scene.closeSection();
    },
    isOpen: () => Boolean(open),
  };
}
