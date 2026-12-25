/**
 * Facades after the architect's SketchUp model (3d rs terintegrasi.FIX): terracotta blades, the
 * green screen round the street corner, the red wave of the poliklinik, and the whole skin of
 * Gedung FK. Heights are set to the levels of the drawings, where the storeys are 4.2 m high
 * against 4.65 m in the model. skin.bin holds whole steps of 2.5 mm per floor and finish.
 */

import * as THREE from 'three';
import { readFileSync } from 'node:fs';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

const { scale, parts } = JSON.parse(readFileSync(new URL('./skin.json', import.meta.url)));
const file = readFileSync(new URL('./skin.bin', import.meta.url));
const data = file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength);
const up4 = (n) => Math.ceil(n / 4) * 4;

/** Adds the skin of one floor to its kit. */
export function skin(kit, node) {
  parts.filter(([name]) => name === node).forEach(([, finish, at, points, corners]) => {
    const p = new Int16Array(data, at, points * 3);
    const Index = points < 65536 ? Uint16Array : Uint32Array;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(p, (v) => v * scale), 3));
    g.setIndex(new THREE.BufferAttribute(new Index(data, at + up4(points * 6), corners), 1));
    kit.add({ fkPane: 'glass', canopy: 'railGlass' }[finish] ?? finish, toCreasedNormals(g.toNonIndexed(), Math.PI / 7));
  });
}
