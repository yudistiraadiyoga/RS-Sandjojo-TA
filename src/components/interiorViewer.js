/**
 * The 3D cutaway of one floor, with orbit and zoom. There is one viewer and one canvas for the whole
 * site: it moves from the floor view into the detail of an Instalasi and back.
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { buildings, interiorFloors } from '../config/projectConfig.js';
import { neighboursOf } from '../data/bridges.js';
import { getFloorById, getFloorsByBuilding } from '../data/index.js';
import { onPoint, prefersReducedMotion } from '../utils/dom.js';

const BACKDROP = 0xeceeef;
const FOV = 34;
const MAX_PIXEL_RATIO = 2;
const MAX_FLOORS = 2; // floors kept on the graphics card
const HURRY_MS = 350; // floors changed quicker than this are passed by
const SETTLE_MS = 140; // and the one stopped at starts to load after this pause
const PREFETCH_AFTER_MS = 1500; // once a floor is on show, so its own opening stays smooth
const RISE_MS = 1100; // from the view of the plan to the oblique view
const ENTER_MS = 440;
const LEAVE_MS = 520;
const STAND_S = 0.16; // time constant for the furniture to stand up once it has arrived
const APPROACH = 0.7;
const CLICK_SLOP = 5;
const TINT = 0.34;
const MAIN_SHARE = 0.75;
const EDGE = 10; // pixels between a bridge button and the edge of the picture
const RESET_ROW = 46; // height at the bottom taken by the reset button
const TOUCHES = 4; // metres between an Instalasi and a bridge for both to stay on show
const ROOM_TURNS = [0.42, 1.2, -0.42, -1.2];
const SHIFT_S = 0.14; // time constant for the picture to move clear of the panels over it
const PICTURE = { ratio: 3 / 2, width: 1600, tilt: 1.02 }; // the picture of a room for its card
const NO_INSET = { left: 0, right: 0, top: 0, bottom: 0 };

const easeInOutCubic = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);
const UP = new THREE.Vector3(0, 1, 0);

export const hasInterior = (floor) => Boolean(floor) && interiorFloors.includes(floor.id);

/** Whether a point of the plan lies in these rings; a ring inside another one is a hole. */
const covers = (rings, x, y) =>
  rings.reduce((within, ring) => ring.reduce((odd, [ax, ay], i) => {
    const [bx, by] = ring[(i + 1) % ring.length];
    return ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax ? !odd : odd;
  }, within), false);

const areaOf = (ring) => Math.abs(THREE.ShapeUtils.area(ring.map(([x, y]) => ({ x, y }))));
const middleOf = (ring) => [0, 1].map((k) => ring.reduce((sum, p) => sum + p[k], 0) / ring.length);

/** The point farthest from every wall, so the number stands in the room and not between two parts of it. */
function roomiest(rings) {
  const GRID = 28;
  const segment = (x, y, [ax, ay], [bx, by]) => {
    const t = THREE.MathUtils.clamp(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2 || 1), 0, 1);
    return Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay));
  };
  const xs = rings.flat().map((p) => p[0]);
  const ys = rings.flat().map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const centre = [(x0 + x1) / 2, (y0 + y1) / 2];
  let best = { score: -Infinity, at: centre };
  for (let i = 1; i < GRID * GRID; i += 1) {
    const x = x0 + ((x1 - x0) * ((i % GRID) + 0.5)) / GRID;
    const y = y0 + ((y1 - y0) * (Math.floor(i / GRID) + 0.5)) / GRID;
    if (!covers(rings, x, y)) continue;
    const room = Math.min(...rings.flatMap((ring) => ring.map((p, j) => segment(x, y, p, ring[(j + 1) % ring.length]))));
    const score = room - 0.12 * Math.hypot(x - centre[0], y - centre[1]);
    if (score > best.score) best = { score, at: [x, y] };
  }
  return best.at;
}

