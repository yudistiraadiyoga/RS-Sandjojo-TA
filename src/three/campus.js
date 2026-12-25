/** The campus around the hospital, drawn from the polygons of the master plan. */

import * as THREE from 'three';
import { block, boxRing, grow, inset, ringArea, roundedRing, series, slab, within } from './shapes.js';
import { seeded } from './textures.js';

const CURB = 0.13;
const LAWN = 0.27;
/** Where the bays of the hall meet, as a part of its length. */
const BAYS = [0, 0.139, 0.366, 0.611, 0.837, 1];

/** Seats of the plaza: outer and inner edge of the bowl, from the lines of the master plan. */
const BOWL = {
  outer: [[-118.4, 80], [-115.6, 77.6], [-108.5, 74.4], [-104.9, 74.8], [-93.4, 84.8], [-91.9, 87.5], [-91.9, 103.1], [-93.4, 105.6], [-104.9, 115.9], [-108.5, 116.4], [-115.6, 113], [-118.4, 110.2]],
  inner: [[-115.4, 82.5], [-112.9, 80.6], [-107.9, 78.6], [-106.4, 78.9], [-98.9, 86.6], [-98.1, 88.6], [-98.1, 102], [-98.9, 103.9], [-106.4, 111.8], [-107.9, 112.1], [-112.9, 110], [-115.4, 107.8]],
};
const STAGE = [[-141, 93.1], [-134.4, 92], [-127.1, 88.9], [-118.8, 86], [-114.9, 86.4], [-109.1, 88.1], [-104.1, 90.8], [-99.9, 91.6], [-99.9, 99.1], [-104.1, 100.1], [-114.9, 104.8], [-118.8, 105], [-127.1, 101.9], [-134.4, 99.1], [-141, 98.1]];

/** A planter: kerb around it, soil inside. `y` is the ground it stands on. */
function planter({ ring, holes, soil }, y, height, out) {
  out.curb.push(slab(ring, y - 0.2, y + height, holes));
  soil.forEach((s) => out.grass.push(slab(s, y, y + height + 0.05)));
}

/** Random places inside a ring. */
function spread(area, perSquareMetre, rand) {
  const xs = area.map(([x]) => x);
  const zs = area.map(([, z]) => z);
  const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  const want = Math.max(1, Math.round(Math.abs(ringArea(area)) * perSquareMetre));
  const found = [];
  for (let tries = 0; found.length < want && tries < want * 30; tries += 1) {
    const p = [x0 + rand() * (x1 - x0), z0 + rand() * (z1 - z0)];
    if (within(p, area)) found.push(p);
  }
  return found;
}

/**
 * @param {object} plan src/config/masterPlan.js
 * @param {{campus: number[], hall: {ring: number[][], height: number}}} masses heights, which the drawing does not give
 * @param {object} field open ground that stays free of scattered trees
 */
