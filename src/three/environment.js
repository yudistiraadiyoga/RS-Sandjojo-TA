/** Builds the site around the hospital from src/config/siteContext.js and fades it for X-ray mode. */

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { facultyParts, massingParts } from './contextBuildings.js';
import { finish, setSeeThrough } from './materials.js';
import { rooftopParts } from './rooftop.js';
import { block, grow, series, weld } from './shapes.js';
import { groundMap, seeded, signTexture } from './textures.js';
import { neighbours, terrainGeometry } from './terrain.js';
import { broadTrees, farTrees, palms, scatter, shrubs, vary } from './vegetation.js';
import { PAINT, carGeometries } from './vehicles.js';

const CURB = 0.13;

function streetMarkings(asphalt) {
  const parts = [];
  const line = (box) => parts.push(block(box, 0.045, 0.012));
  asphalt.forEach(({ box: [x0, z0, x1, z1], axis, lanes }) => {
    const alongX = axis === 'x';
    if ((alongX ? x1 - x0 : z1 - z0) < 60) return;
    const from = alongX ? Math.max(x0, -320) : z0;
    const to = Math.min(alongX ? x1 : z1, 320);
    const put = (a, b, at, w) => line(alongX ? [a, at - w, b, at + w] : [at - w, a, at + w, b]);
    const [near, far] = alongX ? [z0, z1] : [x0, x1];
    put(from, to, near + 0.45, 0.07);
    put(from, to, far - 0.45, 0.07);
    lanes.forEach((at) => series(from, to - 4, 8).forEach((s) => put(s, s + 4, at, 0.08)));
  });
  // Zebra crossings at the lobby and between the hospital and FK on Jl. Perkebunan.
  series(41, 45.6, 0.95).forEach((x) => line([x - 0.25, -52.5, x + 0.25, -47.2]));
  series(37.6, 41.4, 0.95).forEach((z) => {
    line([71.1, z - 0.25, 76.3, z + 0.25]);
    line([80.3, z - 0.25, 85.3, z + 0.25]);
  });
  return parts;
}

/** Parking bays and direction arrows inside the site. */
function siteMarkings() {
  const parts = [];
  const line = (box) => parts.push(block(box, 0.172, 0.012));
  series(-53, -21, 2.6).forEach((x) => line([x - 0.05, -33.6, x + 0.05, -29.2]));
  series(-18, 12, 3.4).forEach((z) => line([62.4, z - 0.05, 64.8, z + 0.05]));
  series(4, 44, 13).forEach((x) => {
    line([x, -37.05, x + 2.4, -36.9]);
    [-1, 1].forEach((s) => {
      const head = new THREE.BoxGeometry(1.1, 0.012, 0.16).toNonIndexed().rotateY(s * 0.6);
      parts.push(head.translate(x + 0.42, 0.178, -36.98 + s * 0.3));
    });
  });
  return parts;
}

function plantingPlaces(layout) {
  const lift = ([x, z]) => [x, z, 0.3];
  const row = (from, to, step, place) => series(from, to, step).map(place);
  const masses = Object.values(layout.masses).flat();
  const lawns = layout.greens.filter(({ box: [x0, z0, x1, z1] }) => x1 - x0 > 40 && z1 - z0 > 40);
  const inside = ([x, z], [x0, z0, x1, z1], pad) => x > x0 - pad && x < x1 + pad && z > z0 - pad && z < z1 + pad;
  const rand = seeded(77);

  return {
    // The strips along both streets follow the clumps drawn on sheet 05.
    street: [
      ...row(-24, 58, 11.5, (x) => [x, -59]),
      ...row(-300, -50, 15, (x) => [x, -59.4]),
      ...row(4, 44, 8.8, (x) => [x, -42.4]),
      ...row(-43, -29, 6.8, (x) => [x, -42.4]),
      ...row(-26, 24, 10, (z) => [66.9, z]),
      [59, -42.5], [65, -42.4],
      ...row(-190, 60, 14, (x) => [x, 95.7]),
      ...row(44, 82, 9.5, (z) => [64.5, z]),
      ...row(44, 82, 9.5, (z) => [-5.7, z]),
    ].map(lift),
    court: [[-4, 17], [-1.5, 24], [-4.2, 32], [8, 6], [11.6, 12], [8.2, 18], [10, 29], [11.8, 33.5], [26, 45], [32, 50.5]].map(lift),
    campus: Array.from({ length: 170 }, () => [-212 + rand() * 274, 18 + rand() * 198])
      .filter((p) => lawns.some((g) => inside(p, g.box, -3)) && !masses.some((m) => inside(p, m, 5)))
      .map(lift),
    palms: [...row(-20, 320, 14, (z) => [78.3, z]), [23.2, 71], [35.3, 71], [23.2, 79], [35.3, 79]]
      .filter(([x, z]) => x < 40 || z < 84 || z > 108)
      .map(lift),
    hedge: [
      ...row(1.5, 46, 1.7, (x) => [x, -41.6]),
      ...row(-45, -28, 1.7, (x) => [x, -41.6]),
      ...row(-29, 25, 1.8, (z) => [66.4, z]),
      ...row(-27, 62, 3.1, (x) => [x, -55.4]),
      ...row(14.4, 35, 2.1, (z) => [1.4, z]),
      ...row(3.8, 21, 2.1, (z) => [13.8, z]),
      ...row(26.4, 35, 2.1, (z) => [13.8, z]),
      ...row(25, 34, 2.2, (x) => [x, 42.4]),
    ].map(([x, z]) => [x, z, 0.28]),
  };
}

