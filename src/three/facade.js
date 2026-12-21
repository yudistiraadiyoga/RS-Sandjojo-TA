/**
 * Architectural detail around the plain shapes of the .glb: mullions, slab joints, fins, balustrades,
 * canopies, plant screens and parking equipment. Everything is measured off the walls and boxes of
 * the model, so it stays in place when the .glb is replaced by one with the same material names.
 * Indicative only: sizes and patterns here are not taken from the working drawings.
 */

import * as THREE from 'three';
import { block, grow, series } from './shapes.js';
import { LAMP_GRID, seeded } from './textures.js';
import { carParts } from './vehicles.js';
import { vary } from './vegetation.js';

const BAY = 4;
const BALUSTRADE = 1.1;

/** Upright faces of a mesh as runs { nx, nz, d, u0, u1, y0, y1 }: u along the wall, d its offset. */
export function wallRuns(geometry) {
  const pos = geometry.attributes.position;
  const { index } = geometry;
  const count = index ? index.count : pos.count;
  const groups = new Map();
  const p = [0, 1, 2].map(() => new THREE.Vector3());
  const n = new THREE.Vector3();
  const e = new THREE.Vector3();
  for (let i = 0; i < count; i += 3) {
    p.forEach((v, k) => v.fromBufferAttribute(pos, index ? index.getX(i + k) : i + k));
    n.subVectors(p[1], p[0]).cross(e.subVectors(p[2], p[0])).normalize();
    if (!(Math.abs(n.y) < 0.1)) continue;
    const along = p.map((v) => v.x * n.z - v.z * n.x);
    const ys = p.map((v) => v.y);
    const run = {
      nx: n.x, nz: n.z, d: p[0].x * n.x + p[0].z * n.z,
      u0: Math.min(...along), u1: Math.max(...along), y0: Math.min(...ys), y1: Math.max(...ys),
    };
    const key = [run.nx * 50, run.nz * 50, run.d * 20, run.y0 * 20, run.y1 * 20].map(Math.round).join();
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(run);
  }
  return [...groups.values()].flatMap((runs) => {
    runs.sort((a, b) => a.u0 - b.u0);
    const out = [];
    runs.forEach((r) => {
      const last = out.at(-1);
      if (last && r.u0 < last.u1 + 0.02) last.u1 = Math.max(last.u1, r.u1);
      else out.push({ ...r });
    });
    return out;
  });
}

/** Box on a wall run, from u0 to u1 along it and from out0 to out1 in front of it. */
function onWall(run, u0, u1, out0, out1, y0, y1) {
  const u = (u0 + u1) / 2;
  const out = run.d + (out0 + out1) / 2;
  return new THREE.BoxGeometry(u1 - u0, y1 - y0, out1 - out0)
    .toNonIndexed()
    .rotateY(Math.atan2(run.nx, run.nz))
    .translate(run.nz * u + run.nx * out, (y0 + y1) / 2, -run.nx * u + run.nz * out);
}

/** The separate boxes merged into one mesh of the .glb, which exports 28 vertices for each. */
export function boxesOf(geometry) {
  const pos = geometry.attributes.position;
  const v = new THREE.Vector3();
  const out = [];
  for (let i = 0; i + 27 < pos.count; i += 28) {
    const box = new THREE.Box3();
    for (let k = i; k < i + 28; k += 1) box.expandByPoint(v.fromBufferAttribute(pos, k));
    out.push(box);
  }
  return out;
}

const upright = (x, z, r, y0, y1) => new THREE.CylinderGeometry(r, r, y1 - y0, 8).toNonIndexed().translate(x, (y0 + y1) / 2, z);

