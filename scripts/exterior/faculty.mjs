/**
 * Gedung FK. Plans and openings come from the architect's DWG (faculty.json), heights from section C-C of
 * the working drawings, and the facade from the architect's SketchUp model (skin.bin).
 */

import { readFileSync } from 'node:fs';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { block } from '../../src/three/shapes.js';
import { carParts } from '../../src/three/vehicles.js';
import { seeded } from '../../src/three/surfaceDrawing.js';
import { Kit, plate } from './kit.mjs';
import { skin } from './skin.mjs';

const PLAN = JSON.parse(readFileSync(new URL('./faculty.json', import.meta.url)));

/** Finished floor levels in metres. */
export const LEVELS = { SB: -3.2, GF: 0.8, L1: 7, L2: 11.2, L3: 15.4, L4: 19.6, L5: 23.8, L6: 28, RF: 34.36, TOP: 37.36 };
/**
 * 6F has two levels, section D-D: the stage of the auditoriums and the bridge at 28.00, and nine steps of 24 cm up to
 * the back row, the lift lobby and the rooms at both ends at 30.16. The floor ends inside the facade.
 */
const HALL = { x: [9.1, 40.25], z: [54.1, 59.65, 60.86, 62.07, 63.28, 64.45, 65.67, 66.88, 68.09, 69.3], rise: 0.24, back: 30.16 };
const WALL = 0.15;
const SILL = 0.9;
const HEAD = 2.75;
const X = [0.9, 8.8, 16.7, 24.6, 32.5, 40.4, 49, 56.9];
const Z = [47.92, 57.17, 63.05, 72.55];

const FOOTPRINT = {
  SB: [[0.6, 43.6], [57.2, 43.6], [57.2, 75], [0.6, 75]],
  wings: [[0.5, 47.25], [16.95, 47.25], [16.95, 56.75], [39.85, 56.75], [39.85, 47.25], [57.15, 47.25], [57.15, 72.95], [0.5, 72.95]],
  west: [[0.5, 47.25], [16.95, 47.25], [16.95, 56.75], [39.85, 56.75], [39.85, 51.75], [57.15, 51.75], [57.15, 72.95], [0.5, 72.95]],
  slab: [[0.5, 55.55], [4.5, 55.55], [4.5, 56.75], [27.9, 56.75], [27.9, 55.55], [32.2, 55.55], [32.2, 56.75], [45.3, 56.75], [45.3, 55.55], [49.3, 55.55], [49.3, 56.75], [57.15, 56.75], [57.15, 72.95], [0.5, 72.95]],
};
const LEDGES = {
  L1: [[-1.26, 45.67], [18.8, 45.67], [18.8, 55.5], [38.2, 55.5], [38.2, 45.67], [59.05, 45.67], [59.05, 74.78], [-1.26, 74.78]],
  L2: [[-0.7, 46.2], [18.2, 46.2], [18.2, 55.5], [39.9, 55.5], [39.9, 53.7], [58.45, 53.7], [58.45, 74.1], [-0.7, 74.1]],
  L3: [[-1.26, 54.95], [59.05, 54.95], [59.05, 74.78], [-1.26, 74.78]],
  L4: [[-0.7, 55.45], [58.45, 55.45], [58.45, 74.5], [-0.7, 74.5]],
  L5: [[-0.7, 55.45], [58.45, 55.45], [58.45, 74.5], [-0.7, 74.5]],
  L6: [[-1.36, 54.9], [59.05, 54.9], [59.05, 74.78], [49.1, 74.78], [49.1, 76.2], [5.6, 76.2], [5.6, 74.78], [-1.36, 74.78]],
};
const STAIRS = [[0.5, 4.5, 55.5, 63], [27.9, 32.2, 55.5, 63], [45.3, 49.3, 55.5, 63]];

