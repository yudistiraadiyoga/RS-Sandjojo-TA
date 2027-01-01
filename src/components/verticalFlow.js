/** The vertical routes of the hospital in the see-through building: every lift, stair and ramp with arrows that run up and down it. */

import '../styles/xray.css';
import * as THREE from 'three';
import { boxes, createLayerPanel, createXrayViewer, fill, slopes, stroke } from './xrayViewer.js';
import { FLOW_LEVELS, verticalRoutes } from '../data/verticalFlow.js';
import { prefersReducedMotion } from '../utils/dom.js';

const HEIGHT = Object.fromEntries(FLOW_LEVELS);
const NAMES = FLOW_LEVELS.map(([name]) => name);
const SPEED = { lift: 5, stairs: 2.2, escalator: 1.7, ramp: 3.2 }; // metres a second, for the eye only
const APART = { lift: 7.5, stairs: 7.5, escalator: 4.8, ramp: 6 };
const INK = 0x24414b;

/** An arrow of one metre that points up. */
function arrowShape() {
  const stem = new THREE.CylinderGeometry(0.1, 0.1, 0.5, 8).toNonIndexed();
  const head = new THREE.ConeGeometry(0.3, 0.5, 12).toNonIndexed();
  stem.translate(0, -0.25, 0);
  head.translate(0, 0.25, 0);
  const geometry = new THREE.BufferGeometry();
  ['position', 'normal'].forEach((name) => {
    const [a, b] = [stem.attributes[name].array, head.attributes[name].array];
    const both = new Float32Array(a.length + b.length);
    both.set(a);
    both.set(b, a.length);
    geometry.setAttribute(name, new THREE.BufferAttribute(both, 3));
  });
  [stem, head].forEach((g) => g.dispose());
  return geometry;
}

const middle = ([a, b], at) => a.map((v, i) => v + (b[i] - v) * at);

/** Flights and landings of a stair with two flights a storey, along the longer side of its room. */
function flightsOf({ from, to, box: [x0, z0, x1, z1] }) {
  const along = x1 - x0 >= z1 - z0;
  const point = (u, v, y) => (along ? [x0 + (x1 - x0) * u, y, z0 + (z1 - z0) * v] : [x0 + (x1 - x0) * v, y, z0 + (z1 - z0) * u]);
  const levels = NAMES.slice(NAMES.indexOf(from), NAMES.indexOf(to) + 1).map((name) => HEIGHT[name]);
  const flights = [];
  levels.slice(1).forEach((high, i) => {
    const [low, half] = [levels[i], (levels[i] + high) / 2];
    flights.push({ depth: 0.18, sides: [[point(0.2, 0.06, low), point(0.2, 0.46, low)], [point(0.8, 0.06, half), point(0.8, 0.46, half)], [point(0.96, 0.06, half), point(0.96, 0.46, half)]] });
    flights.push({ depth: 0.18, sides: [[point(0.96, 0.54, half), point(0.96, 0.94, half)], [point(0.8, 0.54, half), point(0.8, 0.94, half)], [point(0.2, 0.54, high), point(0.2, 0.94, high)], [point(0.04, 0.54, high), point(0.04, 0.94, high)]] });
  });
  return { flights, low: levels[0], high: levels.at(-1) };
}

/** Up on one side of a shaft, down on the other. */
function pairOfLanes(kind, [x0, z0, x1, z1], low, high) {
  const wide = x1 - x0 >= z1 - z0;
  return [1, -1].map((way) => {
    const side = way * (wide ? x1 - x0 : z1 - z0) * 0.24;
    const at = (y) => [(x0 + x1) / 2 + (wide ? side : 0), y, (z0 + z1) / 2 + (wide ? 0 : side)];
    return { kind, way, points: [at(low + 0.4), at(high - 0.4)] };
  });
}

/** Everything one kind of route consists of: what stands still, and the lines its arrows follow. */
function partsOf({ lifts = [], escalators = [], stairs = [], ramps = [] }) {
  const [shafts, slabs, lanes, items] = [[], [], [], []];
  const say = (name, detail) => `<p class="xr-tip-name">${name}</p>${detail.map((text) => `<p>${text}</p>`).join('')}`;
  const range = (from, to) => `Lantai ${from} s/d ${to}`;
  lifts.forEach(({ name, size, from, to, boxes: list }) => list.forEach(([x0, z0, x1, z1]) => {
    const [low, high] = [HEIGHT[from], HEIGHT[NAMES[NAMES.indexOf(to) + 1]] - 0.3];
    shafts.push({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0, y0: low, y1: high });
    items.push({ box: [x0, low, z0, x1, high, z1], html: say(name, [range(from, to), size]) });
    lanes.push(...pairOfLanes('lift', [x0, z0, x1, z1], low, high));
  }));
  escalators.forEach(({ name, z: [z0, z1], foot, head, way }) => {
    const [low, high] = [HEIGHT.GF, HEIGHT['1']];
    slabs.push({ depth: 0.5, sides: [[[foot, low, z0], [foot, low, z1]], [[head, high, z0], [head, high, z1]]] });
    const z = (z0 + z1) / 2;
    lanes.push({ kind: 'escalator', way, points: [[foot, low + 1, z], [head, high + 1, z]] });
    items.push({ box: [head, low, z0, foot, high, z1], html: say(name, [range('GF', '1')]) });
  });
  stairs.forEach((stair) => {
    const { flights, low, high } = flightsOf(stair);
    slabs.push(...flights);
    const [x0, z0, x1, z1] = stair.box;
    lanes.push(...pairOfLanes('stairs', stair.box, low, high));
    items.push({ box: [x0, low, z0, x1, high, z1], html: say(stair.name, [range(stair.from, stair.to === 'Atap' ? 'atap' : stair.to)]) });
  });
  ramps.forEach(({ name, sides }) => {
    slabs.push({ depth: 0.3, sides });
    [1, -1].forEach((way) => lanes.push({ kind: 'ramp', way, points: sides.map((pair) => middle(pair, way > 0 ? 0.28 : 0.72).map((v, i) => (i === 1 ? v + 0.7 : v))) }));
    const flat = sides.flat();
    const [min, max] = [0, 1].map((end) => [0, 1, 2].map((i) => Math[end ? 'max' : 'min'](...flat.map((p) => p[i]))));
    const text = ([a, b]) => [a, b].map((v) => `${v < 0 ? '-' : '+'}${Math.abs(v).toFixed(3).replace('.', ',')}`).join(' ke ');
    items.push({ box: [...min, ...max], html: say(name, [`${text([min[1], max[1]])} m`]) });
  });
  return { shafts, slabs, lanes, items };
}

