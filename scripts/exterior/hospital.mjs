/**
 * Rumah sakit and the car park. Outlines, outside walls, terraces and columns come from the plan of
 * every floor (hospital.json), levels from section A-A, and fins, panels, ribbon and letters from
 * elevation sheets 29 and 30. The elevations still show the upper floors without the slanted corner
 * and the setbacks of the plans: here the plan gives the shape and the elevation the pattern.
 * The two sides without an elevation follow the same pattern, so those are indicative.
 */

import * as THREE from 'three';
import { readFileSync } from 'node:fs';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { floorStack } from '../../src/config/projectConfig.js';
import { inset, series } from '../../src/three/shapes.js';
import { carParts } from '../../src/three/vehicles.js';
import { seeded } from '../../src/three/surfaceDrawing.js';
import { Kit, plate, upright } from './kit.mjs';
import { rooftopParts } from './rooftop.mjs';
import { skin } from './skin.mjs';

const PLAN = JSON.parse(readFileSync(new URL('./hospital.json', import.meta.url)));

/** Finished floor levels in metres. */
export const LEVELS = { B1: -7.4, SB: -3.2, GF: 0.8, L1: 7, L2: 11.2, L3: 15.4, L4: 19.6, L5: 23.8, L6: 28, L7: 32.2, RF: 36.4 };
const IDS = Object.keys(LEVELS);
const PARKING = { PSB: 'SB', PG: 'GF', P1: 'L1', P2: 'L2', P3: 'L3', P4: 'L4' };
const LIFT_ROOF = 39.7;
const DECK = 0.6;
const GROUND = 0.05;
/** Spacing of the lamps in the parking decks, along x and z. */
const LAMP_GRID = [5.8, 6.2];
/** Sides of the vehicle ramp to the semi-basement. */
const RAMP = [0.94, 8.14];
const next = (id) => IDS[IDS.indexOf(id) + 1];
/** Heights that belong to a floor, so that parts running over several storeys can be shared out. */
const band = (id) => [LEVELS[id] - DECK, id === 'RF' ? 99 : LEVELS[next(id)] - DECK];

const lerp = THREE.MathUtils.lerp;

/** Edge of an outline that runs anticlockwise in x and z: a place on it and the direction outwards. */
function side([ax, az], [bx, bz]) {
  const length = Math.hypot(bx - ax, bz - az);
  const [dx, dz] = [(bx - ax) / length, (bz - az) / length];
  const [nx, nz] = [dz, -dx];
  return {
    length, nx, nz, a: [ax, az], b: [bx, bz],
    at: (u, out = 0) => [ax + dx * u + nx * out, az + dz * u + nz * out],
    box(u0, u1, out0, out1, y0, y1) {
      const [x, z] = this.at((u0 + u1) / 2, (out0 + out1) / 2);
      return new THREE.BoxGeometry(u1 - u0, y1 - y0, out1 - out0).toNonIndexed().rotateY(Math.atan2(nx, nz)).translate(x, (y0 + y1) / 2, z);
    },
  };
}

const sidesOf = (id) => PLAN[id].walls.map(([a, b, runs]) => ({ ...side(a, b), runs }));