/** Frame of a glazed bridge: chords along the edges, ribs every 3.6 m and slim diagonals. */
export function bridgeFrame({ min, max }) {
  const parts = [];
  const long = max.x - min.x > max.z - min.z;
  const [from, to] = long ? [min.x, max.x] : [min.z, max.z];
  const sides = long ? [min.z, max.z] : [min.x, max.x];
  const place = (a0, a1, s0, s1, y, h) => parts.push(block(long ? [a0, s0, a1, s1] : [s0, a0, s1, a1], y, h));
  sides.forEach((s) => {
    [min.y - 0.12, max.y - 0.16].forEach((y) => place(from, to, s - 0.13, s + 0.13, y, 0.28));
  });
  const n = Math.max(2, Math.round((to - from) / 3.6));
  for (let i = 0; i <= n; i += 1) {
    const a = THREE.MathUtils.lerp(from, to, i / n);
    sides.forEach((s) => place(a - 0.07, a + 0.07, s - 0.16, s + 0.16, min.y, max.y - min.y));
    place(a - 0.07, a + 0.07, sides[0], sides[1], max.y, 0.14);
    if (i === n) continue;
    const b = THREE.MathUtils.lerp(from, to, (i + 1) / n);
    const h = max.y - min.y;
    sides.forEach((s) => {
      const rod = new THREE.BoxGeometry(Math.hypot(b - a, h), 0.07, 0.07).toNonIndexed();
      rod.rotateZ((i % 2 ? 1 : -1) * Math.atan2(h, b - a));
      if (!long) rod.rotateY(Math.PI / 2);
      parts.push(rod.translate(long ? (a + b) / 2 : s, min.y + h / 2, long ? s : (a + b) / 2));
    });
  }
  return parts;
}

/** Collects geometries per finish. */
class Kit {
  constructor() {
    this.parts = new Map();
  }

  add(finish, ...geometries) {
    if (!this.parts.has(finish)) this.parts.set(finish, []);
    this.parts.get(finish).push(...geometries);
  }
}

function glazing(kit, runs) {
  runs.filter((r) => r.u1 - r.u0 > 2.2 && r.y1 - r.y0 > 2).forEach((r) => {
    // Caps stand on the same 4 m grid as the rooms drawn behind the glass.
    series(Math.ceil((r.u0 + 0.2) / BAY) * BAY, r.u1 - 0.2, BAY).forEach((u) => {
      kit.add('metal', onWall(r, u - 0.05, u + 0.05, -0.02, 0.15, r.y0, r.y1));
    });
    kit.add('metal', onWall(r, r.u0, r.u1, -0.02, 0.09, r.y0 + 0.9, r.y0 + 0.98));
  });
}

function slabEdges(kit, runs, { lit }) {
  const outer = runs.filter((r) => r.u1 - r.u0 > 5 && r.y1 - r.y0 > 0.25 && r.y1 - r.y0 < 1.3);
  outer.forEach((r) => {
    // A dark joint where two storeys meet, and a drip edge that throws a crisp line of shade.
    kit.add('metal', onWall(r, r.u0, r.u1, -0.04, 0.035, r.y1 - 0.05, r.y1 + 0.01));
    kit.add('white', onWall(r, r.u0 - 0.06, r.u1 + 0.06, -0.04, 0.11, r.y0 + 0.01, r.y0 + 0.1));
  });
  if (!lit) return;
  const top = Math.max(...outer.map((r) => r.y1));
  outer.filter((r) => r.y1 > top - 0.1).forEach((r) => {
    kit.add('led', onWall(r, r.u0 + 0.6, r.u1 - 0.6, -0.42, -0.34, r.y0 - 0.06, r.y0 - 0.01));
  });
}