export function campusParts(plan, masses, field) {
  const rand = seeded(1207);
  const out = { curb: [], grass: [], paving: [], lane: [], model: [], asphalt: [] };
  const trees = [];
  const hedges = [];
  const solids = [...plan.buildings.map((b) => b.ring), masses.hall.ring];

  plan.lawns.forEach((ring) => {
    out.curb.push(slab(ring, -0.2, LAWN - 0.06));
    const turf = inset(ring, 0.25);
    if (turf) out.grass.push(slab(turf, 0, LAWN));
    spread(inset(ring, 4) ?? ring, 0.0062, rand)
      .filter((p) => !within(p, boxRing(grow(field.path.box, 6))))
      .filter((p) => !solids.some((s) => within(p, inset(s, -5) ?? s)))
      .forEach((p) => trees.push([...p, LAWN]));
  });
  plan.beds.forEach((bed) => {
    planter(bed, CURB, 0.42, out);
    bed.soil.forEach((soil) => {
      spread(soil, 0.45, rand).forEach((p) => hedges.push([...p, CURB + 0.4]));
      if (Math.abs(ringArea(soil)) > 7) spread(soil, 0.03, rand).forEach((p) => trees.push([...p, CURB + 0.4]));
    });
  });

  // Campus blocks as plain volumes with floor lines.
  const volume = ({ ring, holes = [] }, height) => {
    out.model.push(slab(ring, 0, height, holes));
    const wide = inset(ring, -0.3);
    const cores = holes.map((h) => inset(h, 0.3)).filter(Boolean);
    series(3.8, height - 1, 3.8).forEach((y) => out.model.push(slab(wide, y, y + 0.35, cores)));
  };
  plan.buildings.forEach((b, i) => volume(b, masses.campus[i]));
  // The hall is drawn in five bays; their folded roof is only a guess.
  const { ring: [a, b, c, d], height } = masses.hall;
  volume(masses.hall, height);
  const along = (p, q, t) => [THREE.MathUtils.lerp(p[0], q[0], t), THREE.MathUtils.lerp(p[1], q[1], t)];
  BAYS.slice(1).forEach((to, i) => {
    const from = BAYS[i];
    [[from, (from + to) / 2], [(from + to) / 2, to]].forEach(([t0, t1], half) => {
      const edge = [along(a, d, t0), along(b, c, t0), along(b, c, t1), along(a, d, t1)];
      const roof = slab(edge, height, height + 0.4);
      const { position } = roof.attributes;
      const ridge = half ? t0 : t1;
      const z0 = along(a, d, ridge)[1];
      const run = Math.abs(along(a, d, t1)[1] - along(a, d, t0)[1]);
      for (let k = 0; k < position.count; k += 1) {
        position.setY(k, position.getY(k) + 2.6 * Math.max(0, 1 - Math.abs(position.getZ(k) - z0) / run));
      }
      roof.computeVertexNormals();
      out.model.push(roof);
    });
  });

  // Seats around the plaza, and the wide steps north of it.
  const mix = (t) => BOWL.outer.map(([x, z], i) => [THREE.MathUtils.lerp(BOWL.inner[i][0], x, t), THREE.MathUtils.lerp(BOWL.inner[i][1], z, t)]);
  for (let k = 0; k < 7; k += 1) out.paving.push(slab([...mix(k / 7), ...mix((k + 1) / 7).reverse()], 0, CURB + 0.3 * (k + 1)));
  out.curb.push(slab(STAGE, 0, CURB + 0.18));
  for (let k = 0; k < 8; k += 1) out.paving.push(block([-101.2 + k * 0.95, 37, -100.25 + k * 0.95, 57.5], 0, CURB + 0.16 * (k + 1)));

  return { parts: out, trees, hedges };
}

/** Mown pitch with thin lines, a path around it and rows of trees outside the path. */
export function sportsField({ pitch: [x0, z0, x1, z1], path, trees: rows }) {
  const out = { grass: [], turf: [], marking: [], paving: [], curb: [] };
  const top = LAWN + 0.03;
  const { box, width, radius } = path;
  const outer = roundedRing(box, radius);
  const inner = roundedRing(grow(box, -width), radius - width);
  out.paving.push(slab(outer, LAWN - 0.1, top + 0.01, [inner]));
  out.curb.push(slab(roundedRing(grow(box, 0.14), radius + 0.14), LAWN - 0.1, top + 0.03, [outer]), slab(inner, LAWN - 0.1, top + 0.03, [roundedRing(grow(box, -width - 0.14), radius - width - 0.14)]));

  const STRIPES = 13;
  const deep = (z1 - z0) / STRIPES;
  for (let i = 0; i < STRIPES; i += 1) out[i % 2 ? 'grass' : 'turf'].push(block([x0 - 2.5, z0 + i * deep, x1 + 2.5, z0 + (i + 1) * deep], LAWN - 0.1, 0.13));

  const LINE = 0.06; // half the width of a line
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  const line = (b) => out.marking.push(block(b, top, 0.015));
  const frame = ([a, b, c, d]) => [[a, b, c, b], [a, d, c, d], [a, b, a, d], [c, b, c, d]].forEach((l) => line(grow(l, LINE)));
  const circle = (x, z, r, from = 0, to = Math.PI * 2) => {
    const n = Math.max(8, Math.round((to - from) * 14));
    const arc = (q) => Array.from({ length: n + 1 }, (_, i) => [x + Math.cos(from + ((to - from) * i) / n) * q, z + Math.sin(from + ((to - from) * i) / n) * q]);
    out.marking.push(slab([...arc(r + LINE), ...arc(r - LINE).reverse()], top, top + 0.015));
  };
  frame([x0, z0, x1, z1]);
  line(grow([x0, cz, x1, cz], LINE));
  circle(cx, cz, 7);
  circle(cx, cz, 0.12);
  [[z0, 1], [z1, -1]].forEach(([z, s]) => {
    [[13, 11], [6, 4]].forEach(([half, reach]) => frame([cx - half, Math.min(z, z + s * reach), cx + half, Math.max(z, z + s * reach)]));
    const dip = Math.acos(3 / 7);
    circle(cx, z + s * 8, 7, s * (Math.PI / 2) - dip, s * (Math.PI / 2) + dip);
    // Goal frame.
    [-2.5, 2.5].forEach((x) => out.marking.push(block([cx + x - 0.05, z - 0.05, cx + x + 0.05, z + 0.05], top, 2)));
    out.marking.push(block([cx - 2.55, z - 0.05, cx + 2.55, z + 0.05], top + 2, 0.1));
  });

  const [left, right] = rows.inner;
  const [near, far] = rows.ends;
  const trees = [
    ...series(near + 4, far - 3, rows.step).flatMap((z) => [[left, z], [right, z]]),
    ...series(left + 3, right - 3, rows.step).map((x) => [x, far]),
  ];
  return { parts: out, trees: trees.map(([x, z]) => [x, z, LAWN]) };
}

