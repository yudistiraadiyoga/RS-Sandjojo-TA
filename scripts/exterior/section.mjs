/**
 * Writes the four sections of the building to public/section/<A|B|C|D>.glb. Each one is the SketchUp model of the
 * architect cut along its line, closed where it was cut, with the basement, the ground and some furniture added.
 * The cut models are too large for the repository, so the folder that holds them is given:
 *
 *   node scripts/exterior/section.mjs <folder with AA.bin, AA.json, ...> [A B C D]
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { SECTION_FLOOR } from '../../src/three/section.js';
import { writeGlb } from './glb.mjs';
import { Kit } from './kit.mjs';
import { joiner } from './mesh.mjs';
import { openSkin } from './skin.mjs';

const [folder, ...only] = process.argv.slice(2);
if (!folder) throw new Error('Sebutkan folder hasil potongan');
const OUT = new URL('../../public/section/', import.meta.url);
mkdirSync(OUT, { recursive: true });

// What stands behind the cut is seen from a distance, and the kit of furniture carries more corners than show.
const tolerance = (node, finish) => (finish.startsWith('kit') ? 0.014 : node === 'far' ? 0.03 : 0.008);

(only.length ? only : ['A', 'B', 'C', 'D']).forEach((id) => {
  const skin = openSkin(pathToFileURL(resolve(folder, id + id)).href, tolerance);
  const kit = new Kit();
  skin(kit, 'near');
  skin(kit, 'far');
  const { collect, meshes } = joiner();
  collect(kit, SECTION_FLOOR, 'Building');
  const list = meshes();
  const { file } = writeGlb(list);
  writeFileSync(new URL(`${id}.glb`, OUT), file);
  console.log(`Potongan ${id}-${id}: ${list.reduce((n, m) => n + m.index.length / 3, 0)} segitiga, ${(file.length / 1048576).toFixed(2)} MB`);
});
