/** Collects geometries per finish, plus the small shapes that both buildings share. */

import * as THREE from 'three';
import { block, slab } from '../../src/three/shapes.js';

export class Kit {
  constructor() {
    this.parts = new Map();
    this.shrubs = [];
    this.trees = [];
    this.plants = [];
  }

  add(finish, ...geometries) {
    if (!this.parts.has(finish)) this.parts.set(finish, []);
    this.parts.get(finish).push(...geometries.map((g) => (g.index ? g.toNonIndexed() : g)));
  }

  /** Box between two corners, in any order. */
  box(finish, x0, x1, y0, y1, z0, z1) {
    if (y1 - y0 < 0.005) return;
    this.add(finish, block([Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1)], y0, y1 - y0));
  }
}

/** Plate drawn upright: `points` are [across, y] and the thickness runs from a0 to a1 along the other axis. */
export function upright(points, a0, a1, axis = 'x') {
  const shape = new THREE.Shape(points.map(([u, y]) => new THREE.Vector2(u, y)));
  const g = new THREE.ExtrudeGeometry(shape, { depth: a1 - a0, bevelEnabled: false, curveSegments: 8 });
  // The shape lies in x and y. For a blade that runs along z, x of the shape has to become z.
  return axis === 'x' ? g.rotateY(-Math.PI / 2).translate(a1, 0, 0) : g.translate(0, 0, a0);
}

/** Slim louvre with a pointed oval section, standing from y0 to y1. */
export function louvre(x, z, y0, y1, along, { deep = 0.2, thick = 0.032 } = {}) {
  const g = new THREE.CylinderGeometry(1, 1, y1 - y0, 6, 1, true).toNonIndexed();
  const [sx, sz] = along ? [deep, thick] : [thick, deep];
  return g.rotateY(along ? Math.PI / 2 : 0).scale(sx, 1, sz).translate(x, (y0 + y1) / 2, z).deleteAttribute('normal') && fresh(g);
}

function fresh(g) {
  g.computeVertexNormals();
  return g;
}

export { slab as plate };
