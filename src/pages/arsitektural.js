/** All the plans of the set on one full-screen sheet: pick a floor, zoom, pan. */

import '../styles/sheets.css';
import { createSheetViewer, loadSheet } from '../components/sheetViewer.js';
import { createSheetTools } from '../components/sheetTools.js';
import { SHEET_GROUPS, sheetById } from '../data/sheets.js';
import { whenIdle } from '../utils/dom.js';

const START = 'A-03';

const row = (sheet) => `
  <button type="button" class="sh-row" data-sheet="${sheet.id}">
    <span class="sh-row-code">${sheet.short}</span>
    <span class="sh-row-name">${sheet.name}</span>
    <span class="sh-row-level">${sheet.levels[0]?.[1].split(' ')[0] ?? ''}</span>
  </button>`;

export async function mount(host, { params }) {
  host.innerHTML = `
    <div class="sh-page">
      <div class="sh-board" role="img"></div>
      <div class="sh-panel">
        <h1 class="sh-title">Denah arsitektural</h1>
        <div class="sh-groups" role="group" aria-label="Kelompok lembar">
          ${SHEET_GROUPS.map((g) => `<button type="button" class="sh-group" data-group="${g.id}">${g.short ?? g.label}</button>`).join('')}
        </div>
        <div class="sh-list" role="group" aria-label="Lembar"></div>
      </div>
    </div>`;
  const page = host.firstElementChild;
  const board = page.querySelector('.sh-board');
  const list = page.querySelector('.sh-list');

  let group = null;
  let current = null;
  const tools = createSheetTools(page, { zoom: (f) => viewer.zoomBy(f), reset: () => viewer.reset() });
  const viewer = createSheetViewer(board, { onView: tools.scaleBar });

  function openGroup(next) {
    if (group === next) return;
    group = next;
    page.querySelectorAll('[data-group]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.group === next.id)));
    list.innerHTML = next.sheets.map(row).join('');
  }

  async function open(sheet, { keepView = false } = {}) {
    const before = current;
    current = sheet;
    openGroup(SHEET_GROUPS.find((g) => g.sheets.includes(sheet)));
    list.querySelectorAll('[data-sheet]').forEach((b) => {
      const on = b.dataset.sheet === sheet.id;
      if (on) b.setAttribute('aria-current', 'true');
      else b.removeAttribute('aria-current');
      if (on) b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    });
    tools.label(sheet);
    board.setAttribute('aria-label', `Denah ${sheet.name}, lembar ${sheet.code}, skala 1:${sheet.scale}`);
    const url = new URL(location.href);
    url.searchParams.set('lembar', sheet.id);
    if (url.href !== location.href) history.replaceState(history.state, '', url);
    try {
      // Floors of one building lie on top of each other, so the place looked at stays in view.
      const shown = await viewer.show(sheet, { keepView: keepView && before?.scale === sheet.scale && group.sheets.includes(before) });
      if (!shown) return;
      await whenIdle();
      if (current !== sheet) return;
      const at = group.sheets.indexOf(sheet);
      [at - 1, at + 1].forEach((i) => group.sheets[i] && loadSheet(group.sheets[i].file).catch(() => {}));
    } catch (err) {
      console.error(err);
      if (current === sheet) tools.failed(() => open(sheet));
    }
  }
  const step = (by) => {
    const next = group.sheets[group.sheets.indexOf(current) + by];
    if (next) open(next, { keepView: true });
  };

  page.addEventListener('click', (e) => {
    const sheet = e.target.closest('[data-sheet]');
    if (sheet) open(sheetById(sheet.dataset.sheet), { keepView: true });
    const wanted = e.target.closest('[data-group]');
    if (!wanted || wanted.dataset.group === group.id) return;
    const next = SHEET_GROUPS.find((g) => g.id === wanted.dataset.group);
    open(next.sheets.find((s) => s.short === current.short) ?? next.sheets.at(next.id === 'kawasan' ? -1 : -3));
  });

  open(sheetById(params.lembar) ?? sheetById(START));

  return {
    update: (ctx) => open(sheetById(ctx.params.lembar) ?? current),
    onKey(e) {
      const run = {
        ArrowUp: () => step(-1), ArrowDown: () => step(1), ArrowLeft: () => step(1), ArrowRight: () => step(-1),
        '+': () => viewer.zoomBy(1.5), '=': () => viewer.zoomBy(1.5), '-': () => viewer.zoomBy(1 / 1.5), _: () => viewer.zoomBy(1 / 1.5), 0: () => viewer.reset(),
      }[e.key];
      if (!run) return;
      e.preventDefault();
      run();
    },
    unmount() {
      viewer.dispose();
      host.replaceChildren();
    },
  };
}
