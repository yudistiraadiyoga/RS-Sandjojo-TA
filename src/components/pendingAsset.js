import { asset } from '../utils/assets.js';
import { openLightbox } from './lightbox.js';

const WIDTH = 1600;
const el = (tag, className, text) => {
  const node = document.createElement(tag);
  node.className = className;
  if (text) node.textContent = text;
  return node;
};

/** What the lightbox needs to show this entry. */
export const pictureOf = (entry) => ({ src: entry.src, alt: entry.alt ?? entry.title, caption: entry.caption || entry.title });

/**
 * Figure for material that may still be on its way, see src/data/pendingAssetsConfig.js. With a picture it
 * opens larger on a click; without one the frame keeps its place and names the file that is waited for.
 * @param {{ title: string, src: string|null, expected: string, caption?: string, ratio?: number, alt?: string }} entry
 * @param {{ ratio?: number, items?: object[], lazy?: boolean, note?: string }} [options] `items` are the
 *   pictures to step through in the lightbox, `note` replaces the line that says what is missing
 */
export function pendingFigure(entry, { ratio = entry.ratio ?? 16 / 9, items, lazy = true, note = 'Gambar menyusul' } = {}) {
  const figure = el('figure', `pa-figure ${entry.src ? '' : 'is-empty'}`.trim());
  figure.style.setProperty('--pa-ratio', ratio);
  if (entry.src) {
    const button = el('button', 'pa-frame pa-open');
    button.type = 'button';
    button.setAttribute('aria-label', `Perbesar gambar ${entry.title}`);
    const img = el('img', 'pa-img');
    Object.assign(img, { alt: entry.alt ?? entry.title, width: WIDTH, height: Math.round(WIDTH / ratio), decoding: 'async' });
    if (lazy) img.loading = 'lazy';
    img.src = asset(entry.src);
    button.append(img);
    const picture = items?.find((p) => p.src === entry.src) ?? pictureOf(entry);
    button.addEventListener('click', () => openLightbox(picture, { items }));
    figure.append(button);
  } else {
    const frame = el('div', 'pa-frame pa-empty');
    const text = el('div', 'pa-text');
    text.append(el('p', 'pa-title', entry.title), el('p', 'pa-note', note), el('code', 'pa-file', entry.expected));
    frame.append(el('span', 'pa-marks'), text);
    figure.append(frame);
  }
  if (entry.caption) figure.append(el('figcaption', 'kp-caption', entry.caption));
  return figure;
}