/** Lot of Gedung FK: ring drive, ramps to the parking floor and to the drop-off, planters and pond. */
export function facultyLot({ faculty: lot }) {
  const rand = seeded(311);
  const out = { curb: [], grass: [], paving: [], lane: [], model: [], asphalt: [] };
  const hedges = [];
  const TOP = 0.74;
  const RAMPS = [[1, 37.8, 16.9, 43.1, 'down'], [39.9, 37.8, 56.1, 43.1, 'up']];
  const hole = ([x0, z0, x1, z1]) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];

  out.lane.push(slab([[-9.3, 36], [68.6, 36], [68.6, 84.3], [-9.3, 84.3]], -0.3, CURB + 0.03, RAMPS.map(hole)));
  const slope = (x0, x1, z0, z1, y0, y1) => {
    const s = new THREE.Shape([[x0, y0], [x1, y1], [x1, y1 - 0.3], [x0, y0 - 0.3]].map(([x, y]) => new THREE.Vector2(x, y)));
    return new THREE.ExtrudeGeometry(s, { depth: z1 - z0, bevelEnabled: false }).translate(0, 0, z0);
  };
  const LOW = -2.5;
  out.asphalt.push(slope(1, 16.9, 37.8, 43.1, CURB, LOW), slope(39.9, 56.1, 37.8, 43.1, LOW, CURB));
  RAMPS.forEach(([x0, z0, x1, z1]) => out.curb.push(block([x0, z0 - 0.2, x1, z0], LOW - 0.6, 3.6), block([x0, z1, x1, z1 + 0.2], LOW - 0.6, 3.6)));

  // Raised court between the two wings, and the platform of the drop-off with a ramp on both sides.
  out.paving.push(
    block([-1.4, 43.3, 59, 75.2], -0.2, TOP + 0.2), block([17.2, 37.8, 39.6, 43.3], -0.2, TOP + 0.2), block([13.6, 75.2, 44.4, 80.9], -0.2, TOP + 0.2)
  );
  out.lane.push(slope(1.5, 13.6, 75.6, 80.9, CURB, TOP), slope(44.4, 56.3, 75.6, 80.9, TOP, CURB));

  const plant = (bed, y, height, density) => {
    planter(bed, y, height, out);
    bed.soil.forEach((soil) => spread(soil, density, rand).forEach((p) => hedges.push([...p, y + height])));
  };
  lot.belts.forEach((bed) => plant(bed, CURB, TOP + 0.3, 0.7));
  // The first bed lies beside the ring drive, the others stand on the raised court.
  lot.beds.forEach((bed, i) => plant(bed, i ? 0.8 : CURB, 0.42, 0.5));
  lot.terraces.forEach((bed, i) => plant(bed, 0, 0.75 - i * 0.3, 0.45));
  plant(lot.strip, CURB, 0.3, 0.3);
  out.curb.push(slab(lot.island, 0, 1.12));

  return {
    parts: out,
    hedges,
    trees: [[24.1, 41.8, 1.2], [33.1, 41.9, 1.2], [28.7, 46.2, 1.2], [32.8, 51.5, 1.2], ...series(48, 80, 8).map((z) => [66.6, z, 0.4]), ...series(-6, 54, 10).map((x) => [x, 82.4, 0.7])],
    water: slab(lot.pond, 1, 1.17),
  };
}