/** Outside walls of a floor: columns, curtain glazing and closed walls, as drawn on the plan. */
function walls(kit, id, { ward = false } = {}) {
  const y0 = LEVELS[id];
  const top = LEVELS[next(id)] - DECK;
  const head = ward ? y0 + 2.9 : top;
  sidesOf(id).forEach((s) => {
    const put = (finish, ...box) => box[5] - box[4] > 0.01 && box[1] - box[0] > 0.01 && kit.add(finish, s.box(...box));
    const pane = (u0, u1, sill, lintel) => {
      put('glass', u0, u1, -0.16, -0.12, sill, lintel);
      const n = Math.max(1, Math.round((u1 - u0) / (ward ? 1.25 : 1.35)));
      for (let i = 0; i <= n; i += 1) {
        const u = lerp(u0 + 0.03, u1 - 0.03, i / n);
        put('metal', u - 0.018, u + 0.018, -0.17, -0.05, sill, lintel);
      }
      if (lintel - sill > 3) put('metal', u0, u1, -0.17, -0.06, sill + 2.6, sill + 2.63);
      put('metal', u0, u1, -0.17, -0.05, sill, sill + 0.04);
    };
    s.runs.forEach(([kind, u0, u1]) => {
      if (kind === 'c') put('mat_upper_wall', u0, u1, -0.4, 0.03, y0, top);
      else if (kind === 'g') {
        pane(u0, u1, y0 + 0.02, head);
        put('mat_upper_wall', u0, u1, -0.2, 0, head, top);
      } else if (!ward || u1 - u0 < 2.4) put('mat_upper_wall', u0, u1, -0.2, 0, y0, top);
      else {
        // Elevation 29 shows windows of 2.5 m between the panels of the ward floors.
        const n = Math.round((u1 - u0) / 3.8) || 1;
        const pitch = (u1 - u0) / n;
        const w = Math.min(2.5, pitch - 0.7);
        put('mat_upper_wall', u0, u1, -0.2, 0, y0, y0 + 0.4);
        put('mat_upper_wall', u0, u1, -0.2, 0, y0 + 2.8, top);
        for (let i = 0; i < n; i += 1) {
          const u = u0 + pitch * (i + 0.5);
          put('mat_upper_wall', u0 + pitch * i, u - w / 2, -0.2, 0, y0 + 0.4, y0 + 2.8);
          put('mat_upper_wall', u + w / 2, u0 + pitch * (i + 1), -0.2, 0, y0 + 0.4, y0 + 2.8);
          pane(u - w / 2, u + w / 2, y0 + 0.4, y0 + 2.8);
        }
      }
    });
  });
}

/* Point of the green screen at the street corner, which the roof over the entrance follows. */

const NORTH = -34.2; // over the planted strip of the site plan, 2.8 m before the glass
const EAST = 58.6;
const TIP = [60.6, -38];
const FLARE = [3, -2.7]; // how much further the point reaches at the foot than from 2F up
const bend = ([p, c, q], t) => [0, 1].map((k) => (1 - t) ** 2 * p[k] + 2 * t * (1 - t) * c[k] + t ** 2 * q[k]);
const BENDS = {
  north: [[54, NORTH], [58.3, NORTH], TIP],
  east: [[EAST, -31.6], [EAST, -35], TIP],
};

/** Roof over the main entrance, inside the curtain where that opens out. */
function porte(kit) {
  const foot = (curve, t) => {
    const [x, z] = bend(curve, t);
    const k = t ** 1.6;
    return [x + FLARE[0] * k, z + FLARE[1] * k];
  };
  const ts = Array.from({ length: 9 }, (_, i) => i / 8);
  const ring = [[47.4, NORTH + 0.35], ...ts.map((t) => foot(BENDS.north, t)), ...ts.toReversed().slice(1).map((t) => foot(BENDS.east, t)), [EAST - 0.35, -19.4], [56.95, -19.4], [47.45, -31.4]];
  kit.add('white', plate(ring, 6.05, 6.35));
  kit.add('timber', plate(inset(ring, 0.35), 5.98, 6.05));
  [[49.6, -31.4], [51.6, -28.9], [53.6, -26.3], [55.6, -23.8], [53, -33], [55.3, -30.4], [57.5, -27.8], [57, -34.4], [60.2, -37.6]].forEach(([x, z]) => kit.box('led', x - 0.35, x + 0.35, 5.94, 5.98, z - 0.05, z + 0.05));
}

/** Raised walk with steps between the drop-off lane and the doors of the lobby. */
function doorstep(kit) {
  const y = LEVELS.GF;
  [0, 0.35, 0.7, 1.05].forEach((d, i) => {
    const [dx, dz] = [-0.784 * d, 0.62 * d];
    const ring = [[45.8 + d, -31.39], [45.8 + d, -35.3 + d], [49.5 + dx * 0.6, -35.3 + d], [60.9 - d, -21.4 + dz * 0.6], [60.9 - d, -19.37 - d], [56.94, -19.37 - d], [56.94, -19.37], [47.43, -31.39]];
    kit.add('paving', plate(ring, i ? y - 0.16 * (4 - i) : 0.05, y - 0.16 * (3 - i) - 0.01));
  });
  // Revolving doors: four along the glass.
  const s = side([47.43, -31.39], [56.94, -19.37]);
  [2.9, 6.1, 9.3, 12.5].forEach((u) => {
    kit.add('metal', s.box(u - 1.1, u + 1.1, -0.2, 0.12, y + 2.5, y + 2.75));
    [-1.1, 0, 1.1].forEach((o) => kit.add('metal', s.box(u + o - 0.05, u + o + 0.05, -0.2, 0.12, y, y + 2.5)));
    [-0.14, 0.14].forEach((o) => kit.add('steel', s.box(u + o - 0.02, u + o + 0.02, 0.12, 0.17, y + 0.8, y + 1.5)));
  });
}

