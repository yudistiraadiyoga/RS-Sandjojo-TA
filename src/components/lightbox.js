import { asset } from '../utils/assets.js';
import { prefersReducedMotion } from '../utils/dom.js';

let dialog = null;
let list = [];
let at = 0;

const icon = (name) => `<svg class="icon" aria-hidden="true"><use href="#i-${name}" /></svg>`;

function build() {
  dialog = document.createElement('dialog');
  dialog.className = 'vi-lightbox';
  dialog.setAttribute('aria-label', 'Gambar ukuran besar');
  dialog.innerHTML = `
    <div class="vi-lb-bar">
      <p class="vi-lb-caption" aria-live="polite"></p>
      <div class="vi-lb-tools">
        <button type="button" class="vi-lb-btn" data-step="-1" aria-label="Gambar sebelumnya">${icon('left')}</button>
        <button type="button" class="vi-lb-btn" data-step="1" aria-label="Gambar berikutnya">${icon('right')}</button>
        <button type="button" class="vi-lb-btn" data-close aria-label="Tutup gambar">${icon('close')}</button>
      </div>
    </div>
    <div class="vi-lb-stage"><img class="vi-lb-img" alt="" /></div>`;
  document.body.append(dialog);

  dialog.addEventListener('click', (e) => {
    const step = e.target.closest('[data-step]');
    if (step) show(at + Number(step.dataset.step));
    else if (e.target.closest('[data-close]') || !e.target.closest('.vi-lb-img, .vi-lb-bar')) dialog.close();
  });
  // Keys belong to the picture on top, not to the view under it.
  dialog.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'ArrowLeft') show(at - 1);
    else if (e.key === 'ArrowRight') show(at + 1);
  });
  dialog.addEventListener('close', () => {
    document.documentElement.classList.remove('is-locked');
    dialog.querySelector('img').removeAttribute('src');
  });
}

function show(index) {
  if (list.length < 2 && index !== 0) return;
  at = (index + list.length) % list.length;
  const { src, alt = '', caption = '', width, height } = list[at];
  const img = dialog.querySelector('.vi-lb-img');
  img.src = asset(src);
  img.alt = alt;
  if (width && height) Object.assign(img, { width, height });
  else ['width', 'height'].forEach((name) => img.removeAttribute(name));
  dialog.querySelector('.vi-lb-caption').textContent = list.length > 1 ? `${caption || alt} (${at + 1} dari ${list.length})` : caption || alt;
  dialog.querySelectorAll('[data-step]').forEach((b) => { b.hidden = list.length < 2; });
  if (!prefersReducedMotion()) img.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'ease-out' });
}

/**
 * Shows a picture over the page. Escape, the cross and the space around the picture close it.
 * @param {{ src: string, alt?: string, caption?: string, width?: number, height?: number }} picture
 * @param {{ items?: object[] }} [options] other pictures of the same set, to step through with the arrows
 */
export function openLightbox(picture, { items } = {}) {
  if (!dialog) build();
  list = items?.includes(picture) ? items : [picture];
  document.documentElement.classList.add('is-locked');
  show(list.indexOf(picture));
  dialog.showModal();
  dialog.querySelector('[data-close]').focus();
}
