/**
 * Gedung FK. Plans, louvres and openings come from the architect's DWG (faculty.json), heights from
 * section C-C of the working drawings. The drawings hold no elevation of this building, so window
 * sills, frame sizes and colours are indicative.
 */

import { readFileSync } from 'node:fs';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { block } from '../../src/three/shapes.js';
import { carParts } from '../../src/three/vehicles.js';
import { seeded } from '../../src/three/surfaceDrawing.js';
import { Kit, louvre, plate, upright } from './kit.mjs';

const PLAN = JSON.parse(readFileSync(new URL('./faculty.json', import.meta.url)));

/** Finished floor levels in metres. */
export const LEVELS = { SB: -3.2, GF: 0.8, L1: 7, L2: 11.2, L3: 15.4, L4: 19.6, L5: 23.8, L6: 28, RF: 34.36, TOP: 37.36 };
const STAGE = 30.16;
const WALL = 0.15;
const SILL = 0.9;
const HEAD = 2.75;
// The ledges lie under the floor they belong to: [top, thickness] below its level, section C-C.
const LEDGE = { L1: [-0.6, 0.2], L2: [-0.55, 0.15], L3: [-0.35, 0.2], L4: [-0.5, 0.15], L5: [-0.5, 0.15], L6: [-0.55, 0.15] };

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

/** Underside and top of the pitched roof over the auditorium, from z 51.2 to 78.2. */
const roofUnder = (z) => 34.3 + ((z - 51.2) * 2.4) / 27;
const ROOF_THICK = 0.68;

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

/** Curved blades outside the walls that carry the roof: [z, y] of the two edges, section C-C. */
const BLADE = {
  south: [[75.05, 14.8], [75.4, 19.6], [75.85, 24.4], [76.45, 29.6], [77.05, 33.6], [77.6, 36.65], [76.2, 36.5], [75.75, 31.2], [75.1, 25.4], [74.75, 21.6], [74.5, 14.8]],
  north: [[55.55, 14.8], [55.3, 19.6], [54.95, 24], [54.35, 28], [53.4, 32], [52.6, 34.42], [51.8, 34.35], [53, 30.2], [54, 25.6], [54.5, 21.6], [54.8, 14.8]],
};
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
const cut = (points, y) => points.filter(([, h]) => h >= y);

function roof(kit) {
  const [x0, x1] = [4.35, 41.2];
  const [z0, z1] = [51.2, 78.2];
  const [low, high] = [roofUnder(z0), roofUnder(z1)];
  const sheet = (t0, t1) => [[z0, low + t0], [z1, high + t0], [z1, high + t1], [z0, low + t1]];
  kit.add('fkRoof', upright(sheet(ROOF_THICK - 0.12, ROOF_THICK), x0, x1));
  kit.add('fkSoffit', upright(sheet(0, 0.1), x0 + 0.25, x1 - 0.25));
  // The edge beam and the trusses that show between soffit and sheet.
  [[x0, x0 + 0.12], [x1 - 0.12, x1]].forEach(([a, b]) => kit.add('fkFrame', upright(sheet(-0.02, ROOF_THICK + 0.02), a, b)));
  [[z0 - 0.1, z0 + 0.12, low], [z1 - 0.12, z1 + 0.1, high]].forEach(([a, b, y]) => kit.box('fkFrame', x0, x1, y - 0.05, y + ROOF_THICK + 0.05, a, b));
  for (let x = x0 + 0.9; x < x1 - 0.3; x += 0.9) kit.add('fkRoof', upright(sheet(ROOF_THICK, ROOF_THICK + 0.05), x - 0.03, x + 0.03));
}

