/**
 * What the X-ray shows round the solid storeys below ground: the outline of every storey above them, and the
 * lots and streets as lines on the ground. Surfaces laid over each other would hide the basement again.
 */
import * as THREE from 'three';
import { bodies } from '../config/campusBuildings.js';
import { masterPlan } from '../config/masterPlan.js';
import { setSeeThrough } from './materials.js';

const STOREY = { color: 0x5f7480, opacity: 0.42 };
const GROUND = { color: 0x8b9aa2, opacity: 0.5 };
// Streets run on for hundreds of metres; the drawing stops where the campus does.
const FRAME = [-262, -80, 104, 250];

const lines = (positions, { color, opacity }) => {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return new THREE.LineSegments(geometry, setSeeThrough(new THREE.LineBasicMaterial({ color, opacity }), true));
};

/**
 * @param {THREE.Mesh[]} storeys the plain volumes of the storeys above ground
 * @param {{ groundLevel: number, parcels: object, field: object }} layout
 */
export function createXray(storeys, layout) {
  const LEVEL = layout.groundLevel + 0.05;
  const upper = [];
  const corner = new THREE.Vector3();
  storeys.forEach((mesh) => {
    const edges = new THREE.EdgesGeometry(mesh.geometry, 30);
    const { position } = edges.attributes;
    for (let i = 0; i < position.count; i += 1) upper.push(...corner.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld));
    edges.dispose();
  });

  const ground = [];
  const [west, north, east, south] = FRAME;
  /** Adds the part of a side that lies inside the frame. */
  const side = ([ax, az], [bx, bz]) => {
    let [from, to] = [0, 1];
    const cut = (start, step, low, high) => {
      if (!step) {
        if (start < low || start > high) to = -1;
        return;
      }
      const [s, t] = [(low - start) / step, (high - start) / step];
      from = Math.max(from, Math.min(s, t));
      to = Math.min(to, Math.max(s, t));
    };
    cut(ax, bx - ax, west, east);
    cut(az, bz - az, north, south);
    if (from < to) ground.push(ax + (bx - ax) * from, LEVEL, az + (bz - az) * from, ax + (bx - ax) * to, LEVEL, az + (bz - az) * to);
  };
  const ring = (points) => points.forEach((p, i) => side(p, points[(i + 1) % points.length]));
  const { outline, islands, kerb, medians } = masterPlan.streets;
  [outline, ...islands, kerb, ...medians].forEach(ring);
  Object.values(layout.parcels).forEach(([x0, z0, x1, z1]) => ring([[x0, z0], [x1, z0], [x1, z1], [x0, z1]]));
  [...bodies.map((b) => b.ring), layout.field.ring].forEach(ring);

  const group = new THREE.Group();
  group.name = 'Xray';
  group.add(lines(ground, GROUND), lines(upper, STOREY));
  group.children.forEach((o) => { o.renderOrder = 10; });
  group.visible = false;
  return group;
}
