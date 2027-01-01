/**
 * 3D landing scene: loads the .glb model, highlights one floor at a time, draws the floors
 * above ground as outlines in X-ray mode, and reports hover and click through callbacks. The scene is drawn
 * again only when the camera moves or X-ray switches; a highlight is tinted over the finished picture.
 * Traffic and people are drawn over it in every frame. Opening a floor flies the camera to it.
 * It knows nothing about the project: model, node names, site layout and cameras come from the options.
 * Materials, sky, planting and site geometry live in src/three.
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { PICK_LAYER, createBuilding } from '../three/building.js';
import { CameraTravel } from '../three/cameraTravel.js';
import { CHANGE_SECONDS, Compositor } from '../three/compositor.js';
import { createEnvironment } from '../three/environment.js';
import { LIVE_LAYER, createLivingSite } from '../three/livingSite.js';
import { MAX_FLOORS, createMaterials } from '../three/materials.js';
import { createSection } from '../three/section.js';
import { SUN_DIRECTION, createEnvironmentMap, createSky } from '../three/sky.js';
import { prepareSurfaces } from '../three/textures.js';
import { createXray } from '../three/xray.js';
import { asset } from '../utils/assets.js';
import { breathe } from '../utils/device.js';
import { whenIdle } from '../utils/dom.js';

const draco = new DRACOLoader(new THREE.LoadingManager().setURLModifier(asset)).setDecoderPath('/draco/');

const DIM = 0.86;
// Presets are composed for 16:10 and wider; narrower canvases pull the camera back.
const BASE_ASPECT = 1.6;
const WIDE_LAYOUT = 980;

const HAZE = 0xe8ecef;
const FOG_DENSITY = 0.0006;

// Milliseconds a moving frame may take, which leaves room for the browser at 60 frames a second.
const FRAME_BUDGET = 13;
// Seconds without movement before the view is redrawn in full quality.
const SETTLE = 0.09;
// Seconds between two passes that smooth the picture further once it is at rest.
const REFINE_EVERY = 0.4;
// Seconds the pointer may be off the building before the highlight lets go.
const HOVER_GRACE = 0.09;
// Seconds a floor below ground has to stay pointed at before the building turns see-through, or
// must be left before it turns solid. In the model itself the basement is only a narrow strip.
const XRAY_INTENT = 0.12;
const XRAY_INTENT_IN_MODEL = 0.26;

// Seconds of the flight into a floor and back out, and the share of the way in at which the plan
// may start to appear, so that it fades in while the camera is still moving.
const ENTER_SECONDS = 0.56;
const LEAVE_SECONDS = 0.72;
const APPROACH = 0.66;
// Metres between the camera and the facade it flew to, and the closest an orbit may come to a wall.
const CLOSE_UP = 40;
const CLOSE_UP_UNDERGROUND = 58;
const CLEARANCE = 9;
// The entered floor glows less, so its facade stays readable up close.
const ENTERED_GLOW = 0.4;
const VIEW_SHIFT = 0.12;
const ORBIT = { minDistance: 30, maxDistance: 1100, minPolarAngle: 0.14, maxPolarAngle: Math.PI * 0.54, minAzimuthAngle: -Infinity, maxAzimuthAngle: Infinity };

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

export class BuildingScene3D {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {object} options
   * @param {Promise<ArrayBuffer>} options.modelFile the .glb of the buildings, already on its way
   * @param {string} options.siteNode node that holds the ground and roads
   * @param {object} options.site layout of the surroundings, see src/config/siteContext.js
   * @param {string[]} options.undergroundNodes floors that stay solid in X-ray mode
   * @param {{id: string, pos: number[], target: number[], xray: boolean}[]} options.presets first one is the default
   * @param {(nodeName: string) => object|null} options.getFloor
   */
  constructor(canvas, options) {
    const { modelFile, siteNode, site, undergroundNodes, presets, getFloor } = options;
    const { onHoverFloor, onSelectFloor, onPreset, onLoaded, onError } = options;
    this.canvas = canvas;
    this.modelFile = modelFile;
    this.siteNode = siteNode;
    this.siteLayout = site;
    this.underground = new Set(undergroundNodes);
    this.presets = new Map(presets.map((p) => [p.id, p]));
    this.getFloor = getFloor;
    this.onHoverFloor = onHoverFloor;
    this.onSelectFloor = onSelectFloor;
    this.onPreset = onPreset;
    this.onLoaded = onLoaded;
    this.onError = onError;

    this.floors = new Map(); // meshName -> { targets, box, index, dim, glow }
    this.seeThrough = false; // how the building is drawn now, as opposed to how it should be
    this.intentFor = 0;
    this.liveOpacity = 1;

    this.hoveredMesh = null;
    this.externalHover = false;
    this.xrayActive = false;
    this.entered = null; // floor the camera has flown to, whose plan is on top
    this.returnView = null;
    this.onApproach = null;
    // The pointer and the focus ring come to rest on a floor by themselves when the plan closes.
    // Neither may light it up again before the visitor has moved.
    this.muted = false;
    this.preset = presets[0];
    this.paused = false;
    this.ready = false;
    this.sceneDirty = true; // the scene itself has to be drawn again
    this.composeDirty = true; // only the picture on the canvas has to be put together again
    this.fading = false;

    this.section = null; // the section on show in place of the whole building
    this.sections = new Map(); // id -> promise of its model
    this.onCamera = null; // called whenever the picture of the scene is drawn from a new place

    this.userMoved = false;
    this.pointerDownPos = { x: 0, y: 0 };
    this.pointerEvent = null;
    this.offFor = 0;
    this.lastTime = 0;
    this.restFor = 0;
    this.resting = false;

    prepareSurfaces();
    this._initScene();
    this._initLights();
    this.loading = this._loadModel();
    this._bindEvents();
    this._animate = this._animate.bind(this);
    this.renderer.setAnimationLoop(this._animate);
  }

  _initScene() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      // Edges are smoothed in the compositor's own buffers.
      antialias: false,
      powerPreference: 'high-performance',
    });
    // Asking for the compiler's messages waits for every shader, so only development does.
    this.renderer.debug.checkShaderErrors = import.meta.env.DEV;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.autoClear = true;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    // The model and lights never move, so the shadow map is redrawn only when casters change.
    this.renderer.shadowMap.autoUpdate = false;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(HAZE, FOG_DENSITY);

    this.camera = new THREE.PerspectiveCamera(30, 1, 1.5, 2600);
    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.12;
    Object.assign(this.controls, ORBIT);
    this.controls.addEventListener('start', () => {
      this.travel.stop();
      this.userMoved = true;
    });
    this.travel = new CameraTravel(this.camera, this.controls, () => this._shiftPicture());

    this.sky = createSky(2200);
    this.scene.add(this.sky);
    this.reflections = createEnvironmentMap(this.renderer);

    this.raycaster = new THREE.Raycaster();
    this.raycaster.layers.set(PICK_LAYER);
    this.pointer = new THREE.Vector2();
    this.lastPos = new THREE.Vector3();
    this.lastTurn = new THREE.Quaternion();
  }

  _initLights() {
    // Bright overcast sky with a thin sun behind it; light ground throws much of it back.
    const sky = new THREE.HemisphereLight(0xf5f7fa, 0xe3dfd8, 2.35);

    const sun = new THREE.DirectionalLight(0xfff8ee, 1.6);
    this.sun = sun;
    sun.target.position.set(4, 0, 10);
    this._lightFrom(SUN_DIRECTION);
    sun.castShadow = true;
    sun.shadow.mapSize.set(4096, 4096);
    const cam = sun.shadow.camera;
    cam.near = 40;
    cam.far = 460;
    cam.left = -110;
    cam.right = 110;
    cam.bottom = -62;
    cam.top = 78;
    sun.shadow.normalBias = 0.14;
    sun.shadow.radius = 3;
    this.scene.add(sun, sun.target);

    // Keeps the faces turned away from the sun apart from each other.
    const fill = new THREE.DirectionalLight(0xe6eef8, 0.45);
    fill.position.set(90, 60, -10);
    this.scene.add(sky, fill);
    [sky, sun, fill].forEach((light) => light.layers.enable(LIVE_LAYER));
  }

  _lightFrom(direction) {
    this.sun.position.copy(direction).multiplyScalar(240).add(this.sun.target.position);
    this.sun.updateMatrix();
    this.sun.updateMatrixWorld(true);
  }

  /** Goes in small steps, so the page keeps answering while the scene is being put together. */
  async _loadModel() {
    try {
      this.materials = createMaterials(this.reflections);
      this.living = createLivingSite(this.siteLayout, this.camera);
      this.scene.add(this.living.group);
      this.compositor = new Compositor(this.renderer, this.scene, this.camera, MAX_FLOORS + 1, this.materials.textures);
      this._compileAhead();
      await breathe();
      await this.materials.paint();
      const { scene } = await new GLTFLoader().setDRACOLoader(draco).parseAsync(await this.modelFile, '');
      // The signs are drawn once, so their typeface has to be there; a slow font server is not waited for.
      await Promise.race([document.fonts.load('600 58px "Plus Jakarta Sans"').catch(() => {}), new Promise((done) => setTimeout(done, 800))]);
      await this._build(scene);
      await breathe();
      await this._prepare();
    } catch (err) {
      console.error('Failed to build the 3D scene:', err);
      this.onError?.();
      return;
    }
    this.ready = true;
    this.onLoaded?.();
    await whenIdle();
    this._prepareXray();
  }

  /**
   * Hands the shaders to the graphics driver first, as it needs seconds for them and works on its
   * own threads. The model is prepared in the meantime. Asking whether they are ready would make the
   * page wait for the driver, so nobody does before `_prepare`.
   */
  _compileAhead() {
    const { renderer, scene, camera, compositor } = this;
    const samples = this.materials.samples();
    renderer.setRenderTarget(compositor.motion);
    [samples, this.sky, this.living.group].forEach((o) => renderer.compile(o, camera, scene));
    compositor.compile();
    renderer.setRenderTarget(null);
  }

  async _build(model) {
    this.scene.add(model);
    model.updateMatrixWorld(true);
    model.children.forEach((node) => {
      if ('index' in node.userData) this._addFloor(node);
    });
    this.bounds = new THREE.Box3();
    this.floors.forEach((f) => this.bounds.union(f.box));
    this.bounds.expandByVector(new THREE.Vector3(CLEARANCE, CLEARANCE, CLEARANCE));
    this.building = createBuilding(model, this.materials);
    this.scene.add(this.building.group);
    await breathe();
    const site = model.getObjectByName(this.siteNode);
    if (site) this._addSite(site);
    const above = [...this.floors].filter(([name]) => !this.underground.has(name)).flatMap(([, f]) => f.targets);
    this.xray = createXray(above, this.siteLayout);
    this.scene.add(this.xray);
    // Nothing moves but the camera, so no matrix has to be worked out again per frame.
    this.scene.traverse((o) => {
      o.updateMatrix();
      if (o !== this.sky) o.matrixAutoUpdate = false;
    });
    this.scene.updateMatrixWorld(true);
    this.scene.matrixWorldAutoUpdate = false;
  }

  /** Compiles and times everything while the loading screen still covers the canvas. */
  async _prepare() {
    const { renderer, scene, camera } = this;
    this._resize();
    this.travel.jump(this._presetView());
    // The browser compiles shaders side by side this way, instead of one after the other.
    renderer.setRenderTarget(this.compositor.motion);
    const compile = (o) => renderer.compileAsync(o, camera, scene);
    const shown = [this.sky, this.living.group, ...this.building.solids, ...(this.environment ? [this.environment.group] : [])];
    await Promise.all(shown.map(compile));
    this.renderer.shadowMap.needsUpdate = true;
    this.compositor.highlighting = true;
    this._drawMotion();
    await breathe();
    this.compositor.calibrate(FRAME_BUDGET, () => this._present(0));
    this.compositor.highlighting = false;
    this.living?.step(0);
    this._present(0);
    this.sceneDirty = false;
    this.resting = true;
    this.lastPos.copy(this.camera.position);
    this.lastTurn.copy(this.camera.quaternion);
  }

  /** The shader of the lines is compiled once the scene is on screen, or the first X-ray would stall. */
  _prepareXray() {
    this.renderer.setRenderTarget(this.compositor.motion);
    this.renderer.compileAsync(this.xray, this.camera, this.scene);
    this.renderer.setRenderTarget(null);
  }

  /** Puts the picture on the canvas, with whatever moves on top. */
  _present(dt) {
    const { compositor, living } = this;
    living?.draw(this.renderer, this.scene, compositor.source.depthTexture, compositor.liveTarget, { quick: !this.resting });
    compositor.compose(dt);
  }

  /** Where a point of the model stands on the canvas, in CSS pixels. */
  locate(point) {
    const at = new THREE.Vector3(...point).project(this.camera);
    return { x: ((at.x + 1) / 2) * this.size.w, y: ((1 - at.y) / 2) * this.size.h, hidden: at.z > 1 };
  }

  _drawMotion() {
    this.sky.position.copy(this.camera.position);
    this.sky.updateMatrixWorld(true);
    this.compositor.drawMotion();
    this.onCamera?.();
  }

  /** The placeholder ground of the .glb gives way to the detailed site, under the same node. */
  _addSite(node) {
    node.traverse((obj) => {
      if (obj.isMesh) obj.layers.disableAll();
    });
    // Whatever stands on or in the ground leaves its contact shade there.
    const standing = [...this.floors].filter(([name]) => this.underground.has(name)).flatMap(([, f]) => f.targets);
    this.environment = createEnvironment(this.siteLayout, this.materials, standing, this.building.ground);
    node.add(this.environment.group);
  }

  _addFloor(node) {
    const targets = [];
    node.traverse((obj) => {
      if (obj.isMesh) targets.push(obj);
    });
    targets.forEach((mesh) => {
      mesh.userData.floorMeshName = node.name;
      mesh.layers.set(PICK_LAYER);
    });
    const box = new THREE.Box3().setFromObject(node);
    this.floors.set(node.name, { targets, box, index: node.userData.index, dim: 0, glow: 0 });
  }

  _bindEvents() {
    window.addEventListener('resize', () => {
      if (!this.ready) return;
      this._resize();
      if (this.userMoved) return;
      if (this.entered) this.returnView = this._presetView();
      else this.travel.jump(this._homeView());
    });

    const unmute = () => {
      this.muted = false;
    };
    window.addEventListener('keydown', unmute);
    let last = '';
    window.addEventListener('pointermove', (e) => {
      const at = `${e.screenX},${e.screenY}`;
      if (at !== last) unmute();
      last = at;
    }, { capture: true });

    this.canvas.addEventListener('pointermove', (e) => {
      // A mouse can report several moves per frame; the frame loop looks at the last one only.
      if (!e.buttons && !this.externalHover && !this.section) this.pointerEvent = { clientX: e.clientX, clientY: e.clientY };
    });

    this.canvas.addEventListener('pointerleave', () => {
      this.pointerEvent = null;
      if (!this.externalHover) this._setHovered(null);
    });

    // No pointer event says that the visitor went to another window.
    window.addEventListener('blur', () => {
      this.pointerEvent = null;
      if (this.entered) return;
      this.externalHover = false;
      this._setHovered(null);
    });

    this.canvas.addEventListener('pointerdown', (e) => {
      this.pointerDownPos = { x: e.clientX, y: e.clientY };
    });

    this.canvas.addEventListener('pointerup', (e) => {
      const moved = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
      if (moved > 6 || this.section) return;
      const floor = this.getFloor(this._floorAt(e));
      if (floor) this.onSelectFloor?.(floor);
    });
  }

  _resize() {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    this.size = { w, h };
    this.camera.aspect = w / h;
    this._shiftPicture();
    this.renderer.setSize(w, h, false);
    this.compositor.setSize(this.canvas.width, this.canvas.height);
    this.sceneDirty = true;
  }

  /** Moves the picture right, so the building clears the rail and title on the left. */
  _shiftPicture() {
    const { w, h } = this.size;
    this.camera.setViewOffset(w, h, -w * (w > WIDE_LAYOUT ? this.travel.shift : 0), 0, w, h);
    this.camera.updateProjectionMatrix();
  }

  /** How much further a narrow canvas takes the camera away. The haze thins out with it. */
  _pullBack() {
    const pullBack = Math.max(1, BASE_ASPECT / this.camera.aspect) * (this.camera.aspect < 1 ? 1.08 : 1);
    this.scene.fog.density = FOG_DENSITY / pullBack;
    return pullBack;
  }

  _homeView() {
    return this.section ? this.section.home(this._pullBack()) : this._presetView();
  }

  _presetView() {
    const { pos, target } = this.preset;
    const pullBack = this._pullBack();
    const t = new THREE.Vector3(...target);
    return { pos: new THREE.Vector3(...pos).sub(t).multiplyScalar(pullBack).add(t), target: t, shift: VIEW_SHIFT };
  }

  /** Close view of a floor, on the side of the building that faces `from`. */
  _closeUpOf(name, from) {
    const { box, targets } = this.floors.get(name);
    const under = this.underground.has(name);
    const centre = box.getCenter(new THREE.Vector3());
    const { raycaster } = this;
    // Level with the floor, so the ray meets its facade and not the slab on top of it.
    const start = new THREE.Vector3(from.x, centre.y, from.z);
    raycaster.set(start, centre.clone().sub(start).normalize());
    const [hit] = raycaster.intersectObjects(targets, false);
    const target = hit?.point ?? centre;

    const way = new THREE.Spherical().setFromVector3(new THREE.Vector3().subVectors(from, target));
    way.phi = under ? 0.98 : THREE.MathUtils.clamp(way.phi, 1.05, 1.22);
    way.radius = 1;
    const out = new THREE.Vector3().setFromSpherical(way);
    let reach = under ? CLOSE_UP_UNDERGROUND : CLOSE_UP;
    if (!under) {
      // Stay on this side of whatever else stands in the way, such as the other wing.
      const others = [...this.floors.values()].flatMap((f) => (f.targets === targets ? [] : f.targets));
      raycaster.set(target.clone().addScaledVector(out, 2), out);
      const [wall] = raycaster.intersectObjects(others, false);
      if (wall && wall.distance < reach + CLEARANCE) reach = Math.max(16, wall.distance - CLEARANCE);
    }
    return { pos: target.clone().addScaledVector(out, reach), target, shift: 0 };
  }

  /** Orbiting and zooming never take the camera into a wall, where the near plane would cut it open. */
  _keepOutside() {
    const { camera, bounds, controls } = this;
    if (this.section) {
      this.section.keepInFront(camera);
      return;
    }
    if (camera.position.y < 2) camera.position.y = 2;
    if (!bounds.containsPoint(camera.position)) return;
    const out = new THREE.Vector3().subVectors(camera.position, controls.target).normalize();
    const exits = ['x', 'y', 'z'].map((k) => {
      if (Math.abs(out[k]) < 1e-5) return Infinity;
      return ((out[k] > 0 ? bounds.max[k] : bounds.min[k]) - camera.position[k]) / out[k];
    });
    camera.position.addScaledVector(out, Math.min(...exits) + 0.01);
    camera.lookAt(controls.target);
  }

  _floorAt(e) {
    const rect = this.canvas.getBoundingClientRect();
    this.pointer.set(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1
    );
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const targets = [];
    this.floors.forEach((floor, name) => {
      // Outlined floors let the pointer through to the basement.
      if (!this.xrayActive || this.underground.has(name)) targets.push(...floor.targets);
    });
    const [hit] = this.raycaster.intersectObjects(targets, false);
    return hit?.object.userData.floorMeshName ?? null;
  }

  highlightFloorFromUI(meshName) {
    if (!this.ready || this.entered || this.section || (meshName && this.muted)) return;
    this.externalHover = Boolean(meshName);
    this._setHovered(meshName);
  }

  _setHovered(meshName) {
    this.offFor = 0;
    if (this.hoveredMesh === meshName) return;
    this.hoveredMesh = meshName;
    this.fading = true;
    this.onHoverFloor?.(meshName ? this.getFloor(meshName) : null);
  }

  /** Looks up the floor under the pointer, at most once per frame. */
  _trackPointer(dt) {
    if (this.pointerEvent && !this.travel.active && !this.entered) {
      const hit = this._floorAt(this.pointerEvent);
      this.pointerEvent = null;
      this.canvas.style.cursor = hit ? 'pointer' : 'grab';
      // Narrow gaps between two floors must not switch the highlight off and on again.
      if (hit) this._setHovered(hit);
      else if (this.hoveredMesh && !this.offFor) this.offFor = 1e-6;
    }
    if (!this.offFor || this.externalHover) return;
    this.offFor += dt;
    if (this.offFor > HOVER_GRACE) this._setHovered(null);
  }

  /** Eases every floor toward its highlight and dim state, or puts it there at once. */
  _stepFade(dt, { snap = reducedMotion.matches } = {}) {
    const share = snap ? 1 : 1 - Math.exp(-13 * dt);
    const hovered = this.hoveredMesh;
    let settled = true;
    const ease = (from, to) => {
      if (share === 1 || Math.abs(to - from) < 0.008) return to;
      settled = false;
      return from + (to - from) * share;
    };
    let lit = false;
    this.floors.forEach((floor, name) => {
      const active = name === hovered;
      floor.dim = ease(floor.dim, hovered && !active ? DIM : 0);
      floor.glow = ease(floor.glow, active ? (this.entered ? ENTERED_GLOW : 1) : 0);
      this.compositor.states[floor.index + 1].set(floor.dim, floor.glow, 0);
      lit ||= floor.dim + floor.glow > 0;
    });
    this.compositor.highlighting = lit;
    this.composeDirty = true;
    this.fading = !settled;
  }

  /** Whether the building should be see-through for what is pointed at or chosen now. */
  get wantsXray() {
    return this.xrayActive || this.underground.has(this.hoveredMesh);
  }

  /** Follows `wantsXray` once it has held for a moment, so a passing pointer changes nothing. */
  _trackXray(dt) {
    if (this.wantsXray === this.seeThrough) {
      this.intentFor = 0;
      return;
    }
    this.intentFor += dt;
    const chosen = this.xrayActive || this.entered || this.muted;
    const patience = this.externalHover || this.seeThrough ? XRAY_INTENT : XRAY_INTENT_IN_MODEL;
    if (chosen || this.intentFor >= patience) this._changeXray();
  }

  /**
   * Goes from the solid to the see-through building or back in one step, while the finished picture
   * of before fades out over it. No storey is ever drawn half there, so none can stay that way.
   */
  _changeXray({ fade = !reducedMotion.matches } = {}) {
    if (fade) this.compositor.hold(CHANGE_SECONDS);
    this.intentFor = 0;
    this._setSeeThrough(this.wantsXray);
  }

  _setSeeThrough(on) {
    this.seeThrough = on;
    this.floors.forEach(({ index }, name) => {
      this.building.setShown(index, !on || this.underground.has(name));
    });
    this._arrange();
  }

  /** Shows what belongs to the state the scene is in: the solid building, the see-through one, or a section. */
  _arrange() {
    const { section, seeThrough } = this;
    this.building.group.visible = !section;
    if (this.environment) this.environment.group.visible = !section && !seeThrough;
    this.xray.visible = !section && seeThrough;
    this.renderer.shadowMap.needsUpdate = true;
    this.compositor.history = null;
    this.sceneDirty = true;
  }

  /**
   * Puts a section in place of the building, while the picture of before fades out over it.
   * @param {string} id
   * @param {Parameters<typeof createSection>[2] & { file: string }} cut
   * @returns {Promise<boolean>} false when another view was asked for in the meantime
   */
  async openSection(id, cut) {
    this.wanted = id;
    // A link can ask for a section while the building is still on its way.
    await this.loading;
    if (!this.ready) throw new Error('Model 3D belum tersedia');
    if (!this.sections.has(id)) {
      const model = this._loadSection(cut);
      model.catch(() => this.sections.delete(id));
      this.sections.set(id, model);
    }
    const section = await this.sections.get(id);
    if (this.wanted !== id) return false;
    this._swap(section);
    return true;
  }

  /** Back to the whole building, in the view that was chosen last. */
  closeSection() {
    this.wanted = null;
    if (this.section) this._swap(null);
  }

  async _loadSection(cut) {
    const { scene } = await new GLTFLoader().setDRACOLoader(draco).loadAsync(asset(cut.file));
    await breathe();
    const section = createSection(scene, this.materials, cut);
    section.group.visible = false;
    this.scene.add(section.group);
    return section;
  }

  _swap(section) {
    if (!reducedMotion.matches) this.compositor.hold(CHANGE_SECONDS);
    if (this.section) this.section.group.visible = false;
    this.pointerEvent = null;
    this.externalHover = false;
    this._setHovered(null);
    this._stepFade(0, { snap: true });
    this.section = section;
    this.xrayActive = !section && this.preset.xray;
    this._setSeeThrough(this.wantsXray);
    Object.assign(this.controls, ORBIT);
    if (section) {
      section.group.visible = true;
      section.hold(this.controls);
      this.liveOpacity = 0;
      this.living?.setOpacity(0);
      this.canvas.style.cursor = 'grab';
    }
    this._lightFrom(section?.sun ?? SUN_DIRECTION);
    this.userMoved = false;
    this.travel.jump(this._homeView());
  }

  /** Traffic and people are drawn anew in every frame, so they fade by themselves. */
  _fadeLiving(dt) {
    const goal = this.seeThrough || this.section ? 0 : 1;
    if (!this.living || this.liveOpacity === goal) return;
    const step = reducedMotion.matches ? 1 : dt / CHANGE_SECONDS;
    this.liveOpacity = goal > this.liveOpacity ? Math.min(goal, this.liveOpacity + step) : Math.max(goal, this.liveOpacity - step);
    this.living.setOpacity(this.liveOpacity);
    this.composeDirty = true;
  }

  setCameraPreset(id) {
    this.preset = this.presets.get(id) ?? this.preset;
    if (!this.ready) return;
    // A floor pointed at in the list must not keep the building see-through in the new view.
    this.externalHover = false;
    this._setHovered(null);
    this.xrayActive = this.preset.xray;
    this.fading = true;
    this.userMoved = false;
    this.travel.go(this._presetView());
  }

  /**
   * Flies to a floor and keeps it lit.
   * @returns {Promise<void>} resolves shortly before arrival, when the plan may start to fade in
   */
  enterFloor(name) {
    if (!this.ready || !this.floors.has(name)) return Promise.resolve();
    // A move that is still under way counts as finished, so the way back leads to a proper view.
    this.returnView = this.travel.active && !this.userMoved ? this._presetView() : this.travel.current();
    this.entered = name;
    this.controls.enabled = false;
    this.pointerEvent = null;
    this._setHovered(name);
    this.fading = true;
    this.travel.go(this._closeUpOf(name, this.returnView.pos), ENTER_SECONDS);
    return new Promise((resolve) => {
      this.onApproach = resolve;
    });
  }

  /**
   * Flies back out to the view the visitor came from, with every storey solid again.
   * @param {string} name floor whose plan was on top last
   * @param {object} state
   * @param {boolean} state.covered the canvas is hidden, so the scene may first jump to that floor
   * @param {boolean} state.visible someone can see the way back
   */
  leaveFloor(name, { covered, visible }) {
    if (!this.entered) return;
    if (this.xrayActive) {
      // Back in 3D the building is always whole; X-ray is one press away.
      this.xrayActive = false;
      [this.preset] = this.presets.values();
      this.returnView = this._presetView();
      this.onPreset?.(this.preset.id);
    }
    if (covered && visible) {
      this.entered = name;
      this.travel.jump(this._closeUpOf(name, this.returnView.pos));
      this._setHovered(name);
      this._stepFade(0, { snap: true });
      if (this.wantsXray !== this.seeThrough) this._changeXray({ fade: false });
    }
    this.entered = null;
    this.onApproach = null;
    this.muted = true;
    this.externalHover = false;
    this.pointerEvent = null;
    this.controls.enabled = true;
    this._setHovered(null);
    this.fading = true;
    if (visible) this.travel.go(this.returnView, LEAVE_SECONDS);
    else {
      this.travel.jump(this.returnView);
      this._stepFade(0, { snap: true });
      if (this.wantsXray !== this.seeThrough) this._changeXray({ fade: false });
    }
    this.sceneDirty = true;
  }

  /** Stops drawing while an overlay covers the canvas or the hero is scrolled away. */
  setPaused(paused) {
    this.paused = paused;
    if (!paused) this.composeDirty = true;
  }

  _cameraMoved() {
    const { camera, lastPos, lastTurn } = this;
    // The tail of the damping is too small to see and would only delay the sharp picture.
    const near = this.controls.target.distanceTo(camera.position) * 0.00012;
    if (camera.position.distanceTo(lastPos) < near && 1 - Math.abs(camera.quaternion.dot(lastTurn)) < 1e-8) return false;
    lastPos.copy(camera.position);
    lastTurn.copy(camera.quaternion);
    return true;
  }

  _animate(time) {
    // After a stall the movement continues where it was instead of jumping ahead.
    const dt = Math.min((time - this.lastTime) / 1000, 1 / 30);
    this.lastTime = time;
    if (this.paused || !this.ready) return;

    this._trackPointer(dt);
    if (this.travel.active) this.travel.step(reducedMotion.matches ? Infinity : dt);
    else if (!this.entered) {
      this.controls.update();
      this._keepOutside();
    }
    if (this.onApproach && this.travel.progress >= APPROACH) {
      this.onApproach();
      this.onApproach = null;
    }
    if (this.fading) this._stepFade(dt);
    this._trackXray(dt);
    this._fadeLiving(dt);

    const { compositor } = this;
    if (this._cameraMoved() || this.sceneDirty) {
      this.sceneDirty = false;
      this.resting = false;
      this.restFor = 0;
      this._drawMotion();
      this.composeDirty = true;
    } else if (!this.resting && !this.entered && !compositor.blending) {
      this.restFor += dt;
      if (this.restFor >= SETTLE) {
        this.resting = true;
        compositor.drawStill({ fade: !reducedMotion.matches });
        this.restFor = 0;
        this.composeDirty = true;
      }
    } else if (this.resting && !this.entered && !this.fading && compositor.unrefined) {
      this.restFor += dt;
      if (this.restFor >= REFINE_EVERY) {
        this.restFor = 0;
        compositor.refine();
        this.composeDirty = true;
      }
    }
    const lively = this.living && !this.section && !reducedMotion.matches;
    if (lively) this.living.step(dt);
    if (!lively && !this.composeDirty && !compositor.blending) return;
    this.composeDirty = false;
    this._present(dt);
  }
}