function floorOf(id) {
  const kit = new Kit();
  const rand = seeded(700 + id.charCodeAt(1));
  const y0 = LEVELS[id];
  const { walls: runs = [], fins = [], screens = [] } = PLAN[id] ?? {};

  const ledge = (outline, hole) => {
    const [top, thick] = LEDGE[id];
    kit.add('white', plate(outline, y0 + top - thick, y0 + top, hole ? [hole] : []));
  };
  const louvres = (to) => {
    const from = y0 + LEDGE[id][0];
    fins.forEach(([x, z, along]) => kit.add('fkLouvre', louvre(x, z, from, to, along)));
    screens.forEach(([x, z]) => {
      for (let i = 0; i < 6; i += 1) kit.box('fkLouvre', x - 0.53 + i * 0.2, x - 0.47 + i * 0.2, from, to, z - 0.05, z + 0.05);
      [0.3, 0.7].forEach((t) => kit.box('metal', x - 0.56, x + 0.56, from + (to - from) * t - 0.015, from + (to - from) * t + 0.015, z - 0.05, z + 0.05));
    });
    // Frames around the outdoor units at both ends of the corridor.
    const frames = id === 'L1' || id === 'L2' ? [53.8, 65.95, 69.3] : [65.95, 69.3];
    [[-1.55, 0.48, -0.7], [57.12, 59.15, 58.3]].forEach(([a, b, s]) => {
      frames.forEach((z) => kit.box('white', a, b, from, to, z - 0.2, z + 0.2));
      const k = frames.length;
      for (let y = from + 0.3; y < to - 0.2; y += 0.32) kit.box('fkFrame', s - 0.05, s + 0.05, y, y + 0.09, frames[k - 2] + 0.2, frames[k - 1] - 0.2);
      if (k === 3) for (let z = frames[0] + 0.7; z < frames[1] - 0.3; z += 0.72) kit.add('fkLouvre', louvre(s, z, from, to, 1));
    });
  };
  // Boxes with low planting along the south-east edge.
  const planter = (z, from = 0, to = 58) => {
    const y = y0 + LEDGE[id][0];
    kit.box('white', from, to, y, y + 0.36, z - 0.42, z);
    for (let x = from + 0.6; x < to - 0.3; x += 1.15) kit.shrubs.push([x + (rand() - 0.5) * 0.4, z - 0.2, y + 0.3]);
  };
  const blades = (from) => {
    [16.6, 40.3].forEach((x) => kit.add('white', upright(cut(BLADE.south, from), x - 0.3, x + 0.3)));
    kit.add('white', upright(cut(BLADE.north, from), 6.35, 7));
  };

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
    // Glass canopy over the drop-off, on beams from the wall.
    kit.box('fkFrame', 12.7, 43.8, 5.62, 5.75, 77, 77.12);
    kit.box('railGlass', 12.7, 43.8, 5.72, 5.75, 72.95, 77);
    for (let x = 13; x < 44; x += 2.8) kit.add('fkFrame', upright([[72.95, 5.05], [73.6, 5.35], [77, 5.55], [77, 5.68], [72.95, 5.68]], x - 0.06, x + 0.06));
    return kit;
  }

  const next = { L1: 'L2', L2: 'L3', L3: 'L4', L4: 'L5', L5: 'L6' }[id];
  if (next) {
    const y1 = LEVELS[next];
    const outline = id === 'L1' ? FOOTPRINT.wings : id === 'L2' ? FOOTPRINT.west : FOOTPRINT.slab;
    kit.add('white', plate(outline, y0 - 0.55, y0));
    walls(kit, runs, y0, y1 - 0.55);
    ledge(LEDGES[id]);
    louvres(y1 + LEDGE[next][0] - LEDGE[next][1]);
    if (BRIDGES[id]) bridge(kit, id);
    if (id === 'L1' || id === 'L2') {
      // Voids of the lobby stay glazed behind the louvres.
      kit.box('fkFrame', 16.95, 39.85, y1 - 0.62, y1 - 0.55, 56.75, 56.9);
    } else {
      STAIRS.forEach(([a, b, c]) => {
        kit.box('fkWall', a, b, y0, y1 - 0.55, c, c + 0.15);
        kit.box('fkWall', a, a + 0.15, y0, y1 - 0.55, c, 56.9);
        kit.box('fkWall', b - 0.15, b, y0, y1 - 0.55, c, 56.9);
        kit.box('glass', a + 0.6, b - 0.6, y0 + 0.5, y1 - 1.1, c - 0.03, c);
      });
      // Lift walls between the stair and the next room.
      kit.box('fkWall', 4.5, 9.2, y0, y1 - 0.55, 56.77, 56.92);
      kit.box('fkWall', 40.7, 45.4, y0, y1 - 0.55, 56.77, 56.92);
      planter(LEDGES[id][2][1] - 0.02);
      if (id === 'L3') blades(14.8);
    }
    if (id === 'L2') {
      // Roof terrace over the east wing.
      kit.box('white', 39.85, 57.15, y0, y0 + 1.4, 47.25, 47.45);
      kit.box('white', 39.85, 40.05, y0, y0 + 1.4, 47.25, 51.8);
      kit.box('white', 56.95, 57.15, y0, y0 + 1.4, 47.25, 51.8);
      kit.box('timber', 40.05, 56.95, y0, y0 + 0.04, 47.45, 51.75);
    }
    if (id === 'L3') {
      // Roof of the west wing.
      kit.add('white', plate([[-1.26, 45.67], [18.8, 45.67], [18.8, 54.95], [-1.26, 54.95]], y0 - 0.75, y0 - 0.55));
      kit.box('white', 0.5, 16.95, y0 - 0.55, y0, 47.25, 56.75);
      [[0.5, 16.95, 47.25, 47.4], [0.5, 0.65, 47.25, 55.5], [16.8, 16.95, 47.25, 55.5]].forEach(([a, b, c, d]) => kit.box('white', a, b, y0, y0 + 0.9, c, d));
    }
    return kit;
  }

  if (id === 'L6') {
    kit.add('white', plate([[0.5, 55.55], [4.5, 55.55], [4.5, 56.75], [8.5, 56.75], [8.5, 54.1], [40, 54.1], [40, 56.75], [45.3, 56.75], [45.3, 55.55], [49.3, 55.55], [49.3, 56.75], [57.15, 56.75], [57.15, 72.95], [0.5, 72.95]], y0 - 0.55, y0));
    ledge(LEDGES.L6);
    bridge(kit, id);
    louvres(LEVELS.RF - 0.55);
    // Rooms on both sides under the flat roof.
    const low = LEVELS.RF - 0.5;
    walls(kit, runs.filter(([axis, at]) => !(axis === 'x' && (at === 54.3 || at === 75.3))), y0, low);
    [0, 2].forEach((i) => {
      const [a, b, c] = STAIRS[i];
      kit.box('fkWall', a, b, y0, low, c, c + 0.15);
      kit.box('fkWall', a, a + 0.15, y0, low, c, 56.9);
      kit.box('fkWall', b - 0.15, b, y0, low, c, 56.9);
    });
    // The hall rises to the pitched roof, its corridor lies a storey higher on the south-east side.
    const side = (x) => kit.add('fkWall', upright([[54.2, y0], [72.8, y0], [72.8, 29.45], [75.4, 29.45], [75.4, roofUnder(75.4)], [54.2, roofUnder(54.2)]], x, x + 0.18));
    side(8.45);
    side(39.85);
    kit.box('fkLouvre', 8.5, 40, y0, 34.45, 54.1, 54.3);
    const [b0, b1] = BRIDGES.L6.x;
    for (let x = 8.9; x < 39.8; x += 0.42) kit.box('fkLouvre', x, x + 0.12, x > b0 - 0.2 && x < b1 + 0.1 ? y0 + 3.5 : y0 + 0.1, 34.35, 53.95, 54.1);
    kit.box('white', 5.7, 49.1, 29.3, STAGE, 72.8, 75.4);
    walls(kit, runs.filter(([axis, at]) => axis === 'x' && at === 75.3).map(([axis, at, list]) => [axis, at, list.filter(([, a]) => a < 40)]), STAGE, roofUnder(75.4), { head: 3 });
    kit.box('fkWall', 40, 49.1, STAGE, low, 75.22, 75.37);
    kit.box('fkWall', 8.5, 40, y0, 29.3, 72.75, 72.9);
    planter(74.75, 49.6, 58.4);
    // Blades that start on the ledge of this floor.
    [5.8, 8.3, 24.6, 32.5].forEach((x) => kit.add('white', upright(cut(BLADE.south, 29).concat([[74.9, 27.4], [75.9, 27.4]]), x - 0.3, x + 0.3)));
    kit.add('white', upright(cut(BLADE.north, 31.5), 32.25, 32.75)); // starts above the bridge
    [16.7, 24.6, 39.7].forEach((x) => kit.add('white', upright(cut(BLADE.north, 28).concat([[54.1, 27.4], [54.6, 27.4]]), x - 0.25, x + 0.25)));
    return kit;
  }

  // RF: flat roofs beside the hall, stair houses, tanks and pumps, and the pitched roof itself.
  const slab = (outline) => {
    kit.add('white', plate(outline, y0 - 0.5, y0));
    const n = outline.length;
    outline.forEach(([xa, za], i) => {
      const [xb, zb] = outline[(i + 1) % n];
      kit.box('white', Math.min(xa, xb) - 0.08, Math.max(xa, xb) + 0.08, y0, y0 + 0.9, Math.min(za, zb) - 0.08, Math.max(za, zb) + 0.08);
    });
  };
  slab([[0.4, 56.7], [8.4, 56.7], [8.4, 75.3], [5.6, 75.3], [5.6, 73], [0.4, 73]]);
  slab([[40.1, 56.7], [57.2, 56.7], [57.2, 73], [49.2, 73], [49.2, 75.4], [40.1, 75.4]]);
  [[0.4, 4.5, 55.5, 63.3], [45.2, 50.3, 55.5, 63.3]].forEach(([a, b, c, d]) => {
    kit.box('fkWall', a, b, y0, LEVELS.TOP - 0.2, c, d);
    kit.box('white', a - 0.25, b + 0.25, LEVELS.TOP - 0.2, LEVELS.TOP, c - 0.25, d + 0.25);
  });
  [1.7, 3.5, 6, 7.6].forEach((x) => {
    kit.box('steel', x - 0.65, x + 0.65, y0 + 0.2, y0 + 1.9, 68, 71.3);
    kit.box('metal', x - 0.5, x + 0.5, y0, y0 + 0.8, 65, 66.9);
  });
  roof(kit);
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
