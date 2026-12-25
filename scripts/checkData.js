/** Memeriksa data, aset, dan nama node model 3D. Jalankan dengan `npm run check`. */

import { existsSync, readFileSync } from 'node:fs';
import * as config from '../src/config/projectConfig.js';
import { BRIDGES } from '../src/data/bridges.js';
import { cutaways } from '../src/data/cutaways.js';
import { CUTAWAY_SHAPES } from '../src/data/cutawayShapes.js';
import { concept } from '../src/data/editorial.js';
import { FLOORS } from '../src/data/index.js';
import { SECTION_SHAPES } from '../src/data/sectionShapes.js';

const FLOOR_FIELDS = ['id', 'meshName', 'building', 'code', 'shortLabel', 'title', 'elevation', 'area', 'zone', 'planImage', 'summary', 'description'];
const INST_FIELDS = ['id', 'num', 'name', 'area', 'category', 'color', 'suggestedFile', 'description', 'circulation', 'academicRole'];

const problems = [];
const expect = (ok, message) => ok || problems.push(message);
const inPublic = (path) => existsSync(new URL(`../public${path}`, import.meta.url));

function checkUnique(ids, what) {
  ids.filter((id, i) => ids.indexOf(id) !== i).forEach((id) => problems.push(`${what} "${id}" dipakai lebih dari sekali`));
}

/** Potongan JSON di awal berkas .glb. */
function readGltf(path) {
  const file = readFileSync(new URL(`../public${path}`, import.meta.url));
  return JSON.parse(file.toString('utf8', 20, 20 + file.readUInt32LE(12)));
}

/** Nama node tingkat atas. */
function readNodeNames(path) {
  const gltf = readGltf(path);
  return new Set(gltf.scenes[gltf.scene ?? 0].nodes.map((i) => gltf.nodes[i].name));
}

const buildingIds = config.buildings.map((b) => b.id);
const presetIds = config.cameraPresets.map((p) => p.id);
const floorIds = FLOORS.map((f) => f.id);
const installations = FLOORS.flatMap((f) => f.installations);
const instIds = installations.map((i) => i.id);

checkUnique(floorIds, 'Id lantai');
checkUnique(instIds, 'Id instalasi');

for (const f of FLOORS) {
  FLOOR_FIELDS.forEach((key) => expect(f[key], `Lantai ${f.id}: "${key}" kosong`));
  expect(buildingIds.includes(f.building), `Lantai ${f.id}: gedung "${f.building}" tidak ada di projectConfig.js`);
  expect(/^[+\-−]?\d+,\d+( \/ [+\-−]?\d+,\d+)? m$/.test(f.elevation), `Lantai ${f.id}: elevasi "${f.elevation}" harus seperti "+7,00 m", atau "+7,00 / +3,90 m" untuk dek split-level`);
  [f.planImage, f.planImage.replace('.webp', '_hd.webp')].forEach((image) => expect(inPublic(image), `Lantai ${f.id}: berkas public${image} tidak ditemukan`));
}
for (const i of installations) {
  INST_FIELDS.forEach((key) => expect(i[key], `Instalasi ${i.id}: "${key}" kosong`));
  expect(i.specs?.length, `Instalasi ${i.id}: "specs" kosong`);
  expect(SECTION_SHAPES[i.id] || i.section, `Instalasi ${i.id}: tidak punya kontur maupun kotak section`);
  expect(!i.renderImage || inPublic(i.renderImage), `Instalasi ${i.id}: berkas public${i.renderImage} tidak ditemukan`);
}

Object.keys(SECTION_SHAPES).forEach((id) => expect(instIds.includes(id), `sectionShapes.js: "${id}" tidak ada di data lantai`));
config.buildings.forEach((b) => expect(presetIds.includes(b.camera), `Gedung ${b.id}: preset kamera "${b.camera}" tidak ada`));
[...config.floorStack.blocks.flatMap((b) => b.bridges?.floors ?? []), concept.feature.floor, ...concept.topics.map((t) => t.floor)].forEach((id) =>
  expect(floorIds.includes(id), `Lantai "${id}" dirujuk, tetapi tidak ada di data`)
);

/** Nama mesh di berkas alat bersama; lantai menempatkannya lewat `items` dan `walk`. */
const kitParts = new Set(['kit', 'teknik'].flatMap((kit) => readGltf(`/interior/${kit}.glb`).meshes.map((m) => m.name)));

for (const id of config.interiorFloors) {
  expect(floorIds.includes(id), `interiorFloors: lantai "${id}" tidak ada di data`);
  const name = id.toLowerCase();
  [`${name}.glb`, `${name}.json`, `${name}_floor.webp`, `${name}_wall.webp`].forEach((file) =>
    expect(inPublic(`/interior/${file}`), `Lantai ${id}: berkas public/interior/${file} tidak ditemukan`)
  );
  if (!inPublic(`/interior/${name}.json`)) continue;
  const { items, walk } = JSON.parse(readFileSync(new URL(`../public/interior/${name}.json`, import.meta.url)));
  new Set([...Object.keys(items), ...walk.flatMap((w) => [w.k, ...(w.push ? [w.push] : [])])]).forEach((kind) =>
    expect(kitParts.has(kind), `Lantai ${id}: alat "${kind}" tidak ada di kit.glb maupun teknik.glb`)
  );
}

BRIDGES.flatMap((b) => b.floors).forEach((id) => expect(floorIds.includes(id), `bridges.js: lantai "${id}" tidak ada di data`));

for (const { id, sheet } of cutaways) {
  [id, ...(sheet ? [`${id}_2d`] : [])].flatMap((file) => [`${file}.webp`, `${file}_hd.webp`]).forEach((file) => expect(inPublic(`/potongan/${file}`), `Potongan ${id}: berkas public/potongan/${file} tidak ditemukan`));
  expect(CUTAWAY_SHAPES[id], `Potongan ${id}: letak lantai tidak ada di cutawayShapes.js`);
  Object.keys(CUTAWAY_SHAPES[id]?.floors ?? {}).forEach((floor) => expect(floorIds.includes(floor), `cutawayShapes.js: lantai "${floor}" tidak ada di data`));
}

if (inPublic(config.model.url)) {
  const nodes = readNodeNames(config.model.url);
  [...FLOORS.map((f) => f.meshName), ...config.model.undergroundNodes, config.model.siteNode].forEach((name) =>
    expect(nodes.has(name), `Model 3D: node "${name}" tidak ditemukan`)
  );
} else {
  problems.push(`Model public${config.model.url} tidak ditemukan`);
}

if (problems.length) {
  console.error(`Ditemukan ${problems.length} masalah:\n- ${problems.join('\n- ')}`);
  process.exitCode = 1;
} else {
  const renders = installations.filter((i) => i.renderImage).length;
  console.log(`Data lengkap: ${FLOORS.length} lantai, ${installations.length} instalasi, ${renders} render terpasang.`);
}