function walls(kit, runs, y0, y1, { glassFrom = SILL, head = HEAD } = {}) {
  runs.forEach(([axis, at, list]) => {
    const put = (finish, a, b, c0, c1, lo, hi) =>
      axis === 'x' ? kit.box(finish, a, b, lo, hi, at + c0, at + c1) : kit.box(finish, at + c0, at + c1, lo, hi, a, b);
    list.forEach(([kind, a, b]) => {
      if (kind === 'o') {
        // An opening with doors: the wall goes on above it.
        put('fkWall', a, b, -WALL / 2, WALL / 2, y0 + head, y1);
        return;
      }
      if (kind === 'c') return put('fkFrame', a, b, -WALL / 2 - 0.04, WALL / 2 + 0.04, y0, y1);
      if (kind === 'b') return put('fkWall', a, b, -WALL / 2, WALL / 2, y0, y1);
      const sill = kind === 's' ? y0 + glassFrom : y0 + 0.05;
      const top = y0 + head;
      put('fkWall', a, b, -WALL / 2, WALL / 2, y0, sill);
      put('fkWall', a, b, -WALL / 2, WALL / 2, top, y1);
      put('glass', a, b, -0.02, 0.02, sill, top);
      const panes = Math.max(1, Math.round((b - a) / 0.8));
      for (let i = 0; i <= panes; i += 1) {
        const u = a + ((b - a) * i) / panes;
        put('metal', u - 0.016, u + 0.016, -0.05, 0.05, sill, top);
      }
      put('metal', a, b, -0.05, 0.05, top - 0.03, top);
      put('white', a - 0.04, b + 0.04, -WALL / 2 - 0.05, WALL / 2 + 0.05, sill - 0.05, sill);
    });
  });
}

/**
 * Bridges to the hospital, from the site plans of 1F, 2F and 4F, and from the hospital plan of 6F: [x0, x1] and the z where they
 * start. The one on 4F is the open garden walk, the others are glazed.
 */
const BRIDGES = {
  L1: { x: [16.95, 27.4], z: [31.5, 55.4] },
  L2: { x: [24.4, 27.6], z: [31.5, 55.4] },
  L4: { x: [27.7, 32.1], z: [39, 55.5], open: true },
  L6: { x: [32.14, 35.05], z: [38, 54.45] },
};

function bridge(kit, id) {
  const { x: [x0, x1], z: [z0, z1], open } = BRIDGES[id];
  const y = LEVELS[id];
  const sides = [[x0, x0 + 0.12], [x1 - 0.12, x1]];
  kit.box('white', x0 - 0.1, x1 + 0.1, y - 0.55, y, z0, z1);
  const bays = Math.round((z1 - z0) / 2);
  if (open) {
    // Widens before the stair of the faculty, so the walk goes around it.
    kit.box('white', 23.7, x0, y - 0.55, y, 51.5, z1);
    sides.forEach(([a, b], i) => {
      const end = i ? z1 : 51.5;
      const inner = i ? [a - 0.75, a] : [b, b + 0.75];
      kit.box('railGlass', a + 0.05, b - 0.05, y, y + 1.1, z0, end);
      kit.box('metal', a + 0.04, b - 0.04, y + 1.1, y + 1.13, z0, end);
      kit.box('white', ...inner, y, y + 0.45, z0 + 0.3, end - 0.4);
      for (let z = z0 + 0.8; z < end - 0.6; z += 0.95) kit.shrubs.push([(inner[0] + inner[1]) / 2, z, y + 0.4]);
    });
    kit.box('railGlass', 23.7, 23.75, y, y + 1.1, 51.5, z1);
    kit.box('railGlass', 23.7, x0, y, y + 1.1, 51.5, 51.55);
    return;
  }
  const head = y + 3.1;
  kit.box('white', x0 - 0.1, x1 + 0.1, head, head + 0.4, z0, z1);
  sides.forEach(([a, b]) => {
    kit.box('glass', (a + b) / 2 - 0.02, (a + b) / 2 + 0.02, y, head, z0, z1);
    kit.box('metal', a + 0.03, b - 0.03, y + 1.05, y + 1.08, z0, z1);
    for (let i = 0; i <= bays; i += 1) {
      const z = z0 + ((z1 - z0 - 0.1) * i) / bays;
      kit.box('metal', a + 0.02, b - 0.02, y, head, z, z + 0.04);
    }
  });
  // Lights along the ceiling.
  for (let z = z0 + 1.5; z < z1 - 1; z += 3) kit.box('led', (x0 + x1) / 2 - 0.06, (x0 + x1) / 2 + 0.06, head - 0.04, head, z, z + 1.4);
  // Columns under the wide lobby bridge, on the grid of the faculty.
  if (id === 'L1') [35.6, 41.8, 47.9].forEach((z) => [17.4, 26.9].forEach((x) => kit.box('fkFrame', x - 0.3, x + 0.3, 0, y - 0.55, z - 0.3, z + 0.3)));
}

