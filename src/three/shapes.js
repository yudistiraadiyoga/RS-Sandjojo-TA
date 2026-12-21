/** Small geometry helpers for the site. A box is [x0, z0, x1, z1] in metres. */

import * as THREE from 'three';

/** Flat-topped block, optionally with rounded plan corners. Always non-indexed, so blocks merge. */
export function block([x0, z0, x1, z1], y, height, radius = 0) {
  if (!radius) {
    return new THREE.BoxGeometry(x1 - x0, height, z1 - z0).toNonIndexed().translate((x0 + x1) / 2, y + height / 2, (z0 + z1) / 2);
  }
  const r = Math.min(radius, (x1 - x0) / 2 - 0.01, (z1 - z0) / 2 - 0.01);
  const s = new THREE.Shape();
  // The shape lies in x and y; the rotation below turns y into -z.
  s.absarc(x1 - r, -z1 + r, r, -Math.PI / 2, 0);
  s.absarc(x1 - r, -z0 - r, r, 0, Math.PI / 2);
  s.absarc(x0 + r, -z0 - r, r, Math.PI / 2, Math.PI);
  s.absarc(x0 + r, -z1 + r, r, Math.PI, Math.PI * 1.5);
  return new THREE.ExtrudeGeometry(s, { depth: height, bevelEnabled: false, curveSegments: 6 })
    .rotateX(-Math.PI / 2)
    .translate(0, y, 0);
}

export const grow = ([x0, z0, x1, z1], d) => [x0 - d, z0 - d, x1 + d, z1 + d];

export function series(from, to, step) {
  const out = [];
  for (let v = from; v <= to; v += step) out.push(v);
  return out;
}