function lampPlaces() {
  const row = (from, to, step, place) => series(from, to, step).map((v) => ({ h: 1, ...place(v) }));
  const across = Math.PI / 2;
  return {
    posts: [
      ...row(-27, 62, 22, (x) => ({ x, z: -53.8, turn: across })),
      ...row(-300, -50, 34, (x) => ({ x, z: -53.8, turn: across })),
      ...row(-26, 320, 29, (z) => ({ x: 69.4, z, turn: 0 })),
      ...row(-180, 50, 26, (x) => ({ x, z: 94.4, turn: across })),
      ...row(-36, 80, 19, (z) => ({ x: -16.4, z, turn: 0 })),
    ],
    bollards: [
      ...row(2, 46, 5.5, (x) => ({ x, z: -40.5, y: 0.13 })),
      ...row(-28, 26, 6, (z) => ({ x: 65.3, z, y: 0.13 })),
      ...row(4, 35, 4.4, (z) => ({ x: 3.8, z, y: 0.13 })),
      ...row(22, 38, 5, (x) => ({ x, z: 56, y: 0.13 })),
    ],
    // Light spilling from the lobby, the emergency entrance and the parking hall.
    spill: [{ x: 51, z: -33, r: 17 }, { x: 61, z: 13, r: 15 }, { x: 24, z: -33, r: 9 }, { x: -37, z: -30, r: 13 }],
  };
}

const LIT_BOX = [-330, -100, 110, 340];

/**
 * Paints contact shade and lamplight into one map, which costs a single texture read per pixel on
 * screen instead of a stack of see-through discs.
 */
function paintGround({ standing, boxes, trees, hedges, cars, lamps, roads }) {
  return groundMap(LIT_BOX, 2048, (ctx, scale) => {
    const blur = (metres) => {
      ctx.filter = `blur(${metres * scale}px)`;
    };
    const rect = ([x0, z0, x1, z1]) => ctx.rect(x0, z0, x1 - x0, z1 - z0);
    const shape = new Path2D();
    const v = new THREE.Vector3();
    standing.forEach(({ geometry }) => {
      const { position } = geometry.attributes;
      const { index } = geometry;
      for (let i = 0; i < index.count; i += 3) {
        [0, 1, 2].forEach((k) => {
          v.fromBufferAttribute(position, index.getX(i + k));
          shape[k ? 'lineTo' : 'moveTo'](v.x, v.z);
        });
        shape.closePath();
      }
    });
    boxes.forEach(([x0, z0, x1, z1]) => shape.rect(x0, z0, x1 - x0, z1 - z0));

    ctx.fillStyle = 'rgb(120,0,0)';
    [1.1, 4.2].forEach((r) => {
      blur(r);
      ctx.fill(shape);
    });
    // Dust and wear along kerbs and between the wheels.
    blur(0.45);
    ctx.lineWidth = 0.8;
    ctx.strokeStyle = 'rgb(74,0,0)';
    roads.forEach(({ box }) => {
      ctx.beginPath();
      rect(box);
      ctx.stroke();
    });
    blur(0.7);
    ctx.fillStyle = 'rgb(105,0,0)';
    ctx.beginPath();
    cars.forEach(({ x, z, turn }) => (Math.abs(Math.sin(turn)) > 0.7 ? rect([x - 1.1, z - 2.4, x + 1.1, z + 2.4]) : rect([x - 2.4, z - 1.1, x + 2.4, z + 1.1])));
    ctx.fill();
    ctx.filter = 'none';

    const spot = (x, z, r, channel, value) => {
      const g = ctx.createRadialGradient(x, z, 0, x, z, r);
      const rgba = (k) => (channel === 'r' ? `rgba(${value},0,0,${k})` : `rgba(0,${value},0,${k})`);
      [[0, 1], [0.22, 0.62], [0.5, 0.2], [1, 0]].forEach(([at, k]) => g.addColorStop(at, rgba(k)));
      ctx.fillStyle = g;
      ctx.fillRect(x - r, z - r, r * 2, r * 2);
    };
    trees.forEach(({ x, z, h, w }) => spot(x, z, h * w * 0.5, 'r', 130));
    hedges.forEach(({ x, z, h, w }) => spot(x, z, h * w * 0.95, 'r', 120));
    lamps.posts.forEach(({ x, z, turn }) => spot(x + Math.cos(turn) * 1.4, z - Math.sin(turn) * 1.4, 11, 'g', 150));
    lamps.bollards.forEach(({ x, z }) => spot(x, z, 3.6, 'g', 170));
    lamps.spill.forEach(({ x, z, r }) => spot(x, z, r, 'g', 130));
    // A faint band of light in front of the glazed ground floor.
    blur(2.4);
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgb(0,34,0)';
    ctx.stroke(shape);
    ctx.filter = 'none';
  });
}

