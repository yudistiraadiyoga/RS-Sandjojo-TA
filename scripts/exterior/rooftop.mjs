/** Building services on the roof slab: heat pumps, tanks, pumps, chillers, fans and masts. */

import * as THREE from 'three';
import { block, series } from '../../src/three/shapes.js';

const drum = (x, y, z, r, h, sides = 14) => new THREE.CylinderGeometry(r, r, h, sides).toNonIndexed().translate(x, y + h / 2, z);
/** Heat pumps, tanks and pumps stand where the roof plan has them. Fans and masts are indicative. */
const PLACES = {
  fans: [[2, -6], [8, -6], [14, -6], [22, -1], [42, 1.6]],
  masts: [[-50.5, -17.6], [43, -9.6]],
};

const pipe = (x0, x1, y, z, r) => new THREE.CylinderGeometry(r, r, x1 - x0, 8).toNonIndexed().rotateZ(Math.PI / 2).translate((x0 + x1) / 2, y, z);

/** @param {{heatpump: number[][], hottank: number[][], watertank: number[][], pumpset: number[][]}} plan */
export function rooftopParts(y, { heatpump, hottank, watertank, pumpset }) {
  const steel = [];
  const louvre = [];
  const dark = [];
  heatpump.forEach(([x, z, , , w, d]) => {
    dark.push(block([x - w, z - d, x + w, z + d], y, 0.16));
    louvre.push(block([x - w + 0.05, z - d + 0.05, x + w - 0.05, z + d - 0.05], y + 0.16, 1.6));
    steel.push(block([x - w, z - d, x + w, z + d], y + 1.76, 0.1));
    dark.push(drum(x, y + 1.86, z, 0.55, 0.1));
  });
  hottank.forEach(([x, z, , , size]) => {
    const r = 0.8 * size;
    steel.push(drum(x, y + 0.35, z, r, 1.75, 20));
    steel.push(new THREE.SphereGeometry(r, 16, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.45, 1).toNonIndexed().translate(x, y + 2.1, z));
    series(0, 5, 2.0944).forEach((a) => dark.push(drum(x + Math.cos(a) * r * 0.8, y, z + Math.sin(a) * r * 0.8, 0.06, 0.4, 6)));
  });
  watertank.forEach(([x, z, , , w, d]) => {
    dark.push(block([x - w / 2, z - d / 2, x + w / 2, z + d / 2], y, 0.3));
    steel.push(block([x - w / 2, z - d / 2, x + w / 2, z + d / 2], y + 0.3, 2.2));
    // Pressed panels of a metre square.
    series(x - w / 2, x + w / 2 + 0.01, w / Math.round(w)).forEach((u) => dark.push(block([u - 0.02, z - d / 2 - 0.02, u + 0.02, z + d / 2 + 0.02], y + 0.3, 2.21)));
  });
  pumpset.forEach(([x, z]) => {
    dark.push(block([x - 0.6, z - 0.35, x + 0.6, z + 0.35], y, 0.14));
    dark.push(pipe(x - 0.45, x + 0.3, y + 0.45, z, 0.24));
  });
  const { fans, masts } = PLACES;
  // Distribution pipe along the tanks.
  steel.push(pipe(-39, -22, y + 0.42, -7.6, 0.1));
  series(-38.5, -22, 3.2).forEach((x) => dark.push(block([x - 0.05, -7.74, x + 0.05, -7.46], y, 0.34)));
  fans.forEach(([x, z]) => {
    steel.push(block([x - 0.55, z - 0.55, x + 0.55, z + 0.55], y, 0.5));
    steel.push(drum(x, y + 0.5, z, 0.42, 0.32));
    dark.push(drum(x, y + 0.82, z, 0.56, 0.07));
  });
  masts.forEach(([x, z]) => dark.push(drum(x, y, z, 0.05, 5.2, 6)));
  return { steel, louvre, dark };
}
