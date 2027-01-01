/** The teaching rooms as a list; each opens a pop-up with its picture and what the drawings say about it. */

import { roomCounts, teachingGroups } from '../data/teachingRooms.js';
import { sheetOfFloor } from '../data/sheets.js';
import { pendingFigure } from './pendingAsset.js';

const icon = (name) => `<svg class="icon" aria-hidden="true"><use href="#i-${name}" /></svg>`;
const ALL = teachingGroups.flatMap((g) => g.rooms);

function createDialog() {
  const dialog = document.createElement('dialog');
  dialog.className = 'tr-dialog';
  dialog.setAttribute('aria-labelledby', 'trTitle');
  dialog.innerHTML = `
    <div class="tr-dialog-tools">
      <button type="button" data-step="-1" aria-label="Ruang sebelumnya">${icon('left')}</button>
      <button type="button" data-step="1" aria-label="Ruang berikutnya">${icon('right')}</button>
      <button type="button" data-close aria-label="Tutup">${icon('close')}</button>
    </div>
    <div class="tr-dialog-body"></div>`;
  document.body.append(dialog);
  const body = dialog.querySelector('.tr-dialog-body');
  let at = 0;

  function show(index) {
    at = (index + ALL.length) % ALL.length;
    const { room, floor, picture, area } = ALL[at];
    const sheet = sheetOfFloor(floor.id);
    body.innerHTML = `
      <div class="tr-dialog-picture"></div>
      <div class="tr-dialog-text">
        <p class="tr-dialog-place">${floor.building === 'faculty' ? 'Gedung FK, ' : ''}${floor.shortLabel} · ${floor.elevation}</p>
        <h3 id="trTitle">${room.name}</h3>
        <p>${room.description}</p>
        ${room.academicRole ? `<h4>Peran pendidikan</h4><p>${room.academicRole}</p>` : ''}
        <h4>Isi ruang</h4>
        <ul>${room.specs.map((s) => `<li>${s}</li>`).join('')}</ul>
        <dl><div><dt>Luas</dt><dd>${area}</dd></div><div><dt>Fungsi</dt><dd>${room.category}</dd></div></dl>
        ${sheet ? `<a class="kp-link" href="/arsitektural?lembar=${sheet.id}">Lihat pada denah ${sheet.short}</a>` : ''}
      </div>`;
    body.firstElementChild.append(pendingFigure({ ...picture, caption: '' }, { lazy: false }));
    body.scrollTop = 0;
  }
  dialog.addEventListener('click', (e) => {
    const step = e.target.closest('[data-step]');
    if (step) show(at + Number(step.dataset.step));
    else if (e.target === dialog || e.target.closest('[data-close], a')) dialog.close();
  });
  dialog.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'ArrowLeft') show(at - 1);
    else if (e.key === 'ArrowRight') show(at + 1);
  });
  dialog.addEventListener('close', () => document.documentElement.classList.remove('is-locked'));
  return {
    open(index) {
      show(index);
      document.documentElement.classList.add('is-locked');
      dialog.showModal();
    },
    dispose() {
      if (dialog.open) dialog.close();
      dialog.remove();
    },
  };
}

const row = ({ room, floor, area }) => `
  <li>
    <button type="button" data-room="${room.id}">
      <span class="tr-room-floor">${floor.code.replace('FG', 'GF').replace(/^F(\d)$/, '$1F')}</span>
      <span class="tr-room-name">${room.name}</span>
      <span class="tr-room-area">${area}</span>
      ${icon('right')}
    </button>
  </li>`;

/** @param {HTMLElement} host */
export function createTeachingRooms(host) {
  const totals = roomCounts.rows.map((r) => r.counts.reduce((a, b) => a + b, 0));
  host.innerHTML = `
    <div class="tr-rooms">
      ${teachingGroups.map((g) => `<div><h3 class="kp-h3">${g.name}</h3><ul>${g.rooms.map(row).join('')}</ul></div>`).join('')}
    </div>
    <h3 class="kp-h3 tr-table-name">Ruang pendidikan di tiap lantai rumah sakit</h3>
    <div class="tr-table" tabindex="0" role="region" aria-label="Jumlah ruang pendidikan per lantai">
      <table>
        <thead><tr><th scope="col">Ruang</th>${roomCounts.floors.map(([name]) => `<th scope="col">${name}</th>`).join('')}<th scope="col">Jumlah</th></tr></thead>
        <tbody>
          ${roomCounts.rows.map((r, i) => `
            <tr><th scope="row">${r.name}<small>${r.note}</small></th>${r.counts.map((n) => `<td${n ? ` class="is-on" style="--n:${n}"` : ''}>${n || '<span aria-label="tidak ada">·</span>'}</td>`).join('')}<td class="tr-sum">${totals[i]}</td></tr>`).join('')}
        </tbody>
      </table>
    </div>
    <p class="kp-caption">Dihitung dari nama ruang pada lembar A-01 sampai A-10. Semi Basement tidak memuat ruang pendidikan.</p>`;
  const dialog = createDialog();
  host.addEventListener('click', (e) => {
    const room = e.target.closest('[data-room]');
    if (room) dialog.open(ALL.findIndex((r) => r.room.id === room.dataset.room));
  });
  return dialog;
}
