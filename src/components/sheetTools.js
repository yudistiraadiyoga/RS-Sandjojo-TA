/** What stands around a sheet: its name with level and scale, the north arrow, a scale bar, and the zoom buttons. */

const LENGTHS = [0.5, 1, 2, 5, 10, 20, 50, 100, 200];
const BAR = 130; // longest scale bar, in CSS pixels
const button = (act, label, path) => `
  <button type="button" class="sh-tool" data-act="${act}" aria-label="${label}" title="${label}">
    <svg class="icon" viewBox="0 0 16 16" aria-hidden="true"><path d="${path}" /></svg>
  </button>`;

/**
 * @param {HTMLElement} host
 * @param {{ zoom: (factor: number) => void, reset: () => void }} actions
 */
export function createSheetTools(host, { zoom, reset }) {
  const label = document.createElement('div');
  label.className = 'sh-label';
  label.innerHTML = `
    <svg class="sh-north" viewBox="0 0 40 40" role="img" aria-label="Arah utara">
      <g><circle cx="20" cy="20" r="12.5" /><path class="sh-needle" d="M20 7.5 L24 20 L20 17.6 L16 20 Z" /><path d="M20 17.6 V32.5" /><text x="20" y="5.6">U</text></g>
    </svg>
    <div class="sh-words" aria-live="polite"><p class="sh-name"></p><p class="sh-facts"></p></div>
    <div class="sh-bar" aria-hidden="true"><span></span><i></i></div>`;
  const tools = document.createElement('div');
  tools.className = 'sh-tools';
  tools.innerHTML = `
    ${button('in', 'Perbesar', 'M8 3v10M3 8h10')}
    ${button('out', 'Perkecil', 'M3 8h10')}
    ${button('fit', 'Lihat seluruh lembar', 'M2.5 6V2.5H6M10 2.5h3.5V6M13.5 10v3.5H10M6 13.5H2.5V10')}`;
  host.append(label, tools);
  tools.addEventListener('click', (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'in') zoom(1.6);
    else if (act === 'out') zoom(1 / 1.6);
    else if (act === 'fit') reset();
  });

  const [name, facts] = [label.querySelector('.sh-name'), label.querySelector('.sh-facts')];
  const [barText, barLine] = [label.querySelector('.sh-bar span'), label.querySelector('.sh-bar i')];
  return {
    label(sheet) {
      name.textContent = sheet.name;
      const levels = sheet.levels.map(([of, at]) => `${of ? `${of} ` : ''}${at} m`);
      facts.textContent = [sheet.code, ...levels, `1:${sheet.scale} pada A3`].join('  ·  ');
      label.querySelector('.sh-north g').style.transform = `rotate(${sheet.north}deg)`;
    },
    scaleBar({ metresPerPixel }) {
      const metres = LENGTHS.findLast((m) => m / metresPerPixel <= BAR) ?? LENGTHS[0];
      barText.textContent = `${String(metres).replace('.', ',')} m`;
      barLine.style.width = `${metres / metresPerPixel}px`;
    },
    failed(again) {
      name.textContent = 'Lembar belum bisa dimuat';
      facts.innerHTML = '<button type="button" class="sh-again">Coba lagi</button>';
      facts.firstElementChild.addEventListener('click', again);
    },
  };
}
