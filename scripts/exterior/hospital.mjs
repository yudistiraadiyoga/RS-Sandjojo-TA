/** Blok Timur and Blok Barat, still from the first model until the new outline is drawn. */

import { readFileSync } from 'node:fs';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { detailFloor } from '../../src/three/facade.js';
import { Kit } from './kit.mjs';

export async function hospital() {
  globalThis.self ??= globalThis;
  const b = readFileSync(new URL('./_old.glb', import.meta.url));
  const { scene } = await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), '');
  scene.updateMatrixWorld(true);
  return scene.children.filter((n) => n.name !== 'Site_Context').map((node, index) => {
    const source = [];
    node.traverse((o) => o.isMesh && source.push({ material: o.material, geometry: o.geometry.clone().applyMatrix4(o.matrixWorld) }));
    const detail = detailFloor(source, index);
    const kit = new Kit();
    source.forEach(({ material, geometry }) => kit.add(/^mat_(glass|bridge)/.test(material.name) ? 'glass' : material.name, geometry));
    detail.parts.forEach((list, name) => kit.add(name, ...list));
    kit.shrubs = detail.shrubs.map(({ x, y, z }) => [x, z, y]);
    kit.trees = detail.trees.map(({ x, y, z }) => [x, z, y]);
    const shape = mergeGeometries(source.map(({ geometry }) => {
      const g = geometry.toNonIndexed();
      Object.keys(g.attributes).forEach((k) => k === 'position' || g.deleteAttribute(k));
      return g;
    }));
    return { node: node.name, kit, shape };
  });
}
