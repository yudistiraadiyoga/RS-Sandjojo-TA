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
import { inset, series } from '../../src/three/shapes.js';
import { carParts } from '../../src/three/vehicles.js';
import { LAMP_GRID, seeded } from '../../src/three/surfaceDrawing.js';
import { Kit, plate, upright } from './kit.mjs';
import { rooftopParts } from './rooftop.mjs';

const PLAN = JSON.parse(readFileSync(new URL('./hospital.json', import.meta.url)));

/** Finished floor levels in metres. */
export const LEVELS = { B1: -7.4, SB: -3.2, GF: 0.8, L1: 7, L2: 11.2, L3: 15.4, L4: 19.6, L5: 23.8, L6: 28, L7: 32.2, RF: 36.4 };
const IDS = Object.keys(LEVELS);
const PARKING = { PSB: 'SB', PG: 'GF', P1: 'L1', P2: 'L2', P3: 'L3', P4: 'L4' };
const LIFT_ROOF = 39.7;
const DECK = 0.6;
const GROUND = 0.05;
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
        put('metal', u - 0.03, u + 0.03, -0.17, -0.02, sill, lintel);
      }
      if (lintel - sill > 3) put('metal', u0, u1, -0.17, -0.03, sill + 2.6, sill + 2.66);
      put('metal', u0, u1, -0.17, -0.03, sill, sill + 0.07);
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

/* Curtain of fins before the podium. Heights of its lower edge are read off the two elevations. */

const NORTH = -34.2; // over the planted strip of the site plan, 2.8 m before the glass
const EAST = 58.6;
const TIP = [60.6, -38];
const FLARE = [3, -2.7]; // how much further the point reaches at the foot than from 2F up
const KNEE = 11.25;
const FOOT = 6;

const steps = (points) => (u) => {
  const i = points.findIndex(([p]) => p >= u);
  if (i < 1) return points[i < 0 ? points.length - 1 : 0][1];
  const [[p, a], [q, b]] = [points[i - 1], points[i]];
  return lerp(a, b, (u - p) / (q - p));
};
const northFoot = steps([[-10.7, 8.6], [-8, 4.5], [-7.65, 5.5], [-6.2, 2.4], [-5.4, 1.9], [-3.6, 2.5], [-3.3, 0.85], [2, 0.85], [2.1, 5.1], [5.5, 5.35], [8.9, 5.1], [9, 0.85], [46.3, 0.85], [48.5, 1.5], [50.6, 3.7], [53, 5.7], [60, 5.8]]);
const eastFoot = steps([[-40, 5.7], [-26.8, 5.5], [-20.3, 0.9], [-15.6, 0.85], [-15.5, 3.2], [12, 3.2]]);
const northHead = (x) => (x > 27.1 ? 16.9 : 22.25);

const bend = ([p, c, q], t) => [0, 1].map((k) => (1 - t) ** 2 * p[k] + 2 * t * (1 - t) * c[k] + t ** 2 * q[k]);
const BENDS = {
  north: [[54, NORTH], [58.3, NORTH], TIP],
  east: [[EAST, -31.6], [EAST, -35], TIP],
};

/** Fins as { x, z, nx, nz, t, foot, head }; t runs from 0 on the straight part to 1 at the point. */
const FINS = (() => {
  const out = [];
  const straight = (list, make) => list.forEach((u) => out.push(make(u)));
  const north = (x) => ({ x, z: NORTH, nx: 0, nz: -1, t: 0, foot: northFoot(x), head: northHead(x) });
  straight(series(-10.7, -3.5, 0.335), north);
  straight(series(-3.2, 2, 0.305), north);
  straight(series(2.2, 53.9, 0.525), north);
  const east = (z) => ({ x: EAST, z, nx: 1, nz: 0, t: 0, foot: eastFoot(z), head: 17.05 });
  straight(series(-31.4, -20.2, 0.53), east);
  straight(series(-19.7, 10.3, 1.063), east);
  Object.entries(BENDS).forEach(([name, curve]) => {
    const n = name === 'north' ? 18 : 15;
    for (let i = 0; i <= n; i += 1) {
      const t = i / n;
      const [x, z] = bend(curve, t);
      const [xb, zb] = bend(curve, Math.min(1, t + 0.01));
      const [xa, za] = bend(curve, Math.max(0, t - 0.01));
      const l = Math.hypot(xb - xa, zb - za);
      const s = name === 'north' ? 1 : -1;
      out.push({ x, z, nx: (s * (zb - za)) / l, nz: (-s * (xb - xa)) / l, t, foot: 5.75, head: 16.95 });
    }
  });
  return out;
})();