function floorOf(id) {
  const kit = new Kit();
  const rand = seeded(700 + id.charCodeAt(1));
  const y0 = LEVELS[id];
  const { walls: runs = [] } = PLAN[id] ?? {};

  if (id === 'SB') {
    kit.add('mat_semibasement', plate(FOOTPRINT.SB, y0 - 0.25, y0));
    const wall = (x0, x1, z0, z1) => kit.box('mat_semibasement', x0, x1, y0, 0.45, z0, z1);
    wall(0.6, 24.6, 43.5, 43.75);
    wall(32.7, 57.2, 43.5, 43.75);
    wall(0.5, 0.75, 43.5, 75.1);
    wall(57.05, 57.3, 43.5, 75.1);
    wall(0.5, 57.3, 74.85, 75.1);
    X.forEach((x) => Z.forEach((z) => kit.box('fkFrame', x - 0.35, x + 0.35, y0, 0.4, z - 0.5, z + 0.5)));
    STAIRS.forEach(([a, b, c, d]) => {
      kit.box('fkWall', a, b, y0, 0.4, c, c + 0.15);
      kit.box('fkWall', a, a + 0.15, y0, 0.4, c, d);
      kit.box('fkWall', b - 0.15, b, y0, 0.4, c, d);
    });
    // Bays of the drawing: 2.5 m wide along both long walls and back to back in the middle.
    const cars = [];
    for (let x = 13.4; x < 55; x += 2.42) [46, 58.1, 62.3, 71.9].forEach((z) => {
      const free = STAIRS.some(([a, b]) => z > 55 && z < 64 && x > a - 1.4 && x < b + 1.4) || (z > 55 && z < 64 && x > 38) || (z === 46 && x > 22.5 && x < 37);
      if (!free && rand() > 0.3) cars.push({ x, y: y0 + 0.02, z, turn: z < 60 ? -Math.PI / 2 : Math.PI / 2 });
    });
    const { body, dark } = carParts(cars, rand);
    kit.add('paint', body);
    kit.add('carGlass', dark);
    return kit;
  }

  if (id === 'GF') {
    kit.add('fkFloor', plate(FOOTPRINT.SB, 0.45, 0.8));
    walls(kit, runs, y0, LEVELS.L1 - 0.8, { head: 2.6 });
    // Slanted walls on both sides of the drop-off.
    [[[13.5, 72.9], [18.4, 67.5]], [[44.3, 72.9], [38.3, 67.2]]].forEach(([[xa, za], [xb, zb]]) => {
      const nx = (zb - za) * 0.02;
      const nz = (xa - xb) * 0.02;
      kit.add('fkLouvre', plate([[xa - nx, za - nz], [xb - nx, zb - nz], [xb + nx, zb + nz], [xa + nx, za + nz]], y0, LEVELS.L1 - 0.8));
    });
    X.forEach((x) => Z.slice(1).forEach((z) => kit.box('fkFrame', x - 0.35, x + 0.35, y0, LEVELS.L1 - 0.6, z - 0.5, z + 0.5)));
    kit.box('fkWall', 27.9, 32.2, y0, LEVELS.L1 - 0.6, 55.5, 55.65);
    kit.box('fkWall', 27.9, 28.05, y0, LEVELS.L1 - 0.6, 55.5, 61.3);
    kit.box('fkWall', 32.05, 32.2, y0, LEVELS.L1 - 0.6, 55.5, 61.3);
    // The ceiling of the open ground floor, with lights over the drop-off.
    kit.box('fkSoffit', 16.95, 39.9, LEVELS.L1 - 1.45, LEVELS.L1 - 1.4, 56.9, 72.8);
    for (let x = 19; x < 39; x += 3) for (let z = 58.5; z < 72; z += 3.2) kit.box('led', x - 0.45, x + 0.45, LEVELS.L1 - 1.47, LEVELS.L1 - 1.44, z - 0.05, z + 0.05);
    skin(kit, 'FK_GF');
    return kit;
  }

  const next = { L1: 'L2', L2: 'L3', L3: 'L4', L4: 'L5', L5: 'L6' }[id];
  if (next) {
    const y1 = LEVELS[next];
    const outline = id === 'L1' ? FOOTPRINT.wings : id === 'L2' ? FOOTPRINT.west : FOOTPRINT.slab;
    kit.add('white', plate(outline, y0 - 0.55, y0));
    if (BRIDGES[id]) bridge(kit, id);
    skin(kit, `FK_${id}`);
    return kit;
  }

  if (id === 'L6') {
    const { x: [x0, x1], z, rise, back } = HALL;
    const last = z.at(-1);
    kit.box('white', x0, x1, y0 - 0.55, y0, z[0], z[1]);
    // Every step reaches below the one in front of it.
    z.slice(1, -1).forEach((za, i) => kit.box('white', x0, x1, y0 + rise * i - 0.15, y0 + rise * (i + 1), za, z[i + 2]));
    kit.add('white', plate([[0.5, 55.55], [4.5, 55.55], [4.5, 56.75], [x0, 56.75], [x0, last], [x1, last], [x1, 56.75], [45.3, 56.75], [45.3, 55.55], [49.3, 55.55], [49.3, 56.75], [57.15, 56.75], [57.15, 72.95], [0.5, 72.95]], back - 0.45, back));
    bridge(kit, id);
    skin(kit, 'FK_L6');
    return kit;
  }

  // RF: tanks and pumps on the flat roof; the hall roof and the stair houses belong to the skin.
  [1.7, 3.5, 6, 7.6].forEach((x) => {
    kit.box('steel', x - 0.65, x + 0.65, y0 + 0.2, y0 + 1.9, 68, 71.3);
    kit.box('metal', x - 0.5, x + 0.5, y0, y0 + 0.8, 65, 66.9);
  });
  skin(kit, 'FK_RF');
  return kit;
}