/* Floors, terraces and roofs. */

function deck(kit, id, { out = 0.42, thick = DECK } = {}) {
  const y = LEVELS[id];
  PLAN[id].plate.forEach(([ring, holes]) => {
    kit.add('mat_slab', plate(inset(ring, -out) ?? ring, y - thick, y - 0.02, holes));
  });
}

function terraces(kit, id, rand) {
  const y = LEVELS[id];
  const { terraces: list, rails } = PLAN[id];
  list.forEach(([ring, holes, garden]) => {
    kit.add(garden ? 'timber' : 'paving', plate(ring, y - 0.02, y + 0.03, holes));
  });
  const bed = (s, u0, u1, deep) => {
    kit.add('white', s.box(u0, u1, -0.3 - deep, -0.3, y, y + 0.45));
    kit.add('mat_garden', s.box(u0 + 0.06, u1 - 0.06, -0.24 - deep, -0.36, y + 0.4, y + 0.47));
    for (let u = u0 + 0.5; u < u1 - 0.3; u += 0.95) {
      const [x, z] = s.at(u + (rand() - 0.5) * 0.4, -0.3 - deep / 2 + (rand() - 0.5) * 0.3);
      kit.shrubs.push([x, z, y + 0.42]);
      if (deep > 1 && rand() > 0.72) kit.trees.push([x, z, y + 0.4]);
    }
  };
  const areas = list.map(([ring]) => ring);
  rails.forEach((line) => line.slice(1).forEach((b, i) => {
    let s = side(line[i], b);
    if (s.length < 0.7) return;
    // Lines come in either direction: the terrace has to lie on the inner side.
    const inside = (e) => areas.some((ring) => contains(ring, e.at(e.length / 2, -0.25)));
    if (!inside(s)) s = side(b, line[i]);
    kit.add('railGlass', s.box(0.04, s.length - 0.04, -0.12, -0.09, y, y + 1.05));
    kit.add('metal', s.box(0, s.length, -0.125, -0.085, y + 1.05, y + 1.08));
    const deep = [1.3, 0.75].find((d) => [0.25, 0.5, 0.75].every((t) => areas.some((ring) => contains(ring, s.at(s.length * t, -(d + 1.5))))));
    if (deep && s.length > 3) for (let u = 0.6; u < s.length - 2.4; u += 8) bed(s, u, Math.min(u + 6.6, s.length - 0.6), deep);
  }));
}

const contains = (ring, [x, z]) => {
  let inside = false;
  ring.forEach(([ax, az], i) => {
    const [bx, bz] = ring[(i + 1) % ring.length];
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
  });
  return inside;
};

const column = (kit, finish, [x, z], y0, y1) => kit.box(finish, x - 0.375, x + 0.375, y0, y1, z - 0.375, z + 0.375);

/** Glazed bridge from the car park, on the curved line of the plan. */
function parkingBridge(kit, id) {
  const y = LEVELS[id];
  const head = y + 3.1;
  PLAN.bridge.forEach((ring) => {
    kit.add('white', plate(inset(ring, -0.1), y - 0.5, y));
    kit.add('white', plate(inset(ring, -0.1), head, head + 0.35));
    ring.forEach((a, i) => {
      const s = side(a, ring[(i + 1) % ring.length]);
      if (Math.abs(s.nx) > 0.97 || s.length < 0.3) return;
      kit.add('glass', s.box(0, s.length, -0.1, -0.06, y, head));
      const n = Math.max(1, Math.round(s.length / 1.5));
      for (let k = 0; k <= n; k += 1) kit.add('metal', s.box(lerp(0.03, s.length - 0.03, k / n) - 0.018, lerp(0.03, s.length - 0.03, k / n) + 0.018, -0.12, 0, y, head));
      kit.add('metal', s.box(0, s.length, -0.12, 0, y + 1.05, y + 1.1));
    });
  });
}