/** Slim baguettes of uneven length between the main fins, tied by two thin rails. */
function finRows(kit, boxes, rand) {
  const rows = new Map();
  boxes.forEach((b) => {
    const alongX = b.max.x - b.min.x < b.max.z - b.min.z;
    const key = `${alongX}${Math.round(alongX ? b.min.z : b.min.x)}`;
    if (!rows.has(key)) rows.set(key, { alongX, boxes: [] });
    rows.get(key).boxes.push(b);
  });
  rows.forEach(({ alongX, boxes: row }) => {
    const at = (b) => (alongX ? b.min.x : b.min.z);
    row.sort((a, b) => at(a) - at(b));
    const put = (a0, a1, c0, c1, y0, y1, material) =>
      kit.add(material, block(alongX ? [a0, c0, a1, c1] : [c0, a0, c1, a1], y0, y1 - y0));
    row.slice(1).forEach((b, i) => {
      const a = row[i];
      const gap = at(b) - at(a);
      if (gap > 4) return;
      const [c0, c1] = alongX ? [b.min.z, b.max.z] : [b.min.x, b.max.x];
      const mid = (c0 + c1) / 2;
      const h = b.max.y - b.min.y;
      [1, 2, 3].forEach((k) => {
        const r = rand();
        if (r < 0.2) return;
        const u = at(a) + 0.1 + (gap * k) / 4;
        const cut = r > 0.72 ? h * (0.2 + rand() * 0.3) : 0;
        const low = rand() > 0.5;
        put(u - 0.045, u + 0.045, mid - 0.13, mid + 0.13, b.min.y + (low ? cut : 0), b.max.y - (low ? 0 : cut), 'terracotta');
      });
      [0.3, h - 0.3].forEach((y) => put(at(a), at(b) + 0.2, mid - 0.03, mid + 0.03, b.min.y + y - 0.03, b.min.y + y + 0.03, 'metal'));
    });
  });
}

/** Window boxes of the wards: a hood, a sill and a sliding screen of battens. */
function windowBoxes(kit, boxes, rand) {
  boxes.forEach((b) => {
    const { min, max } = b;
    const alongX = max.x - min.x > max.z - min.z || max.x - min.x > 2;
    // The street side of the building lies towards -z, the ambulance side towards +x.
    const front = alongX ? min.z : max.x;
    const s = alongX ? -1 : 1;
    const [a0, a1] = alongX ? [min.x, max.x] : [min.z, max.z];
    const put = (material, u0, u1, o0, o1, y0, y1) => {
      const [c0, c1] = [front + s * o0, front + s * o1].sort((p, q) => p - q);
      kit.add(material, block(alongX ? [u0, c0, u1, c1] : [c0, u0, c1, u1], y0, y1 - y0));
    };
    put('metal', a0 - 0.05, a1 + 0.05, -0.05, 0.16, max.y - 0.09, max.y);
    put('metal', a0 - 0.05, a1 + 0.05, -0.05, 0.12, min.y, min.y + 0.07);
    const left = rand() > 0.5;
    const width = (a1 - a0) * 0.42;
    const start = left ? a0 + 0.12 : a1 - 0.12 - width;
    for (let i = 0; i < 7; i += 1) {
      const u = start + (width * (i + 0.5)) / 7;
      put('terracotta', u - 0.035, u + 0.035, 0.05, 0.13, min.y + 0.12, max.y - 0.14);
    }
  });
}

