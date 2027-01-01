/** Stacking diagram: every storey at its true level and height, as long as its floor area, with what stands on it. */

import { PROGRAMMES, capacities, floorTotal, stacks } from '../data/capacity.js';
import { sheetOfFloor } from '../data/sheets.js';

const LOW = -7.4;
const LOW_FACULTY = -3.2;
const TOP = 36.4;
const LARGEST = Math.max(...stacks.hospital.floors.map((f) => f.area));
const number = (n) => Math.round(n).toLocaleString('id-ID');
/** [key, name, name on a narrow screen] */
const COLUMNS = [['beds', 'Tempat tidur', 'TT'], ['cars', 'Mobil'], ['motos', 'Motor']];

const blocksOf = (floor, key) => {
  const known = floor.rooms.reduce((sum, r) => sum + r.area, 0);
  const rest = floor.area - known;
  const blocks = floor.rooms.map((room, i) => `
    <span class="lu-room${PROGRAMMES[room.programme].dark ? ' is-dark' : ''}" data-programme="${room.programme}" data-at="${key}.${i}" style="--c:${PROGRAMMES[room.programme].color}; flex:${room.area.toFixed(1)}"><b>${room.short}</b></span>`);
  return `${blocks.join('')}${rest > 1 ? `<span class="lu-room is-rest" data-at="${key}.rest" style="flex:${rest.toFixed(1)}"></span>` : ''}`;
};

const rowsOf = (stack, key, { numbers }) => stack.floors.map((floor) => `
  <div class="lu-floor" style="--y:${(TOP - floor.level - floor.height).toFixed(2)}; --h:${floor.height.toFixed(2)}">
    <p class="lu-level"><b>${floor.code}</b><span>${floor.elevation}</span>${floor.deck ? `<small>parkir ${floor.deck}</small>` : ''}</p>
    <div class="lu-track"><div class="lu-blocks" style="width:calc(${floor.area} * var(--m2) * 1px)">${blocksOf(floor, `${key}.${floor.id}`)}</div></div>
    ${numbers ? `<p class="lu-number">${number(floor.area)}</p>${COLUMNS.map(([id]) => `<p class="lu-number">${floor[id] ?? ''}</p>`).join('')}` : ''}
  </div>`).join('');

const sum = (key) => stacks.hospital.floors.reduce((total, f) => total + (f[key] ?? 0), 0);

const table = (stack) => `
  <table>
    <caption>${stack.name}</caption>
    <thead><tr><th scope="col">Lantai</th><th scope="col">Elevasi</th><th scope="col">Luas, m²</th>${COLUMNS.map(([, name]) => `<th scope="col">${name}</th>`).join('')}<th scope="col">Isi lantai dan luas terukur, m²</th></tr></thead>
    <tbody>${stack.floors.map((f) => `
      <tr><th scope="row"><a href="/arsitektural?lembar=${sheetOfFloor(f.id).id}">${f.code}</a></th><td>${f.elevation}</td><td>${number(f.area)}</td>${COLUMNS.map(([id]) => `<td>${f[id] ?? ''}</td>`).join('')}<td>${f.rooms.map((r) => `${r.name} (${number(r.area)})`).join(", ")}</td></tr>`).join('')}
    </tbody>
  </table>`;

