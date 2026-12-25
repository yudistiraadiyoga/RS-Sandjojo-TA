/**
 * Shapes of everything that moves on the site: cars, motorcycles, an ambulance, people and birds.
 * All face +x and stand on y = 0. Next to its colour every vertex says whether it takes the paint of
 * its instance, how much it shines, and how it swings when the figure walks.
 */

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { carGeometries } from './vehicles.js';

const GLASS = 0x6d7377;
const DARK = 0x5f6264;
const HEADLIGHT = 0xf7f5f0;
const TAILLIGHT = 0xb8736a;

/**
 * @param {THREE.BufferGeometry} geometry
 * @param {object} look
 * @param {number} [look.color] fixed colour; without one the part takes the paint of its instance
 * @param {number} [look.glow]
 * @param {number} [look.blink] 1 for a beacon
 * @param {number[]} [look.swing] height of the joint and angle in radians at full stride
 * @param {number} [look.flap] rise of a wing per metre from the body
 */
function part(geometry, { color, glow = 0, blink = 0, swing = [0, 0], flap = 0 } = {}) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  const n = g.attributes.position.count;
  const c = new THREE.Color(color ?? 0xffffff);
  const fill = (values) => new THREE.BufferAttribute(new Float32Array(n * values.length).map((_, i) => values[i % values.length]), values.length);
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', g.attributes.position);
  out.setAttribute('normal', g.attributes.normal);
  out.setAttribute('color', fill([c.r, c.g, c.b]));
  out.setAttribute('look', fill([color === undefined ? 1 : 0, glow, blink]));
  out.setAttribute('limb', fill([swing[0], swing[1], flap]));
  return out;
}

const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const tube = (top, foot, h, x, y, z) => new THREE.CylinderGeometry(top, foot, h, 7).translate(x, y, z);
const wheel = (r, w, x, z) => new THREE.CylinderGeometry(r, r, w, 12).rotateX(Math.PI / 2).translate(x, r, z);

const profile = (points, width) =>
  new THREE.ExtrudeGeometry(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y))), {
    depth: width, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.06, bevelSegments: 1,
  }).translate(0, 0, -width / 2);

function car() {
  const { body, dark, front, rear } = carGeometries();
  return mergeGeometries([
    part(body), part(dark, { color: GLASS }),
    part(front, { color: HEADLIGHT }), part(rear, { color: TAILLIGHT }),
  ]);
}

function ambulance() {
  const red = 0xb3231b;
  return mergeGeometries([
    part(profile([[-2.7, 0.42], [2.65, 0.42], [2.7, 1.05], [1.95, 1.25], [1.3, 2.05], [0.95, 2.45], [-2.7, 2.45]], 1.86)),
    part(profile([[1.12, 1.3], [1.86, 1.3], [1.3, 2.0], [1.12, 2.0]], 1.9), { color: GLASS }),
    part(box(0.04, 0.6, 1.6, 1.68, 1.66, 0).rotateZ(0), { color: GLASS }),
    part(box(4.6, 0.26, 2.02, -0.35, 1.12, 0), { color: red }),
    // A cross on both sides and the back, without lettering.
    part(box(0.62, 0.2, 2.03, -1.3, 1.82, 0), { color: red }), part(box(0.2, 0.62, 2.03, -1.3, 1.82, 0), { color: red }),
    part(box(0.03, 0.2, 0.6, -2.77, 1.82, 0), { color: red }), part(box(0.03, 0.6, 0.2, -2.77, 1.82, 0), { color: red }),
    part(box(0.26, 0.14, 1.3, 0.75, 2.57, 0), { color: 0xe0705f, glow: 0.8, blink: 1 }),
    ...[[-1.75, 0.86], [1.75, 0.86], [-1.75, -0.86], [1.75, -0.86]].map(([x, z]) => part(wheel(0.36, 0.24, x, z), { color: DARK })),
    ...[-0.68, 0.68].flatMap((z) => [
      part(box(0.05, 0.16, 0.32, 2.76, 0.84, z), { color: HEADLIGHT }),
      part(box(0.05, 0.3, 0.16, -2.78, 0.95, z), { color: TAILLIGHT }),
    ]),
  ]);
}

