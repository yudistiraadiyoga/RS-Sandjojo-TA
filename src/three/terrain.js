/** Rolling land beyond the flat site, with plain white blocks and tree cover around it. */

import * as THREE from 'three';
import { masterPlan } from '../config/masterPlan.js';
import { finish } from './materials.js';
import { distanceTo, within } from './shapes.js';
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
  const tones = [0xb0b8a3, 0xbac0ad, 0xa7b09b, 0xc3c7b7].map((t) => new THREE.Color(t));
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    // Below the hospital and Gedung FK the land drops, so ramps can go down through the paving.
    const built = x > -1 && x < 38 && z > -1 && z < 76;
    pos.setY(i, built ? -9 : heightAt(x, z));
    const t = (Math.sin(x * 0.019) * Math.sin(z * 0.023 + 2) * 0.5 + 0.5) * 2.99;
    c.copy(tones[Math.floor(t)]).lerp(tones[Math.floor(t) + 1], t % 1).toArray(colors, i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return finish(geo, 'terrain');
}

/**
 * Surrounding blocks as plain matte volumes in tidy rows along the streets, plus places for trees.
 * Their size and place are indicative.
 */
export function neighbours({ house }, seed) {
  const rand = seeded(seed);
  // Free of the campus and of every street by `d` metres.
  const { outline } = masterPlan.streets;
  const onStreet = (x, z, d) => within([x, z], outline) || distanceTo([x, z], outline) < d;
  const open = (x, z) =>
    (x > -250 && x < 104 && z > -96 && z < 330) || // campus and the green at its southern end
    (x > -300 && x < 260 && z > -300 && z < 0) || // open ground in front of the camera presets
    onStreet(x, z, 26);
  const blocks = [];
  for (let i = -15; i <= 15; i += 1) {
    for (let j = -12; j <= 15; j += 1) {
      // A wider gap after every third row reads as a street.
      const x = i * 42 + Math.floor(i / 3) * 14;
      const z = j * 34 + Math.floor(j / 3) * 16 + CENTRE_Z;
      const away = Math.hypot(x, z - CENTRE_Z);
      const [size, height, gap] = [rand(), rand(), rand()];
      if (away > 760 || gap < 0.2 || open(x, z)) continue;
      blocks.push({ x, z, y: heightAt(x, z), w: 20 + size * 12, d: 11 + height * 5, h: 7 + Math.round(height * 5) * 3.2 });
    }
  }
  const box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const volumes = new THREE.InstancedMesh(box, house, blocks.length);
  const o = new THREE.Object3D();
  blocks.forEach(({ x, y, z, w, d, h }, i) => {
    o.position.set(x, y - 2, z);
    o.scale.set(w, h + 2, d);
    o.updateMatrix();
    volumes.setMatrixAt(i, o.matrix);
  });

  const trees = [];
  const taken = (x, z) => onStreet(x, z, 7)
    || (x > -240 && x < 200 && z > -230 && z < 0)
    || blocks.some((b) => Math.abs(x - b.x) < b.w / 2 + 4 && Math.abs(z - b.z) < b.d / 2 + 4);
  while (trees.length < 620) {
    const a = rand() * Math.PI * 2;
    const r = 110 + rand() ** 0.8 * 640;
    const [x, z] = [Math.cos(a) * r, CENTRE_Z + Math.sin(a) * r];
    if (!taken(x, z)) trees.push([x, z, heightAt(x, z)]);
  }
  return { meshes: [volumes], trees };
}
