/** Light tropical planting: every species is a handful of InstancedMesh draws. */

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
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
      const shade = 0.5 + 0.5 * THREE.MathUtils.clamp((c.y - 0.36) / 0.6, 0, 1);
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
  return geo;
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
        c.set(0x6d8a3c).multiplyScalar(0.65 + 0.35 * t1 + rand() * 0.12);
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

const BROAD = [[0, 0.74, 0, 0.3, 0.2], [0.24, 0.66, 0.08, 0.23, 0.15], [-0.22, 0.68, 0.12, 0.24, 0.16], [0.02, 0.65, -0.25, 0.23, 0.15], [-0.08, 0.84, -0.04, 0.2, 0.13]];

let shared;
function geometries() {
  shared ??= {
    broad: crownGeometry({ clumps: BROAD, cards: 22, card: 0.1, seed: 5 }),
    far: crownGeometry({ clumps: BROAD.slice(0, 4), cards: 7, card: 0.17, seed: 7 }),
    shrub: crownGeometry({ clumps: [[0, 0.4, 0, 0.42, 0.4], [0.28, 0.3, 0.12, 0.3, 0.3]], cards: 14, card: 0.2, seed: 9 }),
    trunk: trunkGeometry(),
    palm: palmGeometry(),
    palmTrunk: new THREE.CylinderGeometry(0.014, 0.024, 0.94, 6).translate(0, 0.47, 0),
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

const GREENS = [0x5f7a34, 0x6c8439, 0x4f6d33, 0x7a8a3f, 0x5a7540];

/** Fills in size, turn and leaf colour for a list of [x, z, y] places. */
export function vary(places, { h, spread = 0.25, w = 1, seed }) {
  const rand = seeded(seed);
  return places.map(([x, z, y = 0]) => ({
    x, y, z,
    h: h * (1 - spread / 2 + rand() * spread),
    w: w * (0.88 + rand() * 0.24),
    turn: rand() * Math.PI * 2,
    color: GREENS[Math.floor(rand() * GREENS.length)],
  }));
}

const bare = (items) => items.map(({ color, ...rest }) => rest);

export function broadTrees(items, { leaf, bark }) {
  const g = geometries();
  return [scatter(g.broad, leaf, items), scatter(g.trunk, bark, bare(items))];
}

export function farTrees(items, { leaf }) {
  return [scatter(geometries().far, leaf, items, { cast: false })];
}

export function palms(items, { palm, bark }) {
  const g = geometries();
  return [scatter(g.palm, palm, bare(items)), scatter(g.palmTrunk, bark, bare(items))];
}

export const shrubs = (items, { leaf }) => scatter(geometries().shrub, leaf, items);
