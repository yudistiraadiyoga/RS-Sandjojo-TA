/**
 * The inside of one floor, cut at 2.6 m: walls and floors with light baked in Blender, furniture and
 * people as instances of a shared kit. Built by the pipeline in ../blender-pipeline from the CAD plan.
 */
import * as THREE from 'three';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { bridgeworkOf, standsOn } from '../../data/bridges.js';
import { outsideOf } from '../../data/outside.js';
import { asset } from '../../utils/assets.js';
import { createPits } from './pits.js';
import { createWalkers } from './walkers.js';

const BASE = '/interior/';
// The light maps hold half of the baked value, and a basic material divides light by pi.
const LIGHT_SCALE = 2 * Math.PI;
const MASK_SIZE = 512;
// Metres round a bridge within which the building at its other end is shown, and from where it fades.
const REACH = 30;
const REACH_FULL = 12;
// From here on the mask has flattened and faded the furniture, so it is not worth drawing.
const REACH_ITEMS = 23.5;

const draco = new DRACOLoader(new THREE.LoadingManager().setURLModifier(asset)).setDecoderPath('/draco/');
const gltf = new GLTFLoader().setDRACOLoader(draco);
const kits = new Map();

const LIGHTS = ['floor', 'wall'];
// Files on their way or not used yet, so no file is ever asked for twice at the same time.
const files = new Map();

/** Lets the page draw a frame between two heavy steps. */
const breathe = () => new Promise((done) => setTimeout(done));

// A browser drops all running downloads when the network changes, so a cut line gets these pauses in ms.
const RETRY_AFTER = [500, 1500, 3000];

async function download(file, options, attempt = 0) {
  let response;
  try {
    response = await fetch(asset(BASE + file), options);
    if (response.ok) return await response.blob();
  } catch (cut) {
    if (attempt === RETRY_AFTER.length) throw cut;
    await new Promise((done) => setTimeout(done, RETRY_AFTER[attempt]));
    return download(file, options, attempt + 1);
  }
  throw new Error(`${file}: ${response.status}`);
}

const filesOf = (floorId) => {
  const id = floorId.toLowerCase();
  const outside = outsideOf(floorId);
  return [`${id}.glb`, `${id}.json`, ...LIGHTS.map((name) => `${id}_${name}.webp`), ...(outside ? [`${id}_luar.glb`] : []), ...(outside?.picture ? [`${id}_luar.webp`] : [])];
};

function request(file, options) {
  if (!files.has(file)) {
    const waiting = download(file, options);
    waiting.catch(() => files.delete(file));
    files.set(file, waiting);
  }
  return files.get(file);
}

export const prefetchFloor = (floorId) => filesOf(floorId).forEach((file) => request(file, { priority: 'low' }));

function loadKit(name) {
  if (!kits.has(name)) {
    const file = download(`${name}.glb`).then((blob) => blob.arrayBuffer());
    const loading = file.then((data) => gltf.parseAsync(data, BASE)).then(({ scene }) => {
      const parts = new Map();
      scene.traverse((o) => o.isMesh && parts.set(o.name, o.geometry));
      return parts;
    });
    kits.set(name, loading);
    // A failed download may be tried again with the next floor.
    loading.catch(() => kits.delete(name));
  }
  return kits.get(name);
}

/** Plants and garden furniture come in a file of their own. Their names start with this, and their colours hold their light. */
const isGreen = (kind) => kind.startsWith('t_');

/** Vehicles, plant and kitchen pieces sit in a second file, fetched with the first floor that needs one. */
async function loadParts(data) {
  let kit = await loadKit('kit');
  const kinds = [...new Set([...Object.keys(data.items), ...data.walk.flatMap((w) => (w.push ? [w.k, w.push] : [w.k]))])];
  if (kinds.some(isGreen)) kit = new Map([...kit, ...(await loadKit('taman'))]);
  if (kinds.every((kind) => kit.has(kind))) return kit;
  const parts = new Map([...kit, ...(await loadKit('teknik'))]);
  const missing = kinds.filter((kind) => !parts.has(kind));
  if (missing.length) {
    // A floor without a few pieces of equipment is worth more than no floor.
    console.error(`Alat tidak ada di kit.glb, teknik.glb, maupun taman.glb: ${missing.join(', ')}`);
    missing.forEach((kind) => delete data.items[kind]);
    data.walk = data.walk.filter((w) => parts.has(w.k) && (!w.push || parts.has(w.push)));
  }
  return parts;
}

/** Fetches what every floor shares, and the files of `floorIds`, before the first one is opened. */
export async function warmUp(floorIds) {
  draco.preload();
  await loadKit('kit').catch(() => {});
  floorIds.forEach(prefetchFloor);
}

