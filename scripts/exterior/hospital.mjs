/**
 * Rumah sakit and the car park. Everything above ground comes from the SketchUp model of the architect (skin.mjs). The
 * storeys below ground are not in that model, so their outlines and columns come from the plans (hospital.json) and
 * their levels from section A-A, as do the parked cars. The outline of every floor also serves as its pick shape.
 */

import * as THREE from 'three';
import { readFileSync } from 'node:fs';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { pits } from '../../src/config/projectConfig.js';
import { carParts } from '../../src/three/vehicles.js';
import { seeded } from '../../src/three/surfaceDrawing.js';
import { Kit, plate } from './kit.mjs';
import { skin } from './skin.mjs';

const PLAN = JSON.parse(readFileSync(new URL('./hospital.json', import.meta.url)));

/** Finished floor levels in metres. */
export const LEVELS = { B1: -7.4, SB: -3.2, GF: 0.8, L1: 7, L2: 11.2, L3: 15.4, L4: 19.6, L5: 23.8, L6: 28, L7: 32.2, RF: 36.4 };
const IDS = Object.keys(LEVELS);
const PARKING = { PSB: 'SB', PG: 'GF', P1: 'L1', P2: 'L2', P3: 'L3', P4: 'L4' };
const DECK = 0.6;
/** Walls of the semi-basement end inside the podium, and under the road where the car lane crosses between the podiums. */
const WALL_TOP = { podium: -0.5, road: -1.45 };
const ROAD = [-15.5, -9.5];
/** Spacing of the lamps in the parking decks, along x and z. */
const LAMP_GRID = [5.8, 6.2];
/** Sides of the vehicle ramp to the semi-basement. */
const RAMP = [0.94, 8.14];
const next = (id) => IDS[IDS.indexOf(id) + 1];

/** Edge of an outline that runs anticlockwise in x and z: a place on it and the direction outwards. */
function side([ax, az], [bx, bz]) {
  const length = Math.hypot(bx - ax, bz - az);
  const [dx, dz] = [(bx - ax) / length, (bz - az) / length];
  const [nx, nz] = [dz, -dx];
  return {
    length, nz,
    box(u0, u1, out0, out1, y0, y1) {
      const [u, out] = [(u0 + u1) / 2, (out0 + out1) / 2];
      return new THREE.BoxGeometry(u1 - u0, y1 - y0, out1 - out0).toNonIndexed().rotateY(Math.atan2(nx, nz)).translate(ax + dx * u + nx * out, (y0 + y1) / 2, az + dz * u + nz * out);
    },
  };
}

const area = (ring) => ring.reduce((sum, [x, z], i) => {
  const [nx, nz] = ring[(i + 1) % ring.length];
  return sum + (x * nz - nx * z) / 2;
}, 0);

const column = (kit, finish, [x, z], y0, y1) => kit.box(finish, x - 0.375, x + 0.375, y0, y1, z - 0.375, z + 0.375);
const topAt = (x) => (x > ROAD[0] && x < ROAD[1] ? WALL_TOP.road : WALL_TOP.podium);

/** The tank under a floor, open where that floor covers it: IPAL below B1, GWT below the car park. */
function pit(kit, floor, finish, y) {
  pits.filter((p) => p.floor === floor).forEach(({ outline, height }) => {
    const base = y - height;
    kit.add(finish, plate(outline, base - 0.15, base));
    outline.forEach((a, i) => {
      const s = side(a, outline[(i + 1) % outline.length]);
      kit.add(finish, s.box(0, s.length, -0.1, 0.1, base - 0.15, y - 0.3));
    });
  });
}

/** The car lane runs on from the semi-basement of the car park into that of the hospital; no wall stands across it. */
const LANE = { x: -7.55, z: [-4.58, 2.87] };
const laneGate = (a, b) => (Math.abs(a[0] - LANE.x) < 0.05 && Math.abs(b[0] - LANE.x) < 0.05 ? LANE.z.map((z) => Math.abs(z - a[1])).sort((p, q) => p - q) : [0, 0]);