/** Arrows that run along their lanes and keep a readable size, however far away the building is. */
function createArrows(lanes, color) {
  const runs = lanes.map(({ kind, way, points }) => {
    const path = points.map((p) => new THREE.Vector3(...p));
    if (way < 0) path.reverse();
    const lengths = path.slice(1).map((p, i) => p.distanceTo(path[i]));
    const total = lengths.reduce((a, b) => a + b, 0);
    const count = Math.max(1, Math.round(total / APART[kind]));
    return { path, lengths, total, count, step: total / count, speed: SPEED[kind] };
  });
  const material = fill(new THREE.Color(color).multiplyScalar(0.82));
  const mesh = new THREE.InstancedMesh(arrowShape(), material, runs.reduce((n, r) => n + r.count, 0));
  mesh.renderOrder = 2;
  mesh.frustumCulled = false;
  const [at, along, size, up] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(0, 1, 0)];
  const [turned, matrix] = [new THREE.Quaternion(), new THREE.Matrix4()];
  let time = 0;

  function set(camera, pixel) {
    let i = 0;
    runs.forEach(({ path, lengths, total, count, step, speed }) => {
      for (let n = 0; n < count; n += 1) {
        let gone = ((n + 0.5) * step + time * speed) % total;
        const end = Math.min(gone, total - gone);
        let leg = 0;
        while (leg < lengths.length - 1 && gone > lengths[leg]) {
          gone -= lengths[leg];
          leg += 1;
        }
        along.subVectors(path[leg + 1], path[leg]).divideScalar(lengths[leg] || 1);
        at.copy(path[leg]).addScaledVector(along, gone);
        // Grows out of one end of the lane and shrinks into the other, so nothing blinks.
        const long = Math.min(Math.max(1.5, 16 * pixel * camera.position.distanceTo(at)), step * 0.75) * Math.min(1, end / 1.2);
        turned.setFromUnitVectors(up, along);
        matrix.compose(at, turned, size.setScalar(Math.max(long, 0.001)));
        mesh.setMatrixAt(i, matrix);
        i += 1;
      }
    });
    mesh.instanceMatrix.needsUpdate = true;
  }
  return {
    mesh,
    move(seconds, camera, pixel) {
      const still = prefersReducedMotion();
      if (!still) time += seconds;
      set(camera, pixel);
      return !still;
    },
  };
}

function build({ color, ...route }) {
  const { shafts, slabs, lanes, items } = partsOf(route);
  const arrows = createArrows(lanes, color);
  return {
    objects: [
      ...(shafts.length ? boxes(shafts, fill(color, { opacity: 0.22 }), stroke(color, 0.95)) : []),
      ...(slabs.length ? slopes(slabs, fill(color, { opacity: 0.45 }), stroke(INK, 0.35)) : []),
      arrows.mesh,
    ],
    items,
    move: arrows.move,
  };
}

/** @param {HTMLElement} host positioned element with a height of its own */
export function createVerticalFlow(host) {
  const frame = document.createElement('div');
  frame.className = 'xr-page is-in-text';
  frame.innerHTML = '<div class="xr-board"></div>';
  host.append(frame);
  let viewer = null;
  const list = createLayerPanel(frame, {
    title: 'Jalur',
    heading: 'h3',
    layers: verticalRoutes.map((route) => ({ ...route, legend: null })),
    onToggle: async (route, on) => viewer?.setLayer(route.id, on),
  });
  viewer = createXrayViewer(frame.firstElementChild, {
    label: 'Lift, eskalator, tangga, dan ramp di dalam bangunan yang tembus pandang, dengan panah naik dan turun.',
    levels: FLOW_LEVELS.map(([name, y]) => [name, y]),
    inText: true,
    insets: () => {
      const beside = getComputedStyle(list.panel).position === 'absolute';
      return { left: beside ? list.panel.offsetLeft + list.panel.offsetWidth : 0, right: beside ? 64 : 30, top: 12, bottom: 12 };
    },
  });
  if (viewer) verticalRoutes.forEach((route) => viewer.addLayer(route.id, async () => build(route)));
  verticalRoutes.forEach((route) => list.set(route, true));
  return {
    viewer,
    dispose() {
      viewer?.dispose();
      frame.remove();
    },
  };
}
