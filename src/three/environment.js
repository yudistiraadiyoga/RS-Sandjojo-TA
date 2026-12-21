/** Builds the site around the hospital from src/config/siteContext.js and fades it for X-ray mode. */

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { projectUVs } from './materials.js';
import { facultyParts, massingParts } from './contextBuildings.js';
import { block, grow, series } from './shapes.js';
import { seeded } from './textures.js';
import { createTerrain, neighbours } from './terrain.js';
import { broadTrees, farTrees, palms, scatter, shrubs, vary } from './vegetation.js';

const CURB = 0.13;

function streetMarkings(asphalt) {
  const parts = [];
  const line = (box) => parts.push(block(box, 0.045, 0.012));
  asphalt.forEach(({ box: [x0, z0, x1, z1], axis, lanes }) => {
    const alongX = axis === 'x';
    if ((alongX ? x1 - x0 : z1 - z0) < 60) return;
    const from = alongX ? Math.max(x0, -320) : z0;
    const to = Math.min(alongX ? x1 : z1, 320);
    const put = (a, b, at, w) => line(alongX ? [a, at - w, b, at + w] : [at - w, a, at + w, b]);
    const [near, far] = alongX ? [z0, z1] : [x0, x1];
    put(from, to, near + 0.45, 0.07);
    put(from, to, far - 0.45, 0.07);
    lanes.forEach((at) => series(from, to - 4, 8).forEach((s) => put(s, s + 4, at, 0.08)));
  });
  // Zebra crossings at the lobby and between the hospital and FK on Jl. Perkebunan.
  series(41, 45.6, 0.95).forEach((x) => line([x - 0.25, -52.5, x + 0.25, -47.2]));
  series(37.6, 41.4, 0.95).forEach((z) => {
    line([71.1, z - 0.25, 76.3, z + 0.25]);
    line([80.3, z - 0.25, 85.3, z + 0.25]);
  });
  return parts;
}

/** Parking bays and direction arrows inside the site. */
function siteMarkings() {
  const parts = [];
  const line = (box) => parts.push(block(box, 0.172, 0.012));
  series(-53, -21, 2.6).forEach((x) => line([x - 0.05, -33.6, x + 0.05, -29.2]));
  series(-18, 12, 3.4).forEach((z) => line([62.4, z - 0.05, 64.8, z + 0.05]));
  series(4, 44, 13).forEach((x) => {
    line([x, -37.05, x + 2.4, -36.9]);
    [-1, 1].forEach((s) => {
      const head = new THREE.BoxGeometry(1.1, 0.012, 0.16).toNonIndexed().rotateY(s * 0.6);
      parts.push(head.translate(x + 0.42, 0.178, -36.98 + s * 0.3));
    });
  });
  return parts;
}

function carGeometries() {
  const profile = (points, width) => {
    const s = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
    return new THREE.ExtrudeGeometry(s, { depth: width, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.08, bevelSegments: 1 })
      .translate(0, 0, -width / 2);
  };
  const body = mergeGeometries([
    profile([[-2.05, 0.35], [2.05, 0.35], [2.1, 0.75], [1.2, 0.95], [-2.0, 1.0], [-2.1, 0.7]], 1.56),
    profile([[-1.55, 1.42], [0.35, 1.42], [0.1, 1.5], [-1.4, 1.5]], 1.2),
  ]);
  const wheels = [[-1.3, 0.75], [1.3, 0.75], [-1.3, -0.75], [1.3, -0.75]].map(([x, z]) =>
    new THREE.CylinderGeometry(0.33, 0.33, 0.2, 12).rotateX(Math.PI / 2).translate(x, 0.33, z).toNonIndexed()
  );
  const dark = mergeGeometries([profile([[-1.85, 0.98], [1.05, 0.95], [0.35, 1.42], [-1.55, 1.42]], 1.38), ...wheels]);
  return { body, dark };
}