/** Moves everything below the knee outwards, most of all at the point. */
function flare(geometry, t) {
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i += 1) {
    const k = Math.max(0, (KNEE - p.getY(i)) / (KNEE - FOOT)) * t ** 1.6;
    p.setX(i, p.getX(i) + FLARE[0] * k);
    p.setZ(i, p.getZ(i) + FLARE[1] * k);
  }
  geometry.computeVertexNormals();
  return geometry;
}

function curtain(kit, id) {
  const [low, high] = id === 'GF' ? [0, band(id)[1]] : band(id);
  FINS.forEach(({ x, z, nx, nz, t, foot, head }) => {
    // Upper and lower fins stand side by side and overlap a little, as on the elevations.
    [[foot, KNEE + 0.3, 0], [KNEE - 0.1, head, 0.115]].forEach(([from, to, shift]) => {
      const y0 = Math.max(from, low);
      const y1 = Math.min(to, high);
      if (y1 - y0 < 0.05) return;
      const g = new THREE.BoxGeometry(0.1, y1 - y0, 0.34, 1, 1, 1).toNonIndexed().rotateY(Math.atan2(nx, nz));
      kit.add('mat_podium_fin', flare(g.translate(x - nz * shift, (y0 + y1) / 2, z + nx * shift), t));
    });
  });
  // Rails tie the fins together, and arms carry them from the floors behind.
  const rail = (y, from, to) => {
    if (y < low || y >= high) return;
    kit.box('metal', from, to, y - 0.09, y + 0.09, NORTH + 0.2, NORTH + 0.36);
  };
  rail(6.9, -4, 54);
  rail(KNEE, -10.8, 54);
  rail(16.7, -10.8, 54);
  rail(22, -10.8, 27.2);
  [6.9, KNEE, 16.7].filter((y) => y >= low && y < high).forEach((y) => {
    kit.box('metal', EAST - 0.36, EAST - 0.2, y - 0.09, y + 0.09, y < KNEE - 1 ? -31.6 : -31.6, 10.4);
    Object.values(BENDS).forEach((curve) => {
      for (let i = 0; i < 8; i += 1) {
        const [a, b] = [bend(curve, i / 8), bend(curve, (i + 1) / 8)];
        const s = side(a, b);
        const inner = curve === BENDS.north ? 1 : -1;
        kit.add('metal', flare(s.box(0, s.length, 0.2 * -inner, 0.34 * -inner, y - 0.09, y + 0.09), (i + 0.5) / 8));
      }
    });
  });
  const y = LEVELS[id] - 0.3;
  if (['L1', 'L2', 'L3', 'L4'].includes(id)) {
    const wall = { L1: -31.4, L2: -31.4, L3: -29.24, L4: -27.4 }[id];
    [-3.5, 0.5, 8.5, 16.5, 24.5, 32.5, 40.5, 47].filter((x) => id !== 'L4' || x < 27).forEach((x) => kit.box('metal', x - 0.08, x + 0.08, y - 0.2, y, NORTH + 0.3, wall));
    if (id !== 'L4') series(-21, 10, 8).forEach((z) => kit.box('metal', 56.9, EAST - 0.3, y - 0.2, y, z - 0.08, z + 0.08));
  }
}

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

