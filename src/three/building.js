/**
 * Takes the finished building out of the .glb, which scripts/exterior/build.mjs writes: one mesh for
 * each kind of material. The floor number travels with each vertex, so floors still fade one by one.
 * The ground that the architect modelled comes as meshes of its own, so the X-ray can take it away with the campus.
 * The plain shape of every floor stays in the scene for picking, on a layer the camera does not draw.
 */

import * as THREE from 'three';
import { projectUVs } from './materials.js';

/** Layer of the plain floor shapes: seen by the raycaster only. */
export const PICK_LAYER = 1;

const GLOW = 1 / 32; // scale of the glow in the file

/** Splits the packed vertex data of the file into the attributes the shaders read. */
function unpack(mesh) {
  const { attributes: from, index } = mesh.geometry;
  const { count } = from.position;
  const out = new THREE.BufferGeometry().setIndex(index);
  const position = new Float32Array(count * 3);
  const { x: px, y: py, z: pz } = mesh.position;
  const scale = mesh.scale.x;
  for (let i = 0; i < count; i += 1) {
    position[i * 3] = from.position.getX(i) * scale + px;
    position[i * 3 + 1] = from.position.getY(i) * scale + py;
    position[i * 3 + 2] = from.position.getZ(i) * scale + pz;
  }
  out.setAttribute('position', new THREE.BufferAttribute(position, 3));
  out.setAttribute('normal', from.normal);

  const { _tag: tag, _tone: tone, _wall: wall, uv } = from;
  const fill = (name, size, value) => {
    const data = new Float32Array(count * size);
    for (let i = 0; i < count; i += 1) value(data, i);
    out.setAttribute(name, new THREE.BufferAttribute(data, size));
  };
  fill('floorIndex', 1, (d, i) => {
    d[i] = tag.getX(i);
  });
  if (tone) {
    fill('color', 3, (d, i) => {
      d[i * 3] = tone.getX(i) ** 2;
      d[i * 3 + 1] = tone.getY(i) ** 2;
      d[i * 3 + 2] = tone.getZ(i) ** 2;
    });
  }
  if (wall) {
    fill('uv', 2, (d, i) => {
      d[i * 2] = wall.getX(i);
      d[i * 2 + 1] = wall.getY(i);
    });
    fill('storey', 1, (d, i) => {
      d[i] = wall.getZ(i);
    });
  } else if (uv) {
    out.setAttribute('uv', uv);
    // The see-through panes carry the pattern of the net there.
    if (!tone) out.setAttribute('net', uv);
  }
  else if (tone) {
    projectUVs(out);
    fill('surface', 2, (d, i) => {
      d[i * 2] = tag.getY(i);
      d[i * 2 + 1] = tag.getZ(i) * GLOW;
    });
  }
  return out;
}

/**
 * @param {THREE.Object3D} model scene of the .glb
 * @param {ReturnType<import('./materials.js').createMaterials>} materials
 */
export function createBuilding(model, { building, site, opacities }) {
  const group = new THREE.Group();
  group.name = 'Building';
  const ground = new THREE.Group();
  ground.name = 'Site_Modelled';
  const { solid, clear, depth, leafDepth } = building;
  const solids = [];
  const add = (name, material, depthMaterial, home = group) => {
    const source = model.getObjectByName(name);
    if (!source) return null;
    source.removeFromParent();
    const mesh = new THREE.Mesh(unpack(source), material);
    mesh.receiveShadow = true;
    mesh.castShadow = Boolean(depthMaterial);
    if (depthMaterial) mesh.customDepthMaterial = depthMaterial;
    home.add(mesh);
    if (home === group) solids.push(mesh);
    return mesh;
  };
  add('Building_surface', solid.surface, depth);
  add('Building_glass', solid.glass, depth);
  add('Building_leaf', solid.leaf, leafDepth);
  const panes = add('Building_clear', clear);
  if (panes) panes.renderOrder = 20;
  // The ground comes after the building, so hidden ground is never shaded.
  const earth = add('Site_surface', site.ground, null, ground);
  if (earth) Object.assign(earth, { castShadow: true, renderOrder: 1 });
  const plants = add('Site_leaf', site.leaf, null, ground);
  if (plants) plants.castShadow = true;
  add('Site_water', site.water, null, ground);

  return {
    group,
    ground,
    solids,
    /** A floor that is not shown casts no shadow either. */
    setShown(index, shown) {
      opacities[index] = shown ? 1 : 0;
    },
  };
}