function plantingPlaces(layout) {
  const lift = ([x, z]) => [x, z, 0.3];
  const row = (from, to, step, place) => series(from, to, step).map(place);
  const masses = Object.values(layout.masses).flat();
  const lawns = layout.greens.filter(({ box: [x0, z0, x1, z1] }) => x1 - x0 > 40 && z1 - z0 > 40);
  const inside = ([x, z], [x0, z0, x1, z1], pad) => x > x0 - pad && x < x1 + pad && z > z0 - pad && z < z1 + pad;
  const rand = seeded(77);

  return {
    // The strips along both streets follow the clumps drawn on sheet 05.
    street: [
      ...row(-24, 58, 11.5, (x) => [x, -59]),
      ...row(-300, -50, 15, (x) => [x, -59.4]),
      ...row(4, 44, 8.8, (x) => [x, -42.4]),
      ...row(-43, -29, 6.8, (x) => [x, -42.4]),
      ...row(-26, 24, 10, (z) => [66.9, z]),
      [59, -42.5], [65, -42.4],
      ...row(-190, 60, 14, (x) => [x, 95.7]),
      ...row(44, 82, 9.5, (z) => [64.5, z]),
      ...row(44, 82, 9.5, (z) => [-5.7, z]),
    ].map(lift),
    court: [[-4, 17], [-1.5, 24], [-4.2, 32], [8, 6], [11.6, 12], [8.2, 18], [10, 29], [11.8, 33.5], [26, 45], [32, 50.5]].map(lift),
    campus: Array.from({ length: 170 }, () => [-212 + rand() * 274, 18 + rand() * 198])
      .filter((p) => lawns.some((g) => inside(p, g.box, -3)) && !masses.some((m) => inside(p, m, 5)))
      .map(lift),
    palms: [...row(-20, 320, 14, (z) => [78.3, z]), [23.2, 71], [35.3, 71], [23.2, 79], [35.3, 79]]
      .filter(([x, z]) => x < 40 || z < 84 || z > 108)
      .map(lift),
    hedge: [
      ...row(1.5, 46, 1.7, (x) => [x, -41.6]),
      ...row(-45, -28, 1.7, (x) => [x, -41.6]),
      ...row(-29, 25, 1.8, (z) => [66.4, z]),
      ...row(-27, 62, 3.1, (x) => [x, -55.4]),
      ...row(14.4, 35, 2.1, (z) => [1.4, z]),
      ...row(3.8, 21, 2.1, (z) => [13.8, z]),
      ...row(26.4, 35, 2.1, (z) => [13.8, z]),
      ...row(25, 34, 2.2, (x) => [x, 42.4]),
    ].map(([x, z]) => [x, z, 0.28]),
  };
}

function lampPlaces() {
  const row = (from, to, step, place) => series(from, to, step).map((v) => ({ h: 1, ...place(v) }));
  const across = Math.PI / 2;
  return {
    posts: [
      ...row(-27, 62, 22, (x) => ({ x, z: -53.8, turn: across })),
      ...row(-300, -50, 34, (x) => ({ x, z: -53.8, turn: across })),
      ...row(-26, 320, 29, (z) => ({ x: 69.4, z, turn: 0 })),
      ...row(-180, 50, 26, (x) => ({ x, z: 94.4, turn: across })),
      ...row(-36, 80, 19, (z) => ({ x: -16.4, z, turn: 0 })),
    ],
    bollards: [
      ...row(2, 46, 5.5, (x) => ({ x, z: -40.5, y: 0.13 })),
      ...row(-28, 26, 6, (z) => ({ x: 65.3, z, y: 0.13 })),
      ...row(4, 35, 4.4, (z) => ({ x: 3.8, z, y: 0.13 })),
      ...row(22, 38, 5, (x) => ({ x, z: 56, y: 0.13 })),
    ],
    // Light spilling from the lobby, the emergency entrance and the parking hall.
    spill: [
      { x: 51, z: -35, y: 0.2, h: 26 }, { x: 60, z: 8, y: 0.2, h: 22 },
      { x: 24, z: -33.5, y: 0.2, h: 18 }, { x: -37, z: -31, y: 0.2, h: 22 },
    ],
  };
}