/** Open parking deck: hand rails, screens between the fins, lights, a stair window and cars. */
function parkingDeck(kit, meshes, rand, storey) {
  const { slab, core, fins } = meshes;
  const parapets = slab.filter((b) => b.max.y - b.min.y > 1 && b.max.y - b.min.y < 2);
  if (!parapets.length) return;
  const hall = slab.reduce((all, b) => all.union(b), new THREE.Box3());
  const ceiling = Math.max(...slab.map((b) => b.min.y));
  // Cars stand on the lowest plate, whose underside is level with the foot of the parapets.
  const floor = Math.min(...slab.filter((b) => b.max.y - b.min.y < 1).map((b) => b.max.y));
  parapets.forEach(({ min, max }) => {
    const alongX = max.x - min.x > max.z - min.z;
    const c = alongX ? (min.z + max.z) / 2 : (min.x + max.x) / 2;
    const [a0, a1] = alongX ? [min.x, max.x] : [min.z, max.z];
    const put = (material, u0, u1, r, y0, y1) =>
      kit.add(material, block(alongX ? [u0, c - r, u1, c + r] : [c - r, u0, c + r, u1], y0, y1 - y0));
    [0.24, 0.48].forEach((y) => put('steel', a0 + 0.2, a1 - 0.2, 0.03, max.y + y - 0.03, max.y + y + 0.03));
    series(a0 + 0.6, a1 - 0.4, 2.1).forEach((u) => put('steel', u - 0.03, u + 0.03, 0.03, max.y, max.y + 0.5));
    put('metal', a0, a1, 0.26, max.y - 0.02, max.y + 0.04);
    // Horizontal shadow joints break the long parapet.
    put('metal', a0 + 0.02, a1 - 0.02, (alongX ? max.z - min.z : max.x - min.x) / 2 + 0.012, min.y + 0.62, min.y + 0.65);
  });
  // Perforated screens fill alternating bays, shifted by one on every storey.
  fins.slice(1).forEach((b, i) => {
    if ((i + storey) % 3 === 0) return;
    const a = fins[i];
    if ((i + storey) % 3 === 1) {
      kit.add('louvre', block([a.max.x + 0.12, b.max.z - 0.16, b.min.x - 0.12, b.max.z - 0.08], parapets[0].max.y + 0.1, ceiling - parapets[0].max.y - 0.25));
    } else {
      series(a.max.x + 0.5, b.min.x - 0.3, 0.52).forEach((x) => {
        kit.add('terracotta', block([x - 0.04, b.max.z - 0.3, x + 0.04, b.max.z - 0.08], floor + 0.1, ceiling - floor - 0.1));
      });
    }
  });
  kit.add('hallFloor', block([hall.min.x + 0.5, hall.min.z + 0.5, hall.max.x - 0.5, hall.max.z - 0.5], floor - 0.02, 0.04));
  // Battens hang over the pools of light in the floor texture, which repeats on the same grid.
  const [gridX, gridZ] = LAMP_GRID;
  const first = (from, step) => (Math.ceil(from / step - 0.5) + 0.5) * step;
  series(first(hall.min.x + 1.5, gridX), hall.max.x - 1.5, gridX).forEach((x) =>
    series(first(hall.min.z + 1.5, gridZ), hall.max.z - 1.5, gridZ).forEach((z) => {
      kit.add('led', block([x - 0.07, z - 0.8, x + 0.07, z + 0.8], ceiling - 0.3, 0.07));
    })
  );
  core.forEach(({ min, max }) => {
    kit.add('glass', block([min.x + 1.6, min.z - 0.06, max.x - 1.6, min.z + 0.02], min.y + 0.1, max.y - min.y - 0.5));
    kit.add('steel', block([max.x - 0.02, min.z + 2, max.x + 0.05, min.z + 3.2], min.y, 2.1));
  });
  const cars = [];
  const blocked = (x, z) => core.some(({ min, max }) => x > min.x - 2.4 && x < max.x + 2.4 && z > min.z - 3 && z < max.z + 3);
  series(hall.min.x + 4, hall.max.x - 4, 2.6).forEach((x) =>
    [hall.min.z + 3.4, hall.max.z - 3.4].forEach((z) => {
      if (rand() > 0.42 && !blocked(x, z)) cars.push({ x, y: floor + 0.02, z, turn: (rand() > 0.5 ? 1 : -1) * (Math.PI / 2) });
    })
  );
  const { body, dark } = carParts(cars, rand);
  if (body) {
    kit.add('paint', body);
    kit.add('carGlass', dark);
  }
}

