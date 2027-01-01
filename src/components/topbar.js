import { HOME } from '../routes.js';
import { byId } from '../utils/dom.js';

const LEAVE_MS = 180; // the pointer may cross the gap between the bar and the menu

/** The bar on every page: the name, the five menu entries, and the chapters of Konsep in a menu of their own. */
export function createTopbar() {
  const bar = byId('topbar');
  const nav = byId('topnav');
  const menuToggle = byId('menuToggle');
  const item = byId('konsepItem');
  const toggle = byId('konsepToggle');
  const skip = byId('skipLink');
  const chapters = [...byId('konsepMenu').querySelectorAll('a')];
  const links = [...nav.querySelectorAll('a')];
  const compact = window.matchMedia('(max-width: 899.98px)');
  const canHover = window.matchMedia('(hover: hover) and (pointer: fine)');
  let leaving = 0;

  // --- The chapters of Konsep. In the compact menu they are always in sight.
  const isOpen = () => item.classList.contains('is-open');
  function setOpen(open) {
    clearTimeout(leaving);
    item.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open || compact.matches));
  }
  const close = ({ focus = false } = {}) => {
    setOpen(false);
    if (focus) toggle.focus();
  };

  toggle.addEventListener('click', (e) => {
    if (compact.matches) return;
    // With a mouse the menu is open already, so a click must not close it again.
    setOpen(canHover.matches && e.detail ? true : !isOpen());
  });
  item.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && !compact.matches && setOpen(true));
  item.addEventListener('pointerleave', (e) => {
    if (e.pointerType !== 'mouse' || compact.matches) return;
    leaving = setTimeout(close, LEAVE_MS);
  });
  item.addEventListener('focusout', (e) => {
    if (!item.contains(e.relatedTarget) && !item.matches(':hover')) setOpen(false);
  });
  document.addEventListener('pointerdown', (e) => {
    if (isOpen() && !item.contains(e.target)) close();
  });
  item.addEventListener('keydown', (e) => {
    if (compact.matches) return;
    const at = chapters.indexOf(document.activeElement);
    const go = (i) => {
      e.preventDefault();
      e.stopPropagation();
      setOpen(true);
      chapters[(i + chapters.length) % chapters.length].focus();
    };
    if (e.key === 'ArrowDown') go(at + 1);
    else if (e.key === 'ArrowUp') go(at < 0 ? chapters.length - 1 : at - 1);
    else if (e.key === 'Home' && at >= 0) go(0);
    else if (e.key === 'End' && at >= 0) go(chapters.length - 1);
    else if (e.key === 'Escape' && isOpen()) {
      e.stopPropagation();
      close({ focus: true });
    }
  });

  // --- The compact menu
  const isMenuOpen = () => bar.classList.contains('is-menu-open');
  function setMenu(open) {
    bar.classList.toggle('is-menu-open', open);
    menuToggle.setAttribute('aria-expanded', String(open));
    document.documentElement.classList.toggle('is-locked', open);
  }
  menuToggle.addEventListener('click', () => setMenu(!isMenuOpen()));
  bar.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !isMenuOpen()) return;
    e.stopPropagation();
    setMenu(false);
    menuToggle.focus();
  });
  compact.addEventListener('change', () => {
    setMenu(false);
    close();
  });

  nav.addEventListener('click', (e) => {
    if (!e.target.closest('a')) return;
    setMenu(false);
    close();
  });

  // Over the 3D model the bar has no ground of its own until the page has moved under it.
  const settle = () => bar.classList.toggle('is-solid', window.scrollY > 4 || document.documentElement.dataset.page !== 'landing');
  window.addEventListener('scroll', settle, { passive: true });
  settle();
  close();

  return {
    /** A page was asked for. The line under the bar only shows when it takes a moment to come. */
    start(route) {
      bar.classList.add('is-loading');
      links.forEach((link) => {
        if (link.pathname === route.path) link.setAttribute('aria-current', 'page');
        else link.removeAttribute('aria-current');
      });
      toggle.classList.toggle('is-current', route.page === 'konsep');
    },
    show(route) {
      bar.classList.remove('is-loading');
      skip.hash = route.path === HOME ? '#latar-belakang' : '#page';
      skip.textContent = route.path === HOME ? 'Lewati model 3D' : 'Lewati ke isi halaman';
      settle();
    },
  };
}
