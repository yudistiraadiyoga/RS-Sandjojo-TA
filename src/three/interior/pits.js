/**
 * The tanks under the lowest floors, down to the base level of Potongan A-A. The floor above is their lid, so
 * their water and dashed edges show through it, as on a plan, while their Instalasi is on show.
 */
import * as THREE from 'three';
import { floorStack } from '../../config/projectConfig.js';

const LINE = 0x2f5d73;
const WATER = 0x5f9db4;
const UNDER = -0.45; // below the slab that the walls of a floor model reach down to

/** @returns {null | { group: THREE.Group, disposables: object[], tags: { inst: string, text: string, spot: THREE.Vector3 }[], show: (instId: string | null) => void, baseOf: (instId: string) => number | undefined }} */
export function createPits(floorId, [x0, z0]) {
  const pits = floorStack.pits.filter((p) => p.floor === floorId);
  if (!pits.length) return null;
  const group = new THREE.Group();
  const disposables = [];
  const keep = (...parts) => {
    disposables.push(...parts);
    return parts;
  };
  const tanks = pits.map(({ inst, code, elevation, height, outline, inner = [] }) => {
    const ring = outline.map(([x, z]) => [x - x0, z - z0]);
    const [side, base] = keep(
      new THREE.MeshBasicMaterial({ color: 0xa9c3cb, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false }),
      new THREE.MeshBasicMaterial({ color: 0x8fa9b2 })
    );
    const shape = new THREE.Shape(ring.map(([x, z]) => new THREE.Vector2(x, -z)));
    const [floor] = keep(new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2).translate(0, -height, 0));
    group.add(new THREE.Mesh(floor, base));

    const walls = [];
    const edges = [];
    ring.forEach(([ax, az], i) => {
      const [bx, bz] = ring[(i + 1) % ring.length];
      walls.push(ax, -height, az, bx, -height, bz, bx, UNDER, bz, ax, -height, az, bx, UNDER, bz, ax, UNDER, az);
      edges.push(ax, -height, az, bx, -height, bz, ax, -height, az, ax, 0, az);
    });
    inner.forEach(([ax, az, bx, bz]) => {
      const [a, b] = [[ax - x0, az - z0], [bx - x0, bz - z0]];
      edges.push(a[0], 0, a[1], b[0], 0, b[1], a[0], -height, a[1], b[0], -height, b[1]);
      [a, b].forEach(([x, z]) => edges.push(x, -height, z, x, 0, z));
    });
    ring.forEach(([ax, az], i) => {
      const [bx, bz] = ring[(i + 1) % ring.length];
      edges.push(ax, 0, az, bx, 0, bz);
    });
    const [skin, frame] = keep(new THREE.BufferGeometry(), new THREE.BufferGeometry());
    skin.setAttribute('position', new THREE.Float32BufferAttribute(walls, 3));
    frame.setAttribute('position', new THREE.Float32BufferAttribute(edges, 3));
    group.add(new THREE.Mesh(skin, side));
    const [dash] = keep(new THREE.LineDashedMaterial({ color: LINE, dashSize: 0.55, gapSize: 0.32, transparent: true, opacity: 0.9, depthTest: false }));
    const lines = new THREE.LineSegments(frame, dash);
    lines.computeLineDistances();
    lines.renderOrder = 4;
    lines.visible = false;
    group.add(lines);
    const [body, blue] = keep(
      new THREE.ExtrudeGeometry(shape, { depth: height + UNDER, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, -height, 0),
      new THREE.MeshBasicMaterial({ color: WATER, transparent: true, opacity: 0.34, depthTest: false, depthWrite: false })
    );
    const water = new THREE.Mesh(body, blue);
    water.renderOrder = 3;
    water.visible = false;
    group.add(water);

    // The tag hangs on the longest side of the base that faces the first view, which comes from +z.
    const size = ([a, b]) => Math.hypot(b[0] - a[0], b[1] - a[1]);
    const middle = ([a, b]) => (a[1] + b[1]) / 2;
    const sides = ring.map((a, i) => [a, ring[(i + 1) % ring.length]]);
    const front = Math.max(...sides.map(middle));
    const longest = sides.filter((s) => middle(s) > front - 0.1).sort((a, b) => size(b) - size(a))[0];
    const spot = new THREE.Vector3((longest[0][0] + longest[1][0]) / 2, -height, (longest[0][1] + longest[1][1]) / 2);
    return { inst, seen: [lines, water], spot, base: -height, text: `Dasar ${code} ${elevation.replace('-', '−')}` };
  });
  return {
    group,
    disposables,
    tags: tanks,
    show: (instId) => tanks.forEach((t) => t.seen.forEach((o) => { o.visible = t.inst === instId; })),
    baseOf: (instId) => tanks.find((t) => t.inst === instId)?.base,
  };
}