function canopy(kit, { min, max }) {
  const box = [min.x, min.z, max.x, max.z];
  kit.add('metal', block(grow(box, 0.07), min.y + 0.12, 0.2));
  kit.add('timber', block(grow(box, -0.35), min.y - 0.05, 0.05));
  series(min.x + 1.6, max.x - 1.2, 2.6).forEach((x) =>
    series(min.z + 1.6, max.z - 1.2, 2.6).forEach((z) => kit.add('led', block([x - 0.11, z - 0.11, x + 0.11, z + 0.11], min.y - 0.09, 0.05)))
  );
  // Slim twin columns along the free edge, which faces the driveway.
  const alongX = max.x - min.x > max.z - min.z - 0.2;
  const line = alongX
    ? series(min.x + 1.2, max.x - 1, (max.x - min.x - 2.4) / 3).map((x) => [x, min.z + 0.9])
    : series(min.z + 1.2, max.z - 1, (max.z - min.z - 2.4) / 3).map((z) => [max.x - 0.9, z]);
  line.forEach(([x, z]) => {
    [-0.22, 0.22].forEach((o) => kit.add('metal', upright(x + (alongX ? o : 0), z + (alongX ? 0 : o), 0.09, 0.1, min.y)));
  });
}

/** Planters with shrubs and small trees, a boarded path by the building and a glass balustrade outside. */
function roofGarden(kit, box, walls, covered, seed, plants) {
  const { min, max } = box;
  const rand = seeded(seed);
  const sides = [
    { nx: 0, nz: -1, at: [(min.x + max.x) / 2, min.z] }, { nx: 0, nz: 1, at: [(min.x + max.x) / 2, max.z] },
    { nx: -1, nz: 0, at: [min.x, (min.z + max.z) / 2] }, { nx: 1, nz: 0, at: [max.x, (min.z + max.z) / 2] },
  ];
  const touches = ({ nx, nz, at: [x, z] }) =>
    walls.some((r) => {
      const u = x * r.nz - z * r.nx;
      return Math.abs(r.nx * nx + r.nz * nz) > 0.9 && Math.abs(x * r.nx + z * r.nz - r.d) < 1.6 && u > r.u0 - 2 && u < r.u1 + 2;
    });
  const inset = { x0: min.x + 0.6, z0: min.z + 0.6, x1: max.x - 0.6, z1: max.z - 0.6 };
  if (!covered) {
    sides.forEach((side) => {
      const { nx, nz } = side;
      const alongX = nz !== 0;
      const edge = alongX ? (nz < 0 ? min.z : max.z) : nx < 0 ? min.x : max.x;
      const s = nx + nz;
      const strip = (o0, o1, y, h, trim = 0) => {
        const [c0, c1] = [edge + s * o0, edge + s * o1].sort((p, q) => p - q);
        return block(alongX ? [min.x + trim, c0, max.x - trim, c1] : [c0, min.z + trim, c1, max.z - trim], y, h);
      };
      if (touches(side)) {
        const wide = Math.min(1.7, (alongX ? max.z - min.z : max.x - min.x) * 0.4);
        kit.add('timber', strip(-wide, 0.02, max.y - 0.02, 0.08));
        kit.add('led', strip(-wide - 0.06, -wide - 0.01, max.y + 0.01, 0.05, 1));
        if (alongX) nz < 0 ? (inset.z0 += wide) : (inset.z1 -= wide);
        else nx < 0 ? (inset.x0 += wide) : (inset.x1 -= wide);
        const [a0, a1] = alongX ? [min.x, max.x] : [min.z, max.z];
        series(a0 + 4, a1 - 4, 9).forEach((a) => {
          const [c0, c1] = [edge - s * (wide - 0.15), edge - s * (wide - 0.6)].sort((p, q) => p - q);
          kit.add('white', block(alongX ? [a, c0, a + 1.9, c1] : [c0, a, c1, a + 1.9], max.y + 0.06, 0.42));
        });
      } else {
        kit.add('railGlass', strip(-0.14, -0.1, max.y - 0.1, BALUSTRADE));
        kit.add('steel', strip(-0.16, -0.08, max.y + BALUSTRADE - 0.12, 0.06));
      }
    });
  }
  const spot = () => [THREE.MathUtils.lerp(inset.x0, inset.x1, rand()), THREE.MathUtils.lerp(inset.z0, inset.z1, rand()), max.y - 0.05];
  const area = (inset.x1 - inset.x0) * (inset.z1 - inset.z0);
  plants.shrubs.push(...Array.from({ length: Math.min(90, Math.round(area / 3.2)) }, spot));
  if (!covered) plants.trees.push(...Array.from({ length: Math.round(area / 26) }, spot));
}

