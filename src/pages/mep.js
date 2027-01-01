/** The installations of the hospital inside the see-through building, one layer for each of the six systems. */

import '../styles/xray.css';
import { M, boxes, createLayerPage, fill, pipes, rods, stroke } from '../components/xrayViewer.js';
import { MEP_NOTE, mepLayers } from '../data/mep.js';
import { mepEquipment } from '../data/mepEquipment.js';
import { STRUCTURE_LEVELS } from '../data/structure.js';

// How clearly each kind of thing is filled: rooms and shafts only show where they are, machines are solid.
const SHAPES = { ruang: 0.3, shaft: 0.16, tangki: 0.5, box: 1, panel: 1, tiang: 1, hidran: 1, drain: 1, outlet: 1 };
const SHAFT = 0x7d929c;
const NAMELESS = {
  IHB: 'Hydrant dalam gedung',
  RD: 'Roof drain Ø4", letak skematik',
  ZV: 'Ruang dengan outlet gas medis',
};

const words = ([code, , , , , , , , floor, room]) => {
  const [name, capacity, axes] = mepEquipment[code] ?? [NAMELESS[code]];
  return `
    <p class="xr-tip-name">${mepEquipment[code] ? `<b>${code}</b> ` : ''}${name}</p>
    ${room ? `<p>${room}</p>` : ''}
    <p>${floor}${axes ? `, as ${axes}` : ''}</p>
    ${capacity ? `<p class="xr-tip-size">${capacity}</p>` : ''}`;
};

function build(layer, { kind, pipe, eq }) {
  const objects = [];
  // What the drawing shows is a full pipe; a route that is only a scheme is drawn finer.
  kind.forEach((name, k) => {
    const { color, r } = layer.pipes[name];
    [0, 1].forEach((scheme) => {
      const list = pipe.filter((p) => p[6] === k && p[7] === scheme);
      if (!list.length) return;
      const ends = list.map((p) => ({ a: p.slice(0, 3).map((v) => v * M), b: p.slice(3, 6).map((v) => v * M), r: scheme ? r * 0.75 : r * 1.25 }));
      objects.push(...pipes(ends, fill(color), { least: name === 'Sprinkler' ? 1.1 : scheme ? 1.5 : 2.6 }));
    });
  });

  const spots = eq.map(([, shape, x0, z0, x1, z1, y0, y1]) => ({
    shape, x: ((x0 + x1) / 2) * M, z: ((z0 + z1) / 2) * M, w: (x1 - x0) * M, d: (z1 - z0) * M, y0: y0 * M, y1: y1 * M,
  }));
  Object.entries(SHAPES).forEach(([shape, opacity]) => {
    const list = spots.filter((s) => s.shape === shape);
    if (!list.length) return;
    const color = shape === 'shaft' ? SHAFT : layer.color;
    const line = stroke(0x24414b, shape === 'shaft' ? 0.35 : 0.6);
    if (shape === 'tiang') objects.push(...rods(list.map((s) => [s.x, s.z, s.y0, s.y1, 0.12]), fill(color), { least: 2 }));
    else objects.push(...boxes(list, fill(color, { opacity }), line));
  });
  const round = spots.filter((s) => s.shape === 'silinder');
  if (round.length) objects.push(...pipes(round.map((s) => ({ a: [s.x, s.y0, s.z], b: [s.x, s.y1, s.z], r: s.w / 2 })), fill(layer.color), { sides: 24, least: 0 }));

  const items = eq.map((e, i) => {
    const s = spots[i];
    return { box: [s.x - s.w / 2, s.y0, s.z - s.d / 2, s.x + s.w / 2, s.y1, s.z + s.d / 2], html: words(e) };
  });
  return { objects, items };
}

export const mount = (host, ctx) =>
  createLayerPage(host, ctx, {
    title: 'MEP',
    label: 'Instalasi mekanikal, elektrikal, dan plambing di dalam bangunan yang tembus pandang.',
    levels: STRUCTURE_LEVELS,
    note: MEP_NOTE,
    layers: mepLayers,
    start: ['air-bersih', 'proteksi-kebakaran'],
    build,
  });
