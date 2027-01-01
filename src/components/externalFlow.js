import { EXTERNAL_FLOW } from '../data/conceptExternalFlow.js';
import { asset } from '../utils/assets.js';
import { prefersReducedMotion } from '../utils/dom.js';

const SPACING = 150; // drawing units between two arrows on a route
const SPEED = 92; // drawing units per second
const WALKING = 0.5; // share of that speed for people on foot
const SHOWN_FIRST = ['ambulans', 'lobi', 'parkir'];

/**
 * External circulation: a picture of the 3D model with every route drawn over it, and a check box per kind.
 * Arrows run along the routes, and stand still for visitors who asked for less motion.
 * @param {HTMLElement} host
 */
export function createExternalFlow(host) {
  const { image, width, height, kinds, tags } = EXTERNAL_FLOW;
  host.innerHTML = `
    <div class="xf-kinds" role="group" aria-label="Jalur yang ditampilkan">
      ${kinds.map((k) => `
        <label class="xf-kind" style="--kind:${k.color}">
          <input type="checkbox" value="${k.id}"${SHOWN_FIRST.includes(k.id) ? ' checked' : ''} />
          <svg class="xf-sample" viewBox="0 0 30 12" aria-hidden="true"><path d="M1 6h20"${k.walk ? ' stroke-dasharray="1 5"' : ''} /><path class="xf-head" d="m19 1 9 5-9 5z" /></svg>
          ${k.label}
        </label>`).join('')}
    </div>
    <div class="xf-frame" tabindex="0" role="group" aria-label="Peta jalur, dapat digulir ke samping">
      <div class="xf-stage" style="aspect-ratio:${width} / ${height}">
        <img src="${asset(image)}" width="${width}" height="${height}" alt="Rumah sakit, gedung parkir, dan Gedung FK dari sudut Jl. H. Subeno dan Jl. Perkebunan" />
        <svg viewBox="0 0 ${width} ${height}" aria-hidden="true">
          ${kinds.map((k) => `
            <g class="xf-route${k.walk ? ' is-walk' : ''}" data-kind="${k.id}" style="--kind:${k.color}">
              ${k.paths.map((p) => `<path class="xf-casing" d="${p.seen}" /><path class="xf-hidden" d="${p.hidden}" /><path class="xf-line" d="${p.seen}" />`).join('')}
            </g>`).join('')}
        </svg>
        ${tags.map((t) => `<span class="xf-tag${t.street ? ' is-street' : ''}" style="left:${t.x}%;top:${t.y}%">${t.text}</span>`).join('')}
      </div>
    </div>`;

  const svg = host.querySelector('.xf-stage svg');
  const still = prefersReducedMotion();
  const SVG = 'http://www.w3.org/2000/svg';
  const make = (name, attributes) => {
    const el = document.createElementNS(SVG, name);
    Object.entries(attributes).forEach(([key, value]) => el.setAttribute(key, value));
    return el;
  };

  kinds.forEach((kind) => {
    const group = svg.querySelector(`[data-kind="${kind.id}"]`);
    kind.paths.forEach(({ line }) => {
      const track = make('path', { d: line });
      const length = track.getTotalLength();
      const count = Math.max(1, Math.round(length / SPACING));
      for (let i = 0; i < count; i += 1) {
        const arrow = make('path', { class: 'xf-arrow', d: kind.walk ? 'M-6-6 7 0-6 6z' : 'M-9-9 11 0-9 9-4 0z' });
        if (still) {
          const at = ((i + 0.5) / count) * length;
          const [a, b] = [track.getPointAtLength(at - 1), track.getPointAtLength(at + 1)];
          arrow.setAttribute('transform', `translate(${a.x} ${a.y}) rotate(${(Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI})`);
        } else {
          const seconds = length / (SPEED * (kind.walk ? WALKING : 1));
          const timing = { dur: `${seconds.toFixed(2)}s`, begin: `${((-i / count) * seconds).toFixed(2)}s`, repeatCount: 'indefinite' };
          arrow.append(
            make('animateMotion', { ...timing, path: line, rotate: 'auto' }),
            make('animate', { ...timing, attributeName: 'opacity', values: '0;1;1;0', keyTimes: '0;0.06;0.94;1' })
          );
        }
        group.append(arrow);
      }
    });
  });

  const boxes = [...host.querySelectorAll('input')];
  const sync = () => boxes.forEach((box) => svg.querySelector(`[data-kind="${box.value}"]`).classList.toggle('is-off', !box.checked));
  boxes.forEach((box) => box.addEventListener('change', sync));
  sync();

  // On a narrow screen the map is wider than its frame; it opens on the hospital.
  const frame = host.querySelector('.xf-frame');
  requestAnimationFrame(() => { frame.scrollLeft = (frame.scrollWidth - frame.clientWidth) * 0.42; });

  const watch = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) svg.unpauseAnimations();
    else svg.pauseAnimations();
  });
  watch.observe(svg);
  return { dispose: () => watch.disconnect() };
}
