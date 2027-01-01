/** The structure of the hospital and car park inside the see-through building, one layer for each plan of the set. */

import '../styles/xray.css';
import { M, boxes, createLayerPage, fill, prisms, rods, slopes, stroke } from '../components/xrayViewer.js';
import { STRUCTURE_LEVELS, STRUCTURE_NOTE, STRUCTURE_TONES as TONE, structureLayers } from '../data/structure.js';

const INK = 0x24414b;
const line = (strength) => stroke(INK, strength);
const box = ([x, z, w, d, top, bottom]) => ({ x: x * M, z: z * M, w: w * M, d: d * M, y0: bottom * M, y1: top * M });
/** Beams are listed by centre, length, width, top, depth and the angle on plan. */
const beam = ([x, z, length, width, top, depth, turn]) => ({ x: x * M, z: z * M, w: length * M, d: width * M, y0: (top - depth) * M, y1: top * M, turn });
const wall = ({ o, h, y: [y0, y1] }) => ({ o, h, y0: y0 * M, y1: y1 * M });

const BUILD = {
  fondasi({ cap, pile, tip, tie, wall: walls }) {
    const piles = [];
    for (let i = 0; i < pile.length; i += 3) piles.push([pile[i] * M, pile[i + 1] * M, tip * M, pile[i + 2] * M, 0.225]);
    return [
      ...boxes(cap.map(box), fill(TONE.cap), line(0.55)),
      ...rods(piles, fill(TONE.pile), { least: 0.9 }),
      ...boxes(tie.map(beam), fill(TONE.tie)),
      ...prisms(walls.filter((w) => w.k === 'tanah').map(wall), fill(TONE.earth, { opacity: 0.55 }), line(0.4)),
      ...prisms(walls.filter((w) => w.k !== 'tanah').map(wall), fill(TONE.tank, { opacity: 0.6 }), line(0.45)),
    ];
  },
  kolom({ c }) {
    return [TONE.column, TONE.extra, TONE.liftRoom].flatMap((tone, type) =>
      boxes(c.filter((v) => v[5] === type).map(([x, z, size, y0, y1]) => box([x, z, size, size, y1, y0])), fill(tone), line(0.5)));
  },
  lantai({ slab, t, beam: beams, rampZ, rampX }) {
    const runs = [];
    rampZ.forEach(([x0, x1, , , ...way]) => {
      const sides = [];
      for (let i = 0; i < way.length; i += 2) sides.push([[x0 * M, way[i + 1] * M, way[i] * M], [x1 * M, way[i + 1] * M, way[i] * M]]);
      runs.push({ sides });
    });
    rampX.forEach(([, , z0, z1, ...way]) => {
      const sides = [];
      for (let i = 0; i < way.length; i += 2) sides.push([[way[i] * M, way[i + 1] * M, z0 * M], [way[i] * M, way[i + 1] * M, z1 * M]]);
      runs.push({ sides });
    });
    return [
      ...prisms(slab.map(({ o, h, y }) => ({ o, h, y0: (y - t) * M, y1: y * M })), fill(TONE.slab, { opacity: 0.5 }), line(0.5), { posts: false }),
      ...boxes(beams.map(beam), fill(TONE.beam)),
      ...slopes(runs, fill(TONE.ramp), line(0.5)),
    ];
  },
  dinding({ w }) {
    return [
      ...prisms(w.filter((v) => v.k === 'inti').map(wall), fill(TONE.core, { opacity: 0.82 }), line(0.6)),
      ...prisms(w.filter((v) => v.k === 'tanah').map(wall), fill(TONE.earth, { opacity: 0.55 }), line(0.4)),
    ];
  },
};

export const mount = (host, ctx) =>
  createLayerPage(host, ctx, {
    title: 'Struktural',
    label: 'Struktur rumah sakit dan gedung parkir di dalam bangunan yang tembus pandang.',
    levels: STRUCTURE_LEVELS,
    bottom: -26, // the tips of the piles
    note: STRUCTURE_NOTE,
    layers: structureLayers,
    start: ['fondasi', 'kolom'],
    build: (layer, data) => ({ objects: BUILD[layer.id](data) }),
  });
