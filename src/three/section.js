/**
 * Sections of the building: the model cut along one of the lines of the working drawings. Each one is a file of its
 * own in public/section/, written by scripts/exterior/section.mjs, and is drawn with the materials of the whole model.
 */

import * as THREE from 'three';
import { createBuilding } from './building.js';

/** Number the section carries where the building carries those of its floors; no floor uses it. */
export const SECTION_FLOOR = 30;

// Degrees the camera may turn to either side of the cut, and how close to it it may come, in metres.
const TURN = 62;
const CLEARANCE = 7;
// Where the light comes from, seen from the front of the cut: over the left shoulder, so it reaches into the rooms.
const SUN = { side: -34, height: 40 };

const onSphere = (azimuth, height) => new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - height), THREE.MathUtils.degToRad(azimuth));

/**
 * @param {THREE.Object3D} model scene of the .glb
 * @param {ReturnType<import('./materials.js').createMaterials>} materials
 * @param {{ axis: 'x' | 'z', at: number, toward: 1 | -1, view: { turn: number, height: number, reach: number, narrow?: number, target: number[] } }} cut
 *   the plane, the side the camera stands on, and the view it opens with; `narrow` brings it closer on a phone
 */
export function createSection(model, materials, { axis, at, toward, view }) {
  const { group } = createBuilding(model, materials);
  group.name = 'Section';
  group.updateMatrixWorld(true);
  const front = axis === 'x' ? (toward > 0 ? 90 : -90) : toward > 0 ? 0 : 180;
  const target = new THREE.Vector3(...view.target);
  const limit = (turn) => THREE.MathUtils.degToRad(front + turn);
  return {
    group,
    sun: onSphere(front + SUN.side, SUN.height),
    /** @param {number} pullBack how much further away a narrow canvas needs the camera */
    home: (pullBack) => ({ pos: onSphere(front + view.turn, view.height).multiplyScalar(view.reach * (pullBack > 2 ? pullBack * (view.narrow ?? 1) : pullBack)).add(target), target: target.clone(), shift: 0 }),
    /** The far side was never drawn, so the camera stays on this one. */
    hold(controls) {
      Object.assign(controls, {
        minAzimuthAngle: limit(-TURN), maxAzimuthAngle: limit(TURN), minPolarAngle: 0.35, maxPolarAngle: Math.PI * 0.53, minDistance: 14, maxDistance: 420,
      });
    },
    keepInFront(camera) {
      const gap = (camera.position[axis] - at) * toward;
      if (gap < CLEARANCE) camera.position[axis] += (CLEARANCE - gap) * toward;
    },
  };
}