/** The tank under a floor, open where that floor covers it: IPAL below B1, GWT below the car park. */
function pit(kit, floor, finish, y) {
  floorStack.pits.filter((p) => p.floor === floor).forEach(({ outline, height }) => {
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

function hospitalFloor(id) {
  const kit = new Kit();
  const rand = seeded(300 + IDS.indexOf(id) * 7);
  const y = LEVELS[id];

  if (id === 'B1' || id === 'SB') {
    const finish = id === 'B1' ? 'mat_basement' : 'mat_semibasement';
    const top = id === 'B1' ? LEVELS.SB - 0.3 : GROUND;
    PLAN[id].plate.forEach(([ring]) => {
      kit.add(finish, plate(ring, y - 0.3, y));
      ring.forEach((a, i) => {
        const s = side(a, ring[(i + 1) % ring.length]);
        const [o0, o1] = area(ring) > 0 ? [-0.3, 0] : [0, 0.3];
        // The street side stays open where the ramp comes down.
        const gate = id === 'SB' && Math.abs(s.nz) > 0.9 && Math.abs(a[1] + 31.4) < 0.3 ? RAMP.map((x) => Math.abs(x - a[0])).sort((p, q) => p - q) : id === 'SB' ? laneGate(a, ring[(i + 1) % ring.length]) : [0, 0];
        [[0, gate[0]], [gate[1], s.length]].filter(([u0, u1]) => u1 > u0).forEach(([u0, u1]) => kit.add(finish, s.box(u0, u1, o0, o1, y, top)));
      });
    });
    (PLAN[id].cols ?? []).forEach((c) => column(kit, finish, c, y, top));
    pit(kit, id, finish, y);
    return kit;
  }

  if (id === 'RF') {
    skin(kit, 'Hospital_RF');
    deck(kit, id, { out: 0.3 });
    PLAN.RF.plate.forEach(([ring]) => {
      kit.add('mat_parking_slab', plate(inset(ring, 0.1), y - 0.02, y + 0.02));
      ring.forEach((a, i) => {
        const s = side(a, ring[(i + 1) % ring.length]);
        const inner = area(ring) > 0 ? 1 : -1;
        kit.add('mat_upper_wall', s.box(0, s.length, -0.12 * inner - 0.12, -0.12 * inner + 0.12, y, y + 1.1));
        kit.add('metal', s.box(0, s.length, -0.12 * inner - 0.16, -0.12 * inner + 0.16, y + 1.1, y + 1.15));
      });
    });
    // Machine rooms of the lifts and stairs, on the walls of the roof plan.
    [[20.5, 33, -19.4, -12.6], [28.8, 33, -5.4, 3.5], [40.2, 56.9, 26.6, 31.3], [-51.8, -43.6, 1.7, 8.3]].forEach(([a, b, c, d]) => {
      kit.box('mat_upper_wall', a, b, y, LIFT_ROOF - 0.3, c, d);
      kit.box('white', a - 0.25, b + 0.25, LIFT_ROOF - 0.3, LIFT_ROOF, c - 0.25, d + 0.25);
      kit.box('louvre', a + 0.8, b - 0.8, y + 1.5, y + 2.4, c - 0.04, c);
      kit.box('louvre', a - 0.04, a, y + 1.5, y + 2.4, c + 0.8, d - 0.8);
    });
    const { steel, louvre, dark } = rooftopParts(y + 0.02, PLAN.RF.items);
    Object.entries({ steel, louvre, metal: dark }).forEach(([name, parts]) => kit.add(name, ...parts));
    // Louvred screen around the yard that the roof plan marks out for this plant.
    const yard = [-46.6, -19.6, -13, -5];
    [[yard[0], yard[1], yard[2], yard[2] + 0.1], [yard[0], yard[1], yard[3] - 0.1, yard[3]], [yard[0], yard[0] + 0.1, yard[2], yard[3]], [yard[1] - 0.1, yard[1], yard[2], yard[3]]]
      .forEach(([a, b, c, d]) => kit.box('mat_mep', a, b, y + 0.3, y + 1.9, c, d));
    return kit;
  }

  const ward = ['L5', 'L6', 'L7'].includes(id);
  if (id === 'GF') {
    PLAN.GF.plate.forEach(([ring]) => kit.add('mat_slab', plate(ring, 0.05, y)));
    porte(kit);
    doorstep(kit);
  } else {
    deck(kit, id);
    terraces(kit, id, rand);
  }
  walls(kit, id, { ward });
  (PLAN[id].stilts ?? []).forEach((c) => column(kit, 'mat_upper_wall', c, id === 'GF' ? 0 : y - 0.05, LEVELS[next(id)] - 0.05));
  skin(kit, `Hospital_${id}`);
  if (['L2', 'L3', 'L4'].includes(id)) parkingBridge(kit, id);
  // Wall behind the letters over the emergency entrance.
  const [from, to] = { L2: [10.8, 15.4 - DECK], L3: [15.4 - DECK, 19.6 - DECK], L4: [19.6 - DECK, 21] }[id] ?? [];
  if (from) kit.box('white', EAST - 0.6, EAST + 0.42, from, to, 10.6, 27.2);
  if (id === 'L1') kit.box('white', EAST - 1.65, EAST + 1.4, 6.05, 8.4, 10.6, 27.2);
  return kit;
}

const area = (ring) => ring.reduce((sum, [x, z], i) => {
  const [nx, nz] = ring[(i + 1) % ring.length];
  return sum + (x * nz - nx * z) / 2;
}, 0);

/*
 * Car park. Section C-C draws it in half storeys: the half on Jl. H. Subeno stands on the levels of
 * the hospital, the half on the side of Gedung FK 3.1 m lower on 1F and 2.1 m lower above that.
 * In the west bay a ramp climbs from the low half to the high half of the same floor, in the east bay
 * from the high half below to the low half.
 */

const LOW = { PG: 0.8, P1: 3.9, P2: 9.1, P3: 13.3, P4: 17.5 };
const SPLIT = -8.955; // the wall between the halves
const BAY = [-14.51, -3.51];
const WEST = [-51.3, -43.98];
const EASTBAY = [-26.98, -19.68];
const SLAB = 0.15;

/** The part of an outline on one side of the wall between the halves. */
const half = (ring, south) => {
  const keep = (z) => (south ? z >= SPLIT : z <= SPLIT);
  return ring.flatMap(([x, z], i) => {
    const [px, pz] = ring.at(i - 1);
    const cross = keep(z) !== keep(pz) ? [[px + ((x - px) * (SPLIT - pz)) / (z - pz), SPLIT]] : [];
    return keep(z) ? [...cross, [x, z]] : cross;
  });
};

function parkingFloor(pid) {
  const id = PARKING[pid];
  const kit = new Kit();
  const rand = seeded(800 + pid.charCodeAt(1));
  const y = LEVELS[id];
  const { plate: plates, holes = [], cols, cars = [] } = PLAN[pid];

  if (pid === 'PSB') {
    plates.forEach(([ring]) => {
      kit.add('mat_semibasement', plate(ring, y - 0.3, y));
      ring.forEach((a, i) => {
        const s = side(a, ring[(i + 1) % ring.length]);
        const inner = area(ring) > 0 ? -1 : 1;
        const gate = laneGate(a, ring[(i + 1) % ring.length]);
        [[0, gate[0]], [gate[1], s.length]].filter(([u0, u1]) => u1 - u0 > 0.01).forEach(([u0, u1]) => kit.add('mat_semibasement', s.box(u0, u1, Math.min(0, inner * 0.3), Math.max(0, inner * 0.3), y, GROUND)));
      });
    });
    cols.forEach((c) => column(kit, 'mat_semibasement', c, y, GROUND));
    pit(kit, pid, 'mat_semibasement', y);
    return kit;
  }

  const pids = Object.keys(LOW);
  const above = pids[pids.indexOf(pid) + 1];
  const low = LOW[pid];
  const levels = [[false, y, LEVELS[next(id)] - SLAB], [true, low, (above ? LOW[above] : LEVELS.L5) - SLAB]];
  const bays = [WEST, EASTBAY].slice(0, pid === 'PG' ? 1 : 2);
  // The hall of 1F has a void, the third hole of its plan.
  const voids = holes.slice(2);
  levels.forEach(([south, floor]) => {
    const [z0, z1] = south ? [SPLIT, BAY[1]] : [BAY[0], SPLIT];
    const open = bays.map(([a, b]) => [[a, z0 + 0.01], [b, z0 + 0.01], [b, z1 - 0.01], [a, z1 - 0.01]]);
    plates.forEach(([ring]) => {
      const part = half(ring, south);
      const cuts = [...open, ...(south ? [] : voids)];
      kit.add('mat_parking_slab', plate(part, pid === 'PG' ? 0.05 : floor - SLAB, floor, cuts));
      kit.add('hallFloor', plate(inset(part, 0.4), floor, floor + 0.03, cuts));
    });
  });
  cols.forEach((c) => {
    const [, floor, top] = levels[c[1] > SPLIT ? 1 : 0];
    column(kit, 'mat_parking_slab', c, floor, top);
  });
  // Parapets on both sides of the wall between the halves, and beside the ramps.
  if (pid !== 'PG') kit.box('mat_parking_slab', WEST[1], EASTBAY[0], low, y + 1.1, SPLIT - 0.075, SPLIT + 0.075);
  const slope = ([a, b], z0, y0, z1, y1) => kit.add('mat_parking_slab', upright([[z0, y0], [z1, y1], [z1, y1 - 0.2], [z0, y0 - 0.2]], a, b));
  if (pid === 'PG') slope(WEST, BAY[1], LEVELS.SB, BAY[0], y);
  else {
    slope(WEST, BAY[1], low, BAY[0], y);
    slope(EASTBAY, BAY[1], low, BAY[0], LEVELS[PARKING[pids[pids.indexOf(pid) - 1]]]);
  }
  // Lift and stair cores, from the walls of the plan.
  const [[, , northTop], [, , southTop]] = levels;
  kit.box('mat_parking_core', -51.7, -43.9, low, southTop, 1.9, 8.3);
  kit.box('mat_parking_core', -43.7, -35.8, y, northTop, -31.2, -25.2);
  // Glazed lobby on the street side.
  if (pid !== 'PG') kit.box('metal', -35.2, -19.4, y - 0.46, y, -31.62, -31.46);
  kit.box('glass', -35.2, -19.5, y + 0.03, northTop, -31.4, -31.34);
  series(-35.2, -19.4, 1.3).forEach((x) => kit.box('metal', x - 0.018, x + 0.018, y, northTop, -31.45, -31.33));
  kit.box('glass', -35.6, -19.6, y + 0.03, northTop, -25.05, -25);
  // Rails along the open sides of each half.
  if (pid !== 'PG') levels.forEach(([south, floor]) => plates.forEach(([ring]) => half(ring, south).forEach((a, i, part) => {
    const b = part[(i + 1) % part.length];
    const s = side(a, b);
    if (s.length < 3 || (a[1] === SPLIT && b[1] === SPLIT)) return;
    const inner = area(part) > 0 ? -1 : 1;
    [0.4, 0.75, 1.1].forEach((h) => kit.add('steel', s.box(0, s.length, inner * 0.12 - 0.025, inner * 0.12 + 0.025, floor + h - 0.025, floor + h + 0.025)));
    series(0.5, s.length - 0.3, 2.4).forEach((u) => kit.add('steel', s.box(u - 0.03, u + 0.03, inner * 0.12 - 0.03, inner * 0.12 + 0.03, floor, floor + 1.1)));
  })));
  skin(kit, `Parking_${pid}`);
  const [stepX, stepZ] = LAMP_GRID;
  for (let x = -8.5 * stepX; x < -21; x += stepX) for (let z = -3.5 * stepZ; z < 6; z += stepZ) {
    const top = levels[z > SPLIT ? 1 : 0][2];
    kit.box('led', x - 0.07, x + 0.07, top - 0.12, top - 0.05, z - 0.8, z + 0.8);
  }
  // The plan also draws the cars of the lifts; those stay inside the core.
  const parked = cars.filter(([x, z]) => x > -43.9 || z < 1.9).map(([x, z, turn]) => ({ x, y: (z > SPLIT ? low : y) + 0.03, z, turn: THREE.MathUtils.degToRad(turn) }));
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

/** @returns {{node: string, kit: Kit, shape: THREE.BufferGeometry}[]} */
export const hospital = () => [
  ...IDS.map((id) => ({
    node: `Hospital_${id}`,
    kit: hospitalFloor(id),
    shape: shapeOf([...PLAN[id].plate, ...(['L2', 'L3', 'L4'].includes(id) ? PLAN.bridge.map((r) => [r]) : [])], id === 'GF' ? 0 : LEVELS[id] - (LEVELS[id] < 0 ? 0 : DECK), id === 'RF' ? 37.6 : band(id)[1]),
  })),
  ...Object.entries(PARKING).map(([pid, id]) => ({
    node: `Parking_${id}`,
    kit: parkingFloor(pid),
    shape: shapeOf(PLAN[pid].plate, pid === 'PSB' ? LEVELS.SB : LEVELS[id] - 0.45, pid === 'PSB' ? 0.2 : LEVELS[next(id)] - 0.45),
  })),
];
