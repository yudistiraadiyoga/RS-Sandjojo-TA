/** Builds the site around the hospital from src/config/siteContext.js. */

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { masterPlan } from '../config/masterPlan.js';
import { bodies } from '../config/campusBuildings.js';
import { canopy, fieldFence } from '../config/campusStructures.js';
import { campusBuildings, campusParts, fenceParts, plazaCanopy, sportsField } from './campus.js';
import { finish } from './materials.js';
import { block, series, weld, within } from './shapes.js';
import { groundMap } from './textures.js';
import { neighbours, terrainGeometry } from './terrain.js';
import { broadTrees, farTrees, palms, scatter, shrubs, vary } from './vegetation.js';

/** Everything inside the outline of the site is drawn by the model of the architect. */
const outside = (outline) => ([x, z]) => !within([x, z], outline);

/** Crossing from the hospital over Jl. Perkebunan, where the master plan draws it. */
const crossing = () => [...series(71.6, 76.4, 0.95), ...series(80.7, 85.2, 0.95)].map((x) => block([x - 0.25, 27.3, x + 0.25, 30.3], 0.045, 0.012));

function plantingPlaces(clumps, free) {
  const lift = ([x, z]) => [x, z, 0.3];
  const row = (from, to, step, place) => series(from, to, step).map(place);
  return {
    street: [
      ...clumps,
      ...masterPlan.streets.trees,
      ...row(-12, 330, 12, (x) => [x, -60.2]),
    ].filter(free).map(lift),
    palms: row(-26, 24, 10, (z) => [78.5, z]).map(lift),
    hedge: row(-8, 118, 3.1, (x) => [x, -55.6, 0.28]),
  };
}

const shelter = new THREE.Box3().setFromPoints(canopy.points.map((p) => new THREE.Vector3(...p).divideScalar(100)));
const underCanopy = (x, z) => x > shelter.min.x && x < shelter.max.x && z > shelter.min.z && z < shelter.max.z;

function lampPlaces(free) {
  const row = (from, to, step, place) => series(from, to, step).map((v) => ({ h: 1, ...place(v) }));
  const across = Math.PI / 2;
  return [
    ...row(-12, 340, 22, (x) => ({ x, z: -54.6, turn: -across })),
    ...masterPlan.streets.lamps.map(([x, z, turn]) => ({ x, z, turn, h: 1 })),
    // Campus paths: along the Boulevard, the north and south path and the University Access Road.
    ...[[-3, 89.6], [16, 95.2], [37, 95.6], [56, 97.4]].map(([x, z]) => ({ x, z, h: 1, turn: across })),
    ...row(-138, -24, 19, (x) => ({ x, z: 16.6, turn: across })),
    ...row(-134, -24, 22, (x) => ({ x, z: 128.4, turn: across })),
    ...row(-36, 80, 19, (z) => ({ x: -16.2, z, turn: 0 })),
    ...row(-24, 30, 27, (x) => ({ x: x * 0.2 - 130, z: x + 92, turn: 0 })),
    ...fieldFence.lamps.map(([x, z]) => ({ x, z, h: 1.25, turn: Math.atan2(z - 72, -56 - x) })),
  ].filter(({ x, z }) => free([x, z]) && !underCanopy(x, z));
}

const SHADE_BOX = [-330, -100, 110, 340];

/**
 * Paints contact shade into one map, which costs a single texture read per pixel on screen instead
 * of a stack of see-through discs.
 */
function paintGround({ standing, rings, trees, hedges }) {
  return groundMap(SHADE_BOX, 2048, (ctx, scale) => {
    const blur = (metres) => {
      ctx.filter = `blur(${metres * scale}px)`;
    };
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
 * @param {THREE.Group} modelled the ground that the architect modelled, at its own height
 */
export function createEnvironment(layout, { site, ground }, standing, modelled) {
  const all = new THREE.Group();
  all.name = 'Site_Environment';
  // The campus is drawn from zero and then set at the height of its streets.
  const group = new THREE.Group();
  group.position.y = layout.groundLevel;
  all.add(group, modelled);
  const free = outside(layout.siteOutline);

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
  const campus = campusParts(masterPlan, layout.field, { outline: layout.siteOutline, gates: layout.gates, fillers: layout.fillers });
  const field = sportsField(layout.field);
  const drawn = (name) => [campus, field].flatMap(({ parts }) => parts[name] ?? []);
  const flatGround = finished([
    ['marking', [...crossing(), ...drawn('marking')]],
    ...['asphalt', 'paving', 'lane', 'curb', 'grass', 'turf', 'track'].map((name) => [name, drawn(name)]),
  ]);
  // Drawn after the building and the site, so hidden ground is never shaded.
  add(mergeGeometries([flatGround, weld(terrainGeometry())]), site.ground).renderOrder = 1;

  const { walls, roofs, facades } = campusBuildings(layout.groundLevel);
  add(finished([['campusWall', walls], ['roofCream', [...roofs, plazaCanopy(layout.groundLevel)]], ['pole', fenceParts()]]), site.surface, true);
  facades.forEach(({ parts, at }) => {
    const mesh = new THREE.InstancedMesh(finished(parts), site.surface, at.length);
    at.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
    mesh.receiveShadow = true;
    group.add(mesh);
  });
  const town = neighbours(site, 131);
  group.add(...town.meshes, ...farTrees(vary(town.trees, { h: 11, spread: 0.6, w: 1.1, seed: 21 }), site));

  // Planting
  const places = plantingPlaces(masterPlan.trees, free);
  const trees = [
    ...vary(places.street, { h: 7.8, spread: 0.42, seed: 31 }),
    ...vary(campus.trees, { h: 9, spread: 0.55, seed: 35 }),
  ];
  const hedges = [
    ...vary(places.hedge, { h: 1.15, spread: 0.5, w: 1.25, seed: 41 }),
    ...vary(campus.hedges, { h: 0.85, spread: 0.6, w: 1.2, seed: 42 }),
  ];
  group.add(...broadTrees(trees, site), ...palms(vary(places.palms, { h: 8.5, seed: 37 }), site), shrubs(hedges, site));

  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const tube = (top, foot, h) => new THREE.CylinderGeometry(top, foot, h, 8);
  const post = finished([
    ['pole', [
      tube(0.045, 0.07, 7).translate(0, 3.5, 0), tube(0.12, 0.14, 0.4).translate(0, 0.25, 0),
      box(1.8, 0.08, 0.1).rotateZ(0.06).translate(0.82, 6.97, 0), box(0.76, 0.09, 0.32).translate(1.42, 7, 0),
    ]],
    ['lamp', [box(0.64, 0.04, 0.24).translate(1.42, 6.93, 0)]],
  ]);
  group.add(scatter(post, site.surface, lampPlaces(free)));

  ground.map.value = paintGround({
    standing, hedges, trees,
    rings: bodies.map((b) => b.ring),
  });
  ground.box.value.set(SHADE_BOX[0], SHADE_BOX[1], SHADE_BOX[2] - SHADE_BOX[0], SHADE_BOX[3] - SHADE_BOX[1]);

  return { group: all };
}
