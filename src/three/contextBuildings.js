/** Context buildings as matte white massing: Gedung FK with its bridge, and plain campus blocks. */

import * as THREE from 'three';
import { bridgeFrame } from './facade.js';
import { projectUVs } from './materials.js';
import { block, grow, series } from './shapes.js';

/** Gedung FK: stacked slabs with recessed glazing, vertical fins and a pitched auditorium roof. */
export function facultyParts({ storeys, podiums, tower, roof, columns, bridge }) {
  const solid = [];
  const glazing = [];
  const glass = (box, y, h) => projectUVs(block(box, y, h), { storey: true });

  const stack = ({ box, from, to }) => {
    for (let i = from; i < to; i += 1) {
      solid.push(block(grow(box, 0.35), storeys[i] - 0.45, 0.6));
      glazing.push(glass(box, storeys[i] + 0.15, storeys[i + 1] - storeys[i] - 0.6));
    }
    solid.push(block(grow(box, 0.35), storeys[to] - 0.45, 0.9));
    const [x0, z0, x1, z1] = box;
    const y = storeys[from];
    const h = storeys[to] - y;
    series(x0, x1, 2.4).forEach((x) => {
      solid.push(block([x - 0.07, z0 - 0.75, x + 0.07, z0 - 0.3], y, h));
      solid.push(block([x - 0.07, z1 + 0.3, x + 0.07, z1 + 0.75], y, h));
    });
  };
  podiums.forEach(stack);
  stack(tower);
  columns.forEach(([x, z]) => solid.push(block([x - 0.4, z - 0.4, x + 0.4, z + 0.4], 0, storeys[tower.from])));

  const [x0, z0, x1, z1] = roof.box;
  const [high, low] = roof.y;
  const top = storeys[tower.to];
  glazing.push(glass([x0 + 4, z0 + 4, x1 - 4, z1 - 4], top + 0.45, low - top - 0.6));
  const plate = new THREE.BoxGeometry(x1 - x0, 0.5, z1 - z0).toNonIndexed();
  const p = plate.attributes.position;
  for (let i = 0; i < p.count; i += 1) {
    p.setY(i, p.getY(i) + THREE.MathUtils.lerp(low, high, p.getZ(i) / (z1 - z0) + 0.5));
  }
  plate.computeVertexNormals();
  solid.push(plate.translate((x0 + x1) / 2, 0, (z0 + z1) / 2));
  series(x0 + 5, x1 - 5, 10).forEach((x) => {
    solid.push(block([x - 0.25, z1 - 4.6, x + 0.25, z1 - 4.1], top, high - top - 0.8));
  });

  const [deck, head] = bridge.y;
  return {
    solid,
    glazing,
    bridgeSlabs: [block(grow(bridge.box, 0.15), deck - 0.1, 0.5), block(grow(bridge.box, 0.15), head - 0.35, 0.4)],
    bridgeFrame: bridgeFrame(new THREE.Box3(
      new THREE.Vector3(bridge.box[0], deck + 0.4, bridge.box[1]), new THREE.Vector3(bridge.box[2], head - 0.35, bridge.box[3])
    )),
    bridgeGlass: [glass(bridge.box, deck + 0.4, head - deck - 0.75)],
  };
}

/** Plain blocks with thin floor bands, so they read as scale figures and not as designs. */
export function massingParts(masses) {
  return Object.values(masses).flat().flatMap(([x0, z0, x1, z1, h]) => {
    const box = [x0, z0, x1, z1];
    return [block(box, 0, h), ...series(3.6, h - 1, 3.6).map((y) => block(grow(box, 0.3), y, 0.35))];
  });
}
