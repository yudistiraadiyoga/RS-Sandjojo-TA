/**
 * The hospital as a see-through drawing that other things are put into: the structure, the installations, the
 * vertical routes. It owns the canvas, camera, light and the pale building; what goes inside comes as layers.
 * Nothing is drawn while nothing moves.
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { model } from '../config/projectConfig.js';
import * as site from '../config/siteContext.js';
import { SUN_DIRECTION, createSky } from '../three/sky.js';
import { createXray } from '../three/xray.js';
import { asset } from '../utils/assets.js';
import { prefersReducedMotion } from '../utils/dom.js';

const HAZE = 0xe8ecef;
// The view of the opening picture of the site: from the street corner, a little above the roof.
const FROM = new THREE.Vector3(115, 48, -176).normalize();
const [WEST, EAST, NORTH, SOUTH, TOP] = [-52, 58, -34, 33, 41];
const FADE = 420;
const SLIVER = 0.03; // smallest face of the skin that is drawn, in square metres
const TURN = 0.16;
const clamp = THREE.MathUtils.clamp;
const ease = (t) => 1 - (1 - t) ** 3;

/* ---------- Building blocks. Lengths in the data files are whole centimetres. ---------- */

export const M = 0.01;

/** A matt, softly lit surface. */
export function fill(color, { opacity = 1 } = {}) {
  const material = new THREE.MeshLambertMaterial({
    color, opacity, transparent: true, depthWrite: opacity === 1, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1,
  });
  material.userData.base = opacity;
  return material;
}

export function stroke(color, opacity = 1) {
  const material = new THREE.LineBasicMaterial({ color, opacity, transparent: true, depthWrite: false });
  material.userData.base = opacity;
  return material;
}

// Solid things first, then what can be seen through, then the lines, and the building around it all at the end.
const ORDER = { solid: 1, clear: 3, line: 4, edge: 5, shell: 6 };

const place = (object, order) => {
  object.renderOrder = order;
  object.frustumCulled = false;
  object.matrixAutoUpdate = false;
  return object;
};

const meshOf = (positions, normals, material) => {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  return place(new THREE.Mesh(geometry, material), material.userData.base < 1 ? ORDER.clear : ORDER.solid);
};

export function lineSet(positions, material) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return place(new THREE.LineSegments(geometry, material), ORDER.line);
}

/**
 * Boxes standing upright, turned about the vertical axis if they have an angle.
 * @param {{ x: number, z: number, w: number, d: number, y0: number, y1: number, turn?: number }[]} list metres
 */
export function boxes(list, material, line) {
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), material, list.length);
  const [at, size, turned, matrix] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Quaternion(), new THREE.Matrix4()];
  const up = new THREE.Vector3(0, 1, 0);
  const edges = [];
  list.forEach((b, i) => {
    turned.setFromAxisAngle(up, -(b.turn ?? 0));
    matrix.compose(at.set(b.x, (b.y0 + b.y1) / 2, b.z), turned, size.set(b.w, b.y1 - b.y0, b.d));
    mesh.setMatrixAt(i, matrix);
    if (!line) return;
    const [c, s] = [Math.cos(b.turn ?? 0), Math.sin(b.turn ?? 0)];
    const ring = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => {
      const [p, q] = [(u * b.w) / 2, (v * b.d) / 2];
      return [b.x + p * c - q * s, b.z + p * s + q * c];
    });
    outline(edges, ring, b.y0, b.y1);
  });
  place(mesh, material.userData.base < 1 ? ORDER.clear : ORDER.solid);
  return line ? [mesh, lineSet(edges, line)] : [mesh];
}

/** Adds the twelve, or more, edges of an upright prism. */
function outline(edges, ring, y0, y1, posts = true) {
  ring.forEach(([ax, az], i) => {
    const [bx, bz] = ring[(i + 1) % ring.length];
    edges.push(ax, y1, az, bx, y1, bz, ax, y0, az, bx, y0, bz);
    if (posts) edges.push(ax, y0, az, ax, y1, az);
  });
}

const pairs = (flat) => Array.from({ length: flat.length / 2 }, (_, i) => [flat[2 * i] * M, flat[2 * i + 1] * M]);
const area = (ring) => ring.reduce((sum, [x, z], i) => { const [u, v] = ring[(i + 1) % ring.length]; return sum + x * v - u * z; }, 0) / 2;

/**
 * Upright prisms on any outline, with holes.
 * @param {{ o: number[], h: number[][], y0: number, y1: number }[]} list outlines in centimetres, heights in metres
 */
