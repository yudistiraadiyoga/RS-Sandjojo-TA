/**
 * Gedung FK. Everything above ground comes from the SketchUp model of the architect (skin.mjs); the parking storey below
 * ground is drawn from the plan. The bridges to the hospital stand on the floors where the model has them.
 */

import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { block } from '../../src/three/shapes.js';
import { carParts } from '../../src/three/vehicles.js';
import { seeded } from '../../src/three/surfaceDrawing.js';
import { Kit, plate } from './kit.mjs';
import { skin } from './skin.mjs';

/** Finished floor levels in metres. */
export const LEVELS = { SB: -3.2, GF: 0.8, L1: 7, L2: 11.2, L3: 15.4, L4: 19.6, L5: 23.8, L6: 28, RF: 34.36 };
const TOP = { SB: -0.9, GF: 7, L1: 11.2, L2: 15.4, L3: 19.6, L4: 23.8, L5: 28, L6: 34.36, RF: 37.36 };
const X = [0.9, 8.8, 16.7, 24.6, 32.5, 40.4, 49, 56.9];
const Z = [47.92, 57.17, 63.05, 72.55];
const STAIRS = [[0.5, 4.5, 55.5, 63], [27.9, 32.2, 55.5, 63], [45.3, 49.3, 55.5, 63]];

const FOOTPRINT = {
  SB: [[0.6, 43.6], [57.2, 43.6], [57.2, 75], [0.6, 75]],
  GF: [[0.5, 47.25], [16.95, 47.25], [16.95, 56.75], [39.85, 56.75], [39.85, 47.25], [57.15, 47.25], [57.15, 72.95], [0.5, 72.95]],
  L1: [[-1.26, 45.67], [18.8, 45.67], [18.8, 55.5], [38.2, 55.5], [38.2, 45.67], [59.05, 45.67], [59.05, 74.78], [-1.26, 74.78]],
  L2: [[-0.7, 46.2], [18.2, 46.2], [18.2, 55.5], [39.9, 55.5], [39.9, 53.7], [58.45, 53.7], [58.45, 74.1], [-0.7, 74.1]],
  L3: [[-1.26, 54.95], [59.05, 54.95], [59.05, 74.78], [-1.26, 74.78]],
  L4: [[-0.7, 55.45], [58.45, 55.45], [58.45, 74.5], [-0.7, 74.5]],
  L5: [[-0.7, 55.45], [58.45, 55.45], [58.45, 74.5], [-0.7, 74.5]],
  L6: [[-1.36, 54.9], [59.05, 54.9], [59.05, 74.78], [49.1, 74.78], [49.1, 76.2], [5.6, 76.2], [5.6, 74.78], [-1.36, 74.78]],
};
FOOTPRINT.RF = FOOTPRINT.L6;
/** Bridges of the model as [x0, z0, x1, z1, height]; the garden bridges are open. */
const BRIDGES = {
  L1: [16.1, 31.5, 27.6, 55.4, 4], L2: [15, 31.5, 28.5, 55.4, 1.2], L3: [24.1, 31.5, 27.6, 55.4, 4], L4: [21, 31.5, 31.5, 54.8, 1.2], L6: [32.1, 31.5, 36.1, 54.4, 4],
};

function basement() {
  const kit = new Kit();
  const rand = seeded(700 + 'B'.charCodeAt(0));
  const [y0, y1] = [LEVELS.SB, TOP.SB];
  kit.add('mat_semibasement', plate(FOOTPRINT.SB, y0 - 0.25, y0));
  const wall = (x0, x1, z0, z1) => kit.box('mat_semibasement', x0, x1, y0, y1, z0, z1);
  wall(0.6, 24.6, 43.5, 43.75);
  wall(32.7, 57.2, 43.5, 43.75);
  wall(0.5, 0.75, 43.5, 75.1);
  wall(57.05, 57.3, 43.5, 75.1);
  wall(0.5, 57.3, 74.85, 75.1);
  X.forEach((x) => Z.forEach((z) => kit.box('fkFrame', x - 0.35, x + 0.35, y0, y1, z - 0.5, z + 0.5)));
  STAIRS.forEach(([a, b, c, d]) => {
    kit.box('fkWall', a, b, y0, y1, c, c + 0.15);
    kit.box('fkWall', a, a + 0.15, y0, y1, c, d);
    kit.box('fkWall', b - 0.15, b, y0, y1, c, d);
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

function floorOf(id) {
  if (id === 'SB') return basement();
  const kit = new Kit();
  skin(kit, `FK_${id}`);
  return kit;
}

export const FACULTY_FLOORS = Object.keys(LEVELS);

/** Plain body of a floor, which is all the pointer needs. */
function shapeOf(id) {
  const under = id === 'SB' ? 0 : id === 'GF' ? 0.2 : 0.4;
  const shapes = [plate(FOOTPRINT[id], LEVELS[id] - under, TOP[id] - (id === 'SB' || id === 'RF' ? 0 : 0.4))];
  const [x0, z0, x1, z1, height] = BRIDGES[id] ?? [];
  if (height) shapes.push(block([x0, z0, x1, z1], LEVELS[id] - 0.4, height));
  return mergeGeometries(shapes.map((s) => {
    const plain = s.index ? s.toNonIndexed() : s;
    ['normal', 'uv'].forEach((name) => plain.deleteAttribute(name));
    return plain;
  }));
}

/** @returns {{node: string, kit: Kit, shape: import('three').BufferGeometry}[]} */
export const faculty = () => FACULTY_FLOORS.map((id) => ({ node: `FK_${id}`, kit: floorOf(id), shape: shapeOf(id) }));
