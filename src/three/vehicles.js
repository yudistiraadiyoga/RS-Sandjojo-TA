/** One plain car shape, either instanced on the roads or merged into a parking deck. */

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const PAINT = [0xf1efea, 0xa9adae, 0xcfd2d1, 0xb59a8a, 0x94a3ac, 0xe4dfd4];

let shared;
export function carGeometries() {
  if (shared) return shared;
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
    new THREE.CylinderGeometry(0.33, 0.33, 0.2, 10).rotateX(Math.PI / 2).translate(x, 0.33, z).toNonIndexed()
  );
  const dark = mergeGeometries([profile([[-1.85, 0.98], [1.05, 0.95], [0.35, 1.42], [-1.55, 1.42]], 1.38), ...wheels]);
  const lights = (x) => mergeGeometries([-0.58, 0.58].map((z) => new THREE.BoxGeometry(0.06, 0.13, 0.34).translate(x, 0.72, z)));
  shared = { body, dark, front: lights(2.17), rear: lights(-2.17) };
  return shared;
}

/** Merges cars given as { x, y, z, turn } into two geometries, painted per vertex. */
export function carParts(cars, rand) {
  if (!cars.length) return {};
  const { body, dark } = carGeometries();
  const place = (geometry, { x, y, z, turn }) => geometry.clone().rotateY(turn).translate(x, y, z);
  const painted = cars.map((car) => {
    const g = place(body, car);
    const c = new THREE.Color(PAINT[Math.floor(rand() * PAINT.length)]);
    const n = g.attributes.position.count;
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).map((_, i) => [c.r, c.g, c.b][i % 3]), 3));
    return g;
  });
  return { body: mergeGeometries(painted), dark: mergeGeometries(cars.map((car) => place(dark, car))) };
}