export function prisms(list, material, line, { posts = true } = {}) {
  const [positions, normals, edges] = [[], [], []];
  list.forEach(({ o, h, y0, y1 }) => {
    const turnedTo = (ring, sign) => (Math.sign(area(ring)) === sign ? ring : ring.slice().reverse());
    const outer = turnedTo(pairs(o), 1);
    const holes = h.map((hole) => turnedTo(pairs(hole), -1));
    const points = [outer, ...holes].flat();
    const toVectors = (ring) => ring.map(([x, z]) => new THREE.Vector2(x, z));
    THREE.ShapeUtils.triangulateShape(toVectors(outer), holes.map(toVectors)).forEach(([a, b, c]) => {
      // Counter-clockwise in x and z is clockwise seen from above, because z points to the viewer.
      [[a, c, b, y1, 1], [a, b, c, y0, -1]].forEach(([i, j, k, y, up]) => {
        [i, j, k].forEach((n) => { positions.push(points[n][0], y, points[n][1]); normals.push(0, up, 0); });
      });
    });
    [outer, ...holes].forEach((ring) => {
      ring.forEach(([ax, az], i) => {
        const [bx, bz] = ring[(i + 1) % ring.length];
        const length = Math.hypot(bx - ax, bz - az) || 1;
        const [nx, nz] = [(bz - az) / length, (ax - bx) / length];
        positions.push(ax, y0, az, ax, y1, az, bx, y1, bz, ax, y0, az, bx, y1, bz, bx, y0, bz);
        for (let k = 0; k < 6; k += 1) normals.push(nx, 0, nz);
      });
      outline(edges, ring, y0, y1, posts);
    });
  });
  const mesh = meshOf(positions, normals, material);
  return line ? [mesh, lineSet(edges, line)] : [mesh];
}

/**
 * Sloping slabs: a run of points along the way, each with the two sides of the slab.
 * @param {{ sides: [number[], number[]][], depth?: number }[]} list `sides` holds the left and right point, metres
 */