/**
 * @param {object} layout src/config/siteContext.js
 * @param {ReturnType<import('./materials.js').createMaterials>} library
 * @param {THREE.Mesh[]} standing parts of the building that meet the ground
 */
export function createEnvironment(layout, { site, sign, ground }, standing) {
  const group = new THREE.Group();
  group.name = 'Site_Environment';

  const add = (geometry, material, cast = false) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  /** Merges [finish, geometries] pairs into one mesh, so the site stays at a few draw calls. */
  const finished = (pairs) =>
    weld(mergeGeometries(pairs.flatMap(([name, parts]) => parts.map((g, i) => finish(g, name, i + 1)))));

  // Ground, streets and paving
  const { asphalt, access } = layout.roads;
  const walks = [
    [-330, -46.6, 70.4, -44.4], [68.6, -44.4, 70.4, 330], [86, -65, 88.4, 330],
    [-330, -77.4, 330, -75], [-230, 85.8, 68.6, 87.5], [-230, 104, 68.6, 105.8],
  ];
  const flatGround = finished([
    ['asphalt', asphalt.map((r) => block(r.box, -0.36, 0.4))],
    ['marking', [...streetMarkings(asphalt), ...siteMarkings()]],
    ['paving', [...Object.values(layout.parcels), access.box, ...walks].map((b) => block(b, -0.3, 0.3 + CURB))],
    ['lane', layout.lanes.map((l) => block(l.box, -0.2, 0.2 + CURB + 0.035, l.radius))],
    ['curb', [
      ...layout.greens.map((g) => block(g.box, -0.2, 0.48, g.radius)),
      ...layout.water.map((w) => block(grow(w.box, 0.35), 0, 0.5, w.radius)),
    ]],
    ['grass', layout.greens.map((g) => block(grow(g.box, -0.22), 0, 0.33, Math.max(0.2, g.radius - 0.22)))],
  ]);
  // Drawn after the building and the site, so hidden ground is never shaded.
  add(mergeGeometries([flatGround, weld(terrainGeometry())]), site.ground).renderOrder = 1;
  add(mergeGeometries(layout.water.map((w) => block(w.box, 0, 0.54, w.radius))), site.water);

  // Context buildings, and the plant on the hospital roof
  const fk = facultyParts(layout.faculty);
  const roof = rooftopParts(layout.rooftop);
  add(finished([
    ['model', [...fk.solid, ...massingParts(layout.masses)]], ['bridge', fk.bridgeSlabs], ['pole', [...fk.bridgeFrame, ...roof.dark]],
    ['steel', roof.steel], ['louvre', roof.louvre],
  ]), site.surface, true);
  add(weld(mergeGeometries([...fk.glazing, ...fk.bridgeGlass])), site.glass);
  const town = neighbours(site, 131);
  group.add(...town.meshes, ...farTrees(vary(town.trees, { h: 11, spread: 0.6, w: 1.1, seed: 21 }), site));

  // Planting
  const places = plantingPlaces(layout);
  const trees = [
    ...vary(places.street, { h: 7.8, spread: 0.42, seed: 31 }),
    ...vary(places.court, { h: 7, spread: 0.36, w: 0.95, seed: 33 }),
    ...vary(places.campus, { h: 10, spread: 0.5, seed: 35 }),
  ];
  const hedges = vary(places.hedge, { h: 1.15, spread: 0.5, w: 1.25, seed: 41 });
  group.add(...broadTrees(trees, site), ...palms(vary(places.palms, { h: 8.5, seed: 37 }), site), shrubs(hedges, site));

  // Lamps: the bright heads feed the bloom, their light on the ground is painted into the ground map.
  const lamps = lampPlaces();
  const { posts, bollards } = lamps;
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const tube = (top, foot, h) => new THREE.CylinderGeometry(top, foot, h, 8);
  const post = finished([
    ['pole', [
      tube(0.06, 0.1, 7).translate(0, 3.5, 0), tube(0.17, 0.2, 0.5).translate(0, 0.25, 0),
      box(1.8, 0.08, 0.1).rotateZ(0.06).translate(0.82, 6.97, 0), box(0.76, 0.09, 0.32).translate(1.42, 7, 0),
    ]],
    ['lamp', [box(0.64, 0.04, 0.24).translate(1.42, 6.93, 0)]],
  ]);
  const bollard = finished([
    ['pole', [tube(0.08, 0.08, 0.72).translate(0, 0.36, 0), tube(0.1, 0.1, 0.05).translate(0, 0.9, 0)]],
    ['softLamp', [tube(0.075, 0.075, 0.15).translate(0, 0.8, 0)]],
  ]);
  const flat = { cast: false };
  group.add(scatter(post, site.surface, posts), scatter(bollard, site.surface, bollards, flat));

  // Parked and passing cars as [x, z, turn]; traffic keeps left.
  const parked = [
    ...[-51.7, -46.5, -43.9, -36.1, -28.3].map((x) => [x, -31.6, Math.PI / 2]),
    ...[-16.3, -9.5, 0.7].map((z) => [63.4, z, 0]),
  ];
  const moving = [
    [12, -35, Math.PI], [30, -38.4, Math.PI], [-20, -72.8, Math.PI], [38, -72.6, Math.PI], [4, -67.8, 0], [-70, -67.6, 0],
    [81.4, -12, Math.PI / 2], [73.6, 30, -Math.PI / 2], [84, 52, Math.PI / 2], [-90, -50, 0], [29, 80, 0],
  ];
  const toCar = ([x, z, turn], i) => ({ x, z, turn, y: 0.12, h: 1, color: PAINT[i % PAINT.length] });
  const cars = [...parked, ...moving].map(toCar);
  const lit = moving.map(toCar).map(({ color, ...c }) => c);
  const car = carGeometries();
  group.add(
    scatter(finished([['paint', [car.body]], ['carGlass', [car.dark]]]), site.surface, cars),
    scatter(finished([['headlight', [car.front]], ['tailLight', [car.rear]]]), site.surface, lit, flat)
  );

  // Scale figures by the entrances and in the courtyard.
  const cloth = [0xe8e6e0, 0x3b4a55, 0x7f8f98, 0xb8a58c, 0x5e7f86, 0x2c2f33];
  const rand = seeded(303);
  const figure = mergeGeometries([
    new THREE.CylinderGeometry(0.2, 0.13, 0.85, 6).translate(0, 0.44, 0),
    new THREE.CylinderGeometry(0.15, 0.23, 0.62, 6).translate(0, 1.15, 0),
    new THREE.SphereGeometry(0.125, 8, 6).translate(0, 1.61, 0),
  ]);
  group.add(scatter(figure, site.plain, layout.people.map(([x, z], i) => ({ x, z, y: 0.15, h: 0.96 + rand() * 0.12, w: 1, color: cloth[i % cloth.length] }))));

  layout.signs.forEach(({ text, background, at: [x, y, z], turn, width }) => {
    const board = new THREE.Mesh(new THREE.PlaneGeometry(width, (width * 96) / 512), sign(signTexture(text, background)));
    board.position.set(x, y, z);
    board.rotation.y = turn;
    group.add(board);
  });

  ground.map.value = paintGround({
    standing, hedges, cars, lamps, trees,
    boxes: [...layout.faculty.podiums.map((p) => p.box), ...Object.values(layout.masses).flat()],
    roads: [...asphalt, ...layout.lanes],
  });
  ground.box.value.set(LIT_BOX[0], LIT_BOX[1], LIT_BOX[2] - LIT_BOX[0], LIT_BOX[3] - LIT_BOX[1]);

  const materials = new Set();
  const casters = [];
  const greenery = [];
  group.traverse((o) => {
    if (!o.isMesh) return;
    materials.add(o.material);
    if (o.castShadow) casters.push(o);
    if (o.material === site.leaf || o.material === site.palm) greenery.push(o);
  });
  const { alphaTest } = site.leaf;

  return {
    group,
    /** 1 is solid. Below that everything turns see-through and stops casting shadows. */
    setOpacity(value) {
      const solid = value >= 1;
      materials.forEach((m) => {
        m.opacity = value;
        setSeeThrough(m, !solid);
      });
      // Cut-out leaves compare against alphaTest after opacity, so both shrink together.
      site.leaf.alphaTest = alphaTest * value;
      casters.forEach((o) => {
        o.castShadow = solid;
      });
      // Ghosted trees only smear the view of the basement.
      greenery.forEach((o) => {
        o.visible = value > 0.3;
      });
    },
  };
}
