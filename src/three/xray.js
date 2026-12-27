/**
 * What the X-ray shows round the solid storeys below ground: the outline of every storey above them, and the
 * lots and streets as lines on the ground. Surfaces laid over each other would hide the basement again.
 */
import * as THREE from 'three';
import { masterPlan } from '../config/masterPlan.js';
import { setSeeThrough } from './materials.js';

const STOREY = { color: 0x5f7480, opacity: 0.42 };
const GROUND = { color: 0x8b9aa2, opacity: 0.5 };
// Streets run on for hundreds of metres; the drawing stops where the campus does.
const FRAME = [-236, -80, 92, 232];
const LEVEL = 0.05;

const lines = (positions, { color, opacity }) => {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return new THREE.LineSegments(geometry, setSeeThrough(new THREE.LineBasicMaterial({ color, opacity }), true));
};

/**
 * @param {THREE.Mesh[]} storeys the plain volumes of the storeys above ground
 * @param {{ roads: object, parcels: object, field: object }} layout
 */
export function createXray(storeys, layout) {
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
  const { clamp } = THREE.MathUtils;
  const side = ([ax, az], [bx, bz]) => ground.push(ax, LEVEL, az, bx, LEVEL, bz);
  const ring = (points) => points.forEach((p, i) => side(p, points[(i + 1) % points.length]));
  layout.roads.asphalt.forEach(({ box: [x0, z0, x1, z1], axis }) => {
    const [a, b, c, d] = [clamp(x0, west, east), clamp(z0, north, south), clamp(x1, west, east), clamp(z1, north, south)];
    // Only the kerbs along the street, so that crossings stay open.
    if (axis === 'x') [b, d].forEach((z) => side([a, z], [c, z]));
    else [a, c].forEach((x) => side([x, b], [x, d]));
  });
  Object.values(layout.parcels).forEach(([x0, z0, x1, z1]) => ring([[x0, z0], [x1, z0], [x1, z1], [x0, z1]]));
  [...masterPlan.buildings.map((b) => b.ring), layout.field.ring].forEach(ring);

  const group = new THREE.Group();
  group.name = 'Xray';
  group.add(lines(ground, GROUND), lines(upper, STOREY));
  group.children.forEach((o) => { o.renderOrder = 10; });
  group.visible = false;
  return group;
}