/** Floor, outside walls and columns of a storey below ground. */
function underground(id, { plate: plates, cols = [] }, finish, y, top) {
  const kit = new Kit();
  plates.forEach(([ring]) => {
    kit.add(finish, plate(ring, y - 0.3, y));
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length];
      const s = side(a, b);
      const out = area(ring) > 0 ? [-0.3, 0] : [0, 0.3];
      // The street side stays open where the ramp comes down.
      const ramp = id === 'SB' && Math.abs(s.nz) > 0.9 && Math.abs(a[1] + 31.4) < 0.3;
      const gate = ramp ? RAMP.map((x) => Math.abs(x - a[0])).sort((p, q) => p - q) : id === 'B1' ? [0, 0] : laneGate(a, b);
      [[0, gate[0]], [gate[1], s.length]].filter(([u0, u1]) => u1 - u0 > 0.01).forEach(([u0, u1]) => kit.add(finish, s.box(u0, u1, ...out, y, top ?? topAt((a[0] + b[0]) / 2))));
    });
  });
  cols.forEach((c) => column(kit, finish, c, y, top ?? topAt(c[0])));
  pit(kit, id, finish, y);
  return kit;
}

function hospitalFloor(id) {
  if (id === 'B1') return underground(id, PLAN.B1, 'mat_basement', LEVELS.B1, LEVELS.SB - 0.3);
  if (id === 'SB') return underground(id, PLAN.SB, 'mat_semibasement', LEVELS.SB);
  const kit = new Kit();
  skin(kit, `Hospital_${id}`);
  return kit;
}

/*
 * Car park in half storeys: the half on Jl. H. Subeno stands on the levels of the hospital, the half on the side of
 * Gedung FK at +3.90, +9.10, +13.30 and +17.50. Decks and ramps belong to the model; cars and lamps are added here.
 */
const LOW = { PG: 0.8, P1: 3.9, P2: 9.1, P3: 13.3, P4: 17.5 };
const SPLIT = -8.955; // the wall between the halves
const SLAB = 0.2;

function parkingFloor(pid) {
  const id = PARKING[pid];
  const y = LEVELS[id];
  if (pid === 'PSB') return underground(pid, PLAN.PSB, 'mat_semibasement', y);
  const kit = new Kit();
  skin(kit, `Parking_${id}`);
  const rand = seeded(800 + pid.charCodeAt(1));
  const pids = Object.keys(LOW);
  const above = pids[pids.indexOf(pid) + 1];
  const low = LOW[pid];
  const tops = [LEVELS[next(id)] - SLAB, (above ? LOW[above] : LEVELS.L5) - SLAB];
  const [stepX, stepZ] = LAMP_GRID;
  for (let x = -8.5 * stepX; x < -21; x += stepX) for (let z = -3.5 * stepZ; z < 6; z += stepZ) {
    const top = tops[z > SPLIT ? 1 : 0];
    kit.box('led', x - 0.07, x + 0.07, top - 0.12, top - 0.05, z - 0.8, z + 0.8);
  }
  // The plan also draws the cars of the lifts; those stay inside the core.
  const parked = (PLAN[pid].cars ?? []).filter(([x, z]) => x > -43.9 || z < 1.9).map(([x, z, turn]) => ({ x, y: (z > SPLIT ? low : y) + 0.01, z, turn: THREE.MathUtils.degToRad(turn) }));
  const { body, dark } = carParts(parked, rand);
  if (body) {
    kit.add('paint', body);
    kit.add('carGlass', dark);
  }
  return kit;
}

/** Plain body of a floor, which is all the pointer needs. */
function shapeOf(plates, y0, y1) {
  return mergeGeometries(plates.map(([ring]) => {
    const g = plate(ring, y0, y1);
    const plain = g.index ? g.toNonIndexed() : g;
    ['normal', 'uv'].forEach((name) => plain.deleteAttribute(name));
    return plain;
  }));
}

const roofOf = (id) => (id === 'RF' ? 37.6 : id === 'SB' ? WALL_TOP.podium : LEVELS[next(id)] - DECK);

/** @returns {{node: string, kit: Kit, shape: THREE.BufferGeometry}[]} */
export const hospital = () => [
  ...IDS.map((id) => ({
    node: `Hospital_${id}`,
    kit: hospitalFloor(id),
    shape: shapeOf([...PLAN[id].plate, ...(['L2', 'L3', 'L4'].includes(id) ? PLAN.bridge.map((r) => [r]) : [])], id === 'GF' ? 0.6 : LEVELS[id] - (LEVELS[id] < 0 ? 0 : DECK), roofOf(id)),
  })),
  ...Object.entries(PARKING).map(([pid, id]) => ({
    node: `Parking_${id}`,
    kit: parkingFloor(pid),
    shape: shapeOf(PLAN[pid].plate, pid === 'PSB' ? LEVELS.SB : LEVELS[id] - 0.2, pid === 'PSB' ? WALL_TOP.podium : LEVELS[next(id)] - 0.2),
  })),
];