/* White panels of the upper floors. */

const PITCH = 2.54;
const WIDTH = 2.05;
/** Heights of neighbouring panels rise and fall in steps of half a metre, as on the elevation. */
const wave = (i) => {
  const k = ((i % 10) + 10) % 10;
  return (Math.abs(k - 5) - 2) * 0.508;
};
/** Panels that run on over all floors, before the stair and lift cores: [x0, x1]. */
const CORES = [[-3.4, 2.9], [-28.4, -22.2]];

function panels(kit, id) {
  const [low, high] = band(id);
  const [d0, d1] = [0.5, 0.62];
  sidesOf(id).forEach((s) => {
    if (s.length < 2.5) return;
    const slanted = Math.abs(s.nx) > 0.2 && Math.abs(s.nz) > 0.2;
    const front = s.nz < -0.9;
    // Places are counted along the street, so panels stand above each other on every floor.
    const [axis, anchor, pitch, rows] = slanted ? [null, 1.27, PITCH, 4] : Math.abs(s.nz) > 0.9 ? [0, 46.67, PITCH, 0] : [1, 30.25, 2.65, 2];
    const place = (u) => (axis === null ? u : s.at(u)[axis]);
    const [p0, p1] = [place(0), place(s.length)].sort((a, b) => a - b);
    const put = (a, b, y0, y1) => {
      const [u0, u1] = axis === null ? [a, b] : [a, b].map((v) => (v - s.a[axis]) / (s.b[axis] - s.a[axis]) * s.length).sort((m, n) => m - n);
      const [from, to] = [Math.max(y0, low), Math.min(y1, high)];
      if (to - from > 0.3) kit.add('white', s.box(u0, u1, d0, d1, from, to));
    };
    const cores = front ? CORES.filter(([a, b]) => a > p0 - 0.6 && b < p1 + 0.6) : [];
    cores.forEach(([a, b]) => put(a, b, 23.1, 37.42));
    for (let i = Math.ceil((p0 - anchor) / pitch - 0.35); anchor + i * pitch <= p1 + 0.35 * pitch; i += 1) {
      const c = anchor + i * pitch;
      const a = Math.max(p0, c - WIDTH / 2);
      const b = Math.min(p1, c + WIDTH / 2);
      if (b - a < 0.7 || cores.some(([m, n]) => b > m - 0.2 && a < n + 0.2)) continue;
      const top = 28.2 + (axis === 1 ? 0.8 : 0) + wave(-i + rows);
      // The podium curtain hides 4F on the street up to x 27; elsewhere the lower row starts there.
      const base = front && c < 27 ? 23.1 : 19.2;
      if (id !== 'L4') put(a, b, base, top);
      else put(a, b, base, high);
      put(a, b, top + 1.52, top + 8.72);
    }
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
    kit.add('metal', s.box(0, s.length, -0.14, -0.07, y + 1.05, y + 1.1));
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
      for (let k = 0; k <= n; k += 1) kit.add('metal', s.box(lerp(0.03, s.length - 0.03, k / n) - 0.03, lerp(0.03, s.length - 0.03, k / n) + 0.03, -0.12, 0.02, y, head));
      kit.add('metal', s.box(0, s.length, -0.12, 0, y + 1.05, y + 1.1));
    });
  });
}

