/**
 * 3D landing scene: loads the .glb model, highlights one floor at a time, ghosts the floors
 * above ground in X-ray mode, and reports hover and click through callbacks. The scene is drawn
 * again only when the camera or a ghost moves; a highlight is tinted over the finished picture.
 * It knows nothing about the project: model, node names, site layout and cameras come from the options.
 * Materials, sky, planting and site geometry live in src/three.
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { PICK_LAYER, createBuilding } from '../three/building.js';
import { Compositor } from '../three/compositor.js';
import { createEnvironment } from '../three/environment.js';
import { MAX_FLOORS, createMaterials } from '../three/materials.js';
import { SUN_DIRECTION, createEnvironmentMap, createSky } from '../three/sky.js';

const GHOST_OPACITY = 0.035;
const SITE_GHOST_OPACITY = 0.1;
const DIM = 0.86;
// Presets are composed for 16:10 and wider; narrower canvases pull the camera back.
const BASE_ASPECT = 1.6;
const WIDE_LAYOUT = 980;

const HAZE = 0x75665f;
const FOG_DENSITY = 0.0013;

// Milliseconds a moving frame may take, which leaves room for the browser at 60 frames a second.
const FRAME_BUDGET = 13;
const SLOW_FRAME = 1 / 42;
const SAMPLE_FRAMES = 30;
// Seconds without movement before the view is redrawn in full quality.
const SETTLE = 0.09;
// Seconds the pointer may be off the building before the highlight lets go.
const HOVER_GRACE = 0.09;

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

export class BuildingScene3D {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {object} options
   * @param {string} options.modelUrl
   * @param {string} options.siteNode node that holds the ground and roads
   * @param {object} options.site layout of the surroundings, see src/config/siteContext.js
   * @param {string[]} options.undergroundNodes floors that stay solid in X-ray mode
   * @param {{id: string, pos: number[], target: number[], xray: boolean}[]} options.presets first one is the default
   * @param {(nodeName: string) => object|null} options.getFloor
   */
  constructor(canvas, options) {
    const { modelUrl, siteNode, site, undergroundNodes, presets, getFloor } = options;
    const { onHoverFloor, onSelectFloor, onLoaded, onError } = options;
    this.canvas = canvas;
    this.modelUrl = modelUrl;
    this.siteNode = siteNode;
    this.siteLayout = site;
    this.underground = new Set(undergroundNodes);
    this.presets = new Map(presets.map((p) => [p.id, p]));
    this.getFloor = getFloor;
    this.onHoverFloor = onHoverFloor;
    this.onSelectFloor = onSelectFloor;
    this.onLoaded = onLoaded;
    this.onError = onError;

    this.floors = new Map(); // meshName -> { targets, index, opacity, dim, glow }
    this.siteOpacity = 1;

    this.hoveredMesh = null;
    this.externalHover = false;
    this.xrayActive = false;
    this.preset = presets[0];
    this.paused = false;
    this.ready = false;
    this.sceneDirty = true; // the scene itself has to be drawn again
    this.composeDirty = true; // only the picture on the canvas has to be put together again
    this.fading = false;
    this.shadowDirty = false;

    this.camPosGoal = new THREE.Vector3();
    this.camTargetGoal = new THREE.Vector3();
    this.tween = null;
    this.userMoved = false;
    this.pointerDownPos = { x: 0, y: 0 };
    this.pointerEvent = null;
    this.offFor = 0;
    this.lastTime = 0;
    this.restFor = 0;
    this.resting = false;
    this.slow = { frames: 0, time: 0 };

    this._initScene();
    this._initLights();
    this._loadModel();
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
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.autoClear = true;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    // The model and lights never move, so the shadow map is redrawn only when casters change.
    this.renderer.shadowMap.autoUpdate = false;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(HAZE, FOG_DENSITY);

    this.camera = new THREE.PerspectiveCamera(30, 1, 5, 2600);
    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.12;
    this.controls.minDistance = 48;
    this.controls.maxDistance = 1100;
    this.controls.minPolarAngle = 0.14;
    this.controls.maxPolarAngle = Math.PI * 0.54;
    this.controls.addEventListener('start', () => {
      this.tween = null;
      this.userMoved = true;
    });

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
    // Blue skylight from above, a little warm light bouncing off the ground.
    this.scene.add(new THREE.HemisphereLight(0x9fb3d4, 0x7a5a40, 1.15));

    const sun = new THREE.DirectionalLight(0xffa862, 4.6);
    sun.target.position.set(4, 0, 10);
    sun.position.copy(SUN_DIRECTION).multiplyScalar(240).add(sun.target.position);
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

    // Cool skylight on the faces turned away from the sun.
    const fill = new THREE.DirectionalLight(0x86a6de, 1.15);
    fill.position.set(90, 60, -10);
    this.scene.add(fill);
  }

  _loadModel() {
    this.materials = createMaterials(this.reflections);
    new GLTFLoader().load(
      this.modelUrl,
      async (gltf) => {
        this._build(gltf.scene);
        await this._prepare();
        this.ready = true;
        this.onLoaded?.();
      },
      undefined,
      (err) => {
        console.error(`Failed to load ${this.modelUrl}:`, err);
        this.onError?.();
      }
    );
  }

  _build(model) {
    this.scene.add(model);
    model.updateMatrixWorld(true);
    model.children.forEach((node) => {
      if (this.getFloor(node.name)) this._addFloor(node);
    });
    this.building = createBuilding([...this.floors.values()].map((f) => f.targets), this.materials);
    this.scene.add(this.building.group);
    const site = model.getObjectByName(this.siteNode);
    if (site) this._addSite(site);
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
    this.compositor = new Compositor(renderer, scene, camera, MAX_FLOORS + 1);
    this._resize();
    this._aimAtPreset();
    this._jumpToGoal();
    // The browser compiles shaders side by side this way, instead of one after the other.
    renderer.setRenderTarget(this.compositor.motion);
    const compile = (o) => renderer.compileAsync(o, camera, scene);
    const jobs = [compile(this.sky), compile(this.building.group)];
    if (this.environment) {
      // The site needs its see-through shaders as well, or the first X-ray would stall.
      [SITE_GHOST_OPACITY, 1].forEach((opacity) => {
        this.environment.setOpacity(opacity);
        jobs.push(compile(this.environment.group));
      });
    }
    await Promise.all(jobs);
    this.renderer.shadowMap.needsUpdate = true;
    this.building.showGhosts(true);
    this.compositor.highlighting = true;
    this._drawMotion();
    this.building.showGhosts(false);
    this.compositor.calibrate(FRAME_BUDGET);
    this.compositor.highlighting = false;
    this.compositor.compose(0);
    this.sceneDirty = false;
    this.resting = true;
    this.lastPos.copy(this.camera.position);
    this.lastTurn.copy(this.camera.quaternion);
  }

  _drawMotion() {
    this.sky.position.copy(this.camera.position);
    this.sky.updateMatrixWorld(true);
    this.compositor.drawMotion();
  }

  /** The placeholder ground of the .glb gives way to the detailed site, under the same node. */
  _addSite(node) {
    node.traverse((obj) => {
      if (obj.isMesh) obj.layers.disableAll();
    });
    // Whatever stands on or in the ground leaves its contact shade there.
    const standing = [...this.floors].filter(([name]) => this.underground.has(name)).flatMap(([, f]) => f.targets);
    this.environment = createEnvironment(this.siteLayout, this.materials, standing);
    node.add(this.environment.group);
  }

  _addFloor(node) {
    const targets = [];
    node.traverse((obj) => {
      if (obj.isMesh) targets.push(obj);
    });
    targets.forEach((mesh) => {
      mesh.userData.floorMeshName = node.name;
    });
    this.floors.set(node.name, { targets, index: this.floors.size, opacity: 1, dim: 0, glow: 0 });
  }

  _bindEvents() {
    window.addEventListener('resize', () => {
      if (!this.ready) return;
      this._resize();
      this._aimAtPreset();
      if (!this.tween && !this.userMoved) this._jumpToGoal();
    });

    this.canvas.addEventListener('pointermove', (e) => {
      // A mouse can report several moves per frame; the frame loop looks at the last one only.
      if (!e.buttons && !this.externalHover) this.pointerEvent = { clientX: e.clientX, clientY: e.clientY };
    });

    this.canvas.addEventListener('pointerleave', () => {
      this.pointerEvent = null;
      if (!this.externalHover) this._setHovered(null);
    });

    this.canvas.addEventListener('pointerdown', (e) => {
      this.pointerDownPos = { x: e.clientX, y: e.clientY };
    });

    this.canvas.addEventListener('pointerup', (e) => {
      const moved = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
      if (moved > 6) return;
      const floor = this.getFloor(this._floorAt(e));
      if (floor) this.onSelectFloor?.(floor);
    });
  }

  _resize() {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    // Shift the picture so the building clears the rail and title on the left, or the title below.
    if (w > WIDE_LAYOUT) this.camera.setViewOffset(w, h, -w * 0.12, 0, w, h);
    else this.camera.setViewOffset(w, h, 0, 0, w, h);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.compositor.setSize(this.canvas.width, this.canvas.height);
    this.sceneDirty = true;
  }

  _aimAtPreset() {
    const p = this.preset;
    const pullBack = Math.max(1, BASE_ASPECT / this.camera.aspect) * (this.camera.aspect < 1 ? 1.08 : 1);
    this.camTargetGoal.set(...p.target);
    this.camPosGoal.set(...p.pos).sub(this.camTargetGoal).multiplyScalar(pullBack).add(this.camTargetGoal);
    this.scene.fog.density = FOG_DENSITY / pullBack;
  }

  _jumpToGoal() {
    this.camera.position.copy(this.camPosGoal);
    this.controls.target.copy(this.camTargetGoal);
    this.camera.lookAt(this.camTargetGoal);
    this.camera.updateMatrixWorld();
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
      // Ghosted floors let the pointer through to the basement.
      if (!this.xrayActive || this.underground.has(name)) targets.push(...floor.targets);
    });
    const [hit] = this.raycaster.intersectObjects(targets, false);
    return hit?.object.userData.floorMeshName ?? null;
  }

  highlightFloorFromUI(meshName) {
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
    if (this.pointerEvent && !this.tween) {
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

  /** Eases every floor toward its highlight, dim and ghost state. */
  _stepFade(dt) {
    const quick = reducedMotion.matches ? 1 : 1 - Math.exp(-13 * dt);
    const slow = reducedMotion.matches ? 1 : 1 - Math.exp(-7.5 * dt);
    const hovered = this.hoveredMesh;
    const xray = this.xrayActive || this.underground.has(hovered);
    let settled = true;
    const ease = (from, to, k) => {
      if (Math.abs(to - from) < 0.008) return to;
      settled = false;
      return from + (to - from) * k;
    };

    let lit = false;
    this.floors.forEach((floor, name) => {
      const active = name === hovered;
      floor.dim = ease(floor.dim, hovered && !active ? DIM : 0, quick);
      floor.glow = ease(floor.glow, active ? 1 : 0, quick);
      const before = floor.opacity;
      floor.opacity = ease(before, xray && !active && !this.underground.has(name) ? GHOST_OPACITY : 1, slow);
      if (floor.opacity !== before) {
        this.building.setOpacity(floor.index, floor.opacity);
        this.shadowDirty = true;
        this.sceneDirty = true;
      }
      this.compositor.states[floor.index + 1].set(floor.dim, floor.glow, 0);
      lit ||= floor.dim + floor.glow > 0;
    });
    this.compositor.highlighting = lit;
    this.composeDirty = true;

    const before = this.siteOpacity;
    this.siteOpacity = ease(before, xray ? SITE_GHOST_OPACITY : 1, slow);
    if (this.siteOpacity !== before) {
      this.environment?.setOpacity(this.siteOpacity);
      this.shadowDirty = true;
      this.sceneDirty = true;
    }
    this.fading = !settled;
  }

  setCameraPreset(id) {
    this.preset = this.presets.get(id) ?? this.preset;
    if (!this.ready) return;
    this._aimAtPreset();
    if (this.xrayActive !== this.preset.xray) {
      this.xrayActive = this.preset.xray;
      this.fading = true;
    }
    this._startTween();
    this.userMoved = false;
  }

  /**
   * Travels on an arc around the building instead of a straight line, which would cut across it or
   * spin when it passes overhead. A running move hands its speed over, so changing your mind midway
   * does not jerk.
   */
  _startTween() {
    const spherical = new THREE.Spherical();
    const read = (pos, target) => {
      spherical.setFromVector3(this.offset.subVectors(pos, target));
      return [target.x, target.y, target.z, Math.log(spherical.radius), spherical.phi, spherical.theta];
    };
    this.offset ??= new THREE.Vector3();
    const from = read(this.camera.position, this.controls.target);
    const to = read(this.camPosGoal, this.camTargetGoal);
    // The short way round.
    to[5] = from[5] + Math.atan2(Math.sin(to[5] - from[5]), Math.cos(to[5] - from[5]));
    const turn = Math.hypot(to[5] - from[5], to[4] - from[4]) + Math.abs(to[3] - from[3]);
    const speed = this.tween?.speed ?? from.map(() => 0);
    this.tween = { from, to, speed, start: speed.slice(), time: 0, duration: THREE.MathUtils.clamp(0.75 + turn * 0.36, 0.8, 1.7) };
    // Leftover inertia of a drag would fight the move.
    this.controls.enableDamping = false;
    this.controls.update();
    this.controls.enableDamping = true;
  }

  _stepTween(dt) {
    const { tween } = this;
    if (reducedMotion.matches) tween.time = tween.duration;
    tween.time = Math.min(tween.time + dt, tween.duration);
    const t = tween.time / tween.duration;
    // Quintic ease with zero speed and acceleration at the end, plus the speed carried over.
    const done = t * t * t * (t * (6 * t - 15) + 10);
    const carry = (t - 6 * t ** 3 + 8 * t ** 4 - 3 * t ** 5) * tween.duration;
    const rate = (30 * t * t * (1 - t) ** 2) / tween.duration;
    const carryRate = 1 - 18 * t * t + 32 * t ** 3 - 15 * t ** 4;
    const v = tween.from.map((a, i) => a + (tween.to[i] - a) * done + tween.start[i] * carry);
    tween.speed = tween.from.map((a, i) => (tween.to[i] - a) * rate + tween.start[i] * carryRate);
    this.controls.target.set(v[0], v[1], v[2]);
    this.camera.position.setFromSphericalCoords(Math.exp(v[3]), v[4], v[5]).add(this.controls.target);
    this.camera.lookAt(this.controls.target);
    if (t >= 1) this.tween = null;
  }

  /** Stops drawing while an overlay covers the canvas or the hero is scrolled away. */
  setPaused(paused) {
    this.paused = paused;
    if (!paused) this.composeDirty = true;
  }

  /** Steps the motion resolution down when frames stay slow, for example on battery power. */
  _watchSpeed(elapsed) {
    const { slow } = this;
    // A single long frame is a stall elsewhere and says nothing about the GPU.
    if (elapsed > 0.15) return;
    slow.frames += 1;
    slow.time += elapsed;
    if (slow.frames < SAMPLE_FRAMES) return;
    if (slow.time / slow.frames > SLOW_FRAME) this.compositor.stepDown();
    slow.frames = 0;
    slow.time = 0;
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
    const elapsed = (time - this.lastTime) / 1000;
    // After a stall the movement continues where it was instead of jumping ahead.
    const dt = Math.min(elapsed, 1 / 30);
    this.lastTime = time;
    if (this.paused || !this.ready) return;

    this._trackPointer(dt);
    if (this.tween) this._stepTween(dt);
    else this.controls.update();
    if (this.fading) this._stepFade(dt);

    const { compositor } = this;
    if (this._cameraMoved() || this.sceneDirty) {
      if (!this.resting) this._watchSpeed(elapsed);
      this.sceneDirty = false;
      this.resting = false;
      this.restFor = 0;
      this._drawMotion();
      this.composeDirty = true;
    } else if (!this.resting) {
      this.restFor += dt;
      if (this.restFor >= SETTLE) {
        this.resting = true;
        if (this.shadowDirty) {
          this.renderer.shadowMap.needsUpdate = true;
          this.shadowDirty = false;
        }
        compositor.drawStill({ fade: !reducedMotion.matches });
        this.composeDirty = true;
      }
    }
    if (!this.composeDirty && !compositor.blending) return;
    this.composeDirty = false;
    compositor.compose(dt);
  }
}