/** @param {HTMLElement} host */
export function createStackingDiagram(host) {
  host.innerHTML = `
    <ul class="lu-keys" aria-label="Fungsi">
      ${Object.entries(PROGRAMMES).map(([id, p]) => `<li><button type="button" data-key="${id}" aria-pressed="false"><i style="background:${p.color}"></i>${p.name}</button></li>`).join('')}
      <li><span><i class="is-rest"></i>Sirkulasi, inti, dan ruang lain</span></li>
    </ul>
    <p class="lu-readout" aria-live="polite"></p>
    <div class="lu-stack is-hospital" role="group" aria-label="Diagram tumpuk, tabelnya ada di bawah">
      <div class="lu-heads"><h3 class="kp-h3">${stacks.hospital.name}</h3><p>Luas, m²</p>${COLUMNS.map(([, name, short]) => (short ? `<p><span class="lu-long">${name}</span><abbr class="lu-short" title="${name}">${short}</abbr></p>` : `<p>${name}</p>`)).join('')}</div>
      <div class="lu-body" style="--span:${TOP - LOW}"><i class="lu-ground"></i>${rowsOf(stacks.hospital, 'hospital', { numbers: true })}</div>
      <div class="lu-heads lu-total"><p>Jumlah</p><p>${number(floorTotal.all)}</p>${COLUMNS.map(([id]) => `<p>${sum(id)}</p>`).join('')}</div>
    </div>
    <p class="kp-caption">Tinggi baris mengikuti elevasi lantai, panjangnya luas lantai. Luas dari tabel lembar P-06; lembar E-01 membaginya menjadi ${number(floorTotal.hospital)} m² rumah sakit dan ${number(floorTotal.parking)} m² parkir. Luas Gedung FK dan luas tiap ruang diukur dari denah.</p>
    <div class="lu-second">
      <div class="lu-stack is-faculty">
        <div class="lu-heads"><h3 class="kp-h3">${stacks.faculty.name}</h3></div>
        <div class="lu-body" style="--span:${TOP - LOW_FACULTY}"><i class="lu-ground"></i>${rowsOf(stacks.faculty, 'faculty', { numbers: false })}</div>
      </div>
      <div>
        <h3 class="kp-h3">Kapasitas</h3>
        <dl class="lu-capacities">
          ${capacities.map((c) => `<div><dt><b>${c.value}</b> ${c.name}</dt><dd>${c.where}<span>${c.sheet}</span></dd></div>`).join('')}
        </dl>
      </div>
    </div>
    <details class="lu-details"><summary>Tabel angka tiap lantai</summary><div class="tr-table lu-table" tabindex="0" role="region" aria-label="Tabel angka tiap lantai">${table(stacks.hospital)}${table(stacks.faculty)}</div></details>`;

  const readout = host.querySelector('.lu-readout');
  const stackEls = [...host.querySelectorAll('.lu-stack')];
  const rooms = [...host.querySelectorAll('.lu-room')];
  const keys = [...host.querySelectorAll('[data-key]')];
  const hint = 'Arahkan atau ketuk sebuah blok untuk membaca nama dan luasnya.';
  readout.textContent = hint;
  let kept = null; // programme chosen with a click

  function highlight(programme) {
    stackEls.forEach((el) => el.classList.toggle('is-filtered', Boolean(programme)));
    rooms.forEach((el) => el.classList.toggle('is-lit', el.dataset.programme === programme));
  }
  function describe(block) {
    host.querySelector('.is-read')?.classList.remove('is-read');
    if (!block) {
      readout.textContent = kept ? totalOf(kept) : hint;
      return;
    }
    block.classList.add('is-read');
    const [stack, id, at] = block.dataset.at.split('.');
    const floor = stacks[stack].floors.find((f) => f.id === id);
    const place = `${stack === 'faculty' ? 'Gedung FK ' : ''}${floor.code}`;
    const room = floor.rooms[at];
    readout.textContent = room
      ? `${place}: ${room.name}, ${number(room.area)} m²`
      : `${place}: sirkulasi, inti, dan ruang lain, ${number(floor.area - floor.rooms.reduce((total, r) => total + r.area, 0))} m²`;
  }
  const totalOf = (id) => {
    const of = (stack) => stack.floors.reduce((total, f) => total + f.rooms.reduce((t, r) => t + (r.programme === id ? r.area : 0), 0), 0);
    const [hospital, faculty] = [of(stacks.hospital), of(stacks.faculty)];
    return `${PROGRAMMES[id].name}, jumlah blok: ${number(hospital)} m² di rumah sakit dan parkir${faculty ? `, ${number(faculty)} m² di Gedung FK` : ''}`;
  };

  stackEls.forEach((el) => {
    el.addEventListener('pointerover', (e) => describe(e.target.closest('.lu-room')));
    el.addEventListener('pointerleave', () => describe(null));
    el.addEventListener('click', (e) => describe(e.target.closest('.lu-room')));
  });
  keys.forEach((button) => {
    const id = button.dataset.key;
    button.addEventListener('pointerenter', () => highlight(id));
    button.addEventListener('pointerleave', () => highlight(kept));
    button.addEventListener('click', () => {
      kept = kept === id ? null : id;
      keys.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.key === kept)));
      highlight(kept);
      describe(null);
    });
  });

  // A name is printed only where the block is wide enough for it, on one line or two.
  const names = rooms.map((room) => room.querySelector('b')).filter(Boolean);
  const track = host.querySelector('.lu-track');
  const fit = new ResizeObserver(() => {
    // Both buildings are drawn with the same square metres per pixel.
    host.style.setProperty('--m2', track.clientWidth / LARGEST);
    const fits = names.map((b) => b.scrollWidth <= b.clientWidth + 1 && b.offsetHeight <= b.parentElement.clientHeight - 2);
    names.forEach((b, i) => b.classList.toggle('is-hidden', !fits[i]));
  });
  stackEls.forEach((el) => fit.observe(el));
  return { dispose: () => fit.disconnect() };
}
