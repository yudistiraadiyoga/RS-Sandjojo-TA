/** Turns the parts of a Kit into the few big meshes of a .glb: one per kind of material, with the floor number in every vertex. */

import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { finish, projectUVs } from '../../src/three/materials.js';
import { plantGeometries } from '../../src/three/vegetation.js';

const GLOW = 32;

/** Joins every pair of equal corners. Draco stores the order, so equal ones have to become one first. */
function indexed(attributes, count) {
  const columns = Object.values(attributes).flatMap(({ array, size, as }) => {
    const step = { position: 2000, normal: 200, unit: 255, byte: 1, float: 500, uv: 1000 }[as];
    return Array.from({ length: size }, (_, k) => (i) => Math.round(array[i * size + k] * step));
  });
  const size = 2 ** Math.ceil(Math.log2(count * 2));
  const table = new Int32Array(size).fill(-1);
  const rows = new Int32Array(count * columns.length);
  const kept = [];
  const index = new Uint32Array(count);
  for (let i = 0; i < count; i += 1) {
    let hash = 2166136261;
    for (let c = 0; c < columns.length; c += 1) {
      const v = columns[c](i);
      rows[i * columns.length + c] = v;
      hash = Math.imul(hash ^ v, 16777619) ^ (hash >>> 13);
    }
    let slot = (hash >>> 0) & (size - 1);
    for (;;) {
      const j = table[slot];
      if (j < 0) {
        table[slot] = i;
        index[i] = kept.push(i) - 1;
        break;
      }
      let same = true;
      for (let c = 0; same && c < columns.length; c += 1) same = rows[i * columns.length + c] === rows[j * columns.length + c];
      if (same) {
        index[i] = index[j];
        break;
      }
      slot = (slot + 1) & (size - 1);
    }
  }
  const out = Object.fromEntries(Object.entries(attributes).map(([name, a]) => {
    const array = new Float32Array(kept.length * a.size);
    kept.forEach((from, to) => {
      for (let k = 0; k < a.size; k += 1) array[to * a.size + k] = a.array[from * a.size + k];
    });
    return [name, { ...a, array }];
  }));
  return { index, count: kept.length, attributes: out };
}

const KEEP = { surface: ['position', 'normal', 'color', 'surface'], glass: ['position', 'normal', 'uv', 'storey'], leaf: ['position', 'normal', 'uv', 'color'], clear: ['position', 'normal', 'uv'], water: ['position', 'normal'] };

/** @returns `collect` takes one floor at a time, `meshes` gives all of them joined, ready for `writeGlb`. */
export function joiner() {
  const parts = { Building_surface: [], Building_glass: [], Building_leaf: [], Building_clear: [], Site_surface: [], Site_leaf: [], Site_water: [] };
  const put = (mesh, geometry, floor) => {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    g.userData = { floor };
    parts[mesh].push(g);
  };
  const pane = (g) => {
    // `net` is [metres along the sheet, 1] on the white net and 0 on plain glass.
    if (!g.attributes.uv || g.attributes.uv.getY(0) !== 1) g.setAttribute('uv', new g.attributes.position.constructor(new Float32Array(g.attributes.position.count * 2), 2));
    return g;
  };
  const collect = ({ parts: list, plants }, floor, side) => {
    list.forEach((geometries, name) => geometries.forEach((g, i) => {
      if (name === 'glass') put('Building_glass', projectUVs(g, { storey: true }), floor);
      else if (name === 'railGlass' || name === 'net') put('Building_clear', pane(g), floor);
      else if (name.startsWith('pool')) put('Site_water', g, floor);
      else put(`${side}_surface`, finish(g, name, floor * 40 + i), floor);
    }));
    const { leaves, trunks } = plantGeometries(plants, 60 + floor);
    leaves.forEach((g) => put(`${side}_leaf`, g, floor));
    trunks.forEach((g) => put(`${side}_surface`, g, floor));
  };

  const meshes = () => Object.entries(parts).filter(([, list]) => list.length).map(([name, list]) => {
    const kind = name.split('_')[1];
    const all = mergeGeometries(list.map((g) => {
      Object.keys(g.attributes).forEach((key) => KEEP[kind].includes(key) || g.deleteAttribute(key));
      const { count } = g.attributes.position;
      g.setAttribute('floorIndex', new g.attributes.position.constructor(new Float32Array(count).fill(g.userData.floor), 1));
      return g;
    }));
    const { attributes: a } = all;
    const { count } = a.position;
    const tag = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      tag[i * 3] = a.floorIndex.getX(i);
      tag[i * 3 + 1] = a.surface?.getX(i) ?? 0;
      tag[i * 3 + 2] = (a.surface?.getY(i) ?? 0) * GLOW;
    }
    const out = {
      POSITION: { array: a.position.array, size: 3, as: 'position' },
      NORMAL: { array: a.normal.array, size: 3, as: 'normal' },
      _TAG: { array: tag, size: 3, as: 'byte' },
    };
    // Square roots spread the dark tones over the eight bits; the shader side squares them again.
    if (a.color) out._TONE = { array: a.color.array.map(Math.sqrt), size: 3, as: 'unit' };
    if (kind === 'leaf' || kind === 'clear') out.TEXCOORD_0 = { array: a.uv.array, size: 2, as: 'uv' };
    if (kind === 'glass') {
      const wall = new Float32Array(count * 3);
      for (let i = 0; i < count; i += 1) wall.set([a.uv.getX(i), a.uv.getY(i), a.storey.getX(i)], i * 3);
      out._WALL = { array: wall, size: 3, as: 'float' };
    }
    return { name, ...indexed(out, count) };
  });
  return { collect, meshes };
}
