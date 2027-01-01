/** Starts the site: the bar at the top and the router. Everything else belongs to a page in src/pages. */

import { createTopbar } from './components/topbar.js';
import { createRouter } from './router.js';
import { byId } from './utils/dom.js';

const topbar = createTopbar();
const router = createRouter({
  host: byId('page'),
  keptHost: byId('landing'),
  onStart: topbar.start,
  onShow: topbar.show,
});

window.addEventListener('keydown', (e) => {
  // A dialog on top closes by itself and keeps its keys.
  if (document.querySelector('dialog[open]')) return;
  if (!e.defaultPrevented && !e.ctrlKey && !e.metaKey && !e.altKey) router.onKey(e);
});

router.start();