const MASK_GLSL = `
#define WALL_TOP 2.7
#define WALL_LOW .28
uniform sampler2D uMask; uniform vec4 uMaskBox; uniform float uFocus; uniform float uOpen; uniform float uStand;
float outside(vec2 p) { return smoothstep(.62, .38, texture2D(uMask, (p - uMaskBox.xy) / uMaskBox.zw).r * uOpen) * uFocus; }
`;

/**
 * Lets a room stand out: outside the mask walls are cut low, furniture shrinks, and all fades to the backdrop.
 * All materials of a floor share the uniforms, so one value moves the whole floor. A `whole` part, such as a
 * ramp, is not cut at the height of the walls. What lies inside one of the `cuts` is left out.
 */
function focusable(material, uniforms, { instanced = false, whole = false, cuts = [] } = {}) {
  const before = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${MASK_GLSL}${instanced ? 'varying float vOut;' : 'varying vec3 vSpot;'}`)
      .replace(
        '#include <project_vertex>',
        instanced
          ? `vOut = outside((instanceMatrix * vec4(0., 0., 0., 1.)).xz);
             transformed.y *= (1. - .9 * vOut) * uStand;
             #include <project_vertex>`
          : `vSpot = transformed;
             #include <project_vertex>`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform vec3 uBackdrop;\n${instanced ? 'varying float vOut;' : `${MASK_GLSL}varying vec3 vSpot; float vOut;`}`)
      .replace(
        '#include <clipping_planes_fragment>',
        instanced ? '' : `vOut = outside(vSpot.xz);
          if (vSpot.y > mix(${whole ? '99.' : 'WALL_TOP'}, WALL_LOW, vOut)) discard;
          ${cuts.map((c) => `if (all(greaterThan(vec4(vSpot.xz, ${glsl(c[1])}, ${glsl(c[3])}), vec4(${glsl(c[0])}, ${glsl(c[2])}, vSpot.xz)))) discard;`).join('\n')}`
      )
      .replace('#include <tonemapping_fragment>', '#include <tonemapping_fragment>\ngl_FragColor.rgb = mix(gl_FragColor.rgb, uBackdrop, vOut * .72);');
  };
  material.customProgramCacheKey = () => `focus-${instanced}-${whole}-${cuts.join()}-${before.toString().length}`;
  return material;
}

const glsl = (n) => n.toFixed(3);

const glassPane = () => new THREE.MeshBasicMaterial({ color: 0x9fc4c4, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false });

/** Lawn and timber floors in the soft tones of the model outside: how far to go there, the colour, and the mean brightness of the picture. */
const TONES = { Floor_garden: { share: 0.8, colour: 0xb8c6a5, mean: 0.191 }, Floor_staff: { share: 0.7, colour: 0xc9b094, mean: 0.443 }, Floor_ward: { share: 0.7, colour: 0xc9b094, mean: 0.443 } };

function toned(material, { share, colour, mean }) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTone = { value: new THREE.Color(colour) };
    shader.uniforms.uShare = { value: new THREE.Vector2(share, mean) };
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uTone; uniform vec2 uShare;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        diffuseColor.rgb = mix(diffuseColor.rgb, uTone * mix(1., dot(diffuseColor.rgb, vec3(.2126, .7152, .0722)) / uShare.y, .6), uShare.x);`);
  };
  return material;
}

function placements(rows) {
  const at = new THREE.Vector3();
  const turn = new THREE.Quaternion();
  const size = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  // Plan north is -z in the scene; the kit keeps its front along +x.
  return rows.map(([x, y, z, angle, sx, sy, sz]) =>
    new THREE.Matrix4().compose(at.set(x, z, -y), turn.setFromAxisAngle(up, THREE.MathUtils.degToRad(angle)), size.set(sx, sz, sy))
  );
}

/**
 * With `around`, a point on the axes of the site, only what lies near it is furnished and the rest fades,
 * unless the `whole` floor is wanted.
 * The building comes first; `furnish` adds furniture and people, which need the larger shared kit.
 * `signal` stops the work for a floor nobody waits for any more. Its downloads go on and are kept, so
 * coming back to that floor never fetches a file again.
 */
