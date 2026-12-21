/**
 * Merges every floor of the .glb and its added detail into a handful of meshes. The floor number
 * travels with each vertex, so floors still fade one by one. The nodes of the .glb stay in the
 * scene for picking, on a layer the camera does not draw.
 */

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { detailFloor } from './facade.js';
import { finish, hasFinish, projectUVs, setSeeThrough } from './materials.js';
import { weld } from './shapes.js';
import { plantGeometries } from './vegetation.js';

/** Layer of the original meshes: seen by the raycaster only. */
export const PICK_LAYER = 1;

const KEEP = {
  surface: ['position', 'normal', 'uv', 'color', 'surface'],
  glass: ['position', 'normal', 'uv', 'storey'],
  leaf: ['position', 'normal', 'uv', 'color'],
  clear: ['position', 'normal'],
};

function numbered(geometry, index, keep) {
  const out = geometry.index ? geometry.toNonIndexed() : geometry;
  Object.keys(out.attributes).forEach((name) => {
    if (!keep.includes(name)) out.deleteAttribute(name);
  });
  const { count } = out.attributes.position;
  out.setAttribute('floorIndex', new THREE.BufferAttribute(new Float32Array(count).fill(index), 1));
  return out;
}

/**
 * @param {THREE.Mesh[][]} floors meshes of the .glb per floor
 * @param {ReturnType<import('./materials.js').createMaterials>} materials
 */
export function createBuilding(floors, { building, keep, opacities }) {
  const group = new THREE.Group();
  group.name = 'Building';
  const parts = { surface: [], glass: [], leaf: [], clear: [] };
  const own = []; // meshes that keep the material of the file
  const put = (kind, geometry, index) => parts[kind].push(numbered(geometry, index, KEEP[kind]));

  floors.forEach((meshes, index) => {
    const source = meshes.map(({ material, geometry, matrixWorld }) => ({
      material, geometry: geometry.clone().applyMatrix4(matrixWorld),
    }));
    const detail = detailFloor(source, index);
    source.forEach(({ material, geometry }, i) => {
      const mesh = meshes[i];
      if (/^mat_(glass|bridge)/.test(material.name)) put('glass', projectUVs(geometry, { storey: true }), index);
      else if (hasFinish(material.name)) put('surface', finish(geometry, material.name, index * 20 + i), index);
      else {
        mesh.material = keep(material, index);
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.layers.enable(PICK_LAYER);
        own.push({ mesh, index });
        return;
      }
      mesh.layers.set(PICK_LAYER);
    });
    detail.parts.forEach((list, name) =>
      list.forEach((g, i) => {
        if (name === 'glass') put('glass', projectUVs(g, { storey: true }), index);
        else if (name === 'railGlass') put('clear', g, index);
        else put('surface', finish(g, name, index * 40 + i), index);
      })
    );
    const { leaves, trunks } = plantGeometries(detail);
    leaves.forEach((g) => put('leaf', g, index));
    trunks.forEach((g) => put('surface', g, index));
  });

  const { solid, ghost, clear, depth, leafDepth } = building;
  const add = (list, material, depthMaterial) => {
    const mesh = new THREE.Mesh(weld(mergeGeometries(list)), material);
    mesh.receiveShadow = true;
    mesh.castShadow = Boolean(depthMaterial);
    if (depthMaterial) mesh.customDepthMaterial = depthMaterial;
    group.add(mesh);
    return mesh;
  };
  const ghosts = [];
  const addGhost = ({ geometry }, material) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.receiveShadow = true;
    group.add(mesh);
    ghosts.push(mesh);
  };
  if (parts.surface.length) addGhost(add(parts.surface, solid.surface, depth), ghost.surface);
  if (parts.glass.length) addGhost(add(parts.glass, solid.glass, depth), ghost.glass);
  if (parts.leaf.length) add(parts.leaf, solid.leaf, leafDepth);
  if (parts.clear.length) add(parts.clear, clear).renderOrder = 20;

  const showGhosts = (on) =>
    ghosts.forEach((mesh) => {
      mesh.visible = on;
    });
  showGhosts(false);

  return {
    group,
    showGhosts,
    /** 1 is solid; below that a floor turns see-through and stops casting shadows. */
    setOpacity(index, value) {
      opacities[index] = value;
      showGhosts(opacities.some((o) => o < 1));
      own.filter((o) => o.index === index).forEach(({ mesh }) => {
        mesh.material.opacity = value;
        setSeeThrough(mesh.material, value < 1);
        mesh.castShadow = value >= 1;
      });
    },
  };
}
