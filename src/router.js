/**
 * Moves between the pages without loading the site again. A page is a module in src/pages with
 * `mount(host, ctx)` that returns `{ unmount(), onKey?(event), update?(ctx) }`. The 3D landing is kept
 * alive instead of unmounted and has `pause()` and `resume(ctx)`.
 */

import { NOT_FOUND, canonical, findRoute } from './routes.js';
import { prefersReducedMotion } from './utils/dom.js';

const PAGES = {
  landing: () => import('./pages/landing.js'),
  konsep: () => import('./pages/konsep/index.js'),
  arsitektural: () => import('./pages/arsitektural.js'),
  struktural: () => import('./pages/struktural.js'),
  mep: () => import('./pages/mep.js'),
  tidakAda: () => import('./pages/tidakAda.js'),
};
const KEPT = 'landing';
const RELOADED = 'sandjojo-reloaded';

/** A page that fails to clean up must not keep the visitor from the next one. */
function leave(page) {
  try {
    page?.unmount();
  } catch (err) {
    console.error('Halaman tidak tertutup dengan bersih:', err);
  }
}

/**
 * @param {{ host: HTMLElement, keptHost: HTMLElement, onStart: () => void, onShow: (route: object) => void }} options
 *   `host` takes one page at a time, `keptHost` holds the landing; `onStart` runs when a page is asked
 *   for, and `onShow` once it is in place
 */
export function createRouter({ host, keptHost, onStart, onShow }) {
  let current = null; // { route, page }
  let shownAt = ''; // address of the page on show, without the part after #
  let kept = null; // the landing, once it has been opened
  let visit = 0; // tells the latest visit from those it replaced
  const scrolls = new Map(); // scroll position by history entry
  let entry = history.state?.key ?? `${Date.now()}`;

  const ctxOf = (route, url) => ({ navigate, params: { ...route.params, ...Object.fromEntries(url.searchParams) } });

  /** A page that fails to arrive is most often from a version of the site that has been replaced. */
  function failed(err, url) {
    console.error('Halaman gagal dimuat:', err);
    if (sessionStorage.getItem(RELOADED) !== url.pathname) {
      sessionStorage.setItem(RELOADED, url.pathname);
      location.assign(url.href);
      return;
    }
    host.hidden = false;
    keptHost.hidden = true;
    host.innerHTML = `
      <section class="ld-error">
        <h1>Halaman belum bisa ditampilkan</h1>
        <p>Periksa sambungan internet, lalu muat ulang halaman ini.</p>
        <p><a href="${url.pathname}" data-reload>Muat ulang</a></p>
      </section>`;
    host.querySelector('[data-reload]').addEventListener('click', () => sessionStorage.removeItem(RELOADED));
  }

  async function show(url, { restore = null } = {}) {
    const route = findRoute(url.pathname) ?? NOT_FOUND;
    const mine = (visit += 1);
    const first = !current;
    const again = current?.route.page === route.page;
    onStart(route);

    let module;
    try {
      module = await PAGES[route.page]();
    } catch (err) {
      if (mine === visit) failed(err, url);
      return;
    }
    if (mine !== visit) return;
    sessionStorage.removeItem(RELOADED);

    const ctx = ctxOf(route, url);
    const target = route.page === KEPT ? keptHost : host;
    document.title = route.title;
    try {
      if (again && current.page?.update) {
        current.route = route;
        await current.page.update(ctx);
      } else {
        if (current?.route.page === KEPT) current.page?.pause();
        else if (current) {
          leave(current.page);
          host.replaceChildren();
        }
        keptHost.hidden = target !== keptHost;
        host.hidden = target !== host;
        document.documentElement.dataset.page = route.page;
        current = { route, page: null };
        let page;
        if (route.page === KEPT && kept) {
          page = kept;
          page.resume(ctx);
        } else {
          page = await module.mount(target, ctx);
          if (route.page === KEPT) kept = page;
        }
        if (mine !== visit) {
          // Another page was asked for while this one was being built.
          if (route.page === KEPT) page.pause();
          else leave(page);
          return;
        }
        current.page = page;
      }
    } catch (err) {
      if (mine === visit) failed(err, url);
      return;
    }
    if (mine !== visit) return;
    shownAt = location.pathname + location.search;

    if (!url.hash || restore !== null) window.scrollTo({ top: restore ?? 0, behavior: 'instant' });
    else document.getElementById(url.hash.slice(1))?.scrollIntoView({ behavior: 'instant' });
    onShow(route);
    if (first) return;
    // A screen reader goes on at the top of the new page, which the title announces.
    target.focus({ preventScroll: true });
    if (!prefersReducedMotion() && target === host) host.animate([{ opacity: 0.2 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' });
  }

  /** @param {string} path such as '/mep' or '/?lantai=GF' */
  function navigate(path) {
    const url = new URL(path, location.href);
    url.pathname = canonical(url.pathname);
    if (url.pathname === location.pathname && url.search === location.search && !url.hash) {
      window.scrollTo({ top: 0 });
      if (!url.search) return undefined;
    } else {
      entry = `${Date.now()}`;
      history.pushState({ key: entry }, '', url);
    }
    return show(url);
  }

  history.scrollRestoration = 'manual';
  let saving = 0;
  window.addEventListener('scroll', () => {
    saving ||= requestAnimationFrame(() => {
      saving = 0;
      scrolls.set(entry, window.scrollY);
    });
  }, { passive: true });

  window.addEventListener('popstate', (e) => {
    const url = new URL(location.href);
    const key = e.state?.key;
    // A jump within the page also comes here; the browser scrolls by itself when it is a new one.
    if (current && url.pathname + url.search === shownAt) {
      if (key) window.scrollTo({ top: scrolls.get(key) ?? 0, behavior: 'instant' });
      entry = key ?? entry;
      return;
    }
    entry = key ?? entry;
    show(url, { restore: scrolls.get(entry) ?? 0 });
  });

  // Links to the site's own pages stay in the page; everything else is left to the browser.
  document.addEventListener('click', (e) => {
    const link = e.target.closest('a[href]');
    if (!link || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || link.target || link.hasAttribute('download') || 'reload' in link.dataset) return;
    const url = new URL(link.href, location.href);
    if (url.origin !== location.origin || !findRoute(url.pathname)) return;
    if (url.hash && canonical(url.pathname) === canonical(location.pathname)) return;
    e.preventDefault();
    navigate(url.href);
  });

  // The code of a page is fetched once its link is pointed at. Its models and pictures are not.
  const warm = (e) => {
    const link = e.target.closest?.('a[href]');
    const route = link && new URL(link.href, location.href).origin === location.origin && findRoute(new URL(link.href).pathname);
    if (route) PAGES[route.page]().catch(() => {});
  };
  document.addEventListener('pointerover', warm, { passive: true });
  document.addEventListener('focusin', warm);

  return {
    navigate,
    start() {
      const url = new URL(location.href);
      if (findRoute(url.pathname)) url.pathname = canonical(url.pathname);
      history.replaceState({ key: entry }, '', url);
      return show(url);
    },
    onKey: (e) => current?.page?.onKey?.(e),
  };
}
