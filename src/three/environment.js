/** Builds the site around the hospital from src/config/siteContext.js and fades it for X-ray mode. */

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { masterPlan } from '../config/masterPlan.js';
import { campusParts, facultyLot, sportsField } from './campus.js';
import { finish, setSeeThrough } from './materials.js';
import { block, boxRing, grow, series, slab, weld } from './shapes.js';
import { groundMap, seeded, signTexture } from './textures.js';
import { neighbours, terrainGeometry } from './terrain.js';
import { broadTrees, farTrees, palms, scatter, shrubs, vary } from './vegetation.js';
import { PAINT, carGeometries } from './vehicles.js';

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
    put(from, to, near + 0.45, 0.05);
    put(from, to, far - 0.45, 0.05);
    lanes.forEach((at) => series(from, to - 4, 8).forEach((s) => put(s, s + 4, at, 0.055)));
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
  series(-53, -21, 2.6).forEach((x) => line([x - 0.035, -33.6, x + 0.035, -29.2]));
  series(-18, 12, 3.4).forEach((z) => line([62.4, z - 0.035, 64.8, z + 0.035]));
  series(4, 44, 13).forEach((x) => {
    line([x, -37.05, x + 2.4, -36.9]);
    [-1, 1].forEach((s) => {
      const head = new THREE.BoxGeometry(1.1, 0.012, 0.16).toNonIndexed().rotateY(s * 0.6);
      parts.push(head.translate(x + 0.42, 0.178, -36.98 + s * 0.3));
    });
  });
  return parts;
}

function plantingPlaces(clumps) {
  const lift = ([x, z]) => [x, z, 0.3];
  const row = (from, to, step, place) => series(from, to, step).map(place);
  return {
    street: [
      ...clumps,
      ...row(-24, 58, 11.5, (x) => [x, -59]),
      ...row(-300, -50, 15, (x) => [x, -59.4]),
    ].map(lift),
    court: [[-4, 17], [-1.5, 24], [-4.2, 32], [8, 6], [11.6, 12], [8.2, 18], [10, 29], [11.8, 33.5]].map(lift),
    palms: row(-20, 320, 14, (z) => [78.3, z]).filter(([, z]) => z < 80 || z > 94).map(lift),
    hedge: [
      ...row(-6.6, 21.6, 1.7, (x) => [x, -41.6]),
      ...row(37.2, 66, 1.7, (x) => [x, -41.6]),
      ...row(-44.6, -19, 1.7, (x) => [x, -41.6]),
      ...row(-38, -20.4, 1.8, (z) => [66.4, z]),
      ...row(-11.4, 0.8, 1.8, (z) => [66.4, z]),
      ...row(16.2, 28.6, 1.8, (z) => [66.4, z]),
      ...row(9.6, 44, 1.6, (x) => [x, -34.75]),
      ...row(-17.4, -2.9, 1.6, (z) => [59.3, z]),
      [59.4, -34], [58.8, -33], [59.8, -32.6],
      ...row(-27, 62, 3.1, (x) => [x, -55.4]),
      ...row(14.4, 35, 2.1, (z) => [1.4, z]),
      ...row(3.8, 21, 2.1, (z) => [13.8, z]),
      ...row(26.4, 35, 2.1, (z) => [13.8, z]),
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
      // Campus paths: along the Boulevard, the north and south path and the University Access Road.
      ...[[-3, 89.6], [16, 95.2], [37, 95.6], [56, 97.4]].map(([x, z]) => ({ x, z, h: 1, turn: across })),
      ...row(-138, -24, 19, (x) => ({ x, z: 16.6, turn: across })),
      ...row(-134, -24, 22, (x) => ({ x, z: 128.4, turn: across })),
      ...row(-36, 80, 19, (z) => ({ x: -16.2, z, turn: 0 })),
      ...row(-24, 30, 27, (x) => ({ x: x * 0.2 - 130, z: x + 92, turn: 0 })),
    ],
    bollards: [
      ...row(2, 46, 5.5, (x) => ({ x, z: -40.5, y: 0.13 })),
      ...row(-28, 2, 6, (z) => ({ x: 65.3, z, y: 0.13 })),
      ...row(16, 29, 6, (z) => ({ x: 65.3, z, y: 0.13 })),
      ...row(4, 35, 4.4, (z) => ({ x: 3.8, z, y: 0.13 })),
      ...row(20, 38, 4.5, (x) => ({ x, z: 39, y: 0.94 })),
      ...row(15, 43, 5.6, (x) => ({ x, z: 80.4, y: 0.94 })),
    ],
  };
}

const SHADE_BOX = [-330, -100, 110, 340];

/**
 * Paints contact shade into one map, which costs a single texture read per pixel on screen instead
 * of a stack of see-through discs.
 */
