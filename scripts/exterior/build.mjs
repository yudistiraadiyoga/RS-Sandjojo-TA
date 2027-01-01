/**
 * Draws the outside of all three buildings with the ground around them and writes
 * public/models/RS_Sandjojo_Sample.glb, ready to be shown: one mesh per kind of material, with the floor number in
 * every vertex, plus one plain shape per floor (Hospital_*, Parking_*, FK_*) that the pointer is tested against.
 *
 *   npm run build:exterior
 */

import { writeFileSync } from 'node:fs';
import { weld } from '../../src/three/shapes.js';
import { faculty } from './faculty.mjs';
import { writeGlb } from './glb.mjs';
import { hospital } from './hospital.mjs';
import { Kit } from './kit.mjs';
import { joiner } from './mesh.mjs';
import { skin } from './skin.mjs';

const OUT = new URL('../../public/models/RS_Sandjojo_Sample.glb', import.meta.url);

const floors = [...hospital(), ...faculty()];
const ground = new Kit();
skin(ground, 'Site');
// See-through railings of the garden are drawn with those of the building, on the storey they belong to.
const AT_GROUND = floors.findIndex(({ node }) => node === 'Hospital_GF');

const { collect, meshes: joined } = joiner();
floors.forEach(({ kit }, floor) => collect(kit, floor, 'Building'));
collect(ground, AT_GROUND, 'Site');

const meshes = joined();
const nodes = floors.map(({ node }, index) => ({ name: node, children: [], extras: { index } }));
floors.forEach(({ node, shape }) => {
  const g = weld(shape.index ? shape.toNonIndexed() : shape);
  meshes.push({ name: `${node}_shape`, parent: node, index: g.index.array, count: g.attributes.position.count, attributes: { POSITION: { array: g.attributes.position.array, size: 3, as: 'position' } } });
});
nodes.push({ name: 'Site_Context', children: [] });

const { file, sizes } = writeGlb(meshes, nodes);
writeFileSync(OUT, file);
meshes.filter(({ name }) => !name.endsWith('_shape')).forEach((m) => console.log(m.name.padEnd(18), `${m.count} titik, ${m.index.length / 3} segitiga, ${(sizes[m.name] / 1024).toFixed(0)} KB`));
console.log(`${floors.length} lantai, ${file.length} byte (${(file.length / 1048576).toFixed(2)} MB)`);
