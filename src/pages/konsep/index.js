/**
 * The frame of the Konsep pages: the five chapters on the left, the chapter itself, and the way to the
 * next one. A chapter is a module in this folder with `mount(host, ctx)`; `host` is the body of the article.
 */

import '../../styles/konsep.css';
import { createSiteFooter } from '../../components/siteFooter.js';
import { CHAPTERS } from '../../routes.js';
import { prefersReducedMotion } from '../../utils/dom.js';

const MODULES = {
  bentuk: () => import('./bentuk.js'),
  'orientasi-view': () => import('./orientasiView.js'),
  'tata-ruang': () => import('./tataRuang.js'),
  'rasio-tata-guna-lahan': () => import('./rasioLahan.js'),
  fasad: () => import('./fasad.js'),
};

export async function mount(host, ctx) {
  host.innerHTML = `
    <div class="kp-layout">
      <nav class="kp-nav" aria-label="Bab Konsep">
        <p class="kp-nav-title">Konsep</p>
        <ul class="kp-chapters">
          ${CHAPTERS.map((c) => `<li data-chapter="${c.slug}"><a href="${c.path}">${c.label.replace('&', '&amp;')}</a></li>`).join('')}
        </ul>
      </nav>
      <article class="kp-article">
        <h1 class="kp-title"></h1>
        <div class="kp-body"></div>
        <nav class="kp-steps" aria-label="Bab sebelum dan sesudahnya"></nav>
      </article>
    </div>`;
  host.append(createSiteFooter());

  const title = host.querySelector('.kp-title');
  const steps = host.querySelector('.kp-steps');
  const chapters = [...host.querySelectorAll('[data-chapter]')];
  let body = host.querySelector('.kp-body');
  let page = null;
  let visit = 0;
  let watch = null;

  /** The parts of the chapter on show, under its name in the list. They are read from its headings. */
  function listSections(item) {
    const sections = [...body.querySelectorAll('.kp-section[id]')].filter((s) => s.querySelector('.kp-h2'));
    if (sections.length < 2) return;
    const list = document.createElement('ul');
    list.className = 'kp-parts';
    const links = new Map();
    sections.forEach((section) => {
      const link = document.createElement('a');
      link.href = `#${section.id}`;
      link.textContent = section.querySelector('.kp-h2').textContent;
      links.set(section, link);
      const row = document.createElement('li');
      row.append(link);
      list.append(row);
    });
    item.append(list);
    // The part that crosses the upper third of the window is the one being read.
    watch = new IntersectionObserver(
      (entries) => entries.forEach((e) => links.get(e.target).classList.toggle('is-read', e.isIntersecting)),
      { rootMargin: '-30% 0px -69% 0px' }
    );
    sections.forEach((s) => watch.observe(s));
  }

  async function show(slug, next) {
    const mine = (visit += 1);
    const at = Math.max(0, CHAPTERS.findIndex((c) => c.slug === slug));
    const chapter = CHAPTERS[at];
    const module = await MODULES[chapter.slug]();
    if (mine !== visit) return;

    page?.unmount();
    page = null;
    watch?.disconnect();
    host.querySelectorAll('.kp-parts').forEach((el) => el.remove());
    // A fresh element, so nothing that still runs for the last chapter can write into this one.
    const fresh = document.createElement('div');
    fresh.className = 'kp-body';
    body.replaceWith(fresh);
    body = fresh;
    title.textContent = chapter.label;
    chapters.forEach((item) => {
      const on = item.dataset.chapter === chapter.slug;
      const link = item.firstElementChild;
      item.classList.toggle('is-current', on);
      if (on) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
      // On a narrow screen the chapters are a row that scrolls.
      if (on) item.parentElement.scrollTo({ left: item.offsetLeft - 20, behavior: 'instant' });
    });
    steps.innerHTML = [[CHAPTERS[at - 1], 'Bab sebelumnya', 'left'], [CHAPTERS[at + 1], 'Bab berikutnya', 'right']]
      .map(([c, text, icon]) => (c
        ? `<a class="kp-step is-${icon}" href="${c.path}"><span>${text}</span><b>${c.label.replace('&', '&amp;')}</b><svg class="icon" aria-hidden="true"><use href="#i-${icon}" /></svg></a>`
        : ''))
      .join('');

    const mounted = await module.mount(body, next);
    if (mine !== visit) {
      mounted?.unmount?.();
      return;
    }
    page = mounted;
    listSections(chapters[at]);
    if (!prefersReducedMotion() && visit > 1) {
      [title, body].forEach((el) => el.animate([{ opacity: 0.2 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' }));
    }
  }

  await show(ctx.params.chapter, ctx);

  return {
    unmount() {
      visit += 1;
      watch?.disconnect();
      page?.unmount();
    },
    update: (next) => show(next.params.chapter, next),
    onKey: (e) => page?.onKey?.(e),
  };
}
