/**
 * Draws the outside of all three buildings and writes public/models/RS_Sandjojo_Sample.glb, ready to
 * be shown: one mesh per kind of material, with the floor number in every vertex, plus one plain
 * shape per floor (Hospital_*, Parking_*, FK_*) that the pointer is tested against.
 *
 *   npm run build:exterior
 */

import { writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { finish, projectUVs } from '../../src/three/materials.js';
import { weld } from '../../src/three/shapes.js';
import { plantGeometries, vary } from '../../src/three/vegetation.js';
import { faculty } from './faculty.mjs';
import { writeGlb } from './glb.mjs';
import { hospital } from './hospital.mjs';

const OUT = new URL('../../public/models/RS_Sandjojo_Sample.glb', import.meta.url);
const GLOW = 32;

const floors = [...(await hospital()), ...faculty()];
const parts = { surface: [], glass: [], leaf: [], clear: [] };
const numbered = (g, floor) => {
  g.userData.floor = floor;
  return g.index ? g.toNonIndexed() : g;
};
const put = (kind, geometry, floor) => {
  const g = numbered(geometry, floor);
  g.userData = { floor };
  parts[kind].push(g);
};

floors.forEach(({ kit }, floor) => {
  kit.parts.forEach((list, name) => list.forEach((g, i) => {
    if (name === 'glass') put('glass', projectUVs(g, { storey: true }), floor);
    else if (name === 'railGlass') put('clear', g, floor);
    else put('surface', finish(g, name, floor * 40 + i), floor);
  }));
  const { leaves, trunks } = plantGeometries({
    shrubs: vary(kit.shrubs, { h: 1, spread: 0.9, w: 1.1, seed: 60 + floor }),
    trees: vary(kit.trees, { h: 3.6, spread: 0.5, w: 0.95, seed: 90 + floor }),
  });
  leaves.forEach((g) => put('leaf', g, floor));
  trunks.forEach((g) => put('surface', g, floor));
});

const KEEP = { surface: ['position', 'normal', 'color', 'surface'], glass: ['position', 'normal', 'uv', 'storey'], leaf: ['position', 'normal', 'uv', 'color'], clear: ['position', 'normal'] };

const meshes = Object.entries(parts).filter(([, list]) => list.length).map(([kind, list]) => {
  const merged = weld(mergeGeometries(list.map((g) => {
    Object.keys(g.attributes).forEach((name) => KEEP[kind].includes(name) || g.deleteAttribute(name));
    const { count } = g.attributes.position;
    const { floor } = g.userData;
    g.setAttribute('floorIndex', g.attributes.position.clone());
    const f = new Float32Array(count).fill(floor);
    g.setAttribute('floorIndex', new g.attributes.position.constructor(f, 1));
    return g;
  })));
  const { attributes: a } = merged;
  const count = a.position.count;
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
  if (kind === 'leaf') out.TEXCOORD_0 = { array: a.uv.array, size: 2, as: 'short' };
  if (kind === 'glass') {
    const wall = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) wall.set([a.uv.getX(i), a.uv.getY(i), a.storey.getX(i)], i * 3);
    out._WALL = { array: wall, size: 3, as: 'float' };
  }
  return { name: `Building_${kind}`, index: merged.index.array, count, attributes: out };
});
meshes.forEach((m) => console.log(m.name.padEnd(18), `${m.count} titik, ${m.index.length / 3} segitiga`));

const nodes = floors.map(({ node }, index) => ({ name: node, children: [], extras: { index } }));
floors.forEach(({ node, shape }) => {
  const g = weld(shape.index ? shape.toNonIndexed() : shape);
  meshes.push({ name: `${node}_shape`, parent: node, index: g.index.array, count: g.attributes.position.count, attributes: { POSITION: { array: g.attributes.position.array, size: 3, as: 'position' } } });
});
nodes.push({ name: 'Site_Context', children: [] });

const file = await writeGlb(meshes, nodes);
writeFileSync(OUT, file);
console.log(`${floors.length} lantai, ${(file.length / 1024).toFixed(0)} KB, ${(gzipSync(file).length / 1024).toFixed(0)} KB dengan gzip`);
