/** People who walk the corridors on routes found on the plan, and the soft shadow under everyone standing. */
import * as THREE from 'three';

const STRIDE = 1.35; // metres per full step cycle
const TURN = 0.35; // metres over which a walker turns into the next leg of the route

function shadowMaterial() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const pen = canvas.getContext('2d');
  const soft = pen.createRadialGradient(32, 32, 4, 32, 32, 32);
  soft.addColorStop(0, 'rgba(30,34,38,.55)');
  soft.addColorStop(1, 'rgba(30,34,38,0)');
  pen.fillStyle = soft;
  pen.fillRect(0, 0, 64, 64);
  const map = new THREE.CanvasTexture(canvas);
  return new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
}

/** Swings legs and arms round hip and shoulder. The kit stands facing +x with its sides along z. */
function walkingMaterial() {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aStep;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float side = position.z > 0. ? 1. : -1.;
        float leg = smoothstep(.90, .74, position.y);
        float arm = smoothstep(.155, .20, abs(position.z)) * smoothstep(1.42, 1.25, position.y) * (1. - leg);
        float swing = sin(aStep) * side;
        transformed.x += leg * swing * .34 * (.88 - position.y) - arm * swing * .42 * (1.38 - position.y);
        transformed.y += leg * max(0., cos(aStep) * side) * .10 * (.9 - position.y) + abs(cos(aStep)) * .02;`
      );
  };
  return material;
}

export function createWalkers(walks, standing, parts, prepare) {
  const group = new THREE.Group();
  const material = prepare(walkingMaterial());
  const blob = prepare(shadowMaterial());
  const plane = new THREE.PlaneGeometry(0.95, 0.95).rotateX(-Math.PI / 2);
  const shadows = new THREE.InstancedMesh(plane, blob, standing.length + walks.length);
  shadows.frustumCulled = false;
  shadows.renderOrder = 1;
  const m = new THREE.Matrix4();
  standing.forEach(([x, y], i) => shadows.setMatrixAt(i, m.makeTranslation(x, 0.012, -y)));

  const routes = walks.map(({ p, s, k }, i) => {
    const points = p.map(([x, y]) => new THREE.Vector2(x, -y));
    const ends = [0];
    for (let j = 1; j < points.length; j += 1) ends.push(ends[j - 1] + points[j].distanceTo(points[j - 1]));
    const length = ends.at(-1);
    return { points, ends, length, speed: s, kind: k, start: (i * 0.618 % 1) * 2 * length };
  });
  const kinds = [...new Set(routes.map((r) => r.kind))].map((kind) => {
    const list = routes.filter((r) => r.kind === kind);
    const geometry = parts.get(kind).clone();
    const steps = new THREE.InstancedBufferAttribute(new Float32Array(list.length), 1).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('aStep', steps);
    const mesh = new THREE.InstancedMesh(geometry, material, list.length);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    group.add(mesh);
    return { mesh, list, steps, geometry };
  });
  group.add(shadows);

  const heading = (r, d) => {
    let j = 1;
    while (j < r.ends.length - 1 && r.ends[j] < d) j += 1;
    const a = r.points[j - 1];
    const b = r.points[j];
    const t = (d - r.ends[j - 1]) / Math.max(1e-6, r.ends[j] - r.ends[j - 1]);
    return { x: a.x + (b.x - a.x) * t, z: a.y + (b.y - a.y) * t };
  };

  function update(time) {
    let n = standing.length;
    kinds.forEach(({ mesh, list, steps }) => {
      list.forEach((r, i) => {
        // There and back again on the same route.
        const walked = r.start + time * r.speed;
        const lap = walked % (2 * r.length);
        const back = lap > r.length;
        const d = back ? 2 * r.length - lap : lap;
        const here = heading(r, d);
        const from = heading(r, Math.max(0, d - TURN));
        const to = heading(r, Math.min(r.length, d + TURN));
        const angle = Math.atan2(-(to.z - from.z), to.x - from.x) + (back ? Math.PI : 0);
        m.makeRotationY(angle).setPosition(here.x, 0, here.z);
        mesh.setMatrixAt(i, m);
        steps.setX(i, (walked / STRIDE) * Math.PI * 2);
        shadows.setMatrixAt(n, m.makeTranslation(here.x, 0.012, here.z));
        n += 1;
      });
      mesh.instanceMatrix.needsUpdate = true;
      steps.needsUpdate = true;
    });
    shadows.instanceMatrix.needsUpdate = true;
  }
  update(0);

  return { group, update, disposables: [material, blob, blob.map, plane, shadows, ...kinds.flatMap((k) => [k.geometry, k.mesh])] };
}
