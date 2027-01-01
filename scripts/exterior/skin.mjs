/**
 * Everything of the SketchUp model that shows from outside: facades, slabs, car park, bridges, gardens, roofs, and the
 * ground around them. The source is RS_Terintegrasi_Fasad_Belakang.skp, already in metres on the axes of the site.
 * skin.bin holds whole steps of `scale` metres per floor and finish, skin.json says where each part starts and where
 * the plants stand.
 */

import * as THREE from 'three';
import { readFileSync } from 'node:fs';
import { MeshoptSimplifier } from 'meshoptimizer';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

const up4 = (n) => Math.ceil(n / 4) * 4;

/** Metres a curve may leave the model when its segments are joined. The ground is never seen as close. */
const TOLERANCE = { Site: 0.012 };
const USUAL = 0.006;

await MeshoptSimplifier.ready;

/** Numbers the connected pieces of an indexed mesh, one number per corner. */
function pieces(index, points) {
  const root = Uint32Array.from({ length: points }, (_, i) => i);
  const find = (i) => {
    let r = i;
    while (root[r] !== r) r = root[r] = root[root[r]];
    return r;
  };
  for (let i = 0; i < index.length; i += 3) {
    const a = find(index[i]);
    root[find(index[i + 1])] = a;
    root[find(index[i + 2])] = a;
  }
  return Uint32Array.from(root, (_, i) => find(i));
}

/**
 * The white net of the rear facade as drawn panels: `uv.x` runs in metres along each curved sheet, so the shader can
 * space the wires evenly. Both sides are kept.
 */
function netting(position, index) {
  const sheet = pieces(index, position.length / 3);
  const members = new Map();
  sheet.forEach((s, i) => members.get(s)?.push(i) ?? members.set(s, [i]));
  const along = new Float32Array(position.length / 3);
  members.forEach((list) => {
    const at = (i) => [position[i * 3], position[i * 3 + 2]];
    const [x0, z0] = at(list[0]);
    const far = list.reduce((best, i) => (Math.hypot(at(i)[0] - x0, at(i)[1] - z0) > Math.hypot(at(best)[0] - x0, at(best)[1] - z0) ? i : best), list[0]);
    const [dx, dz] = [at(far)[0] - x0, at(far)[1] - z0];
    const order = [...list].sort((a, b) => (at(a)[0] - at(b)[0]) * dx + (at(a)[1] - at(b)[1]) * dz);
    let run = 0;
    order.forEach((i, k) => {
      if (k) run += Math.hypot(at(i)[0] - at(order[k - 1])[0], at(i)[1] - at(order[k - 1])[1]);
      along[i] = run;
    });
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from({ length: along.length * 2 }, (_, i) => (i % 2 ? 1 : along[i / 2])), 2));
  const both = new Uint32Array(index.length * 2);
  both.set(index);
  for (let i = 0; i < index.length; i += 3) both.set([index[i], index[i + 2], index[i + 1]], index.length + i);
  g.setIndex(new THREE.BufferAttribute(both, 1));
  const flat = g.toNonIndexed();
  flat.computeVertexNormals();
  return flat;
}

/** Glass that lies flat is a canopy: nothing is behind it, so it is drawn see-through. */
function splitGlass(g) {
  const { position, normal } = g.attributes;
  const kinds = { glass: [[], []], railGlass: [[], []] };
  for (let i = 0; i < position.count; i += 3) {
    const [p, n] = kinds[Math.abs(normal.getY(i)) > 0.6 ? 'railGlass' : 'glass'];
    for (let k = i * 3; k < i * 3 + 9; k += 1) {
      p.push(position.array[k]);
      n.push(normal.array[k]);
    }
  }
  return Object.entries(kinds).filter(([, [p]]) => p.length).map(([name, [p, n]]) => {
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    out.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
    return [name, out];
  });
}

/**
 * Opens a pair of files written by the bake scripts.
 * @returns {(kit: import('./kit.mjs').Kit, node: string) => void} adds the model of one part, and its plants, to a kit
 */
export function openSkin(base, tolerance = (node) => TOLERANCE[node] ?? USUAL) {
  const { scale, parts, plants } = JSON.parse(readFileSync(new URL(`${base}.json`, import.meta.url)));
  const file = readFileSync(new URL(`${base}.bin`, import.meta.url));
  const data = file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength);
  return (kit, node) => {
    parts.filter(([name]) => name === node).forEach(([, finish, at, points, corners]) => {
      const position = Float32Array.from(new Int16Array(data, at, points * 3), (v) => v * scale);
      const Index = points < 65536 ? Uint16Array : Uint32Array;
      const index = Uint32Array.from(new Index(data, at + up4(points * 6), corners));
      if (finish === 'net') {
        kit.add('net', netting(position, index));
        return;
      }
      const [lean] = MeshoptSimplifier.simplify(index, position, 3, 0, tolerance(node, finish), ['ErrorAbsolute']);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(position, 3));
      g.setIndex(new THREE.BufferAttribute(lean, 1));
      const creased = toCreasedNormals(g.toNonIndexed(), Math.PI / 7);
      if (finish === 'glass') splitGlass(creased).forEach(([name, part]) => kit.add(name, part));
      else kit.add(finish, creased);
    });
    plants.filter(([name]) => name === node).forEach(([, kind, x, y, z, h, w, d]) => kit.plants.push({ kind, x, y, z, h, w, d }));
  };
}

export const skin = openSkin('./skin');
