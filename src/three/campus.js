/** The campus around the hospital, drawn from the polygons of the master plan. */

import * as THREE from 'three';
import { block, boxRing, grow, inset, ringArea, roundedRing, series, slab, within } from './shapes.js';
import { seeded } from './textures.js';

const CURB = 0.13;
const LAWN = 0.27;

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
 * @param {{campus: number[], center: object[]}} masses heights of the campus blocks, which the drawing does not give, and blocks it leaves out
 * @param {{ring: number[][]}} field ground that stays free of scattered trees
 * @param {number[][]} openings boxes where the ground is drawn by something else
 */
export function campusParts(plan, masses, field, openings) {
  const rand = seeded(1207);
  const out = { curb: [], grass: [], paving: [], lane: [], model: [], asphalt: [], marking: [] };
  const trees = [];
  const hedges = [];
  const blocks = [...plan.buildings.map((b, i) => ({ ...b, height: masses.campus[i] })), ...masses.center];
  const solids = [...blocks.map((b) => b.ring), field.ring];

  plan.lawns.forEach((ring) => {
    out.curb.push(slab(ring, -0.2, LAWN - 0.06));
    const turf = inset(ring, 0.25);
    if (turf) out.grass.push(slab(turf, 0, LAWN));
    spread(inset(ring, 4) ?? ring, 0.0062, rand)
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

  // Streets with their kerbs and medians. The campus is one plate, open where the ramps go down.
  const { streets, forecourt } = plan;
  const lift = CURB + 0.03;
  out.asphalt.push(slab(streets.outline, -0.36, 0.04, [...streets.islands, streets.kerb]));
  out.paving.push(slab(streets.kerb, -0.3, CURB, openings.map(boxRing)), ...streets.footpaths.map(({ ring, holes }) => slab(ring, -0.3, CURB, holes)));
  streets.medians.forEach((ring) => {
    out.curb.push(slab(ring, -0.2, LAWN - 0.06));
    out.grass.push(slab(inset(ring, 0.25), 0, LAWN));
  });
  const paint = (ring, y, holes) => out.marking.push(slab(ring, y, y + 0.012, holes));
  streets.edges.forEach(({ ring, holes }) => paint(ring, 0.045, holes));
  streets.dashes.forEach(([x0, z0, x1, z1]) => {
    const k = 0.06 / Math.hypot(x1 - x0, z1 - z0);
    const [a, b] = [(z1 - z0) * k, (x0 - x1) * k];
    paint([[x0 + a, z0 + b], [x1 + a, z1 + b], [x1 - a, z1 - b], [x0 - a, z0 - b]], 0.045);
  });

  // Lanes in front of the hospital and the parking building.
  out.lane.push(slab(forecourt.lane, -0.2, lift));
  out.curb.push(...forecourt.islands.map((ring) => slab(ring, 0, lift + 0.12)));
  forecourt.arrows.forEach((ring) => paint(ring, lift));
  forecourt.plots.forEach((plot) => {
    planter(plot, CURB, 0.2, out);
    plot.soil.forEach((soil) => spread(soil, 0.5, rand).forEach((p) => hedges.push([...p, CURB + 0.2])));
  });

  // Campus blocks as plain volumes with floor lines.
  blocks.forEach(({ ring, holes = [], height, storeys = series(3.8, height - 1, 3.8) }) => {
    out.model.push(slab(ring, 0, height, holes));
    const wide = inset(ring, -0.3);
    const cores = holes.map((h) => inset(h, 0.3)).filter(Boolean);
    storeys.forEach((y) => out.model.push(slab(wide, y, y + 0.35, cores)));
  });

  // Seats around the plaza, and the wide steps north of it.
  const mix = (t) => BOWL.outer.map(([x, z], i) => [THREE.MathUtils.lerp(BOWL.inner[i][0], x, t), THREE.MathUtils.lerp(BOWL.inner[i][1], z, t)]);
  for (let k = 0; k < 7; k += 1) out.paving.push(slab([...mix(k / 7), ...mix((k + 1) / 7).reverse()], 0, CURB + 0.3 * (k + 1)));
  out.curb.push(slab(STAGE, 0, CURB + 0.18));
  for (let k = 0; k < 8; k += 1) out.paving.push(block([-101.2 + k * 0.95, 37, -100.25 + k * 0.95, 57.5], 0, CURB + 0.16 * (k + 1)));

  return { parts: out, trees, hedges };
}

/** Outline of a running track, `out` metres outside its inner kerb. */
function trackRing({ center: [x, z], radius, straight }, out = 0, steps = 48) {
  const r = radius + out;
  const bend = (from, side) => Array.from({ length: steps + 1 }, (_, i) => {
    const a = from + (Math.PI * i) / steps;
    return [x + Math.cos(a) * r, z + side * (straight / 2) + Math.sin(a) * r];
  });
  return [...bend(0, 1), ...bend(Math.PI, -1)];
}

/** The field of the master plan with its mown bands, and on it a football pitch inside a 200 m track. */
export function sportsField({ ring, bands, track, pitch }) {
  const out = { grass: [], turf: [], track: [], marking: [], curb: [] };
  const [a, b, , d] = ring;
  const wide = Math.hypot(b[0] - a[0], b[1] - a[1]);
  // Everything is laid out from the north-west corner, then turned onto the outline of the plan.
  const across = new THREE.Vector3(b[0] - a[0], 0, b[1] - a[1]).normalize();
  const down = new THREE.Vector3(d[0] - a[0], 0, d[1] - a[1]).normalize();
  const onSite = new THREE.Matrix4().makeBasis(across, new THREE.Vector3(0, 1, 0), down).setPosition(a[0], 0, a[1]);
  const put = (name, geometry) => out[name].push(geometry.applyMatrix4(onSite));

  out.curb.push(slab(ring, 0, LAWN - 0.04, [inset(ring, 0.3)]));
  bands.slice(1).forEach((to, i) => {
    const edge = 0.3;
    put(i % 2 ? 'grass' : 'turf', block([edge, i ? bands[i] : edge, wide - edge, i === bands.length - 2 ? to - edge : to], 0, LAWN));
  });

  const { center: [x, z], radius, straight, lanes, lane } = track;
  const ground = LAWN + 0.03;
  const LINE = 0.05; // half the width of a line, a little over the real 5 cm so that it shows from afar
  const mark = (geometry) => put('marking', geometry);
  const line = (box) => mark(block(box, ground, 0.015));
  const half = straight / 2;
  put('track', slab(trackRing(track, lanes * lane + 0.3), 0, ground, [trackRing(track)]));
  put('curb', slab(trackRing(track), 0, ground + 0.05, [trackRing(track, -0.2)]));
  put('grass', slab(trackRing(track, -0.2), 0, ground - 0.01));
  for (let n = 1; n <= lanes; n += 1) mark(slab(trackRing(track, n * lane + LINE), ground, ground + 0.015, [trackRing(track, n * lane - LINE)]));

  // Races turn anticlockwise and finish at the north end of the east straight.
  line([x + radius, z - half - LINE * 2, x + radius + lanes * lane, z - half + LINE * 2]);
  // Starts of one lap: each lane begins as far into the first bend as its own bends are longer.
  const run = (n) => radius + (n ? n * lane + 0.2 : 0.295);
  for (let n = 1; n < lanes; n += 1) {
    const turn = -(2 * Math.PI * (run(n) - run(0))) / run(n);
    const at = (r, side) => [x + Math.cos(turn) * r - Math.sin(turn) * side, z - half + Math.sin(turn) * r + Math.cos(turn) * side];
    const [r0, r1] = [radius + n * lane, radius + (n + 1) * lane];
    mark(slab([at(r0, -LINE), at(r1, -LINE), at(r1, LINE), at(r0, LINE)], ground, ground + 0.015));
  }

  // The pitch, its goals to the north and south.
  const [side, end] = [pitch.width / 2, pitch.length / 2];
  const frame = ([x0, z0, x1, z1]) => [[x0, z0, x1, z0], [x0, z1, x1, z1], [x0, z0, x0, z1], [x1, z0, x1, z1]].forEach((l) => line(grow(l, LINE)));
  const circle = (cz, r, from = 0, to = Math.PI * 2) => {
    const n = Math.max(8, Math.round((to - from) * 10));
    const arc = (q) => Array.from({ length: n + 1 }, (_, i) => [x + Math.cos(from + ((to - from) * i) / n) * q, cz + Math.sin(from + ((to - from) * i) / n) * q]);
    mark(slab([...arc(r + LINE), ...arc(Math.max(0.01, r - LINE)).reverse()], ground, ground + 0.015));
  };
  frame([x - side, z - end, x + side, z + end]);
  line(grow([x - side, z, x + side, z], LINE));
  circle(z, pitch.circle);
  circle(z, 0.15);
  const [goal, high] = [pitch.goal[0] / 2, pitch.goal[1]];
  const DEEP = 1;
  [1, -1].forEach((s) => {
    const at = z - s * end;
    const box = (x0, z0, x1, z1) => [Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1)];
    [pitch.area, pitch.goalArea].forEach(([w, reach]) => frame(box(x - w / 2, at, x + w / 2, at + s * reach)));
    circle(at + s * pitch.spot, 0.15);
    const back = at - s * DEEP;
    const bar = (b, y, height, r) => mark(block(grow(b, r), ground + y, height));
    [x - goal, x + goal].forEach((post) => {
      bar([post, at, post, at], 0, high, 0.06);
      bar([post, back, post, back], 0, high * 0.8, 0.03);
      [0.5, 1, high * 0.8].forEach((y) => bar(box(post, at, post, back), y, 0.02, 0.01));
    });
    bar([x - goal, at, x + goal, at], high, 0.12, 0.06);
    // The net, in meshes wide enough to read as one.
    [0.03, 0.5, 1, high * 0.8].forEach((y) => bar([x - goal, back, x + goal, back], y, 0.02, 0.01));
    series(x - goal, x + goal + 0.01, goal / 5).forEach((post) => bar([post, back, post, back], 0, high * 0.8, 0.01));
  });
  return { parts: out };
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