/**
 * @param {object} layout src/config/siteContext.js
 * @param {{site: object, leaf: () => THREE.Material}} library from createMaterials()
 */
export function createEnvironment(layout, { site, leaf }) {
  const group = new THREE.Group();
  group.name = 'Site_Environment';
  const plants = { leaf: leaf(), bark: site.bark, palm: site.palm };

  const add = (parts, material, { cast = false, uv = true } = {}) => {
    const geo = mergeGeometries(parts);
    if (uv) projectUVs(geo);
    const mesh = new THREE.Mesh(geo, material);
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    group.add(mesh);
  };

  // Ground, streets and paving
  const terrain = createTerrain(site.terrain);
  group.add(terrain.mesh);
  const { asphalt, access } = layout.roads;
  add(asphalt.map((r) => block(r.box, -0.36, 0.4)), site.asphalt);
  add([...streetMarkings(asphalt), ...siteMarkings()], site.marking, { uv: false });
  const walks = [
    [-330, -46.6, 70.4, -44.4], [68.6, -44.4, 70.4, 330], [86, -65, 88.4, 330],
    [-330, -77.4, 330, -75], [-230, 85.8, 68.6, 87.5], [-230, 104, 68.6, 105.8],
  ];
  add([...Object.values(layout.parcels), access.box, ...walks].map((b) => block(b, -0.3, 0.3 + CURB)), site.paving);
  add(layout.lanes.map((l) => block(l.box, -0.2, 0.2 + CURB + 0.035, l.radius)), site.lane);
  add(layout.greens.map((g) => block(g.box, -0.2, 0.48, g.radius)), site.curb);
  add(layout.greens.map((g) => block(grow(g.box, -0.22), 0, 0.33, Math.max(0.2, g.radius - 0.22))), site.grass);
  add(layout.water.map((w) => block(grow(w.box, 0.35), 0, 0.5, w.radius)), site.curb);
  add(layout.water.map((w) => block(w.box, 0, 0.54, w.radius)), site.water);

  // Context buildings
  const fk = facultyParts(layout.faculty);
  add([...fk.solid, ...massingParts(layout.masses)], site.model, { cast: true, uv: false });
  add([...fk.glazing, ...fk.bridgeGlass], site.modelGlass, { uv: false });
  add(fk.bridgeSlabs, site.bridge, { cast: true });
  const town = neighbours(site, terrain.heightAt, 131);
  group.add(...town.meshes, ...farTrees(vary(town.trees, { h: 11, spread: 0.6, w: 1.1, seed: 21 }), plants));

  // Planting
  const places = plantingPlaces(layout);
  group.add(
    ...broadTrees([
      ...vary(places.street, { h: 7.6, seed: 31 }),
      ...vary(places.court, { h: 7, w: 0.95, seed: 33 }),
      ...vary(places.campus, { h: 10, spread: 0.4, seed: 35 }),
    ], plants),
    ...palms(vary(places.palms, { h: 8.5, seed: 37 }), plants),
    shrubs(vary(places.hedge, { h: 1.15, spread: 0.5, w: 1.25, seed: 41 }), plants)
  );

  // Lamps: the bright heads feed the bloom, the light on the ground is a painted pool.
  const { posts, bollards, spill } = lampPlaces();
  const post = mergeGeometries([
    new THREE.CylinderGeometry(0.06, 0.1, 7, 6).translate(0, 3.5, 0),
    new THREE.BoxGeometry(1.7, 0.09, 0.12).translate(0.8, 6.95, 0),
  ]);
  const flat = { cast: false };
  const pools = scatter(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), site.pool, [
    ...posts.map(({ x, z, turn }) => ({ x: x + Math.cos(turn) * 1.4, z: z - Math.sin(turn) * 1.4, y: 0.32, h: 14 })),
    ...bollards.map(({ x, z }) => ({ x, z, y: 0.34, h: 4.2 })),
    ...spill,
  ], flat);
  pools.receiveShadow = false;
  pools.renderOrder = 1;
  group.add(
    scatter(post, site.pole, posts),
    scatter(new THREE.BoxGeometry(0.62, 0.07, 0.24).translate(1.4, 6.87, 0), site.lamp, posts, flat),
    scatter(new THREE.CylinderGeometry(0.07, 0.07, 0.8, 8).translate(0, 0.4, 0), site.pole, bollards, flat),
    scatter(new THREE.CylinderGeometry(0.075, 0.075, 0.13, 8).translate(0, 0.78, 0), site.lamp, bollards, flat),
    pools
  );

  // Parked and passing cars as [x, z, turn]; traffic keeps left.
  const paint = [0xd9d9d6, 0x2b2f33, 0x8b9096, 0x6b2420, 0x2b3f55, 0xe9e7e1];
  const cars = [
    ...[-51.7, -46.5, -43.9, -36.1, -28.3].map((x) => [x, -31.6, Math.PI / 2]),
    ...[-16.3, -9.5, 0.7].map((z) => [63.4, z, 0]),
    [12, -35, Math.PI], [30, -38.4, Math.PI], [-20, -72.8, Math.PI], [38, -72.6, Math.PI], [4, -67.8, 0], [-70, -67.6, 0],
    [81.4, -12, Math.PI / 2], [73.6, 30, -Math.PI / 2], [84, 52, Math.PI / 2], [-90, -50, 0], [29, 80, 0],
  ].map(([x, z, turn], i) => ({ x, z, turn, y: 0.12, h: 1, color: paint[i % paint.length] }));
  const car = carGeometries();
  group.add(scatter(car.body, site.carBody, cars), scatter(car.dark, site.carGlass, cars.map(({ color, ...c }) => c)));

  const materials = new Set();
  const casters = [];
  const greenery = [];
  group.traverse((o) => {
    if (!o.isMesh) return;
    materials.add(o.material);
    if (o.castShadow) casters.push(o);
    if (o.isInstancedMesh && Object.values(plants).includes(o.material)) greenery.push(o);
  });
  materials.forEach((m) => {
    m.userData.full = { opacity: m.opacity, alphaTest: m.alphaTest, transparent: m.transparent, depthWrite: m.depthWrite };
  });

  return {
    group,
    /** 1 is solid. Below that everything turns see-through and stops casting shadows. */
    setOpacity(value) {
      const solid = value >= 1;
      materials.forEach((m) => {
        const { full } = m.userData;
        m.opacity = full.opacity * value;
        // Cut-out leaves compare against alphaTest after opacity, so both shrink together.
        m.alphaTest = full.alphaTest * value;
        m.depthWrite = full.depthWrite && solid;
        m.transparent = full.transparent || !solid;
      });
      casters.forEach((o) => {
        o.castShadow = solid;
      });
      // Ghosted trees only smear the view of the basement.
      greenery.forEach((o) => {
        o.visible = value > 0.3;
      });
    },
  };
}

/** Low shrubs on the roof gardens. `garden` holds one or more planter boxes, 28 vertices each. */
export function plantGarden(garden, leaf, seed) {
  const pos = garden.geometry.attributes.position;
  const rand = seeded(seed);
  const places = [];
  const box = new THREE.Box3();
  const v = new THREE.Vector3();
  for (let i = 0; i + 27 < pos.count; i += 28) {
    box.makeEmpty();
    for (let k = i; k < i + 28; k += 1) box.expandByPoint(v.fromBufferAttribute(pos, k));
    const count = Math.min(70, Math.round(((box.max.x - box.min.x) * (box.max.z - box.min.z)) / 5));
    for (let k = 0; k < count; k += 1) {
      places.push([
        THREE.MathUtils.lerp(box.min.x + 0.7, box.max.x - 0.7, rand()),
        THREE.MathUtils.lerp(box.min.z + 0.7, box.max.z - 0.7, rand()),
        box.max.y - 0.05,
      ]);
    }
  }
  const mesh = shrubs(vary(places, { h: 1.5, spread: 1, w: 1.1, seed }), { leaf });
  mesh.position.copy(garden.position);
  mesh.quaternion.copy(garden.quaternion);
  mesh.scale.copy(garden.scale);
  return mesh;
}