/** Screens around the roof plant, with posts and a coping. */
function plantScreens(kit, runs) {
  runs.filter((r) => r.u1 - r.u0 > 2 && r.y1 - r.y0 > 1.5).forEach((r) => {
    series(r.u0, r.u1 + 0.01, (r.u1 - r.u0) / Math.max(1, Math.round((r.u1 - r.u0) / 2.2))).forEach((u) => {
      kit.add('metal', onWall(r, u - 0.06, u + 0.06, -0.02, 0.1, r.y0, r.y1));
    });
    kit.add('steel', onWall(r, r.u0 - 0.1, r.u1 + 0.1, -0.25, 0.14, r.y1 - 0.02, r.y1 + 0.1));
    kit.add('metal', onWall(r, r.u0, r.u1, -0.02, 0.05, r.y0, r.y0 + 0.4));
  });
}

/** Battens in front of the timber wall of the auditorium. */
function battens(kit, boxes) {
  boxes.forEach(({ min, max }) => {
    series(min.x + 0.15, max.x - 0.1, 0.42).forEach((x) => {
      kit.add('terracotta', block([x - 0.05, min.z - 0.16, x + 0.05, min.z], min.y, max.y - min.y));
    });
  });
}

/**
 * @param {{material: THREE.Material, geometry: THREE.BufferGeometry}[]} parts one floor of the .glb,
 *   in world coordinates
 * @param {number} index number of the floor, which also varies its pattern
 * @returns {{parts: Map<string, THREE.BufferGeometry[]>, shrubs: object[], trees: object[]}}
 *   `parts` by finish, plus `glass` for windows and `railGlass` for clear panes
 */
export function detailFloor(parts, index) {
  const kit = new Kit();
  const rand = seeded(500 + index * 31);
  const of = (test) => parts.filter((m) => test.test(m.material.name));
  const boxes = (test) => of(test).flatMap((m) => boxesOf(m.geometry));
  const runs = (test) => of(test).flatMap((m) => wallRuns(m.geometry));

  const glassRuns = runs(/^mat_glass/);
  const canopies = boxes(/^mat_canopy/);
  const bridges = boxes(/^mat_bridge/);

  glazing(kit, glassRuns);
  slabEdges(kit, runs(/^mat_slab/), { lit: canopies.length > 0 || of(/^mat_gold/).length > 0 });
  finRows(kit, boxes(/^mat_podium_fin/), rand);
  windowBoxes(kit, boxes(/^mat_bay_accent/), rand);
  battens(kit, boxes(/^mat_gold_accent/));
  plantScreens(kit, runs(/^mat_mep/));
  canopies.forEach((b) => canopy(kit, b));
  bridges.forEach((b) => kit.add('metal', ...bridgeFrame(b)));
  parkingDeck(kit, { slab: boxes(/^mat_parking_slab/), core: boxes(/^mat_parking_core/), fins: boxes(/^mat_mullion/) }, rand, index);

  const plants = { shrubs: [], trees: [] };
  boxes(/^mat_garden/).forEach((b, i) => {
    const covered = bridges.some((o) => o.intersectsBox(b));
    roofGarden(kit, b, glassRuns, covered, 200 + index * 10 + i, plants);
  });
  return {
    parts: kit.parts,
    shrubs: vary(plants.shrubs, { h: 1.25, spread: 0.9, w: 1.2, seed: 60 + index }),
    trees: vary(plants.trees, { h: 3.6, spread: 0.5, w: 0.95, seed: 90 + index }),
  };
}