function paintGround({ standing, rings, trees, hedges, cars }) {
  return groundMap(SHADE_BOX, 2048, (ctx, scale) => {
    const blur = (metres) => {
      ctx.filter = `blur(${metres * scale}px)`;
    };
    const rect = ([x0, z0, x1, z1]) => ctx.rect(x0, z0, x1 - x0, z1 - z0);
    const shape = new Path2D();
    const v = new THREE.Vector3();
    standing.forEach(({ geometry }) => {
      const { position } = geometry.attributes;
      const { index } = geometry;
      for (let i = 0; i < index.count; i += 3) {
        [0, 1, 2].forEach((k) => {
          v.fromBufferAttribute(position, index.getX(i + k));
          shape[k ? 'lineTo' : 'moveTo'](v.x, v.z);
        });
        shape.closePath();
      }
    });
    rings.forEach((ring) => {
      ring.forEach(([x, z], i) => shape[i ? 'lineTo' : 'moveTo'](x, z));
      shape.closePath();
    });

    ctx.fillStyle = 'rgb(120,0,0)';
    [1.1, 4.2].forEach((r) => {
      blur(r);
      ctx.fill(shape);
    });
    blur(0.7);
    ctx.fillStyle = 'rgb(105,0,0)';
    ctx.beginPath();
    cars.forEach(({ x, z, turn }) => (Math.abs(Math.sin(turn)) > 0.7 ? rect([x - 1.1, z - 2.4, x + 1.1, z + 2.4]) : rect([x - 2.4, z - 1.1, x + 2.4, z + 1.1])));
    ctx.fill();
    ctx.filter = 'none';

    const spot = (x, z, r, value) => {
      const g = ctx.createRadialGradient(x, z, 0, x, z, r);
      [[0, 1], [0.22, 0.62], [0.5, 0.2], [1, 0]].forEach(([at, k]) => g.addColorStop(at, `rgba(${value},0,0,${k})`));
      ctx.fillStyle = g;
      ctx.fillRect(x - r, z - r, r * 2, r * 2);
    };
    trees.forEach(({ x, z, h, w }) => spot(x, z, h * w * 0.5, 130));
    hedges.forEach(({ x, z, h, w }) => spot(x, z, h * w * 0.95, 120));
  });
}

/**
 * @param {object} layout src/config/siteContext.js
 * @param {ReturnType<import('./materials.js').createMaterials>} library
 * @param {THREE.Mesh[]} standing parts of the building that meet the ground
 */
