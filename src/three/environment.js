/** Builds the site around the hospital from src/config/siteContext.js. */

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { masterPlan } from '../config/masterPlan.js';
import { campusParts, facultyLot, sportsField } from './campus.js';
import { finish } from './materials.js';
import { block, grow, series, weld } from './shapes.js';
import { groundMap, seeded, signTexture } from './textures.js';
import { neighbours, terrainGeometry } from './terrain.js';
import { broadTrees, farTrees, palms, scatter, shrubs, vary } from './vegetation.js';
import { PAINT, carGeometries } from './vehicles.js';

const CURB = 0.13;

/** Crossing from the hospital over Jl. Perkebunan, where the master plan draws it. */
const crossing = () => [...series(71.6, 76.4, 0.95), ...series(80.7, 85.2, 0.95)].map((x) => block([x - 0.25, 27.3, x + 0.25, 30.3], 0.045, 0.012));

function plantingPlaces(clumps) {
  const lift = ([x, z]) => [x, z, 0.3];
  const row = (from, to, step, place) => series(from, to, step).map(place);
  return {
    street: [
      ...clumps,
      ...masterPlan.streets.trees,
      ...row(-12, 330, 12, (x) => [x, -60.2]),
    ].map(lift),
    court: [[-4, 17], [-1.5, 24], [-4.2, 32], [8, 6], [11.6, 12], [8.2, 18], [10, 29], [11.8, 33.5]].map(lift),
    palms: row(-26, 24, 10, (z) => [78.5, z]).map(lift),
    hedge: [
      ...row(-8, 118, 3.1, (x) => [x, -55.6]),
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
      ...row(-12, 340, 22, (x) => ({ x, z: -54.6, turn: -across })),
      ...masterPlan.streets.lamps.map(([x, z, turn]) => ({ x, z, turn, h: 1 })),
      // Campus paths: along the Boulevard, the north and south path and the University Access Road.
      ...[[-3, 89.6], [16, 95.2], [37, 95.6], [56, 97.4]].map(([x, z]) => ({ x, z, h: 1, turn: across })),
      ...row(-138, -24, 19, (x) => ({ x, z: 16.6, turn: across })),
      ...row(-134, -24, 22, (x) => ({ x, z: 128.4, turn: across })),
      ...row(-36, 80, 19, (z) => ({ x: -16.2, z, turn: 0 })),
      ...row(-24, 30, 27, (x) => ({ x: x * 0.2 - 130, z: x + 92, turn: 0 })),
    ],
    bollards: [
      ...row(2, 46, 5.5, (x) => ({ x, z: -40.7, y: 0.13 })).filter(({ x }) => x < 23 || x > 35),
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
  const ramp = layout.basementRamp;
  const campus = campusParts(masterPlan, layout.masses, layout.field, [layout.facultyParcel, ramp.box]);
  const field = sportsField(layout.field);
  const lot = facultyLot(masterPlan);
  const drawn = (name) => [campus, lot, field].flatMap(({ parts }) => parts[name] ?? []);
  const [rx0, rz0, rx1, rz1] = ramp.box;
  const incline = new THREE.Shape([[-rz0, ramp.from], [-rz1, ramp.to], [-rz1, ramp.to - 0.3], [-rz0, ramp.from - 0.3]].map(([a, b]) => new THREE.Vector2(a, b)));
  const flatGround = finished([
    ['asphalt', [
      ...drawn('asphalt'),
      new THREE.ExtrudeGeometry(incline, { depth: rx1 - rx0, bevelEnabled: false }).rotateY(Math.PI / 2).translate(rx0, 0, 0),
    ]],
    ['marking', [...crossing(), ...drawn('marking')]],
    ['paving', drawn('paving')],
    ['lane', drawn('lane')],
    ['curb', [
      ...layout.greens.map((g) => block(g.box, -0.2, 0.48, g.radius)),
      ...drawn('curb'),
      ...[rx0 - 0.2, rx1].map((x) => block([x, rz0 + 1.6, x + 0.2, rz1], ramp.to, 0.85 - ramp.to)),
    ]],
    ['grass', [...layout.greens.map((g) => block(grow(g.box, -0.22), 0, 0.33, Math.max(0.2, g.radius - 0.22))), ...drawn('grass')]],
    ['turf', drawn('turf')],
    ['track', drawn('track')],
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
    rings: [...masterPlan.buildings, ...layout.masses.center].map((b) => b.ring),
  });
  ground.box.value.set(SHADE_BOX[0], SHADE_BOX[1], SHADE_BOX[2] - SHADE_BOX[0], SHADE_BOX[3] - SHADE_BOX[1]);

  return { group };
}