/** Plates cut out of an elevation, [[across, y] rings with holes], standing `out` before a side. */
function cutout(kit, finish, shapes, along, from, to) {
  shapes.forEach(([ring, holes]) => {
    const shape = new THREE.Shape(ring.map(([u, y]) => new THREE.Vector2(u, y)));
    shape.holes = holes.map((h) => new THREE.Path(h.map(([u, y]) => new THREE.Vector2(u, y))));
    const g = new THREE.ExtrudeGeometry(shape, { depth: to - from, bevelEnabled: false });
    kit.add(finish, along === 'x' ? g.translate(0, 0, from) : g.rotateY(-Math.PI / 2).translate(to, 0, 0));
  });
}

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
        const gate = id === 'SB' && Math.abs(s.nz) > 0.9 && Math.abs(a[1] + 31.4) < 0.3 ? RAMP.map((x) => Math.abs(x - a[0])).sort((p, q) => p - q) : [0, 0];
        [[0, gate[0]], [gate[1], s.length]].filter(([u0, u1]) => u1 > u0).forEach(([u0, u1]) => kit.add(finish, s.box(u0, u1, o0, o1, y, top)));
      });
    });
    (PLAN[id].cols ?? []).forEach((c) => column(kit, finish, c, y, top));
    return kit;
  }

  if (id === 'RF') {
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
  curtain(kit, id);
  if (['L4', 'L5', 'L6', 'L7'].includes(id)) panels(kit, id);
  if (['L2', 'L3', 'L4'].includes(id)) parkingBridge(kit, id);
  // Panel with the letters over the emergency entrance, and the band below it.
  if (id === 'L2') {
    kit.box('white', EAST - 0.6, EAST, 10.8, 15.4 - DECK, 10.6, 27.2);
  }
  if (id === 'L3') {
    kit.box('white', EAST - 0.6, EAST, 15.4 - DECK, 17.15, 10.6, 27.2);
    cutout(kit, 'signRed', PLAN.ugd, 'z', EAST + 0.02, EAST + 0.2);
  }
  if (id === 'L1') kit.box('white', EAST - 1.65, EAST + 1.4, 6.05, 8.4, 10.6, 27.2);
  // The sides without an elevation carry the same fins before their glazing.
  if (['L1', 'L2', 'L3'].includes(id)) {
    sidesOf(id).filter((s) => (s.nz > 0.9 || s.nx < -0.9) && s.length > 6).forEach((s) => s.runs.filter(([k, a, b]) => k !== 'c' && b - a > 2).forEach(([, a, b]) => {
      for (let u = a + 0.3; u < b - 0.1; u += 0.62) kit.add('mat_podium_fin', s.box(u - 0.05, u + 0.05, 0.12, 0.42, y, LEVELS[next(id)] - DECK));
    }));
  }
  return kit;
}

const area = (ring) => ring.reduce((sum, [x, z], i) => {
  const [nx, nz] = ring[(i + 1) % ring.length];
  return sum + (x * nz - nx * z) / 2;
}, 0);

/* Car park: open decks between white bands, with the ribbon of the elevation on the street side. */

const BANDS = { PG: [], P1: [[6.2, 8.6]], P2: [[11, 13.3]], P3: [[13.8, 15.7], [16.2, 18.5]], P4: [[20.1, 21.7]] };

