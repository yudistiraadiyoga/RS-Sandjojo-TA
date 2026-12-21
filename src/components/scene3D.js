/**
 * 3D landing scene: loads the .glb model, highlights one floor at a time, ghosts the floors
 * above ground in X-ray mode, and reports hover and click through callbacks.
 * It knows nothing about the project: model, node names and cameras come from the options.
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const GOLD = new THREE.Color(0xe8b04c);
const SHADE = new THREE.Color(0x1c2833);
const GHOST_OPACITY = 0.035;
const DIM = 0.78;
// Presets are composed for 16:10 and wider; narrower canvases pull the camera back.
const BASE_ASPECT = 1.6;
const WIDE_LAYOUT = 980;

const HORIZON = 0x2b3440;
const FOG_DENSITY = 0.0024;
// Dusk sky as [degrees above the horizon, colour].
const SKY = [[-90, 0x07131e], [-40, 0x0d1c2a], [-14, HORIZON], [0, HORIZON], [3, 0x8a7a78], [8, 0x51617a], [18, 0x1b3148], [90, 0x07131e]];

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

export class BuildingScene3D {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {object} options
   * @param {string} options.modelUrl
   * @param {string} options.siteNode node that holds the ground and roads
   * @param {string[]} options.undergroundNodes floors that stay solid in X-ray mode
   * @param {{id: string, pos: number[], target: number[], xray: boolean}[]} options.presets first one is the default
   * @param {(nodeName: string) => object|null} options.getFloor
   */
  constructor(canvas, options) {
    const { modelUrl, siteNode, undergroundNodes, presets, getFloor } = options;
    const { onHoverFloor, onSelectFloor, onLoaded, onError } = options;
    this.canvas = canvas;
    this.modelUrl = modelUrl;
    this.siteNode = siteNode;
    this.underground = new Set(undergroundNodes);
    this.presets = new Map(presets.map((p) => [p.id, p]));
    this.getFloor = getFloor;
    this.onHoverFloor = onHoverFloor;
    this.onSelectFloor = onSelectFloor;
    this.onLoaded = onLoaded;
    this.onError = onError;

    this.floors = new Map(); // meshName -> { meshes, outline, opacity, dim, glow }
    this.siteMeshes = [];
    this.siteOpacity = 1;

    this.hoveredMesh = null;
    this.externalHover = false;
    this.xrayActive = false;
    this.preset = presets[0];
    this.paused = false;
    this.needsRender = true;
    this.fading = false;

    this.camTargetGoal = new THREE.Vector3();
    this.camPosGoal = new THREE.Vector3();
    this.isAnimatingCam = false;
    this.userMoved = false;
    this.pointerDownPos = { x: 0, y: 0 };
    this.lastTime = 0;

    this._initScene();
    this._initLights();
    this._initSky();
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
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    // The model and lights never move, so the shadow map is redrawn only when casters change.
    this.renderer.shadowMap.autoUpdate = false;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(HORIZON, FOG_DENSITY);

    this.camera = new THREE.PerspectiveCamera(30, 1, 2, 1600);
    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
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

    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();

    this._resize();
    this._aimAtPreset();
    this.camera.position.copy(this.camPosGoal);
    this.controls.target.copy(this.camTargetGoal);
  }

  _initLights() {
    this.scene.add(new THREE.HemisphereLight(0x9fb4cc, 0x2a2a2c, 0.85));

    // Low warm key on the entrance side, so the two visible facades read at different values.
    const sun = new THREE.DirectionalLight(0xffd3a0, 2.9);
    sun.position.set(40, 92, -84);
    sun.castShadow = true;
    sun.shadow.mapSize.set(4096, 4096);
    const cam = sun.shadow.camera;
    cam.near = 20;
    cam.far = 260;
    cam.left = cam.bottom = -84;
    cam.right = cam.top = 84;
    sun.shadow.normalBias = 0.12;
    sun.shadow.radius = 3;
    this.scene.add(sun);

    const fill = new THREE.DirectionalLight(0x86a6c8, 0.7);
    fill.position.set(90, 34, 60);
    this.scene.add(fill);

    const west = new THREE.DirectionalLight(0x7f9fc4, 0.8);
    west.position.set(-90, 30, 10);
    this.scene.add(west);
  }

  _initSky() {
    const geo = new THREE.SphereGeometry(1400, 32, 180);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const c = new THREE.Color();
    const next = new THREE.Color();
    for (let i = 0; i < pos.count; i += 1) {
      const deg = THREE.MathUtils.radToDeg(Math.asin(THREE.MathUtils.clamp(pos.getY(i) / 1400, -1, 1)));
      const k = Math.max(1, SKY.findIndex(([d]) => deg <= d));
      const [d0, c0] = SKY[k - 1];
      const [d1, c1] = SKY[k];
      c.set(c0).lerp(next.set(c1), (deg - d0) / (d1 - d0)).toArray(colors, i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    this.sky = new THREE.Mesh(
      geo,
      new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, toneMapped: false, depthWrite: false })
    );
    this.sky.renderOrder = -1;
    this.scene.add(this.sky);
  }

  _loadModel() {
    this.outerGround = new THREE.Mesh(
      new THREE.CircleGeometry(1380, 64),
      new THREE.MeshStandardMaterial({ color: 0x0d1c2a, roughness: 1 })
    );
    this.outerGround.rotation.x = -Math.PI / 2;
    this.outerGround.position.y = -0.52;
    this.outerGround.receiveShadow = true;
    this.scene.add(this.outerGround);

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

  _addSite(node) {
    node.traverse((obj) => {
      if (!obj.isMesh) return;
      obj.receiveShadow = true;
      obj.material = obj.material.clone();
      this.siteMeshes.push(obj);
    });
  }

  _addFloor(node) {
    const meshes = [];
    node.traverse((obj) => {
      if (obj.isMesh) meshes.push(obj);
    });

    const outline = new THREE.Group();
    outline.visible = false;
    const lineMat = new THREE.LineBasicMaterial({ color: 0xfff1cc });

    meshes.forEach((mesh) => {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData.floorMeshName = node.name;
      // Each floor needs its own material so it can glow, dim or fade alone.
      mesh.material = mesh.material.clone();
      mesh.userData.base = {
        color: mesh.material.color.clone(),
        emissive: mesh.material.emissive.clone(),
        emissiveIntensity: mesh.material.emissiveIntensity,
        opacity: mesh.material.opacity,
        transparent: mesh.material.transparent,
        depthWrite: mesh.material.depthWrite,
      };
      const lines = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, 28), lineMat);
      lines.position.copy(mesh.position);
      lines.quaternion.copy(mesh.quaternion);
      lines.scale.copy(mesh.scale);
      outline.add(lines);
    });

    node.add(outline);
    this.floors.set(node.name, { meshes, outline, opacity: 1, dim: 0, glow: 0 });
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
      if (!this.xrayActive || this.underground.has(name)) targets.push(...floor.meshes);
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
        const ghost = floor.opacity < 1;
        mat.color.copy(base.color).lerp(SHADE, floor.dim).lerp(GOLD, floor.glow * 0.75);
        mat.emissive.copy(base.emissive).lerp(GOLD, floor.glow);
        mat.emissiveIntensity = base.emissiveIntensity * (1 - floor.dim) ** 2 * (1 - floor.glow) + 0.3 * floor.glow;
        mat.opacity = base.opacity * floor.opacity;
        mat.depthWrite = base.depthWrite && !ghost;
        mesh.castShadow = !ghost;
        if (mat.transparent !== (base.transparent || ghost)) {
          mat.transparent = base.transparent || ghost;
          mat.needsUpdate = true;
        }
      });
    });

    this.siteOpacity = ease(this.siteOpacity, xray ? 0.12 : 1);
    this.outerGround.visible = !xray;
    this.siteMeshes.forEach(({ material }) => {
      const see = this.siteOpacity < 1;
      material.opacity = this.siteOpacity;
      material.depthWrite = !see;
      if (material.transparent !== see) {
        material.transparent = see;
        material.needsUpdate = true;
      }
    });

    this.fading = !settled;
    this.renderer.shadowMap.needsUpdate = true;
  }

  setCameraPreset(id) {
    this.preset = this.presets.get(id) ?? this.preset;
    this._aimAtPreset();
    if (this.xrayActive !== this.preset.xray) {
      this.xrayActive = this.preset.xray;
      this._startFade();
    }
    this.isAnimatingCam = true;
    this.userMoved = false;
    this.needsRender = true;
  }

  /** Stops drawing while an overlay covers the canvas or the hero is scrolled away. */
  setPaused(paused) {
    this.paused = paused;
    if (!paused) this.needsRender = true;
  }

  _animate(time) {
    const dt = Math.min((time - this.lastTime) / 1000, 0.1);
    this.lastTime = time;
    if (this.paused) return;

    if (this.isAnimatingCam) {
      const k = reducedMotion.matches ? 1 : 1 - Math.exp(-4.5 * dt);
      this.camera.position.lerp(this.camPosGoal, k);
      this.controls.target.lerp(this.camTargetGoal, k);
      if (this.camera.position.distanceTo(this.camPosGoal) < 0.1) this.isAnimatingCam = false;
      this.needsRender = true;
    }
    if (this.fading) {
      this._stepFade(reducedMotion.matches ? 1 : 1 - Math.exp(-12 * dt));
      this.needsRender = true;
    }

    this.controls.update();
    if (!this.needsRender) return;
    this.needsRender = false;
    this.sky.position.copy(this.camera.position);
    this.renderer.render(this.scene, this.camera);
  }
}