export async function loadFloorModel(floorId, { backdrop, anisotropy, around = null, whole = false, signal }) {
  const id = floorId.toLowerCase();
  const step = async (work) => {
    const done = await work;
    signal?.throwIfAborted();
    return done;
  };
  const map = async (name) => {
    // An image element would be decoded on the main thread at the first draw, during the flight to the floor.
    const picture = await createImageBitmap(await step(request(`${id}_${name}.webp`)), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
    const texture = new THREE.Texture(picture);
    texture.needsUpdate = true;
    texture.flipY = false;
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.channel = name === 'luar' ? 0 : 1;
    texture.anisotropy = anisotropy;
    return texture;
  };
  loadKit('kit').catch(() => {});
  const plan = step(request(`${id}.json`)).then((file) => file.text()).then(JSON.parse);
  const bridgework = bridgeworkOf(floorId);
  const own = bridgework.part && !around ? `${bridgework.part}.glb` : null;
  const outside = outsideOf(floorId);
  // Without its garden a floor still opens, with the lawns of its own model.
  const garden = outside && Promise.all([
    step(request(`${id}_luar.glb`)).then((file) => file.arrayBuffer()).then((data) => gltf.parseAsync(data, BASE)),
    outside.picture && map('luar'),
  ]).catch((error) => {
    signal?.throwIfAborted();
    console.warn(`Bagian luar lantai ${floorId} tidak termuat`, error);
    return null;
  });
  const [{ scene }, data, bridge, grounds, floorLight, wallLight] = await Promise.all([
    step(request(`${id}.glb`)).then((file) => file.arrayBuffer()).then((data) => gltf.parseAsync(data, BASE)),
    plan,
    own && step(request(own)).then((file) => file.arrayBuffer()).then((data) => gltf.parseAsync(data, BASE)),
    garden,
    ...LIGHTS.map(map),
  ]);

  const [open, picture] = grounds ?? [];
  const beside = grounds ? outside : null;

  await step(breathe());
  [...filesOf(floorId), own].forEach((file) => files.delete(file));
  const [x0, z0] = data.origin;
  const onFloor = ([a, b, c, d]) => [a - x0, b - x0, c - z0, d - z0];
  const cuts = bridgework.cuts.map(onFloor);
  const lawns = (beside?.lawns ?? []).map(onFloor);
  const cleared = (beside?.cleared ?? []).map(onFloor);
  const box = new THREE.Box2().setFromPoints(data.outline.map(([x, y]) => new THREE.Vector2(x, -y)));
  const size = Math.max(box.max.x - box.min.x, box.max.y - box.min.y) + 4;
  const corner = new THREE.Vector4((box.min.x + box.max.x - size) / 2, (box.min.y + box.max.y - size) / 2, size, size);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = MASK_SIZE;
  const pen = canvas.getContext('2d');
  const mask = new THREE.CanvasTexture(canvas);
  mask.flipY = false;
  mask.generateMipmaps = false;
  mask.minFilter = THREE.LinearFilter;
  const uniforms = { uMask: { value: mask }, uMaskBox: { value: corner }, uFocus: { value: 0 }, uOpen: { value: 1 }, uStand: { value: 0 }, uBackdrop: { value: backdrop } };

  const group = new THREE.Group();
  const disposables = [mask, floorLight, wallLight, ...(picture ? [picture] : [])];
  scene.traverse((o) => {
    if (!o.isMesh) return;
    const { name } = o.material;
    const old = o.material;
    if (name === 'Glass') {
      o.material = glassPane();
      o.renderOrder = 2;
    } else if (name === 'Caps' || name === 'Fittings') {
      // Doors, frames and handles of an architect's model carry their light in their colours.
      o.material = new THREE.MeshBasicMaterial({ vertexColors: true, side: name === 'Fittings' ? THREE.DoubleSide : THREE.FrontSide });
    } else {
      const isWall = name === 'Walls';
      if (old.map) old.map.anisotropy = anisotropy;
      o.material = new THREE.MeshBasicMaterial({
        color: old.color, map: old.map, vertexColors: isWall, lightMap: isWall ? wallLight : floorLight, lightMapIntensity: LIGHT_SCALE,
      });
      if (TONES[name]) toned(o.material, TONES[name]);
    }
    // Furniture first, then walls, then floors: what they hide is then never shaded.
    if (name === 'Walls' || name === 'Caps' || name === 'Fittings') o.renderOrder = -1;
    focusable(o.material, uniforms, { whole: name.startsWith('Floor_ramp') || name === 'Fittings', cuts: [...cuts, ...(name === 'Floor_garden' ? lawns : []), ...(name.startsWith('Floor') ? cleared : [])] });
    o.matrixAutoUpdate = false;
    disposables.push(o.geometry, o.material);
    if (old.map) disposables.push(old.map);
  });
  if (!beside?.alone) group.add(scene);
  // The bridge carries its light in its colours, and lies on the axes of the site so that both buildings can show it.
  bridge?.scene.traverse((o) => {
    if (!o.isMesh) return;
    const glass = o.name === 'BridgeGlass';
    o.material = focusable(glass ? glassPane() : new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), uniforms);
    o.renderOrder = glass ? 2 : -1;
    o.geometry.translate(-x0, 0, -z0);
    disposables.push(o.geometry, o.material);
  });
  if (bridge) group.add(bridge.scene);
  // Gardens, ramps and the roof lie on the same axes. Their ground is one picture with its light, and the rest holds it in its colours.
  open?.scene.traverse((o) => {
    if (!o.isMesh) return;
    const kinds = {
      OutGround: () => new THREE.MeshBasicMaterial({ map: picture, side: THREE.DoubleSide }),
      OutGlass: glassPane,
    };
    o.material = focusable((kinds[o.name] ?? (() => new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })))(), uniforms, { whole: o.name === 'OutWhole' });
    o.renderOrder = { OutGlass: 2, OutGround: 0 }[o.name] ?? -1;
    o.geometry.translate(-x0, 0, -z0);
    disposables.push(o.geometry, o.material);
  });
  if (open) group.add(open.scene);
  const pits = around && !whole ? null : createPits(floorId, data.origin);
  if (pits) {
    group.add(pits.group);
    disposables.push(...pits.disposables);
  }

  const joint = around && !whole && [around[0] - data.origin[0], data.origin[1] - around[1]];
  const isOwn = joint ? standsOn(floorId, around) : () => true;
  const isNear = ([x, y]) => !joint || (Math.hypot(x - joint[0], y - joint[1]) < REACH_ITEMS && isOwn(data.origin[1] - y));
  let walkers = null;
  let disposed = false;

  /** Adds furniture and people once `prepare` has sent them to the graphics card. They stand up with uStand. */
  async function furnish(prepare) {
    const parts = await loadParts(data);
    await breathe();
    if (disposed) return;
    const inside = new THREE.Group();
    const solid = focusable(new THREE.MeshLambertMaterial({ vertexColors: true }), uniforms, { instanced: true });
    const green = focusable(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), uniforms, { instanced: true });
    disposables.push(solid, green);
    Object.entries(data.items).forEach(([kind, all]) => {
      const rows = all.filter(isNear);
      if (!rows.length) return;
      const mesh = new THREE.InstancedMesh(parts.get(kind), isGreen(kind) ? green : solid, rows.length);
      placements(rows).forEach((m, i) => mesh.setMatrixAt(i, m));
      mesh.frustumCulled = false;
      mesh.renderOrder = -2;
      inside.add(mesh);
      disposables.push(mesh);
    });
    await breathe();
    if (disposed) return;
    const standing = Object.entries(data.items).filter(([kind]) => kind.startsWith('p_')).flatMap(([, rows]) => rows).filter(isNear);
    const people = createWalkers(joint ? [] : data.walk, standing, parts, (material) => focusable(material, uniforms, { instanced: true }));
    inside.add(people.group);
    disposables.push(...people.disposables);
    await prepare(inside);
    if (disposed) return;
    walkers = people;
    group.add(inside);
  }

  const toMask = ([x, y]) => [((x - corner.x) / size) * MASK_SIZE, ((-y - corner.y) / size) * MASK_SIZE];
  if (joint) {
    const [x, y] = toMask(joint);
    const soft = pen.createRadialGradient(x, y, (REACH_FULL / size) * MASK_SIZE, x, y, (REACH / size) * MASK_SIZE);
    soft.addColorStop(0, '#fff');
    soft.addColorStop(1, '#000');
    pen.fillStyle = soft;
    pen.fillRect(0, 0, MASK_SIZE, MASK_SIZE);
    mask.needsUpdate = true;
    uniforms.uFocus.value = 1;
  } else if (whole) {
    pen.fillStyle = '#fff';
    pen.fillRect(0, 0, MASK_SIZE, MASK_SIZE);
    mask.needsUpdate = true;
    uniforms.uFocus.value = 1;
  }

  return {
    group,
    textures: disposables.filter((d) => d.isTexture),
    data,
    box,
    uniforms,
    pits,
    furnish,
    update: (time) => walkers?.update(time),
    /** Draws the outline of one Instalasi into the mask. The soft edge keeps its own walls standing. */
    maskSection(sectionId) {
      pen.fillStyle = '#000';
      pen.fillRect(0, 0, MASK_SIZE, MASK_SIZE);
      pen.fillStyle = pen.strokeStyle = '#fff';
      pen.lineWidth = (0.9 / size) * MASK_SIZE;
      pen.lineJoin = 'round';
      pen.beginPath();
      (data.sections[sectionId] ?? [data.outline]).forEach((ring) => {
        ring.map(toMask).forEach(([x, y], i) => (i ? pen.lineTo(x, y) : pen.moveTo(x, y)));
        pen.closePath();
      });
      pen.fill('evenodd');
      pen.stroke();
      mask.needsUpdate = true;
    },
    dispose() {
      disposed = true;
      disposables.forEach((d) => d.dispose());
    },
  };
}