export function createInteriorViewer({ onHoverInst, onSelectInst, onSelectFloor }) {
  const root = document.createElement('div');
  root.className = 'interior';
  root.innerHTML = '<p class="interior-status" role="status"></p>';
  const status = root.firstElementChild;
  const labels = document.createElement('div');
  labels.className = 'interior-labels';
  root.append(labels);

  let renderer = null;
  let controls = null;
  let model = null; // the floor on show
  let floor = null;
  let turned = false; // the user has moved the camera since the room came on show
  let section = null; // the Instalasi on show, or null for the whole floor
  let zones = [];
  let pitTags = []; // base levels of the tanks under this floor
  let beyond = []; // what the bridges of this floor lead to, in the other building
  let active = null;
  let move = null; // a timed camera move
  let running = false;
  let frameId = 0;
  let last = 0;
  let clock = 0;
  let ticket = 0; // tells the latest request for a floor from those it replaced
  let changedAt = 0;
  let prefetchTimer = 0;
  let home = null; // the view to go back to from an Instalasi
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 600);
  const cache = new Map();
  const ray = new THREE.Raycaster();
  const ground = new THREE.Plane(UP, 0);
  const hit = new THREE.Vector3();
  const from = { position: new THREE.Vector3(), target: new THREE.Vector3() };

  function start() {
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.toneMappingExposure = 1;
    renderer.setClearColor(BACKDROP);
    root.prepend(renderer.domElement);
    renderer.domElement.setAttribute('aria-label', 'Model 3D lantai. Geser untuk memutar, gulir untuk memperbesar.');
    scene.add(new THREE.HemisphereLight(0xf4f8ff, 0xcfc4b2, 2.1));
    const sun = new THREE.DirectionalLight(0xfff1dc, 1.5);
    sun.position.set(-20, 60, 30);
    scene.add(sun);

    controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.09;
    controls.zoomToCursor = true;
    controls.maxPolarAngle = 1.36;
    controls.screenSpacePanning = false;
    controls.addEventListener('start', () => {
      turned = true;
      dropMove({ settle: true });
    });
    watchPointer(renderer.domElement);
    new ResizeObserver(() => {
      const before = camera.aspect;
      resize();
      // The frame of the detail is wider than that of the floor, so the room may come nearer.
      if (section && !turned && Math.abs(camera.aspect - before) > 0.02) flyTo(roomView(section), LEAVE_MS, 1);
    }).observe(root);
  }

  const frame = { w: 1, h: 1 };
  let inset = NO_INSET; // pixels along each side that panels cover
  const shift = { x: 0, y: 0 }; // how far the middle of the picture is moved because of them

  /** The lens a view is set for: its aspect, and the share of the picture that panels leave free. */
  const lensNow = () => ({
    aspect: camera.aspect,
    wide: Math.max(0.3, 1 - (inset.left + inset.right) / frame.w),
    high: Math.max(0.3, 1 - (inset.top + inset.bottom) / frame.h),
  });

  /** Moves the picture towards the middle of the free part, by `share` of the way that is left. */
  function shiftPicture(share = 1) {
    const goal = { x: (inset.left - inset.right) / 2, y: (inset.top - inset.bottom) / 2 };
    const left = Math.hypot(goal.x - shift.x, goal.y - shift.y);
    if (left < 0.01 && share < 1) return;
    const part = left < 0.5 ? 1 : share;
    shift.x += (goal.x - shift.x) * part;
    shift.y += (goal.y - shift.y) * part;
    camera.setViewOffset(frame.w, frame.h, -shift.x, -shift.y, frame.w, frame.h);
  }
  const noteCorner = { right: 0, top: Infinity };

  function resize() {
    const w = root.clientWidth;
    const h = root.clientHeight;
    if (!w || !h) return;
    Object.assign(frame, { w, h });
    const note = root.parentElement?.querySelector('.floor-model-note');
    noteCorner.right = note ? note.offsetLeft + note.offsetWidth : 0;
    noteCorner.top = note?.offsetWidth ? note.offsetTop : Infinity;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    shiftPicture();
    if (running) draw();
  }

  // --- Views
  /** Camera at `tilt` from straight above and `turn` round the building, as near as these points of the floor allow. */
  function framed(points, tilt, turn, margin, bottom = 0, lens = lensNow()) {
    const middle = new THREE.Box2().setFromPoints(points).getCenter(new THREE.Vector2());
    const target = new THREE.Vector3(middle.x, 1, middle.y);
    const back = new THREE.Vector3(Math.sin(tilt) * Math.sin(turn), Math.cos(tilt), Math.sin(tilt) * Math.cos(turn));
    const right = new THREE.Vector3().crossVectors(tilt < 0.01 ? new THREE.Vector3(0, 0, -1).applyAxisAngle(UP, turn) : UP, back);
    if (tilt < 0.01) right.negate();
    right.normalize();
    const above = new THREE.Vector3().crossVectors(back, right);
    const half = Math.tan(THREE.MathUtils.degToRad(FOV / 2)) / margin;
    const corners = points.flatMap(({ x, y: z }) => [bottom, 2.6].map((y) => new THREE.Vector3(x, y, z).sub(target)));
    // The far side looks smaller than the near one, so the middle of the picture is found in steps.
    const shift = new THREE.Vector3();
    const reachOf = () =>
      Math.max(...corners.map((c) => {
        const p = c.clone().sub(shift);
        return p.dot(back) + Math.max(Math.abs(p.dot(above)) / half / lens.high, Math.abs(p.dot(right)) / half / lens.aspect / lens.wide);
      }));
    for (let pass = 0; pass < 5; pass += 1) {
      const far = reachOf();
      const moved = corners.map((c) => c.clone().sub(shift));
      [above, right].forEach((axis) => {
        const seen = moved.map((p) => p.dot(axis) / (far - p.dot(back)));
        shift.addScaledVector(axis, ((Math.max(...seen) + Math.min(...seen)) / 2) * far);
      });
    }
    const distance = reachOf();
    // The orbit turns round a point on the floor.
    const position = target.clone().add(shift).addScaledVector(back, distance);
    const reach = (position.y - 1) / back.y;
    return { position, target: position.clone().addScaledVector(back, -reach), distance };
  }
  // Nearly straight down, as the camera has no "up" when it looks along the vertical.
  const planView = () => framed(outline(), 0.004, 0, 1.12);
  const floorView = () => framed(outline(), 0.8, 0.42, model.data.extent ? 1.1 : 1.04);
  // Long rooms are seen from their long side, whichever brings the camera nearest.
  const roomView = (inst) => ROOM_TURNS.map((turn) => framed(pointsOf(inst), 0.74, turn, 1.06, model.pits?.baseOf(inst.id))).reduce((a, b) => (b.distance < a.distance * 0.92 ? b : a));

  const toFloor = ([x, y]) => new THREE.Vector2(x, -y);
  const outline = () => [model.data.outline, model.data.extent ?? [], ...Object.values(model.data.sections).flat()].flat().map(toFloor);
  /** A small part far from the rest would push the camera away, so the view is set on the main part. */
  const pointsOf = (inst) => {
    const rings = model.data.sections[inst.id];
    if (!rings) return outline();
    const main = rings.reduce((a, b) => (areaOf(b) > areaOf(a) ? b : a));
    const spread = (list) => new THREE.Box2().setFromPoints(list.flat().map(toFloor)).getSize(new THREE.Vector2()).length();
    const alone = areaOf(main) > MAIN_SHARE * rings.reduce((sum, ring) => sum + areaOf(ring), 0) && spread(rings) > 1.5 * spread([main]);
    return (alone ? main : rings.flat()).map(toFloor);
  };

  /** Ends a move early, for whoever waits on it as well. `settle` finishes its fade at once. */
  function dropMove({ settle = false } = {}) {
    if (!move) return;
    const { focus, resolve } = move;
    move = null;
    if (settle && model) model.uniforms.uFocus.value = focus[1];
    resolve();
  }

  function setView({ position, target }) {
    dropMove();
    camera.position.copy(position);
    controls.target.copy(target);
    camera.lookAt(target);
  }

  /** @returns {Promise<void>} resolves shortly before arrival */
  function flyTo(view, ms, focus) {
    if (prefersReducedMotion() || !running) {
      setView(view);
      model.uniforms.uFocus.value = focus;
      if (running) draw();
      return Promise.resolve();
    }
    dropMove();
    from.position.copy(camera.position).sub(controls.target);
    from.target.copy(controls.target);
    const a = new THREE.Spherical().setFromVector3(from.position);
    const b = new THREE.Spherical().setFromVector3(view.position.clone().sub(view.target));
    // The short way round
    b.theta = a.theta + THREE.MathUtils.euclideanModulo(b.theta - a.theta + Math.PI, 2 * Math.PI) - Math.PI;
    return new Promise((resolve) => {
      move = { a, b, start: from.target.clone(), end: view.target, ms, t: 0, focus: [model.uniforms.uFocus.value, focus], resolve };
    });
  }

  function stepMove(dt) {
    move.t = Math.min(1, move.t + (dt * 1000) / move.ms);
    const k = easeInOutCubic(move.t);
    const { a, b } = move;
    // Distance changes by ratio, so near and far feel equally fast.
    const at = new THREE.Spherical(a.radius * (b.radius / a.radius) ** k, a.phi + (b.phi - a.phi) * k, a.theta + (b.theta - a.theta) * k);
    controls.target.lerpVectors(move.start, move.end, k);
    camera.position.setFromSpherical(at).add(controls.target);
    camera.lookAt(controls.target);
    model.uniforms.uFocus.value = move.focus[0] + (move.focus[1] - move.focus[0]) * k;
    if (move.t >= APPROACH) move.resolve();
    if (move.t >= 1) move = null;
  }

  // --- Drawing
  function tick(now) {
    frameId = requestAnimationFrame(tick);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!model) return;
    if (move) stepMove(dt);
    else controls.update();
    shiftPicture(1 - Math.exp(-dt / SHIFT_S));
    if (!prefersReducedMotion()) {
      clock += dt;
      model.update(clock);
    }
    if (model.furnished) {
      const stand = model.uniforms.uStand;
      stand.value = prefersReducedMotion() ? 1 : 1 - (1 - stand.value) * Math.exp(-dt / STAND_S);
    }
    zones.forEach((z) => {
      const goal = !section && z.inst.id === active ? TINT : 0;
      z.mesh.material.opacity += (goal - z.mesh.material.opacity) * (1 - Math.exp(-dt / 0.07));
      z.mesh.visible = z.mesh.material.opacity > 0.004;
    });
    beyond.forEach((part) => {
      if (!prefersReducedMotion()) part.model.update(clock);
      const open = part.model.uniforms.uOpen;
      const goal = !section || part.touches(section) ? 1 : 0;
      open.value += (goal - open.value) * (1 - Math.exp(-dt / 0.18));
      part.model.group.visible = goal > 0 || open.value > 0.01;
      part.gate.hidden = Boolean(section);
    });
    draw();
  }

  function draw() {
    if (!model) return;
    controls.target.y = Math.max(0, controls.target.y);
    renderer.render(scene, camera);
    placeLabels();
  }

  function placeLabels() {
    const { w, h } = frame;
    const snap = (v) => Math.round(v * window.devicePixelRatio) / window.devicePixelRatio;
    [...zones, ...pitTags, ...beyond.map(({ gate, spot }) => ({ label: gate, spot, held: true }))].forEach(({ label, spot, held }) => {
      hit.copy(spot).project(camera);
      let x = ((hit.x + 1) / 2) * w;
      let y = ((1 - hit.y) / 2) * h;
      // Labels stay above the note in the corner instead of sliding under it.
      if (x < noteCorner.right && y < h && y > noteCorner.top - 20) y = noteCorner.top - 20;
      if (!label.halfSize?.[0]) label.halfSize = [label.offsetWidth / 2, label.offsetHeight / 2];
      if (held) {
        // The way over a bridge stays in reach, at the edge nearest to it, also when the bridge is out of sight.
        const [halfW, halfH] = label.halfSize;
        if (hit.z > 1) [x, y] = [w - x, h];
        x = THREE.MathUtils.clamp(x, halfW + EDGE, Math.max(halfW + EDGE, w - halfW - EDGE));
        y = THREE.MathUtils.clamp(y, halfH + EDGE, h - halfH - EDGE - RESET_ROW);
        // These are wider than a number, so one beside the note may still reach over it.
        if (x - halfW < noteCorner.right) y = Math.min(y, noteCorner.top - halfH - 6);
      }
      // Whole pixels keep the text sharp, as each label is a layer of its own.
      const place = `translate(${snap(x - label.halfSize[0])}px, ${snap(y - label.halfSize[1])}px)`;
      if (place === label.place) return;
      label.place = place;
      label.style.transform = place;
    });
  }

  function run(on) {
    if (running === on) return;
    running = on;
    cancelAnimationFrame(frameId);
    if (!on) return;
    last = performance.now();
    frameId = requestAnimationFrame(tick);
  }

  // --- Instalasi under the pointer
  function buildZones() {
    zones.forEach(({ mesh }) => {
      scene.remove(mesh);
      mesh.geometry.dispose();
      mesh.material.dispose();
    });
    labels.replaceChildren();
    pitTags.forEach(({ label }) => label.remove());
    zones = floor.installations
      .filter((inst) => model.data.sections[inst.id])
      .map((inst) => {
        const rings = model.data.sections[inst.id];
        const isHole = (ring) => rings.some((other) => other !== ring && covers([other], ...middleOf(ring)));
        const outlineOf = (ring, Kind) => new Kind(ring.map(([x, y]) => new THREE.Vector2(x, y)));
        const shapes = rings.filter((ring) => !isHole(ring)).map((ring) => outlineOf(ring, THREE.Shape));
        rings.filter(isHole).forEach((ring) => {
          const around = shapes.find((shape) => covers([shape.getPoints().map((p) => [p.x, p.y])], ...middleOf(ring)));
          around?.holes.push(outlineOf(ring, THREE.Path));
        });
        const material = new THREE.MeshBasicMaterial({ color: inst.color, transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
        const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shapes).rotateX(-Math.PI / 2), material);
        mesh.position.y = 2.68;
        mesh.renderOrder = 3;
        scene.add(mesh);
        const [x, y] = roomiest(rings);
        const label = document.createElement('button');
        label.type = 'button';
        label.className = 'interior-num';
        label.textContent = inst.num;
        label.title = inst.name;
        label.setAttribute('aria-label', `Buka detail ${inst.name}`);
        label.addEventListener('click', () => onSelectInst(inst));
        onPoint(label, (on) => onHoverInst(on ? inst : null));
        labels.append(label);
        return { inst, rings, mesh, label, spot: new THREE.Vector3(x, 3.2, -y) };
      });
    pitTags = (model.pits?.tags ?? []).map(({ inst, text, spot }) => {
      const label = document.createElement('span');
      label.className = 'interior-depth';
      label.textContent = text;
      label.hidden = true;
      root.append(label);
      return { inst, label, spot };
    });
  }

  /** The base level of a tank is read in the view of its own Instalasi. */
  function showPits(instId) {
    model?.pits?.show(instId);
    pitTags.forEach(({ inst, label }) => { label.hidden = inst !== instId; });
  }

  function instAt(e) {
    const box = renderer.domElement.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - box.left) / box.width) * 2 - 1, 1 - ((e.clientY - box.top) / box.height) * 2), camera);
    if (!ray.ray.intersectPlane(ground, hit)) return null;
    const x = hit.x;
    const y = -hit.z;
    return zones.find((z) => covers(z.rings, x, y))?.inst ?? null;
  }

  function watchPointer(canvas) {
    let down = null;
    canvas.addEventListener('pointerdown', (e) => {
      down = { x: e.clientX, y: e.clientY };
    });
    canvas.addEventListener('pointermove', (e) => {
      if (section || !model || e.buttons) return;
      const inst = instAt(e);
      canvas.style.cursor = inst ? 'pointer' : '';
      if ((inst?.id ?? null) !== active) onHoverInst(inst);
    });
    canvas.addEventListener('pointerleave', () => {
      if (!section && active) onHoverInst(null);
    });
    canvas.addEventListener('click', (e) => {
      if (section || !model || !down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > CLICK_SLOP) return;
      const inst = instAt(e);
      if (inst) onSelectInst(inst);
    });
  }

  // --- Floors
  function load(target) {
    if (!cache.has(target.id)) {
      const work = new AbortController();
      const loading = import('../three/interior/floorModel.js').then(({ loadFloorModel }) =>
        loadFloorModel(target.id, { backdrop: new THREE.Color(BACKDROP).convertLinearToSRGB(), anisotropy: 8, signal: work.signal })
      );
      const entry = { loading, work, ready: false };
      loading.then(
        () => { entry.ready = true; },
        () => { if (cache.get(target.id) === entry) cache.delete(target.id); }
      );
      cache.set(target.id, entry);
      // The floor seen longest ago leaves the graphics card.
      if (cache.size > MAX_FLOORS) {
        const oldest = [...cache.keys()].find((id) => id !== target.id && id !== floor?.id);
        if (oldest) {
          cache.get(oldest).loading.then((m) => m.dispose(), () => {});
          cache.delete(oldest);
        }
      }
    }
    return cache.get(target.id).loading;
  }

  /** Stops the work on floors that were passed by before they came on show. */
  function dropUnfinished(target) {
    cache.forEach((entry, id) => {
      if (entry.ready || id === target.id) return;
      cache.delete(id);
      entry.work.abort();
      // One that was past its last check still ends up as a model.
      entry.loading.then((m) => m.dispose(), () => {});
    });
  }

  /** Fetches the floors above and below ahead, without putting them on the graphics card. */
  function prefetchNear(target) {
    clearTimeout(prefetchTimer);
    if (navigator.connection?.saveData) return;
    prefetchTimer = setTimeout(async () => {
      const { prefetchFloor } = await import('../three/interior/floorModel.js');
      const floors = getFloorsByBuilding(target.building);
      const at = floors.indexOf(target);
      [floors[at - 1], floors[at + 1]].filter((f) => hasInterior(f) && !cache.has(f.id)).forEach((f) => prefetchFloor(f.id));
    }, PREFETCH_AFTER_MS);
  }

  function dropBeyond() {
    beyond.forEach(({ model: part, gate }) => {
      scene.remove(part.group);
      part.dispose();
      gate.remove();
    });
    beyond = [];
  }

  /** Goes on where the buildings meet: the near end of the neighbour or, on a shared storey, all of it, at its true place and level. */
  async function joinBeyond(target, mine) {
    const { loadFloorModel } = await import('../three/interior/floorModel.js');
    for (const { id, here, at, whole } of neighboursOf(target.id).filter((n) => interiorFloors.includes(n.id))) {
      const part = await loadFloorModel(id, { backdrop: new THREE.Color(BACKDROP).convertLinearToSRGB(), anisotropy: 8, around: at, whole });
      const [x0, z0] = model?.data.origin ?? [];
      if (mine !== ticket || !model) {
        part.dispose();
        return;
      }
      part.group.position.set(part.data.origin[0] - x0, 0, part.data.origin[1] - z0);
      part.uniforms.uOpen.value = 0;
      part.uniforms.uStand.value = 1;
      await part.furnish(() => {});
      if (mine !== ticket) {
        part.dispose();
        return;
      }
      await renderer.compileAsync(part.group, camera, scene);
      for (const texture of part.textures) {
        renderer.initTexture(texture);
        await new Promise((done) => setTimeout(done));
      }
      if (mine !== ticket) {
        part.dispose();
        return;
      }
      scene.add(part.group);
      const next = getFloorById(id);
      const gate = document.createElement('button');
      gate.type = 'button';
      gate.className = 'interior-gate';
      gate.textContent = `${buildings.find((b) => b.id === next.building).name} ${next.code}`;
      gate.addEventListener('click', () => onSelectFloor(next));
      labels.append(gate);
      const [x, y] = [here[0] - x0, z0 - here[1]];
      const touches = (inst) => (model?.data.sections[inst.id] ?? []).some((ring) => covers([ring], x, y) || ring.some((p) => Math.hypot(p[0] - x, p[1] - y) < TOUCHES));
      beyond.push({ model: part, gate, touches, spot: new THREE.Vector3(at[0] - x0, 3.2, at[1] - z0) });
    }
  }

  /** Brings the furniture onto the floor on show, without holding up its first picture. */
  async function furnish(target, mine) {
    const shown = model;
    if (!shown.furnishing) {
      shown.furnishing = shown.furnish((inside) => renderer.compileAsync(inside, camera, scene)).then(
        () => { shown.furnished = true; },
        (err) => {
          shown.furnishing = null;
          throw err;
        }
      );
    }
    await shown.furnishing;
    // Read by scripts/checkFloors.js.
    if (mine === ticket) root.dataset.furnished = target.id;
  }

  /** Puts a floor on show. `rise` starts from the view of the plan and lifts the camera out of it. */
  async function show(target, { rise = false } = {}) {
    if (!renderer) start();
    dropMove();
    ticket += 1;
    const mine = ticket;
    if (floor !== target) {
      if (model) scene.remove(model.group);
      dropBeyond();
      model = null;
      zones.forEach(({ mesh }) => scene.remove(mesh));
      zones = [];
      pitTags.forEach(({ label }) => label.remove());
      pitTags = [];
      labels.replaceChildren();
      root.querySelectorAll('.interior-still').forEach((el) => el.remove());
      renderer.clear();
    }
    const hurried = floor !== target && performance.now() - changedAt < HURRY_MS;
    changedAt = performance.now();
    floor = target;
    section = null;
    inset = NO_INSET;
    showPits(null);
    active = null;
    root.classList.remove('is-room');
    delete root.dataset.shown;
    delete root.dataset.furnished;
    // The cover is opaque, so nothing of another floor shows below the new title.
    root.classList.toggle('is-loading', !model);
    status.textContent = model ? '' : 'Memuat model lantai';
    dropUnfinished(target);
    let next;
    try {
      if (hurried && !cache.has(target.id)) {
        await new Promise((done) => setTimeout(done, SETTLE_MS));
        if (mine !== ticket) return false;
      }
      next = await load(target);
    } catch (err) {
      if (mine !== ticket) return false;
      console.error(`Model lantai ${target.id} gagal dimuat:`, err);
      status.textContent = 'Model lantai gagal dimuat. Denah CAD tetap bisa dibuka.';
      return false;
    }
    if (mine !== ticket) return false;
    if (model !== next) {
      model = next;
      scene.add(model.group);
      buildZones();
    }
    model.uniforms.uFocus.value = 0;
    const { x, y } = model.box.getSize(new THREE.Vector2());
    controls.minDistance = 5;
    resize();
    controls.maxDistance = Math.max(Math.max(x, y) * 2.6, floorView().distance * 1.1);
    setView(rise ? planView() : floorView());
    // Shaders are compiled and textures sent before the first visible frame.
    await renderer.compileAsync(scene, camera);
    if (mine !== ticket) return false;
    for (const texture of next.textures) {
      renderer.initTexture(texture);
      await new Promise((done) => setTimeout(done));
      if (mine !== ticket) return false;
    }
    draw();
    status.textContent = '';
    root.classList.remove('is-loading');
    // Read by scripts/checkFloors.js.
    root.dataset.shown = target.id;
    prefetchNear(target);
    furnish(target, mine)
      .catch((err) => console.error(`Perabot lantai ${target.id} gagal dimuat:`, err))
      .then(() => mine === ticket && !beyond.length && joinBeyond(target, mine))
      .catch((err) => console.error(`Sambungan jembatan ${target.id} gagal dimuat:`, err));
    return mine === ticket;
  }

  /** Runs `change` behind a still of the last picture, which then fades out. */
  async function swap(change) {
    if (!model || !root.isConnected) return change();
    root.querySelectorAll('.interior-still').forEach((el) => el.remove());
    const cover = still();
    root.append(cover);
    const result = await change();
    if (!prefersReducedMotion()) {
      await cover.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, easing: 'ease-in-out' }).finished.catch(() => {});
    }
    cover.remove();
    return result;
  }

  /** A still of the canvas, to stand in for it while it is on show elsewhere. */
  function still() {
    const { domElement } = renderer;
    const copy = document.createElement('canvas');
    copy.width = domElement.width;
    copy.height = domElement.height;
    copy.className = 'interior-still';
    draw();
    copy.getContext('2d').drawImage(domElement, 0, 0);
    return copy;
  }

  /** Shows an Instalasi straight away, without the way there. */
  function placeSection(inst) {
    section = inst;
    turned = false;
    root.classList.add('is-room');
    model.maskSection(inst.id);
    showPits(inst.id);
    resize();
    setView(roomView(inst));
    model.uniforms.uFocus.value = 1;
    draw();
  }

  /** Tells which sides of the picture panels cover, so a room stands in the middle of what is left. */
  function fit(next) {
    inset = { ...NO_INSET, ...next };
    if (!renderer) return;
    resize();
    if (section && model && !turned) flyTo(roomView(section), LEAVE_MS, 1);
  }

  /**
   * A picture of the room from lower down and another side than the view on show, as a blob.
   * @returns {Promise<Blob|null>} null when the visitor has gone on in the meantime
   */
  async function picture(inst) {
    const mine = ticket;
    await model?.furnishing?.catch(() => {});
    while (move && mine === ticket) await new Promise((done) => setTimeout(done, 80));
    if (mine !== ticket || section !== inst || !model) return null;
    const { domElement } = renderer;
    const dots = renderer.getPixelRatio();
    const w = Math.min(domElement.width, domElement.height * PICTURE.ratio, PICTURE.width);
    const h = w / PICTURE.ratio;
    const eye = new THREE.PerspectiveCamera(FOV, PICTURE.ratio, 0.5, 600);
    const lens = { aspect: PICTURE.ratio, wide: 1, high: 1 };
    const shown = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target)).theta;
    const views = ROOM_TURNS.filter((turn) => Math.abs(turn - shown) > 0.1).map((turn) => framed(pointsOf(inst), PICTURE.tilt, turn, 1, 0, lens));
    const view = views.reduce((a, b) => (b.distance < a.distance ? b : a));
    eye.position.copy(view.position);
    eye.lookAt(view.target);
    const { uStand, uFocus } = model.uniforms;
    const before = [uStand.value, uFocus.value];
    [uStand.value, uFocus.value] = [1, 1];
    renderer.setViewport(0, 0, w / dots, h / dots);
    renderer.render(scene, eye);
    const copy = document.createElement('canvas');
    [copy.width, copy.height] = [Math.round(w), Math.round(h)];
    copy.getContext('2d').drawImage(domElement, 0, domElement.height - h, w, h, 0, 0, copy.width, copy.height);
    renderer.setViewport(0, 0, frame.w, frame.h);
    [uStand.value, uFocus.value] = before;
    draw();
    return new Promise((done) => copy.toBlob(done, 'image/webp', 0.86));
  }

  return {
    root,
    show,
    still,
    fit,
    picture,
    placeSection,
    stepSection: (inst) => swap(() => placeSection(inst)),
    run,
    /** The first look at a floor: the camera comes to rest from a little further away. */
    arrive() {
      const view = floorView();
      setView({ target: view.target, position: view.position.clone().sub(view.target).multiplyScalar(1.28).add(view.target) });
      return flyTo(view, RISE_MS, 0);
    },
    rise: () => flyTo(floorView(), RISE_MS, 0),
    lower: () => flyTo(planView(), LEAVE_MS, 0),
    reset: () => {
      turned = false;
      return flyTo(section ? roomView(section) : floorView(), LEAVE_MS, section ? 1 : 0);
    },
    async fetchFloor(target) {
      if (!hasInterior(target) || cache.has(target.id) || navigator.connection?.saveData) return;
      const { prefetchFloor } = await import('../three/interior/floorModel.js');
      prefetchFloor(target.id);
    },
    isReady: (target) => Boolean(model) && floor === target,
    setActive(id) {
      active = id;
      zones.forEach(({ inst, label }) => label.classList.toggle('active', inst.id === id));
    },
    /** Moves in on an Instalasi while the rest of the floor sinks and fades. */
    enter(inst) {
      home = { position: camera.position.clone(), target: controls.target.clone() };
      section = inst;
      turned = false;
      root.classList.add('is-room');
      model.maskSection(inst.id);
      showPits(inst.id);
      return flyTo(roomView(inst), ENTER_MS, 1);
    },
    leave() {
      section = null;
      inset = NO_INSET;
      showPits(null);
      root.classList.remove('is-room');
      return flyTo(home ?? floorView(), LEAVE_MS, 0);
    },
  };
}