export function slopes(list, material, line) {
  const [positions, edges] = [[], []];
  const quad = (a, b, c, d) => positions.push(...a, ...b, ...c, ...a, ...c, ...d);
  list.forEach(({ sides, depth = 0.25 }) => {
    const low = ([x, y, z]) => [x, y - depth, z];
    sides.slice(1).forEach(([l1, r1], i) => {
      const [l0, r0] = sides[i];
      quad(l0, l1, r1, r0);
      quad(low(l0), low(r0), low(r1), low(l1));
      quad(l0, low(l0), low(l1), l1);
      quad(r0, r1, low(r1), low(r0));
      edges.push(...l0, ...l1, ...r0, ...r1, ...low(l0), ...low(l1), ...low(r0), ...low(r1));
    });
    [sides[0], sides.at(-1)].forEach(([l, r], end) => {
      if (end) quad(l, low(l), low(r), r);
      else quad(l, r, low(r), low(l));
      edges.push(...l, ...r, ...low(l), ...low(r), ...l, ...low(l), ...r, ...low(r));
    });
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  material.side = THREE.DoubleSide;
  const mesh = place(new THREE.Mesh(geometry, material), material.userData.base < 1 ? ORDER.clear : ORDER.solid);
  return line ? [mesh, lineSet(edges, line)] : [mesh];
}

/** World size of one pixel at a distance of one metre, shared by every pipe of every viewer on the page. */
const pixel = { value: 0.001 };

/** Upright round bars, such as piles. @param {number[][]} list [x, z, y0, y1, radius] in metres */
export function rods(list, material, { sides = 10, least = 0 } = {}) {
  return pipes(list.map(([x, z, y0, y1, r]) => ({ a: [x, y0, z], b: [x, y1, z], r })), material, { sides, least, open: true });
}

/**
 * Pipes that never get thinner on screen than `least` pixels, so they stay readable from far away.
 * @param {{ a: number[], b: number[], r: number }[]} list ends and radius, metres
 */
export function pipes(list, material, { sides = 8, least = 1.6, open = false } = {}) {
  if (least) {
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uPixel = pixel;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uPixel;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vec3 axisPoint = ( modelMatrix * instanceMatrix * vec4( 0.0, position.y, 0.0, 1.0 ) ).xyz;
          float wide = length( instanceMatrix[ 0 ].xyz );
          transformed.xz *= max( 1.0, ${(least / 2).toFixed(3)} * uPixel * distance( cameraPosition, axisPoint ) / wide );`);
    };
    material.customProgramCacheKey = () => `pipe-${least}`;
  }
  const mesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, sides, 1, open), material, list.length);
  const [from, to, at, along, size] = Array.from({ length: 5 }, () => new THREE.Vector3());
  const [turned, matrix, up] = [new THREE.Quaternion(), new THREE.Matrix4(), new THREE.Vector3(0, 1, 0)];
  list.forEach(({ a, b, r }, i) => {
    along.subVectors(to.fromArray(b), from.fromArray(a));
    const length = along.length();
    turned.setFromUnitVectors(up, along.divideScalar(length || 1));
    // Longer by one radius at both ends, so two pipes meet in a full corner.
    matrix.compose(at.addVectors(from, to).multiplyScalar(0.5), turned, size.set(r, length + (open ? 0 : 2 * r), r));
    mesh.setMatrixAt(i, matrix);
  });
  return [place(mesh, ORDER.solid)];
}

/* ---------- The pale building ---------- */

const shellVertex = /* glsl */ `
invariant gl_Position;
varying vec3 vView;
void main() {
  vec4 mv = modelViewMatrix * vec4( position, 1.0 );
  vView = mv.xyz;
  gl_Position = projectionMatrix * mv;
}`;

/** Only the nearest surface counts, and the more a face turns away the clearer it shows, as on glass. */
const shellFragment = /* glsl */ `
uniform vec3 uColor;
uniform float uShow;
varying vec3 vView;
void main() {
  vec3 n = normalize( cross( dFdx( vView ), dFdy( vView ) ) );
  float turned = 1.0 - abs( dot( n, normalize( vView ) ) );
  gl_FragColor = vec4( uColor, uShow * ( 0.07 + 0.42 * turned * turned ) );
  #include <colorspace_fragment>
}`;

/**
 * The skin of the landing without what no one can see on a pale film: slivers are left out, and corners that
 * only differed in normal or texture become one. It is drawn twice each frame, and this halves the time.
 */
function thinOut({ attributes: { position }, index }) {
  const count = index ? index.count : position.count;
  const source = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i += 1) source.set([position.getX(i), position.getY(i), position.getZ(i)], i * 3);
  const size = 2 ** Math.ceil(Math.log2(position.count * 2 + 2));
  const table = new Int32Array(size).fill(-1);
  const renamed = new Int32Array(position.count).fill(-1);
  const points = [];
  const faces = [];
  /** Number of the corner at this place, to the centimetre. */
  const corner = (i) => {
    if (renamed[i] >= 0) return renamed[i];
    const [x, y, z] = [source[i * 3], source[i * 3 + 1], source[i * 3 + 2]];
    const [a, b, c] = [Math.round(x * 100), Math.round(y * 100), Math.round(z * 100)];
    let slot = (Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791)) & (size - 1);
    for (;;) {
      const held = table[slot];
      if (held < 0) break;
      if (Math.round(points[held * 3] * 100) === a && Math.round(points[held * 3 + 1] * 100) === b && Math.round(points[held * 3 + 2] * 100) === c) return (renamed[i] = held);
      slot = (slot + 1) & (size - 1);
    }
    table[slot] = points.length / 3;
    points.push(x, y, z);
    return (renamed[i] = table[slot]);
  };
  for (let n = 0; n < count; n += 3) {
    const [a, b, c] = index ? [index.getX(n), index.getX(n + 1), index.getX(n + 2)] : [n, n + 1, n + 2];
    const [ux, uy, uz] = [0, 1, 2].map((k) => source[b * 3 + k] - source[a * 3 + k]);
    const [vx, vy, vz] = [0, 1, 2].map((k) => source[c * 3 + k] - source[a * 3 + k]);
    if (Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) < 2 * SLIVER) continue;
    faces.push(corner(a), corner(b), corner(c));
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setIndex(faces);
  return geometry;
}

function createShell(meshes) {
  const show = { value: 0 };
  const first = new THREE.ShaderMaterial({ vertexShader: shellVertex, fragmentShader: 'void main() {}', colorWrite: false, transparent: true, side: THREE.DoubleSide });
  const second = new THREE.ShaderMaterial({
    vertexShader: shellVertex, fragmentShader: shellFragment, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uColor: { value: new THREE.Color(0x6f8a97) }, uShow: show },
  });
  const group = new THREE.Group();
  meshes.forEach((mesh) => {
    const geometry = thinOut(mesh.geometry);
    [first, second].forEach((material, i) => {
      const copy = new THREE.Mesh(geometry, material);
      copy.matrix.copy(mesh.matrixWorld);
      group.add(place(copy, ORDER.shell + i));
    });
  });
  return { group, show };
}

/* ---------- The viewer ---------- */

/** The sky of the landing as a picture on six sides: it never changes here, and its clouds are dear to work out. */
function paintSky(renderer) {
  const sky = createSky(50);
  // Alpha carries a floor number in the compositor of the landing; here the picture has to be solid.
  sky.material.fragmentShader = sky.material.fragmentShader.replace(/vec4\(\s*col,\s*0\.0\s*\)/, 'vec4( col, 1.0 )');
  const room = new THREE.Scene().add(sky);
  const picture = new THREE.WebGLCubeRenderTarget(512, { type: THREE.HalfFloatType });
  new THREE.CubeCamera(1, 100, picture).update(renderer, room);
  sky.geometry.dispose();
  sky.material.dispose();
  return picture;
}

/** The same file as the landing, so the browser already has it after a visit there. */
async function loadModel() {
  const draco = new DRACOLoader(new THREE.LoadingManager().setURLModifier(asset)).setDecoderPath('/draco/');
  try {
    return await new GLTFLoader().setDRACOLoader(draco).loadAsync(asset(model.url));
  } finally {
    draco.dispose();
  }
}

const tool = (act, label, path) => `
  <button type="button" class="xr-tool" data-act="${act}" aria-label="${label}" title="${label}">
    <svg class="icon" viewBox="0 0 16 16" aria-hidden="true"><path d="${path}" /></svg>
  </button>`;

/**
 * @param {HTMLElement} host positioned element that the picture fills
 * @param {object} options
 * @param {string} options.label what the picture shows, for screen readers
 * @param {[string, number][]} [options.levels] names and heights written along the corner of the building
 * @param {number} [options.bottom] the lowest thing that has to fit into the picture, in metres
 * @param {boolean} [options.inText] the picture stands in a page that scrolls: the wheel and upward swipes stay with the page
 * @param {() => { left: number, right: number, top: number, bottom: number }} [options.insets] what covers the picture, in pixels
 */
export function createXrayViewer(host, { label, levels = [], bottom = -11, inText = false, insets = () => ({ left: 0, right: 0, top: 0, bottom: 0 }) }) {
  host.classList.add('xr-stage');
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  } catch {
    host.insertAdjacentHTML('beforeend', '<p class="xr-note" role="alert">Peramban ini tidak bisa menampilkan gambar 3D. Aktifkan WebGL atau buka halaman ini di peramban lain.</p>');
    return null;
  }
  renderer.debug.checkShaderErrors = import.meta.env.DEV;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  const canvas = renderer.domElement;
  canvas.className = 'xr-canvas';
  canvas.tabIndex = 0;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', `${label} Putar dengan tombol panah, perbesar dengan tombol plus dan minus, kembali ke awal dengan tombol 0.`);
  const marks = document.createElement('div');
  marks.className = 'xr-marks';
  marks.setAttribute('aria-hidden', 'true');
  marks.innerHTML = levels.map(([name]) => `<span>${name}</span>`).join('');
  const tip = document.createElement('div');
  tip.className = 'xr-tip';
  tip.setAttribute('role', 'status');
  const tools = document.createElement('div');
  tools.className = 'xr-tools';
  tools.innerHTML = `
    ${tool('in', 'Perbesar', 'M8 3v10M3 8h10')}
    ${tool('out', 'Perkecil', 'M3 8h10')}
    ${tool('home', 'Kembali ke pandangan awal', 'M3.2 8a4.8 4.8 0 1 0 1.5-3.5M3 2.6v2.6h2.6')}`;
  const busy = document.createElement('p');
  busy.className = 'xr-busy';
  busy.textContent = 'Menyiapkan model';
  busy.hidden = true;
  host.append(canvas, marks, tip, tools, busy);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(HAZE, 0.0006);
  const camera = new THREE.PerspectiveCamera(30, 1, 1.5, 2600);
  const sky = paintSky(renderer);
  scene.background = sky.texture;
  const light = (Kind, colour, strength, at) => {
    const made = new Kind(colour, strength);
    made.position.copy(at);
    scene.add(made);
  };
  const above = new THREE.HemisphereLight(0xf5f7fa, 0xe3dfd8, 2.35);
  scene.add(above);
  light(THREE.DirectionalLight, 0xfff8ee, 1.6, SUN_DIRECTION.clone().multiplyScalar(240));
  light(THREE.DirectionalLight, 0xe6eef8, 0.45, new THREE.Vector3(90, 60, -10));

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.12;
  controls.minDistance = 30;
  controls.minPolarAngle = 0.14;
  controls.maxPolarAngle = Math.PI * 0.62;
  controls.enableZoom = !inText;
  controls.enablePan = !inText;
  if (inText) canvas.style.touchAction = 'pan-y';

  const bounds = new THREE.Box3(new THREE.Vector3(WEST, bottom, NORTH), new THREE.Vector3(EAST, TOP, SOUTH));
  let disposed = false;
  let frame = 0;
  let onScreen = true;
  let shown = 0; // time of the last frame, for what moves by itself
  const tweens = new Set();
  const movers = new Set();
  const layers = new Map();

  const awake = () => !disposed && onScreen && !document.hidden;
  const draw = () => {
    if (!frame && awake()) frame = requestAnimationFrame(tick);
  };

  function tween(duration, step) {
    if (prefersReducedMotion()) {
      step(1);
      draw();
      return Promise.resolve();
    }
    return new Promise((done) => {
      const own = { start: 0, duration, step, done };
      tweens.add(own);
      draw();
    });
  }

  function tick(now) {
    frame = 0;
    const since = shown ? Math.min(now - shown, 100) : 16;
    let more = false;
    tweens.forEach((own) => {
      own.start ||= now;
      const t = Math.min(1, (now - own.start) / own.duration);
      own.step(t);
      if (t < 1) return;
      tweens.delete(own);
      own.done();
    });
    if (controls.update()) more = true;
    controls.target.clamp(bounds.min, bounds.max);
    camera.updateMatrixWorld();
    movers.forEach((move) => { if (move(since / 1000)) more = true; });
    renderer.render(scene, camera);
    writeLevels();
    more ||= tweens.size > 0;
    shown = more ? now : 0;
    if (more) draw();
  }

  /* ---------- camera ---------- */

  let free = { width: 1, height: 1 };
  const home = { at: new THREE.Vector3(), target: new THREE.Vector3(2, (TOP + bottom) / 2 - 5, -1) };
  let untouched = true;

  /** Distance from which the whole building fits into the part of the picture that nothing covers. */
  function farEnough() {
    const probe = camera.clone();
    probe.clearViewOffset();
    const corner = new THREE.Vector3();
    const [wide, high] = [free.width / renderer.domElement.clientWidth, free.height / renderer.domElement.clientHeight];
    const fits = (distance) => {
      probe.position.copy(home.target).addScaledVector(FROM, distance);
      probe.lookAt(home.target);
      probe.updateMatrixWorld();
      for (let i = 0; i < 8; i += 1) {
        corner.set(i & 1 ? EAST : WEST, i & 2 ? TOP : bottom, i & 4 ? SOUTH : NORTH).project(probe);
        if (Math.abs(corner.x) > wide * 0.97 || Math.abs(corner.y) > high * 0.97) return false;
      }
      return true;
    };
    let [near, far] = [60, 900];
    for (let i = 0; i < 14; i += 1) {
      const middle = (near + far) / 2;
      if (fits(middle)) far = middle;
      else near = middle;
    }
    return far;
  }

  function resize() {
    const { clientWidth: width, clientHeight: height } = host;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    const cover = insets();
    free = { width: width - cover.left - cover.right, height: height - cover.top - cover.bottom };
    camera.aspect = width / height;
    camera.setViewOffset(width, height, (cover.right - cover.left) / 2, (cover.bottom - cover.top) / 2, width, height);
    camera.updateProjectionMatrix();
    pixel.value = (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) / height;
    const distance = farEnough();
    controls.maxDistance = distance * 2;
    home.at.copy(home.target).addScaledVector(FROM, distance);
    if (untouched) {
      camera.position.copy(home.at);
      controls.target.copy(home.target);
    }
    draw();
  }

  /** Turns and zooms the camera about its target in one short movement. */
  function moveTo({ at, target = controls.target.clone() }) {
    const [from, aim] = [new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target)), controls.target.clone()];
    const to = new THREE.Spherical().setFromVector3(at.clone().sub(target));
    while (to.theta - from.theta > Math.PI) to.theta -= 2 * Math.PI;
    while (to.theta - from.theta < -Math.PI) to.theta += 2 * Math.PI;
    const now = new THREE.Spherical();
    tweens.forEach((own) => { if (own.camera) tweens.delete(own); });
    const done = tween(prefersReducedMotion() ? 0 : 520, (t) => {
      const k = ease(t);
      now.set(from.radius + (to.radius - from.radius) * k, from.phi + (to.phi - from.phi) * k, from.theta + (to.theta - from.theta) * k);
      controls.target.lerpVectors(aim, target, k);
      camera.position.setFromSpherical(now).add(controls.target);
    });
    const own = [...tweens].at(-1);
    if (own) own.camera = true;
    return done;
  }
  function turn(theta, phi, scale = 1) {
    untouched = false;
    const s = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
    s.theta += theta;
    s.phi = clamp(s.phi + phi, controls.minPolarAngle, controls.maxPolarAngle);
    s.radius = clamp(s.radius * scale, controls.minDistance, controls.maxDistance);
    moveTo({ at: new THREE.Vector3().setFromSpherical(s).add(controls.target) });
  }
  const reset = () => {
    untouched = true;
    moveTo({ at: home.at, target: home.target });
  };

  const KEYS = {
    ArrowLeft: () => turn(-TURN, 0), ArrowRight: () => turn(TURN, 0), ArrowUp: () => turn(0, -TURN), ArrowDown: () => turn(0, TURN),
    '+': () => turn(0, 0, 0.8), '=': () => turn(0, 0, 0.8), '-': () => turn(0, 0, 1.25), 0: reset,
  };
  function onKey(event) {
    const act = KEYS[event.key];
    if (!act || event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented || disposed) return;
    event.preventDefault();
    act();
  }
  canvas.addEventListener('keydown', onKey);
  controls.addEventListener('start', () => {
    untouched = false;
    tweens.forEach((own) => { if (own.camera) tweens.delete(own); });
    say(null);
  });
  controls.addEventListener('change', draw);
  tools.addEventListener('click', (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'in') turn(0, 0, 0.72);
    else if (act === 'out') turn(0, 0, 1.38);
    else if (act === 'home') reset();
  });

  /* ---------- heights along the outer corner ---------- */

  const spans = [...marks.children];
  const at = new THREE.Vector3();
  function writeLevels() {
    if (!spans.length) return;
    const { clientWidth: width, clientHeight: height } = canvas;
    // The corner of the building that stands furthest to the right in the picture.
    let corner = null;
    [[57.2, -33], [57.2, 32.6], [-52.4, 32.6], [-52.4, -33]].forEach(([x, z]) => {
      const right = at.set(x, 10, z).project(camera).x;
      if (!corner || right > corner.right) corner = { x, z, right };
    });
    let last = Infinity;
    spans.forEach((span, i) => {
      at.set(corner.x, levels[i][1], corner.z).project(camera);
      const [x, y] = [((at.x + 1) / 2) * width, ((1 - at.y) / 2) * height];
      const fits = last - y > 15 && x < width - 60;
      span.style.opacity = fits ? '' : 0;
      if (fits) last = y;
      span.style.transform = `translate(${(x + 12).toFixed(1)}px, ${y.toFixed(1)}px) translateY(-50%)`;
    });
  }

  /* ---------- naming what is under the pointer ---------- */

  const ray = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const frameLines = lineSet(new Array(72).fill(0), stroke(0x132830, 0.9));
  frameLines.renderOrder = 20;
  frameLines.visible = false;
  scene.add(frameLines);
  let named = null;

  function say(item, x = 0, y = 0) {
    if (item) {
      tip.style.transform = `translate(${clamp(x + 16, 8, host.clientWidth - tip.offsetWidth - 8).toFixed(0)}px, ${clamp(y + 16, 8, host.clientHeight - tip.offsetHeight - 8).toFixed(0)}px)`;
    }
    if (item === named) return;
    named = item;
    tip.classList.toggle('is-shown', Boolean(item));
    frameLines.visible = Boolean(item);
    if (item) {
      tip.innerHTML = item.html;
      const edges = [];
      const { min, max } = item.box;
      outline(edges, [[min.x, min.z], [max.x, min.z], [max.x, max.z], [min.x, max.z]], min.y, max.y);
      frameLines.geometry.attributes.position.array.set(edges);
      frameLines.geometry.attributes.position.needsUpdate = true;
      say(item, x, y);
    }
    draw();
  }

  function under(event) {
    const box = canvas.getBoundingClientRect();
    const [x, y] = [event.clientX - box.left, event.clientY - box.top];
    pointer.set((x / box.width) * 2 - 1, 1 - (y / box.height) * 2);
    ray.setFromCamera(pointer, camera);
    let best = null;
    const hit = new THREE.Vector3();
    layers.forEach((layer) => {
      if (!layer.on) return;
      // Everything can be seen through, so the smallest thing under the pointer is the one that is meant.
      layer.items.forEach((item) => {
        if ((!best || item.size < best.size) && ray.ray.intersectBox(item.box, hit)) best = item;
      });
    });
    say(best, x, y);
  }
  let pressed = null;
  const onMove = (e) => { if (e.pointerType === 'mouse' && !e.buttons) under(e); };
  const onDown = (e) => { pressed = [e.clientX, e.clientY]; };
  const onUp = (e) => {
    if (pressed && Math.hypot(e.clientX - pressed[0], e.clientY - pressed[1]) < 6) under(e);
    pressed = null;
  };
  const onLeave = (e) => { if (e.pointerType === 'mouse') say(null); };
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointerleave', onLeave);

  /* ---------- layers ---------- */

  const paint = (layer, amount) => {
    layer.amount = amount;
    layer.group.visible = amount > 0.001;
    layer.materials.forEach((m) => {
      m.opacity = m.userData.base * amount;
      // Blending is dear on integrated graphics, so what is solid goes without once it has faded in.
      m.transparent = m.opacity < 1;
    });
  };

  /**
   * @param {string} id
   * @param {() => Promise<{ objects: THREE.Object3D[], items?: { box: number[], html: string }[], move?: Function }>} build
   *   runs when the layer is first asked for; `box` is [x0, y0, z0, x1, y1, z1] in metres, and `move(seconds, camera,
   *   pixel)` runs each frame, with the width of a pixel at one metre, and returns whether it has more to do
   */
  function addLayer(id, build) {
    layers.set(id, { id, build, on: false, amount: 0, items: [], materials: [], group: null, ready: null });
  }
  function makeReady(layer) {
    layer.ready ??= layer.build().then(({ objects, items = [], move }) => {
      if (disposed) {
        objects.forEach(discard);
        return;
      }
      layer.group = new THREE.Group();
      layer.group.matrixAutoUpdate = false;
      layer.group.add(...objects);
      const found = new Set();
      layer.group.traverse((o) => { if (o.material) found.add(o.material); });
      layer.materials = [...found];
      layer.items = items.map(({ box: [x0, y0, z0, x1, y1, z1], html }) => {
        const box = new THREE.Box3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1));
        return { box, html, size: (x1 - x0) * (y1 - y0) * (z1 - z0) };
      });
      if (move) movers.add((seconds) => layer.group.visible && move(seconds, camera, pixel.value));
      paint(layer, 0);
      scene.add(layer.group);
    }).catch((err) => {
      layer.ready = null;
      throw err;
    });
    return layer.ready;
  }

  /** Shows or hides a layer. Resolves once it is in place; rejects when its file does not arrive. */
  async function setLayer(id, on) {
    const layer = layers.get(id);
    layer.on = on;
    if (!on && named) say(null);
    if (!layer.group && !on) return;
    await makeReady(layer);
    if (disposed || layer.on !== on) return;
    const mine = (layer.run = {});
    const from = layer.amount;
    await tween(FADE, (t) => { if (layer.run === mine) paint(layer, from + ((on ? 1 : 0) - from) * ease(t)); });
  }

  /* ---------- the building itself ---------- */

  const discard = (object) => {
    object.traverse((o) => {
      o.geometry?.dispose();
      [o.material].flat().forEach((m) => m?.dispose());
      if (o.isInstancedMesh) o.dispose();
    });
  };

  async function raise() {
    const { scene: root } = await loadModel();
    if (disposed) {
      discard(root);
      return;
    }
    root.updateMatrixWorld(true);
    const storeys = [];
    const skins = [];
    root.traverse((o) => {
      if (!o.isMesh) return;
      if (o.name.endsWith('_shape')) storeys.push(o);
      else if (/^Building_(surface|glass|clear)$/.test(o.name)) skins.push(o);
    });
    const { group: shell, show } = createShell(skins);
    const drawn = createXray(storeys, site);
    drawn.visible = true;
    const lines = [];
    drawn.traverse((o) => {
      if (!o.material) return;
      // Before the shell: the storeys stand just inside it and would be hidden by its front.
      o.renderOrder = ORDER.edge;
      o.frustumCulled = false;
      lines.push([o.material, o.material.opacity]);
      o.material.opacity = 0;
    });
    discard(root);
    scene.add(shell, drawn);
    await tween(FADE * 1.6, (t) => {
      show.value = ease(t);
      lines.forEach(([material, full]) => { material.opacity = full * ease(t); });
    });
  }

  /* ---------- life ---------- */

  const sizes = new ResizeObserver(resize);
  sizes.observe(host);
  const sight = new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    shown = 0;
    draw();
  });
  sight.observe(host);
  const onVisible = () => {
    shown = 0;
    draw();
  };
  document.addEventListener('visibilitychange', onVisible);
  const onRestored = () => draw();
  canvas.addEventListener('webglcontextrestored', onRestored);
  resize();
  raise().catch((err) => console.error('Bangunan tembus pandang gagal dimuat:', err));
  if (import.meta.env.DEV) host.probe = { renderer, scene, camera };

  return {
    addLayer,
    setLayer,
    reset,
    resize,
    onKey,
    busy(on) { busy.hidden = !on; },
    dispose() {
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(frame);
      tweens.forEach((own) => own.done());
      tweens.clear();
      movers.clear();
      sizes.disconnect();
      sight.disconnect();
      document.removeEventListener('visibilitychange', onVisible);
      controls.dispose();
      discard(scene);
      sky.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      [canvas, marks, tip, tools, busy].forEach((el) => el.remove());
    },
  };
}

/* ---------- Layers to tick ---------- */

const hex = (color) => `#${color.toString(16).padStart(6, '0')}`;

/**
 * The list of layers with a box to tick for each, and what belongs to a layer while it is on.
 * @param {HTMLElement} host
 * @param {{ title: string, heading?: string, layers: object[], note?: string, onToggle: (layer: object, on: boolean) => Promise<void> }} options
 */
export function createLayerPanel(host, { title, heading = 'h1', layers, note, onToggle }) {
  const panel = document.createElement('section');
  panel.className = 'xr-panel';
  panel.setAttribute('aria-label', title);
  const legend = (items) => items.map(({ color, text, thin }) => `<li><i class="${thin ? 'is-thin' : ''}" style="--tone:${hex(color)}"></i>${text}</li>`).join('');
  panel.innerHTML = `
    <div class="xr-head">
      <${heading} class="xr-title">${title}</${heading}>
      <button type="button" class="xr-all"></button>
    </div>
    <ul class="xr-layers">
      ${layers.map((layer) => `
        <li class="xr-layer" data-layer="${layer.id}">
          <label class="xr-check">
            <input type="checkbox" />
            <span class="xr-name">${layer.label}</span>
            <i class="xr-tone" style="--tone:${hex(layer.color ?? layer.legend[0].color)}" aria-hidden="true"></i>
          </label>
          <div class="xr-more">
            <div>
              <p class="xr-subtitle" aria-hidden="true">${layer.label}</p>
              ${layer.legend?.length ? `<ul class="xr-legend">${legend(layer.legend)}</ul>` : ''}
              ${layer.facts?.length ? `<dl class="xr-facts">${layer.facts.map(([name, value]) => `<div><dt>${name}</dt><dd>${value}</dd></div>`).join('')}</dl>` : ''}
              ${layer.text ? `<p class="xr-text">${layer.text}</p>` : ''}
            </div>
          </div>
          <p class="xr-failed" role="alert" hidden>Lapisan ini gagal dimuat. Centang lagi untuk mencoba.</p>
        </li>`).join('')}
    </ul>
    ${note ? `<p class="xr-foot">${note}</p>` : ''}`;
  host.append(panel);

  const rows = new Map(layers.map((layer) => [layer.id, panel.querySelector(`[data-layer="${layer.id}"]`)]));
  const input = (id) => rows.get(id).querySelector('input');
  const isOn = (id) => input(id).checked;
  const all = panel.querySelector('.xr-all');
  const sync = () => {
    layers.forEach(({ id }) => rows.get(id).classList.toggle('is-on', isOn(id)));
    all.textContent = layers.every(({ id }) => isOn(id)) ? 'Kosongkan' : 'Pilih semua';
  };
  async function set(layer, on) {
    input(layer.id).checked = on;
    const failed = rows.get(layer.id).querySelector('.xr-failed');
    failed.hidden = true;
    sync();
    try {
      await onToggle(layer, on);
    } catch (err) {
      console.error(`Lapisan ${layer.label} gagal dimuat:`, err);
      input(layer.id).checked = false;
      failed.hidden = false;
      sync();
    }
  }
  panel.addEventListener('change', (e) => {
    const layer = layers.find(({ id }) => id === e.target.closest('[data-layer]')?.dataset.layer);
    if (layer) set(layer, e.target.checked);
  });
  all.addEventListener('click', () => {
    const on = !layers.every(({ id }) => isOn(id));
    layers.filter(({ id }) => isOn(id) !== on).forEach((layer) => set(layer, on));
  });
  sync();
  return { panel, set, isOn };
}

/**
 * A full-screen page with the building and one list of layers, each from its own file.
 * @param {HTMLElement} host
 * @param {{ params: object }} ctx
 * @param {{ title: string, label: string, note: string, layers: object[], start: string[], levels: [string, number][], bottom?: number, build: (layer: object, data: object) => object }} options
 */
export async function createLayerPage(host, { params }, { title, label, note, layers, start, levels, bottom, build }) {
  const page = document.createElement('div');
  page.className = 'xr-page';
  page.innerHTML = '<div class="xr-board"></div>';
  host.append(page);
  const board = page.firstElementChild;
  // The layers on show are part of the address, so a view can be sent to someone.
  const asked = params?.lapis?.split(',').filter((id) => layers.some((l) => l.id === id));
  const on = new Set(asked ?? start);
  let loading = 0;
  let started = false;

  const list = createLayerPanel(page, {
    title, note, layers,
    async onToggle(layer, shown) {
      if (shown) on.add(layer.id);
      else on.delete(layer.id);
      if (started) {
        const names = layers.filter(({ id }) => on.has(id)).map(({ id }) => id);
        history.replaceState(history.state, '', `${location.pathname}?lapis=${names.join(',')}${location.hash}`);
      }
      if (!viewer) return;
      loading += 1;
      viewer.busy(true);
      try {
        await viewer.setLayer(layer.id, shown);
      } finally {
        loading -= 1;
        if (!loading) viewer.busy(false);
      }
    },
  });
  // Beside the list on a wide screen; below each other on a narrow one, where nothing covers the picture.
  const viewer = createXrayViewer(board, {
    label, levels, bottom,
    insets: () => {
      const beside = getComputedStyle(list.panel).position === 'absolute';
      return { left: beside ? list.panel.offsetLeft + list.panel.offsetWidth : 0, right: beside ? 64 : 30, top: 12, bottom: 12 };
    },
  });
  if (viewer) {
    layers.forEach((layer) => viewer.addLayer(layer.id, async () => {
      const answer = await fetch(asset(layer.file));
      if (!answer.ok) throw new Error(`${layer.file}: ${answer.status}`);
      return build(layer, await answer.json());
    }));
  }
  layers.filter(({ id }) => on.has(id)).forEach((layer) => list.set(layer, true));
  started = true;

  return {
    viewer,
    onKey: (event) => {
      if (!event.target.closest?.('input, button, a')) viewer?.onKey(event);
    },
    unmount() {
      viewer?.dispose();
      page.remove();
    },
  };
}
