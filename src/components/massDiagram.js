import { facultyParcel, parcels } from '../config/siteContext.js';
import { MASS } from '../data/conceptMass.js';
import { setPressed } from '../utils/dom.js';

// Seen from the corner of Jl. H. Subeno and Jl. Perkebunan, as the first view of the 3D model.
const FROM = [0.62, -0.785];
const ELEVATION = 0.62; // radians above the horizon
const [SIN, COS] = [Math.sin(ELEVATION), Math.cos(ELEVATION)];
const SCALE = 8; // drawing units per metre

const near = ([x, z]) => FROM[0] * x + FROM[1] * z;
/** A point of the site, in metres, on the drawing. */
const at = ([x, z], y = 0) => [(FROM[1] * x - FROM[0] * z) * SCALE, (near([x, z]) * SIN - y * COS) * SCALE];
const line = (points) => points.map((p, i) => `${i ? 'L' : 'M'}${p.map((v) => v.toFixed(1)).join(' ')}`).join('');
const corners = ([x0, z0, x1, z1]) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const middle = (points) => [0, 1].map((k) => points.reduce((sum, p) => sum + p[k], 0) / points.length);
const area = (ring) => ring.reduce((sum, [x, z], i) => sum + x * ring[(i + 1) % ring.length][1] - ring[(i + 1) % ring.length][0] * z, 0);

/** One storey: the walls that face the viewer, farthest first, then its top over them. */
function storeyMarkup({ id, base, top, rings }) {
  const low = Math.max(0, base);
  const walls = rings
    .flatMap((ring) => {
      const turn = Math.sign(area(ring));
      return ring.map((a, i) => {
        const b = ring[(i + 1) % ring.length];
        const faces = turn * (FROM[0] * (b[1] - a[1]) - FROM[1] * (b[0] - a[0]));
        const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        return { a, b, faces: faces / length, depth: near(middle([a, b])) };
      });
    })
    .filter((w) => w.faces > 0.02)
    .sort((m, n) => m.depth - n.depth)
    .map(({ a, b, faces }) => `<path class="ms-wall" style="--lit:${faces.toFixed(2)}" d="${line([at(a, low), at(b, low), at(b, top), at(a, top)])}Z" />`);
  const roof = rings.map((ring) => `${line(ring.map((p) => at(p, top)))}Z`).join('');
  return `<g class="ms-storey" data-storey="${id}">${walls.join('')}<path class="ms-top" fill-rule="evenodd" d="${roof}" /></g>`;
}

/**
 * Massing of the three buildings, drawn from the outline of every storey.
 * @param {HTMLElement} host
 * @param {{ id: string, label: string, text: string, storeys: string[] }[]} views the first one is on show at the start
 */
export function createMassDiagram(host, views) {
  const storeys = MASS.filter((s) => s.top > 1 && s.rings.length)
    .map((s) => ({ ...s, level: Math.round(s.base / 2), depth: near(middle(s.rings[0])) }))
    .sort((a, b) => a.level - b.level || a.depth - b.depth);
  const lots = [parcels.parking, parcels.hospital, facultyParcel].map(corners);
  const drawn = [...lots.flat().map((p) => at(p)), ...storeys.flatMap((s) => s.rings.flat().map((p) => at(p, s.top)))];
  const [x0, x1] = [Math.min, Math.max].map((f) => f(...drawn.map((p) => p[0])));
  const [y0, y1] = [Math.min, Math.max].map((f) => f(...drawn.map((p) => p[1])));
  // Street names run along their street, on the ground.
  const street = (text, from, to) => {
    const [a, b] = [at(from), at(to)];
    return `<text class="ms-street" transform="translate(${((a[0] + b[0]) / 2).toFixed(1)} ${((a[1] + b[1]) / 2).toFixed(1)}) rotate(${((Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI).toFixed(1)})" text-anchor="middle">${text}</text>`;
  };
  const view = [x0 - 40, y0 - 40, x1 - x0 + 80, y1 - y0 + 150].map(Math.round);

  host.innerHTML = `
    <div class="kp-switch" role="group" aria-label="Bagian massa">
      ${views.map((v) => `<button type="button" data-mass="${v.id}">${v.label}</button>`).join('')}
    </div>
    <svg class="ms-drawing" viewBox="${view.join(' ')}" role="img" aria-label="Diagram massa rumah sakit, gedung parkir, dan Gedung FK">
      ${lots.map((lot) => `<path class="ms-lot" d="${line(lot.map((p) => at(p)))}Z" />`).join('')}
      ${street('Jl. H. Subeno', [60, -52.5], [-40, -52.5])}
      ${street('Jl. Perkebunan', [77, 76], [77, -30])}
      ${storeys.map(storeyMarkup).join('')}
    </svg>
    <p class="ms-text" aria-live="polite"></p>`;

  const buttons = [...host.querySelectorAll('[data-mass]')];
  const text = host.querySelector('.ms-text');
  const drawing = host.querySelector('.ms-drawing');
  function show(id) {
    const chosen = views.find((v) => v.id === id);
    buttons.forEach((b) => setPressed(b, b.dataset.mass === id));
    drawing.classList.toggle('has-chosen', chosen.storeys.length > 0);
    host.querySelectorAll('.ms-storey').forEach((g) => g.classList.toggle('is-chosen', chosen.storeys.includes(g.dataset.storey)));
    text.textContent = chosen.text;
  }
  buttons.forEach((b) => b.addEventListener('click', () => show(b.dataset.mass)));
  show(views[0].id);
}
