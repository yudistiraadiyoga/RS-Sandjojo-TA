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

const outlineOf = (ring, Type) => new Type(ring.map(([x, z]) => new THREE.Vector2(x, -z)));

/** Flat plate of any outline [[x, z], ...], with holes, from y0 to y1. */
export function slab(ring, y0, y1, holes = []) {
  const shape = outlineOf(ring, THREE.Shape);
  shape.holes = holes.map((h) => outlineOf(h, THREE.Path));
  return new THREE.ExtrudeGeometry(shape, { depth: y1 - y0, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, y0, 0);
}

/** Signed area of a ring. */
export const ringArea = (ring) =>
  ring.reduce((sum, [x, z], i) => {
    const [nx, nz] = ring[(i + 1) % ring.length];
    return sum + (x * nz - nx * z) / 2;
  }, 0);

/** The ring moved inwards by `d` metres, outwards when negative. Null where nothing is left of it. */
export function inset(ring, d) {
  const area = ringArea(ring);
  const side = Math.sign(area);
  const n = ring.length;
  const out = ring.map(([x, z], i) => {
    const [ax, az] = ring[(i + n - 1) % n];
    const [bx, bz] = ring[(i + 1) % n];
    const u = [x - ax, z - az];
    const v = [bx - x, bz - z];
    const lu = Math.hypot(...u) || 1;
    const lv = Math.hypot(...v) || 1;
    const p = [(-u[1] / lu) * side, (u[0] / lu) * side];
    const q = [(-v[1] / lv) * side, (v[0] / lv) * side];
    const k = d / Math.max(0.35, 1 + p[0] * q[0] + p[1] * q[1]);
    return [x + (p[0] + q[0]) * k, z + (p[1] + q[1]) * k];
  });
  const left = ringArea(out) * side;
  return left > 0.25 && (d < 0 || left < Math.abs(area)) ? out : null;
}

export function within([x, z], ring) {
  let inside = false;
  ring.forEach(([ax, az], i) => {
    const [bx, bz] = ring[(i + 1) % ring.length];
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
  });
  return inside;
}

/** Metres from a point to the nearest side of a ring. */
export const distanceTo = ([x, z], ring) =>
  Math.min(...ring.map(([ax, az], i) => {
    const [bx, bz] = ring[(i + 1) % ring.length];
    const [ux, uz] = [bx - ax, bz - az];
    const t = Math.min(1, Math.max(0, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz || 1)));
    return Math.hypot(x - ax - ux * t, z - az - uz * t);
  }));

/**
 * Joins the doubled corners of every pair of triangles, which spares the GPU a third of the vertices.
 * Boxes and leaf cards come as such pairs; anything else passes through unchanged.
 */
export function weld(geometry) {
  const { count } = geometry.attributes.position;
  const lists = Object.values(geometry.attributes).map((a) => ({ data: a.array, size: a.itemSize }));
  const same = (i, j) => lists.every(({ data, size }) => {
    for (let k = 0; k < size; k += 1) if (data[i * size + k] !== data[j * size + k]) return false;
    return true;
  });
  const kept = [];
  const index = new Uint32Array(count);
  for (let i = 0; i < count; i += 1) {
    const first = i - (i % 6);
    let j = first;
    while (j < i && !same(i, j)) j += 1;
    index[i] = j < i ? index[j] : kept.push(i) - 1;
  }
  const out = new THREE.BufferGeometry();
  Object.entries(geometry.attributes).forEach(([name, a]) => {
    const { itemSize: size } = a;
    const data = new Float32Array(kept.length * size);
    kept.forEach((from, to) => {
      for (let k = 0; k < size; k += 1) data[to * size + k] = a.array[from * size + k];
    });
    out.setAttribute(name, new THREE.BufferAttribute(data, size));
  });
  return out.setIndex(new THREE.BufferAttribute(index, 1));
}

export const boxRing = ([x0, z0, x1, z1]) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];

/** Outline of a box with rounded corners. */
export function roundedRing([x0, z0, x1, z1], r, steps = 8) {
  return [[x1 - r, z0 + r, -0.5], [x1 - r, z1 - r, 0], [x0 + r, z1 - r, 0.5], [x0 + r, z0 + r, 1]].flatMap(([x, z, from]) =>
    Array.from({ length: steps + 1 }, (_, i) => {
      const a = (from + (0.5 * i) / steps) * Math.PI;
      return [x + Math.cos(a) * r, z + Math.sin(a) * r];
    })
  );
}

export const grow = ([x0, z0, x1, z1], d) => [x0 - d, z0 - d, x1 + d, z1 + d];

export function series(from, to, step) {
  const out = [];
  for (let v = from; v <= to; v += step) out.push(v);
  return out;
}
