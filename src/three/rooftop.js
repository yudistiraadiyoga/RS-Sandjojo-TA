/** Building services on the roof slab: heat pumps, pressure tanks, pumps, pipework, fans and masts. */

import * as THREE from 'three';
import { block, series } from './shapes.js';

const drum = (x, y, z, r, h, sides = 14) => new THREE.CylinderGeometry(r, r, h, sides).toNonIndexed().translate(x, y + h / 2, z);
const pipe = (x0, x1, y, z, r) => new THREE.CylinderGeometry(r, r, x1 - x0, 8).toNonIndexed().rotateZ(Math.PI / 2).translate((x0 + x1) / 2, y, z);

export function rooftopParts({ y, heatPumps, tanks, pumps, pipes, fans, masts }) {
  const steel = [];
  const louvre = [];
  const dark = [];
  heatPumps.forEach(([x, z]) => {
    dark.push(block([x - 1.35, z - 0.95, x + 1.35, z + 0.95], y, 0.16));
    louvre.push(block([x - 1.3, z - 0.9, x + 1.3, z + 0.9], y + 0.16, 1.6));
    steel.push(block([x - 1.34, z - 0.94, x + 1.34, z + 0.94], y + 1.76, 0.1));
    [-0.62, 0.62].forEach((o) => dark.push(drum(x + o, y + 1.86, z, 0.48, 0.1)));
  });
  tanks.forEach(([x, z]) => {
    steel.push(drum(x, y + 0.35, z, 0.75, 1.75, 20));
    steel.push(new THREE.SphereGeometry(0.75, 16, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.45, 1).toNonIndexed().translate(x, y + 2.1, z));
    series(0, 5, 2.0944).forEach((a) => dark.push(drum(x + Math.cos(a) * 0.6, y, z + Math.sin(a) * 0.6, 0.06, 0.4, 6)));
  });
  pumps.forEach(([x, z]) => {
    dark.push(block([x - 0.6, z - 0.35, x + 0.6, z + 0.35], y, 0.14));
    dark.push(pipe(x - 0.45, x + 0.3, y + 0.45, z, 0.24));
  });
  pipes.forEach(([x0, z, x1]) => {
    steel.push(pipe(x0, x1, y + 0.42, z, 0.1));
    series(x0 + 1, x1, 3.2).forEach((x) => dark.push(block([x - 0.05, z - 0.14, x + 0.05, z + 0.14], y, 0.34)));
  });
  fans.forEach(([x, z]) => {
    steel.push(block([x - 0.55, z - 0.55, x + 0.55, z + 0.55], y, 0.5));
    steel.push(drum(x, y + 0.5, z, 0.42, 0.32));
    dark.push(drum(x, y + 0.82, z, 0.56, 0.07));
  });
  masts.forEach(([x, z]) => dark.push(drum(x, y, z, 0.05, 5.2, 6)));
  return { steel, louvre, dark };
}