function motorcycle() {
  const cloth = 0x3c4650;
  return mergeGeometries([
    part(wheel(0.29, 0.1, -0.62, 0), { color: DARK }), part(wheel(0.29, 0.1, 0.64, 0), { color: DARK }),
    part(profile([[-0.85, 0.62], [-0.2, 0.42], [0.35, 0.36], [0.52, 0.95], [0.4, 1.0], [0.18, 0.55], [-0.25, 0.74], [-0.85, 0.8]], 0.2)),
    part(box(0.72, 0.09, 0.26, -0.42, 0.82, 0), { color: DARK }),
    part(box(0.06, 0.06, 0.66, 0.42, 1.04, 0), { color: DARK }),
    // The rider sits upright, feet on the board.
    ...[-0.13, 0.13].flatMap((z) => [
      part(tube(0.075, 0.07, 0.5, 0, 0, 0).rotateZ(1.35).translate(-0.12, 0.86, z), { color: cloth }),
      part(tube(0.065, 0.05, 0.48, 0.13, 0.62, z), { color: cloth }),
      part(tube(0.045, 0.04, 0.56, 0, 0, 0).rotateZ(1.05).translate(0.12, 1.18, z * 1.9), { color: 0x8a7a68 }),
    ]),
    part(tube(0.19, 0.15, 0.56, -0.24, 1.15, 0), { color: 0x8a7a68 }),
    part(new THREE.SphereGeometry(0.15, 9, 7).translate(-0.2, 1.6, 0)),
    part(box(0.05, 0.12, 0.16, 0.56, 0.93, 0), { color: HEADLIGHT }),
    part(box(0.04, 0.08, 0.18, -0.93, 0.78, 0), { color: TAILLIGHT }),
  ]);
}

/** A plain model figure of 1.68 m; the coat of the medical staff reaches to the knee. */
function person(coat) {
  const skin = 0xc2a791;
  const legs = 0x7b8084;
  const flat = (g, y) => g.scale(0.64, 1, 1).translate(0, y, 0);
  return mergeGeometries([
    ...[-0.085, 0.085].flatMap((z, i) => {
      const swing = [0.86, i ? 0.46 : -0.46];
      return [
        part(tube(0.078, 0.052, 0.82, 0, 0.45, z), { color: legs, swing }),
        part(box(0.24, 0.07, 0.085, 0.045, 0.035, z), { color: DARK, swing }),
      ];
    }),
    part(flat(new THREE.CylinderGeometry(0.205, 0.15, 0.5, 10), 1.12)),
    part(flat(new THREE.SphereGeometry(0.205, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.34, 1), 1.37)),
    part(flat(new THREE.CylinderGeometry(0.152, coat ? 0.235 : 0.165, coat ? 0.42 : 0.14, 10), coat ? 0.67 : 0.8)),
    ...[-0.225, 0.225].flatMap((z, i) => {
      const swing = [1.36, i ? -0.34 : 0.34];
      return [
        part(tube(0.048, 0.04, 0.54, 0, 1.1, z), { swing }),
        part(new THREE.SphereGeometry(0.042, 6, 4).translate(0, 0.8, z), { color: skin, swing }),
      ];
    }),
    part(tube(0.05, 0.055, 0.1, 0, 1.45, 0), { color: skin }),
    part(new THREE.SphereGeometry(0.1, 10, 8).scale(1, 1.2, 0.88).translate(0.01, 1.58, 0), { color: skin }),
    part(new THREE.SphereGeometry(0.112, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.56).scale(1, 1.1, 0.92).translate(-0.012, 1.595, 0), { color: 0x6b5d52 }),
  ]);
}

function bird() {
  const wing = (s) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([0.16, 0, 0, -0.16, 0, 0, -0.1, 0, s * 0.72, 0.16, 0, 0, -0.1, 0, s * 0.72, 0.06, 0, s * 0.66], 3));
    g.computeVertexNormals();
    return part(g, { color: 0x7d8286, flap: 0.55 });
  };
  const body = new THREE.ConeGeometry(0.07, 0.62, 5).rotateZ(-Math.PI / 2);
  return mergeGeometries([wing(1), wing(-1), part(body, { color: 0x7d8286 })]);
}

/** Soft contact shade on the ground below a figure: half its length and width, and how dark it is. */
function contact(length, width, strength) {
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]];
  const g = new THREE.BufferGeometry();
  const set = (name, size, pick) => g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(corners.flatMap(pick)), size));
  set('position', 3, ([x, z]) => [x * length, 0.03, z * width]);
  set('corner', 2, (c) => c);
  set('shade', 1, () => [strength]);
  return g;
}

export const FIGURES = {
  mobil: { shape: car, ground: () => contact(2.7, 1.4, 0.3) },
  motor: { shape: motorcycle, ground: () => contact(1.15, 0.5, 0.24) },
  ambulans: { shape: ambulance, ground: () => contact(3.3, 1.5, 0.32) },
  pengunjung: { shape: () => person(false), ground: () => contact(0.42, 0.38, 0.24) },
  medis: { shape: () => person(true), ground: () => contact(0.42, 0.38, 0.24) },
  burung: { shape: bird },
};