export function createEnvironment(layout, { site, sign, ground }, standing) {
  const group = new THREE.Group();
  group.name = 'Site_Environment';

  const add = (geometry, material, cast = false) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  /** Merges [finish, geometries] pairs into one mesh, so the site stays at a few draw calls. */
  const finished = (pairs) =>
    weld(mergeGeometries(pairs.flatMap(([name, parts]) => parts.map((g, i) => finish(g, name, i + 1)))));

  // Ground, streets and paving
  const { asphalt } = layout.roads;
  const campus = campusParts(masterPlan, layout.masses, layout.field);
  const field = sportsField(layout.field);
  const lot = facultyLot(masterPlan);
  const drawn = (name) => [campus, lot, field].flatMap(({ parts }) => parts[name] ?? []);
  const walks = [
    [-330, -46.6, 70.4, -44.4], [68.6, -44.4, 70.4, 330], [86, -65, 88.4, 330],
    [-330, -77.4, 330, -75],
  ];
  const { hospital, ...others } = layout.parcels;
  const ramp = layout.basementRamp;
  const [rx0, rz0, rx1, rz1] = ramp.box;
  const incline = new THREE.Shape([[-rz0, ramp.from], [-rz1, ramp.to], [-rz1, ramp.to - 0.3], [-rz0, ramp.from - 0.3]].map(([a, b]) => new THREE.Vector2(a, b)));
  const flatGround = finished([
    ['asphalt', [
      ...asphalt.map((r) => block(r.box, -0.36, 0.4)), ...drawn('asphalt'),
      new THREE.ExtrudeGeometry(incline, { depth: rx1 - rx0, bevelEnabled: false }).rotateY(Math.PI / 2).translate(rx0, 0, 0),
    ]],
    ['marking', [...streetMarkings(asphalt), ...siteMarkings(), ...drawn('marking')]],
    ['paving', [
      ...[...Object.values(others), ...walks].map((b) => block(b, -0.3, 0.3 + CURB)),
      slab(boxRing(hospital), -0.3, CURB, [boxRing(ramp.box)]),
      ...drawn('paving'),
    ]],
    ['lane', [...layout.lanes.map((l) => (l.ring ? slab(l.ring, -0.2, CURB + 0.03) : block(l.box, -0.2, 0.2 + CURB + 0.035, l.radius))), ...drawn('lane')]],
    ['curb', [
      ...layout.greens.map((g) => block(g.box, -0.2, 0.48, g.radius)),
      ...drawn('curb'),
      ...[rx0 - 0.2, rx1].map((x) => block([x, rz0 + 1.6, x + 0.2, rz1], ramp.to, 0.85 - ramp.to)),
    ]],
    ['grass', [...layout.greens.map((g) => block(grow(g.box, -0.22), 0, 0.33, Math.max(0.2, g.radius - 0.22))), ...drawn('grass')]],
    ['turf', drawn('turf')],
  ]);
  // Drawn after the building and the site, so hidden ground is never shaded.
  add(mergeGeometries([flatGround, weld(terrainGeometry())]), site.ground).renderOrder = 1;
  add(lot.water, site.water);

  add(finished([['model', campus.parts.model]]), site.surface, true);
  const town = neighbours(site, 131);
  group.add(...town.meshes, ...farTrees(vary(town.trees, { h: 11, spread: 0.6, w: 1.1, seed: 21 }), site));

  // Planting
  const places = plantingPlaces(masterPlan.trees);
  const trees = [
    ...vary(places.street, { h: 7.8, spread: 0.42, seed: 31 }),
    ...vary(places.court, { h: 7, spread: 0.36, w: 0.95, seed: 33 }),
    ...vary(campus.trees, { h: 9, spread: 0.55, seed: 35 }),
    ...vary(lot.trees, { h: 5.2, spread: 0.4, w: 0.9, seed: 36 }),
    ...vary(field.trees, { h: 7.6, spread: 0.22, w: 0.95, seed: 38 }),
  ];
  const hedges = [
    ...vary(places.hedge, { h: 1.15, spread: 0.5, w: 1.25, seed: 41 }),
    ...vary([...campus.hedges, ...lot.hedges], { h: 0.85, spread: 0.6, w: 1.2, seed: 42 }),
  ];
  group.add(...broadTrees(trees, site), ...palms(vary(places.palms, { h: 8.5, seed: 37 }), site), shrubs(hedges, site));

  const lamps = lampPlaces();
  const { posts, bollards } = lamps;
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const tube = (top, foot, h) => new THREE.CylinderGeometry(top, foot, h, 8);
  const post = finished([
    ['pole', [
      tube(0.045, 0.07, 7).translate(0, 3.5, 0), tube(0.12, 0.14, 0.4).translate(0, 0.25, 0),
      box(1.8, 0.08, 0.1).rotateZ(0.06).translate(0.82, 6.97, 0), box(0.76, 0.09, 0.32).translate(1.42, 7, 0),
    ]],
    ['lamp', [box(0.64, 0.04, 0.24).translate(1.42, 6.93, 0)]],
  ]);
  const bollard = finished([
    ['pole', [tube(0.08, 0.08, 0.72).translate(0, 0.36, 0), tube(0.1, 0.1, 0.05).translate(0, 0.9, 0)]],
    ['softLamp', [tube(0.075, 0.075, 0.15).translate(0, 0.8, 0)]],
  ]);
  const flat = { cast: false };
  group.add(scatter(post, site.surface, posts), scatter(bollard, site.surface, bollards, flat));

  // Parked cars as [x, z, turn]. Whatever moves is drawn by livingSite.js.
  const cars = [[-32.7, -33.7, 0], [67, 8.8, Math.PI / 2]].map(([x, z, turn], i) => ({ x, z, turn, y: 0.12, h: 1, color: PAINT[i % PAINT.length] }));
  const car = carGeometries();
  group.add(scatter(finished([['paint', [car.body]], ['carGlass', [car.dark]]]), site.surface, cars));

  layout.signs.forEach(({ text, background, at: [x, y, z], turn, width }) => {
    const board = new THREE.Mesh(new THREE.PlaneGeometry(width, (width * 96) / 512), sign(signTexture(text, background)));
    board.position.set(x, y, z);
    board.rotation.y = turn;
    group.add(board);
  });

  ground.map.value = paintGround({
    standing, hedges, cars, trees,
    rings: [...masterPlan.buildings.map((b) => b.ring), layout.masses.hall.ring],
  });
  ground.box.value.set(SHADE_BOX[0], SHADE_BOX[1], SHADE_BOX[2] - SHADE_BOX[0], SHADE_BOX[3] - SHADE_BOX[1]);

  const materials = new Set();
  const casters = [];
  const greenery = [];
  group.traverse((o) => {
    if (!o.isMesh) return;
    materials.add(o.material);
    if (o.castShadow) casters.push(o);
    if (o.material === site.leaf || o.material === site.palm) greenery.push(o);
  });
  const { alphaTest } = site.leaf;

  return {
    group,
    /** 1 is solid. Below that everything turns see-through and stops casting shadows. */
    setOpacity(value) {
      const solid = value >= 1;
      materials.forEach((m) => {
        m.opacity = value;
        setSeeThrough(m, !solid);
      });
      // Cut-out leaves compare against alphaTest after opacity, so both shrink together.
      site.leaf.alphaTest = alphaTest * value;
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
