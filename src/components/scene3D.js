/**
 * 3D landing scene: loads the .glb model, highlights one floor at a time, ghosts the floors
 * above ground in X-ray mode, and reports hover and click through callbacks.
 * It knows nothing about the project: model, node names, site layout and cameras come from the options.
 * Materials, sky, planting and site geometry live in src/three.
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { createEnvironment, plantGarden } from '../three/environment.js';
import { createMaterials } from '../three/materials.js';
import { SUN_DIRECTION, createEnvironmentMap, createSky } from '../three/sky.js';

const GOLD = new THREE.Color(0xe8b04c);
const SHADE = new THREE.Color(0x1c2833);
const GHOST_OPACITY = 0.035;
const SITE_GHOST_OPACITY = 0.1;
const DIM = 0.78;
// Presets are composed for 16:10 and wider; narrower canvases pull the camera back.
const BASE_ASPECT = 1.6;
const WIDE_LAYOUT = 980;

const HAZE = 0x756b66;
const FOG_DENSITY = 0.00135;
// While the camera moves, a slow GPU steps down this list of resolution scales. The view at rest is
// always drawn once more at full quality.
const MOTION_SCALES = [1, 0.8, 0.65, 0.5];
const SLOW_FRAME = 1 / 30;
const SAMPLE_FRAMES = 12;
// Camera travel per frame, in metres, below which the view counts as at rest.
const STILL = 0.2;

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

export class BuildingScene3D {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {object} options
   * @param {string} options.modelUrl
   * @param {string} options.siteNode node that holds the ground and roads
   * @param {object} options.site layout of the surroundings, see src/config/siteContext.js
   * @param {string} options.gardenMaterial material name of the planters that get shrubs
   * @param {string[]} options.undergroundNodes floors that stay solid in X-ray mode
   * @param {{id: string, pos: number[], target: number[], xray: boolean}[]} options.presets first one is the default
   * @param {(nodeName: string) => object|null} options.getFloor
   */
  constructor(canvas, options) {
    const { modelUrl, siteNode, site, gardenMaterial, undergroundNodes, presets, getFloor } = options;
    const { onHoverFloor, onSelectFloor, onLoaded, onError } = options;
    this.canvas = canvas;
    this.modelUrl = modelUrl;
    this.siteNode = siteNode;
    this.siteLayout = site;
    this.gardenMaterial = gardenMaterial;
    this.underground = new Set(undergroundNodes);
    this.presets = new Map(presets.map((p) => [p.id, p]));
    this.getFloor = getFloor;
    this.onHoverFloor = onHoverFloor;
    this.onSelectFloor = onSelectFloor;
    this.onLoaded = onLoaded;
    this.onError = onError;

    this.floors = new Map(); // meshName -> { meshes, targets, outline, opacity, dim, glow }
    this.siteOpacity = 1;

    this.hoveredMesh = null;
    this.externalHover = false;
    this.xrayActive = false;
    this.preset = presets[0];
    this.paused = false;
    this.needsRender = true;
    this.fading = false;

    this.camStartPos = new THREE.Vector3();
    this.camStartTarget = new THREE.Vector3();
    this.camTargetGoal = new THREE.Vector3();
    this.camPosGoal = new THREE.Vector3();
    this.camAnimElapsed = 0;
    this.camAnimDuration = 0.95;
    this.isAnimatingCam = false;
    this.shadowDirty = false;
    this.userMoved = false;
    this.pointerDownPos = { x: 0, y: 0 };
    this.lastTime = 0;
    this.motionLevel = 0;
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
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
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
    this.controls.dampingFactor = 0.1;
    this.controls.minDistance = 48;
    this.controls.maxDistance = 1100;
    this.controls.minPolarAngle = 0.14;
    this.controls.maxPolarAngle = Math.PI * 0.54;
    this.controls.addEventListener('start', () => {
      this.isAnimatingCam = false;
      this.userMoved = true;
    });
    this.controls.addEventListener('change', () => {
      this.needsRender = true;
    });

    this.sky = createSky(2200);
    this.scene.add(this.sky);
    this.scene.environment = createEnvironmentMap(this.renderer);
    this.scene.environmentIntensity = 0.85;

    // Multisampled half-float buffer: keeps edges clean and lets only lamps and lit panes pass 1.0.
    this.composer = new EffectComposer(
      this.renderer,
      new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 })
    );
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.2, 0.45, 1);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.scale = 1;
    this.lastCamPos = new THREE.Vector3();

    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();

    this._resize();
    this._aimAtPreset();
    this.camera.position.copy(this.camPosGoal);
    this.controls.target.copy(this.camTargetGoal);
  }

  _initLights() {
    // The sky reflection map carries most of the ambient light; this only lifts the undersides.
    this.scene.add(new THREE.HemisphereLight(0x8fa8cc, 0x4a3a2c, 0.35));

    const sun = new THREE.DirectionalLight(0xffb676, 4.2);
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
    const fill = new THREE.DirectionalLight(0x7f9fd0, 0.75);
    fill.position.set(90, 60, -10);
    this.scene.add(fill);
  }

  _loadModel() {
    this.materials = createMaterials();
    new GLTFLoader().load(
      this.modelUrl,
      (gltf) => {
        this.scene.add(gltf.scene);
        gltf.scene.children.forEach((node) => {
          if (node.name === this.siteNode) this._addSite(node);
          else if (this.getFloor(node.name)) this._addFloor(node);
        });
        this.renderer.shadowMap.needsUpdate = true;
        this.needsRender = true;
        this.onLoaded?.();
      },
      undefined,
      (err) => {
        console.error(`Failed to load ${this.modelUrl}:`, err);
        this.onError?.();
      }
    );
  }

  /** The placeholder ground of the .glb gives way to the detailed site, under the same node. */
  _addSite(node) {
    node.traverse((obj) => {
      if (obj.isMesh) obj.layers.disableAll();
    });
    this.environment = createEnvironment(this.siteLayout, this.materials);
    node.add(this.environment.group);
  }

  _addFloor(node) {
    const targets = [];
    node.traverse((obj) => {
      if (obj.isMesh) targets.push(obj);
    });
    const plants = targets
      .filter((mesh) => mesh.material.name === this.gardenMaterial)
      .map((mesh, i) => plantGarden(mesh, this.materials.leaf(), 200 + this.floors.size * 10 + i));

    const outline = new THREE.Group();
    outline.visible = false;
    const lineMat = new THREE.LineBasicMaterial({ color: 0xfff1cc });

    targets.forEach((mesh) => {
      mesh.userData.floorMeshName = node.name;
      const lines = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, 28), lineMat);
      lines.position.copy(mesh.position);
      lines.quaternion.copy(mesh.quaternion);
      lines.scale.copy(mesh.scale);
      outline.add(lines);
      this.materials.dress(mesh);
    });

    const meshes = [...targets, ...plants];
    meshes.forEach((mesh) => {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      const mat = mesh.material;
      mesh.userData.base = {
        color: mat.color.clone(),
        emissive: mat.emissive.clone(),
        emissiveIntensity: mat.emissiveIntensity,
        opacity: mat.opacity,
        alphaTest: mat.alphaTest,
        transparent: mat.transparent,
        depthWrite: mat.depthWrite,
      };
    });

    node.add(outline, ...plants);
    this.floors.set(node.name, { meshes, targets, outline, opacity: 1, dim: 0, glow: 0 });
  }

  _bindEvents() {
    window.addEventListener('resize', () => {
      this._resize();
      this._aimAtPreset();
      if (!this.isAnimatingCam && !this.userMoved) {
        this.camera.position.copy(this.camPosGoal);
        this.controls.target.copy(this.camTargetGoal);
      }
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (e.buttons || this.externalHover) return;
      const hit = this._floorAt(e);
      this.canvas.style.cursor = hit ? 'pointer' : 'grab';
      this._setHovered(hit);
    });

    this.canvas.addEventListener('pointerleave', () => {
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
    this.composer.setSize(w, h);
    this.needsRender = true;
  }

  _aimAtPreset() {
    const p = this.preset;
    const pullBack = Math.max(1, BASE_ASPECT / this.camera.aspect) * (this.camera.aspect < 1 ? 1.08 : 1);
    this.camTargetGoal.set(...p.target);
    this.camPosGoal.set(...p.pos).sub(this.camTargetGoal).multiplyScalar(pullBack).add(this.camTargetGoal);
    this.scene.fog.density = FOG_DENSITY / pullBack;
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
    if (this.hoveredMesh === meshName) return;
    this.hoveredMesh = meshName;
    this.floors.forEach((floor, name) => {
      floor.outline.visible = name === meshName;
    });
    this._startFade();
    this.onHoverFloor?.(meshName ? this.getFloor(meshName) : null);
  }

  _startFade() {
    this.fading = true;
    this.needsRender = true;
  }

  /** Eases every floor toward its highlight, dim and ghost state. */
  _stepFade(k) {
    const hovered = this.hoveredMesh;
    const xray = this.xrayActive || this.underground.has(hovered);
    let settled = true;
    const ease = (from, to) => {
      if (Math.abs(to - from) < 0.01) return to;
      settled = false;
      return from + (to - from) * k;
    };

    this.floors.forEach((floor, name) => {
      const active = name === hovered;
      floor.opacity = ease(floor.opacity, xray && !active && !this.underground.has(name) ? GHOST_OPACITY : 1);
      floor.dim = ease(floor.dim, hovered && !active ? DIM : 0);
      floor.glow = ease(floor.glow, active ? 1 : 0);
      floor.meshes.forEach((mesh) => {
        const { base } = mesh.userData;
        const mat = mesh.material;
        const ghost = floor.opacity < 0.995;
        mat.color.copy(base.color).lerp(SHADE, floor.dim).lerp(GOLD, floor.glow * 0.75);
        mat.emissive.copy(base.emissive).lerp(GOLD, floor.glow);
        mat.emissiveIntensity = base.emissiveIntensity * (1 - floor.dim) ** 2 * (1 - floor.glow) + 0.3 * floor.glow;
        mat.opacity = base.opacity * floor.opacity;
        mat.alphaTest = base.alphaTest * floor.opacity;
        mat.depthWrite = base.depthWrite && !ghost;
        mat.transparent = base.transparent || ghost;
        // Ghosted leaves only smear the view of the basement.
        mesh.visible = !base.alphaTest || floor.opacity > 0.3;
        const shouldCast = !ghost;
        if (mesh.castShadow !== shouldCast) {
          mesh.castShadow = shouldCast;
          this.shadowDirty = true;
        }
      });
    });

    const before = this.siteOpacity;
    this.siteOpacity = ease(before, xray ? SITE_GHOST_OPACITY : 1);
    if (this.siteOpacity !== before) {
      this.environment?.setOpacity(this.siteOpacity);
    }
    this.fading = !settled;
    // Redraw the 4K shadow map once after the fade settles instead of on every frame.
    if (settled && this.shadowDirty) {
      this.renderer.shadowMap.needsUpdate = true;
      this.shadowDirty = false;
    }
  }

  setCameraPreset(id) {
    this.preset = this.presets.get(id) ?? this.preset;
    this._aimAtPreset();
    if (this.xrayActive !== this.preset.xray) {
      this.xrayActive = this.preset.xray;
      this._startFade();
    }
    this.camStartPos.copy(this.camera.position);
    this.camStartTarget.copy(this.controls.target);
    const travel = this.camStartPos.distanceTo(this.camPosGoal);
    this.camAnimDuration = Math.min(1.25, Math.max(0.65, travel / 210));
    this.camAnimElapsed = 0;
    this.isAnimatingCam = true;
    this.userMoved = false;
    this.needsRender = true;
  }

  /** Stops drawing while an overlay covers the canvas or the hero is scrolled away. */
  setPaused(paused) {
    this.paused = paused;
    if (!paused) this.needsRender = true;
  }

  /** Lowers the resolution used in motion when the last frames were too slow. */
  _watchSpeed(dt) {
    const { slow } = this;
    slow.frames += 1;
    slow.time += dt;
    if (slow.frames < SAMPLE_FRAMES) return;
    const average = slow.time / slow.frames;
    slow.frames = 0;
    slow.time = 0;
    if (average > SLOW_FRAME) this.motionLevel = Math.min(this.motionLevel + 1, MOTION_SCALES.length - 1);
  }

  _setScale(scale) {
    if (this.scale === scale) return;
    this.scale = scale;
    const ratio = Math.min(window.devicePixelRatio, 2) * scale;
    this.bloom.enabled = scale === 1;
    this.renderer.setPixelRatio(ratio);
    this.composer.setPixelRatio(ratio);
  }

  _animate(time) {
    const elapsed = (time - this.lastTime) / 1000;
    const dt = Math.min(elapsed, 0.1);
    this.lastTime = time;
    if (this.paused) return;

    if (this.isAnimatingCam) {
      if (reducedMotion.matches) {
        this.camera.position.copy(this.camPosGoal);
        this.controls.target.copy(this.camTargetGoal);
        this.isAnimatingCam = false;
      } else {
        this.camAnimElapsed = Math.min(this.camAnimElapsed + dt, this.camAnimDuration);
        const t = this.camAnimElapsed / this.camAnimDuration;
        // Smooth cubic ease-in-out so presets accelerate gently and settle without a pop.
        const eased = t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
        this.camera.position.lerpVectors(this.camStartPos, this.camPosGoal, eased);
        this.controls.target.lerpVectors(this.camStartTarget, this.camTargetGoal, eased);
        if (t >= 1) this.isAnimatingCam = false;
      }
      this.needsRender = true;
    }
    if (this.fading) {
      this._stepFade(reducedMotion.matches ? 1 : 1 - Math.exp(-9 * dt));
      this.needsRender = true;
    }

    this.controls.update();
    const cameraMoved = this.camera.position.distanceTo(this.lastCamPos) > STILL;
    this.lastCamPos.copy(this.camera.position);
    if (!this.needsRender) {
      this.wasMoving = false;
      // The view came to rest on a reduced frame: draw it once more in full.
      if (this.scale === 1) return;
    }
    this.needsRender = false;
    // A single long frame is a stall, such as a shader compiling, and says nothing about the GPU.
    if (cameraMoved && this.wasMoving && elapsed < 0.4) this._watchSpeed(elapsed);
    this.wasMoving = cameraMoved;
    this._setScale(cameraMoved ? MOTION_SCALES[this.motionLevel] : 1);
    this.sky.position.copy(this.camera.position);
    this.composer.render(dt);
  }
}
