/** Light tropical planting: every species is a handful of InstancedMesh draws. */

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { finish } from './materials.js';
import { weld } from './shapes.js';
import { seeded } from './textures.js';

const UP = new THREE.Vector3(0, 1, 0);

/** Leaf cards spread over rounded clumps. Unit crown: trunk foot at y 0, top near y 1. */
function crownGeometry({ clumps, cards, card, seed }) {
  const rand = seeded(seed);
  const positions = [];
  const normals = [];
  const uvs = [];
  const colors = [];
  const n = new THREE.Vector3();
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const centre = new THREE.Vector3(0, 0.55, 0);
  const p = new THREE.Vector3();
  clumps.forEach(([cx, cy, cz, rx, ry]) => {
    for (let i = 0; i < cards; i += 1) {
      n.set(rand() * 2 - 1, rand() * 1.7 - 0.7, rand() * 2 - 1).normalize();
      const c = new THREE.Vector3(cx + n.x * rx * 0.8, cy + n.y * ry * 0.8, cz + n.z * rx * 0.8);
      const face = new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).addScaledVector(n, 0.7).normalize();
      a.crossVectors(face, UP).normalize();
      b.crossVectors(face, a);
      const s = card * (0.75 + rand() * 0.5);
      const out = c.clone().sub(centre).normalize().addScaledVector(n, 0.8).normalize();
      const shade = 0.72 + 0.28 * THREE.MathUtils.clamp((c.y - 0.36) / 0.6, 0, 1);
      [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]].forEach(([u, v]) => {
        p.copy(c).addScaledVector(a, u * s).addScaledVector(b, v * s);
        positions.push(p.x, p.y, p.z);
        normals.push(out.x, out.y, out.z);
        uvs.push(u * 0.5 + 0.5, v * 0.5 + 0.5);
        colors.push(shade, shade, shade);
      });
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return weld(geo);
}

function trunkGeometry() {
  const parts = [new THREE.CylinderGeometry(0.018, 0.034, 0.5, 6).translate(0, 0.25, 0)];
  [[0.5, 0.2], [2.6, 0.24], [4.6, 0.18]].forEach(([turn, reach]) => {
    parts.push(
      new THREE.CylinderGeometry(0.008, 0.016, 0.34, 5).translate(0, 0.17, 0).rotateZ(-reach * 3.4).rotateY(turn).translate(0, 0.42, 0)
    );
  });
  return mergeGeometries(parts);
}

function palmGeometry() {
  const positions = [];
  const colors = [];
  const c = new THREE.Color();
  const rand = seeded(97);
  const quad = (p, col) => {
    [0, 1, 2, 0, 2, 3].forEach((i) => {
      positions.push(...p[i]);
      colors.push(col.r, col.g, col.b);
    });
  };
  for (let f = 0; f < 15; f += 1) {
    const turn = (f / 15) * Math.PI * 2 + rand() * 0.3;
    const lift = 0.05 + rand() * 0.24;
    const at = (t, side) => {
      const r = 0.33 * t;
      const y = 0.92 + lift * t * 1.25 - 0.4 * t * t - Math.abs(side) * 0.035;
      const w = side * 0.05 * Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.14));
      return [Math.cos(turn) * r - Math.sin(turn) * w, y, Math.sin(turn) * r + Math.cos(turn) * w];
    };
    for (let i = 0; i < 5; i += 1) {
      const t0 = i / 5;
      const t1 = (i + 1) / 5;
      [-1, 1].forEach((side) => {
        c.set(0x8ea07e).multiplyScalar(0.65 + 0.35 * t1 + rand() * 0.12);
        quad([at(t0, 0), at(t0, side), at(t1, side), at(t1, 0)], c);
      });
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

const ROUND = [[0, 0.74, 0, 0.3, 0.2], [0.24, 0.66, 0.08, 0.23, 0.15], [-0.22, 0.68, 0.12, 0.24, 0.16], [0.02, 0.65, -0.25, 0.23, 0.15], [-0.08, 0.84, -0.04, 0.2, 0.13]];
// Rain tree: a wide, flat umbrella of many small clumps.
const UMBRELLA = [[0, 0.8, 0, 0.3, 0.11], [0.36, 0.73, 0.1, 0.24, 0.1], [-0.33, 0.75, 0.17, 0.25, 0.1], [0.1, 0.74, -0.37, 0.24, 0.1], [-0.2, 0.71, -0.27, 0.2, 0.09], [0.2, 0.71, 0.35, 0.21, 0.09]];
// Ketapang kencana: open tiers around a straight trunk.
const TIERED = [[0, 0.5, 0, 0.29, 0.06], [0.04, 0.64, 0.02, 0.24, 0.06], [-0.03, 0.77, -0.02, 0.18, 0.06], [0, 0.89, 0, 0.11, 0.06]];

let shared;
function geometries() {
  shared ??= {
    broad: [
      crownGeometry({ clumps: ROUND, cards: 20, card: 0.105, seed: 5 }),
      crownGeometry({ clumps: UMBRELLA, cards: 17, card: 0.1, seed: 6 }),
      crownGeometry({ clumps: TIERED, cards: 22, card: 0.082, seed: 8 }),
    ],
    far: crownGeometry({ clumps: ROUND.slice(0, 4), cards: 5, card: 0.2, seed: 7 }),
    shrub: crownGeometry({ clumps: [[0, 0.4, 0, 0.42, 0.4], [0.28, 0.3, 0.12, 0.3, 0.3]], cards: 11, card: 0.22, seed: 9 }),
    // Small plants of the roof gardens: a low bush, and a tuft for grasses and flowers.
    bush: crownGeometry({ clumps: [[0, 0.42, 0, 0.42, 0.42]], cards: 9, card: 0.25, seed: 12 }),
    tuft: crownGeometry({ clumps: [[0, 0.45, 0, 0.3, 0.42]], cards: 5, card: 0.34, seed: 13 }),
    trunk: finish(trunkGeometry(), 'bark'),
    palm: palmGeometry(),
    palmTrunk: finish(new THREE.CylinderGeometry(0.014, 0.024, 0.94, 6).translate(0, 0.47, 0), 'bark'),
  };
  return shared;
}

/**
 * Instances of one geometry. Each item is { x, y, z, h, w, turn, color }, where h is the height in
 * metres and w the width relative to it.
 */
export function scatter(geometry, material, items, { cast = true } = {}) {
  const mesh = new THREE.InstancedMesh(geometry, material, items.length);
  const o = new THREE.Object3D();
  const c = new THREE.Color();
  items.forEach((it, i) => {
    const w = (it.w ?? 1) * it.h;
    o.position.set(it.x, it.y ?? 0, it.z);
    o.rotation.set(0, it.turn ?? 0, 0);
    o.scale.set(w, it.h, w);
    o.updateMatrix();
    mesh.setMatrixAt(i, o.matrix);
    if (it.color !== undefined) mesh.setColorAt(i, c.set(it.color));
  });
  mesh.castShadow = cast;
  mesh.receiveShadow = true;
  return mesh;
}

// Sage, olive and eucalyptus.
const GREENS = [0x8ea07e, 0xa6b296, 0x76896a, 0x98a888, 0x83957a, 0xb0b79a, 0x7e9078, 0xa3a884];

/** Fills in size, turn and leaf colour for a list of [x, z, y] places. */
export function vary(places, { h, spread = 0.25, w = 1, seed }) {
  const rand = seeded(seed);
  const tint = new THREE.Color();
  return places.map(([x, z, y = 0]) => ({
    x, y, z,
    h: h * (1 - spread / 2 + rand() * spread),
    w: w * (0.86 + rand() * 0.28),
    turn: rand() * Math.PI * 2,
    color: tint.set(GREENS[Math.floor(rand() ** 1.2 * GREENS.length)]).offsetHSL((rand() - 0.5) * 0.02, 0, (rand() - 0.5) * 0.05).getHex(),
    kind: rand(),
  }));
}

const bare = (items) => items.map(({ color, ...rest }) => rest);

/** Mostly round and umbrella crowns, with a few tiered ones between them. */
const crownOf = ({ kind }) => (kind < 0.45 ? 0 : kind < 0.8 ? 1 : 2);

export function broadTrees(items, { leaf, surface }) {
  const g = geometries();
  const groups = g.broad.map((_, i) => items.filter((it) => crownOf(it) === i));
  return [
    ...groups.map((list, i) => list.length && scatter(g.broad[i], leaf, list)).filter(Boolean),
    scatter(g.trunk, surface, bare(items)),
  ];
}

export function farTrees(items, { leaf }) {
  return [scatter(geometries().far, leaf, items, { cast: false })];
}

export function palms(items, { palm, surface }) {
  const g = geometries();
  return [scatter(g.palm, palm, bare(items)), scatter(g.palmTrunk, surface, bare(items))];
}

export const shrubs = (items, { leaf }) => scatter(geometries().shrub, leaf, items);

/**
 * The same plants as plain geometries for a roof garden, which is merged into the building.
 * @param {{kind: 't'|'s'|'g'|'v', x: number, y: number, z: number, h: number, w: number, d?: number}[]} items trees, bushes,
 *   tufts and panels of a green wall, with their size in metres
 */
export function plantGeometries(items, seed) {
  const g = geometries();
  const matrix = new THREE.Matrix4();
  const turn = new THREE.Quaternion();
  const tint = new THREE.Color();
  const place = (geometry, { x, y, z, h, w, d = w, turn: angle, color }) => {
    const out = geometry.clone();
    matrix.compose(new THREE.Vector3(x, y, z), turn.setFromAxisAngle(UP, angle), new THREE.Vector3(w, h, d));
    out.applyMatrix4(matrix);
    if (color === undefined) return out;
    const c = out.attributes.color;
    tint.set(color);
    for (let i = 0; i < c.count; i += 1) c.setXYZ(i, c.getX(i) * tint.r, c.getY(i) * tint.g, c.getZ(i) * tint.b);
    return out;
  };
  const dressed = vary(items.map(({ x, z, y }) => [x, z, y]), { h: 1, seed }).map((v, i) => ({ ...v, ...items[i], look: v.kind }));
  const trees = dressed.filter((it) => it.kind === 't');
  // Crowns reach about 0.55 from their middle, bushes 0.5 and panels hang flat on their wall.
  const leaves = dressed.map((it) => {
    if (it.kind === 't') return place(g.broad[crownOf({ kind: it.look })], { ...it, w: it.w / 1.1 });
    if (it.kind === 'v') return place(g.shrub, { ...it, turn: 0, w: Math.max(0.3, it.w), d: Math.max(0.3, it.d) });
    return place(it.kind === 'g' ? g.tuft : g.bush, it);
  });
  return { leaves, trunks: bare(trees).map((it) => place(g.trunk, { ...it, w: it.h })) };
}
