/**
 * PBR materials for the building and the site. The .glb only carries flat colours and no UVs,
 * so its `mat_*` names are mapped to the recipes below and UVs are projected in metres.
 */

import * as THREE from 'three';
import {
  asphaltTexture, concreteTexture, grassTexture, lampRowTexture, leafTexture, pavingTexture,
  poolTexture, roughnessTexture, timberTexture, windowTextures,
} from './textures.js';

const WARM = 0xffc47a;

/** Writes UVs in metres: seen from above on flat faces, along the wall on upright ones. */
export function projectUVs(geometry, { storey = false } = {}) {
  const pos = geometry.attributes.position;
  const nor = geometry.attributes.normal;
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const nx = nor.getX(i);
    const nz = nor.getZ(i);
    const flat = Math.abs(nor.getY(i)) > 0.7;
    const len = Math.hypot(nx, nz) || 1;
    uv[i * 2] = flat ? x : (x * nz - z * nx) / len;
    // On glazing v spans one storey, whatever its height.
    uv[i * 2 + 1] = flat ? z : storey ? (y - min.y) / (max.y - min.y) : y;
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geometry;
}

/**
 * Lets a material turn see-through without a second shader variant: compiling one takes seconds on
 * integrated graphics. `transparent` can then be flipped freely, without needsUpdate.
 */
function fadeable(material, { leaf = false } = {}) {
  // Two-pass drawing of see-through double-sided faces would recompile on every frame.
  material.forceSinglePass = true;
  material.userData.leaf = leaf;
  material.onBeforeCompile = leaf ? patchLeaf : patchAlpha;
  return material;
}

function patchAlpha(shader) {
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <opaque_fragment>',
    'gl_FragColor = vec4( outgoingLight, diffuseColor.a );'
  );
}

/** Crown normals point away from the trunk; flipping them on back faces would make cards flicker dark. */
function patchLeaf(shader) {
  patchAlpha(shader);
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <normal_fragment_begin>',
    'float faceDirection = 1.0;\nvec3 normal = normalize( vNormal );\nvec3 nonPerturbedNormal = normal;'
  );
}

export function createMaterials() {
  const tex = {
    concrete: concreteTexture(),
    rough: roughnessTexture(),
    asphalt: asphaltTexture(),
    paving: pavingTexture(),
    grass: grassTexture(),
    timber: timberTexture(),
    lamps: lampRowTexture(),
    leaf: leafTexture(),
    pool: poolTexture(),
    windows: windowTextures(),
  };
  const std = (params, options) => fadeable(new THREE.MeshStandardMaterial(params), options);
  const plaster = (color, roughness = 0.9) => std({ color, roughness, map: tex.concrete, roughnessMap: tex.rough });
  const metal = (color, roughness = 0.42) => std({ color, roughness, metalness: 0.85, roughnessMap: tex.rough });
  const timber = (color) => std({ color, roughness: 0.68, map: tex.timber });
  const glass = (color, emissive, emissiveIntensity) =>
    std({
      color, emissive, emissiveIntensity,
      roughness: 0.09, metalness: 0.35, envMapIntensity: 1.5,
      map: tex.windows.map, emissiveMap: tex.windows.light,
    });

  const byName = {
    mat_basement: plaster(0x6d7981),
    mat_semibasement: plaster(0x7e8a90),
    mat_slab: plaster(0xd9d4ca, 0.82),
    mat_podium_fin: timber(0x9c7352),
    mat_glass_warm: glass(0x34444e, WARM, 1.25),
    mat_glass_cool: glass(0x2f4a58, 0xffd6a0, 0.7),
    mat_upper_wall: plaster(0xe4dfd5),
    mat_bay_accent: plaster(0xd8cbb8, 0.78),
    mat_mullion: metal(0x2b2f33),
    mat_garden: std({ color: 0x6f8a45, roughness: 0.95, map: tex.grass }),
    mat_parking_slab: plaster(0xb9b8b3),
    mat_parking_core: plaster(0x5b666b),
    mat_parking_light: std({ color: 0x8d8a84, roughness: 0.9, emissive: 0xffdcae, emissiveIntensity: 1.7, emissiveMap: tex.lamps }),
    mat_bridge: glass(0x2d3a42, WARM, 0.95),
    mat_mep: metal(0x59626a, 0.6),
    mat_gold_accent: timber(0xa8845c),
    mat_canopy: std({ color: 0xd9d6d0, roughness: 0.4, metalness: 0.3, emissive: WARM, emissiveIntensity: 0.12 }),
  };

  const site = {
    asphalt: std({ color: 0x4c4b4b, roughness: 0.98, map: tex.asphalt, roughnessMap: tex.rough }),
    lane: std({ color: 0x68635d, roughness: 0.95, map: tex.asphalt, roughnessMap: tex.rough }),
    paving: std({ color: 0xa89c8c, roughness: 0.92, map: tex.paving, roughnessMap: tex.rough }),
    curb: plaster(0xb8b2a8),
    grass: std({ color: 0x86a04f, roughness: 0.97, map: tex.grass }),
    terrain: std({ color: new THREE.Color(1.25, 1.25, 1.2), roughness: 1, map: tex.grass, vertexColors: true }),
    marking: std({ color: 0xe6e1d6, roughness: 0.75 }),
    water: std({ color: 0x24404c, roughness: 0.06, metalness: 0.4, envMapIntensity: 1.4 }),
    // Context buildings stay matte white, so the hospital remains the subject.
    model: std({ color: 0xcfcac2, roughness: 0.95 }),
    modelGlass: std({
      color: 0x55616a, roughness: 0.3, metalness: 0.1, emissive: WARM, emissiveIntensity: 0.34,
      map: tex.windows.map, emissiveMap: tex.windows.light,
    }),
    house: std({ color: 0xb9b2a8, roughness: 0.95 }),
    roof: std({ color: 0xffffff, roughness: 0.9 }),
    bark: std({ color: 0x5f4c3b, roughness: 0.95 }),
    palm: std({ color: 0xffffff, roughness: 0.8, side: THREE.DoubleSide, vertexColors: true }),
    pole: metal(0x2e3236, 0.5),
    bridge: std({ color: 0x565b60, roughness: 0.6, metalness: 0.45 }),
    lamp: std({ color: 0xfff0d8, emissive: 0xffb866, emissiveIntensity: 5 }),
    carBody: std({ color: 0xffffff, roughness: 0.28, metalness: 0.45 }),
    carGlass: std({ color: 0x12181d, roughness: 0.12, metalness: 0.5 }),
    pool: new THREE.MeshBasicMaterial({
      color: 0xff9a45, map: tex.pool, transparent: true, opacity: 0.34, depthWrite: false,
      blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    }),
  };

  /** A new leaf material each time, because every planted floor fades on its own. */
  const leaf = () =>
    std(
      { map: tex.leaf, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.85, vertexColors: true, envMapIntensity: 0.7 },
      { leaf: true }
    );

  /**
   * Gives one mesh of the .glb its PBR recipe. Unknown names keep the material of the file.
   * Every mesh gets its own copy, so each floor can glow, dim or fade alone.
   */
  function dress(mesh) {
    const recipe = byName[mesh.material.name];
    if (recipe) projectUVs(mesh.geometry, { storey: recipe.emissiveMap === tex.windows.light });
    mesh.material = fadeable((recipe ?? mesh.material).clone());
  }

  return { site, leaf, dress };
}