function parkingFloor(pid) {
  const id = PARKING[pid];
  const kit = new Kit();
  const rand = seeded(800 + pid.charCodeAt(1));
  const y = LEVELS[id];
  const { plate: plates, holes = [], cols, cars = [], ramps = [] } = PLAN[pid];

  if (pid === 'PSB') {
    plates.forEach(([ring]) => {
      kit.add('mat_semibasement', plate(ring, y - 0.3, y));
      ring.forEach((a, i) => {
        const s = side(a, ring[(i + 1) % ring.length]);
        const inner = area(ring) > 0 ? -1 : 1;
        kit.add('mat_semibasement', s.box(0, s.length, Math.min(0, inner * 0.3), Math.max(0, inner * 0.3), y, GROUND));
      });
    });
    cols.forEach((c) => column(kit, 'mat_semibasement', c, y, GROUND));
    return kit;
  }

  const top = LEVELS[next(id)] - 0.45;
  plates.forEach(([ring]) => kit.add('mat_parking_slab', plate(ring, pid === 'PG' ? 0.05 : y - 0.45, y, holes)));
  plates.forEach(([ring]) => kit.add('hallFloor', plate(inset(ring, 0.4), y, y + 0.03, holes)));
  cols.forEach((c) => column(kit, 'mat_parking_slab', c, y, top));
  // Lift and stair cores, from the walls of the plan.
  kit.box('mat_parking_core', -51.7, -43.9, y, top, 1.9, 8.3);
  kit.box('mat_parking_core', -43.7, -35.8, y, top, -31.2, -25.2);
  // Glazed lobby on the street side.
  if (pid !== 'PG') kit.box('metal', -35.2, -19.4, y - 0.46, y, -31.62, -31.46);
  kit.box('glass', -35.2, -19.5, y + 0.03, top, -31.4, -31.34);
  series(-35.2, -19.4, 1.3).forEach((x) => kit.box('metal', x - 0.03, x + 0.03, y, top, -31.5, -31.3));
  kit.box('glass', -35.6, -19.6, y + 0.03, top, -25.05, -25);

  const outside = [
    [[-43.95, -32.5], [-52.9, -32.5]], [[-52.9, -32.5], [-52.9, 9.4]], [[-52.9, 9.4], [-43.6, 9.4]], [[-43.6, 8.4], [-19.15, 8.4]], [[-18.3, 7.4], [-18.3, -24.4]],
  ];
  BANDS[pid].forEach(([y0, y1]) => outside.forEach(([a, b], i) => {
    if (i === 4 && ['P2', 'P3', 'P4'].includes(pid)) b = [-18.3, -23.6];
    // Seen from above these sides run the other way round, so outwards is on the right.
    const s = side(b, a);
    kit.add('white', s.box(-0.1, s.length + 0.1, -0.22, 0, y0, y1));
  }));
  // Arms and railings behind the bands.
  plates.forEach(([ring]) => ring.forEach((a, i) => {
    const s = side(a, ring[(i + 1) % ring.length]);
    if (s.length < 3 || pid === 'PG') return;
    const inner = area(ring) > 0 ? -1 : 1;
    [0.4, 0.75, 1.1].forEach((h) => kit.add('steel', s.box(0, s.length, inner * 0.12 - 0.025, inner * 0.12 + 0.025, y + h - 0.025, y + h + 0.025)));
    series(0.5, s.length - 0.3, 2.4).forEach((u) => kit.add('steel', s.box(u - 0.03, u + 0.03, inner * 0.12 - 0.03, inner * 0.12 + 0.03, y, y + 1.1)));
  }));
  if (PLAN.ribbon[pid]) {
    cutout(kit, 'white', PLAN.ribbon[pid], 'x', -32.5, -32.26);
    series(-42.5, -16.5, 4.3).forEach((x) => kit.box('metal', x - 0.05, x + 0.05, y + 0.1, y + 0.2, -32.3, -31.4));
  }
  if (pid === 'P2') {
    cutout(kit, 'sign', PLAN.poliklinik, 'x', -32.72, -32.52);
    // Letters over the opening of the ribbon hold on to a rail.
    kit.box('metal', -28, -24, 11.85, 11.93, -32.54, -32.5);
  }
  // Ramps between the decks.
  if (pid !== 'P4') {
    const up = LEVELS[next(id)];
    [[-51.3, -44.05], [-26.95, -19.7]].forEach(([a, b]) => kit.add('mat_parking_slab', upright([[-3.6, y], [-14.48, up], [-14.48, up - 0.3], [-4.4, y]], a, b)));
  }
  // Battens hang over the pools of light in the floor texture, which repeats on the same grid.
  const [stepX, stepZ] = LAMP_GRID;
  for (let x = -8.5 * stepX; x < -21; x += stepX) for (let z = -3.5 * stepZ; z < 6; z += stepZ) kit.box('led', x - 0.07, x + 0.07, top - 0.12, top - 0.05, z - 0.8, z + 0.8);
  const parked = cars.map(([x, z, turn]) => ({ x, y: y + 0.03, z, turn: THREE.MathUtils.degToRad(turn) }));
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
