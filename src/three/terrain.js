/** Rolling land beyond the flat site, with the low houses and tree cover of Mijen. */

import * as THREE from 'three';
import { finish } from './materials.js';
import { seeded } from './textures.js';

const CENTRE_Z = 60;

/** Ground height in metres. Flat around the campus, rising towards the south, the Ungaran side. */
function heightAt(x, z) {
  const away = THREE.MathUtils.smoothstep(Math.hypot(x, z - CENTRE_Z), 380, 1100);
  const roll = Math.sin(x * 0.0071 + 1.3) * Math.cos(z * 0.0063) + 0.5 * Math.sin(x * 0.017 + z * 0.012);
  const climb = THREE.MathUtils.clamp((z - x) / 1800, 0, 1);
  return -0.12 + away * (9 + roll * 9 + climb * 34);
}

/** Geometry of the land, coloured per vertex. */
export function terrainGeometry() {
  const geo = new THREE.PlaneGeometry(3000, 3000, 80, 80).rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  const tones = [0x5d7439, 0x75823f, 0x4d6335, 0x87834a].map((t) => new THREE.Color(t));
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    // Below the hospital and Gedung FK the land drops, so ramps can go down through the paving.
    const built = x > -1 && x < 38 && z > -1 && z < 76;
    pos.setY(i, built ? -9 : heightAt(x, z));
    const t = (Math.sin(x * 0.019) * Math.sin(z * 0.023 + 2) * 0.5 + 0.5) * 2.99;
    c.copy(tones[Math.floor(t)]).lerp(tones[Math.floor(t) + 1], t % 1).multiplyScalar(1.6).toArray(colors, i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return finish(geo, 'terrain');
}

/** Houses as one box and one hip roof, repeated, plus places for the trees between them. */
export function neighbours({ house, plain }, seed) {
  const rand = seeded(seed);
  const occupied = (x, z) =>
    (x > -236 && x < 92 && z > -82 && z < 238) || // campus and its streets
    Math.abs(z + 70) < 14 ||
    (x > -240 && x < 200 && z > -230 && z < 0) || // open ground in front of the camera presets
    (x > 62 && x < 94);
  const pick = (count, near, reach, power) => {
    const out = [];
    while (out.length < count) {
      const a = rand() * Math.PI * 2;
      const r = near + rand() ** power * reach;
      const x = Math.cos(a) * r;
      const z = CENTRE_Z + Math.sin(a) * r;
      if (!occupied(x, z)) out.push([x, z, heightAt(x, z)]);
    }
    return out;
  };
  const homes = pick(420, 120, 560, 0.75).map(([x, z, y]) => ({
    x, y, z,
    turn: (rand() - 0.5) * 0.3 + (rand() > 0.5 ? Math.PI / 2 : 0),
    w: 8 + rand() * 7,
    d: 7 + rand() * 4,
    h: rand() > 0.72 ? 7 : 3.8,
    tone: rand(),
  }));

  const wall = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const roof = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1).toNonIndexed().rotateY(Math.PI / 4).translate(0, 0.5, 0);
  roof.computeVertexNormals();
  const walls = new THREE.InstancedMesh(wall, house, homes.length);
  const roofs = new THREE.InstancedMesh(roof, plain, homes.length);
  const o = new THREE.Object3D();
  const c = new THREE.Color();
  homes.forEach(({ x, y, z, turn, w, d, h, tone }, i) => {
    o.position.set(x, y - 0.5, z);
    o.rotation.set(0, turn, 0);
    o.scale.set(w, h + 0.5, d);
    o.updateMatrix();
    walls.setMatrixAt(i, o.matrix);
    o.position.y = y + h;
    o.scale.set(w * 1.14, 2.3, d * 1.14);
    o.updateMatrix();
    roofs.setMatrixAt(i, o.matrix);
    roofs.setColorAt(i, c.set(tone > 0.45 ? 0x93604a : 0x7c7570).multiplyScalar(0.8 + tone * 0.3));
  });
  return { meshes: [walls, roofs], trees: pick(560, 110, 640, 0.8) };
}