export const FACULTY_FLOORS = ['SB', 'GF', 'L1', 'L2', 'L3', 'L4', 'L5', 'L6', 'RF'];

const TOP = { SB: 0.8, GF: 7, L1: 11.2, L2: 15.4, L3: 19.6, L4: 23.8, L5: 28, L6: 34.36, RF: 37.36 };

/** Plain body of a floor, which is all the pointer needs. */
function shapeOf(id) {
  const outline = id === 'SB' ? FOOTPRINT.SB : id === 'GF' ? FOOTPRINT.wings : id === 'RF' ? LEDGES.L6 : LEDGES[id];
  const g = plate(outline, LEVELS[id] - (id === 'SB' ? 0 : 0.4), TOP[id] - (id === 'RF' ? 0 : 0.4));
  const { x, z } = BRIDGES[id] ?? {};
  const shapes = [g, ...(x ? [block([x[0], z[0], x[1], z[1]], LEVELS[id] - 0.4, BRIDGES[id].open ? 1.5 : 3.8)] : [])];
  return mergeGeometries(shapes.map((s) => {
    const plain = s.index ? s.toNonIndexed() : s;
    ['normal', 'uv'].forEach((name) => plain.deleteAttribute(name));
    return plain;
  }));
}

/** @returns {{node: string, kit: Kit, shape: import('three').BufferGeometry}[]} */
export const faculty = () => FACULTY_FLOORS.map((id) => ({ node: `FK_${id}`, kit: floorOf(id), shape: shapeOf(id) }));
