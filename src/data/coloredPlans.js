/** Denah berwarna yang digambar situs: kontur instalasi di atas garis lembar gambar kerja. */

import { getFloorById } from './index.js';
import { BLOCK, REGISTRATION } from './coloredPlansData.js';
import { SECTION_SHAPES } from './sectionShapes.js';
import { sheetById, sheetOfFloor } from './sheets.js';

/** Lantai parkir digambar pada lembar yang sama dengan lantai rumah sakit. */
const DECK_OF = { SB: 'PSB', GF: 'PG', L1: 'P1', L2: 'P2', L3: 'P3', L4: 'P4' };

const BLOCK_ZONES = [
  ['street', 'Jalan dan pelataran', '#a9adab', 0.42],
  ['green', 'Ruang hijau', '#7fa577', 0.5],
  ['field', 'Lapangan dan trek lari', '#a9c08e', 0.55],
  ['campus', 'Gedung kampus lain', '#8f958f', 0.45],
  ['hospital', 'Rumah Sakit dan Gedung Parkir', '#2e7d8c', 0.72],
  ['faculty', 'Gedung Fakultas Kedokteran', '#a85a3c', 0.68],
];

/** Bagian lembar T-01 yang tampil lebih dulu. */
const BLOCK_FRAME = [262, 21, 950, 741];

/** Instalasi yang konturnya memuat dua hal berbeda: [nama, warna] untuk tiap ring. */
const SPLIT = {
  'gf-library': [['Student Access dan Medical Digital Library'], ['Garden', '#7fa577']],
};

/**
 * @param {string|null} floorId id lantai rumah sakit, atau null untuk Block Plan
 * @param {number} [margin] ruang di sekeliling bangunan dalam titik lembar; 64 masih memuat gelembung grid dan ukuran
 * @returns {{ sheet: object, levels: [string, string][], groups: { name: string, items: object[] }[], zones: object[] }}
 *   `zones` berisi kontur dalam titik lembar: `{ id, name, color, opacity, rings, mark?: [x, y], number? }`
 */
export function coloredPlan(floorId, margin = 64) {
  if (!floorId) {
    const zones = BLOCK_ZONES.map(([id, name, color, opacity]) => ({ id, name, color, opacity, rings: BLOCK[id] }));
    return { sheet: { ...sheetById('T-01'), frame: BLOCK_FRAME }, zones, groups: [{ name: '', items: [...zones].reverse() }] };
  }
  const [k, dx, dy] = REGISTRATION[floorId];
  const place = ([x, y]) => [(x - dx) / k, (y - dy) / k];
  const floors = [getFloorById(floorId), DECK_OF[floorId] && getFloorById(DECK_OF[floorId])].filter(Boolean);
  let number = 0;
  const parts = (inst) => {
    const rings = SECTION_SHAPES[inst.id].map((ring) => ring.map(place));
    return SPLIT[inst.id]?.map(([name, color = inst.color], i) => ({ name, color, rings: [rings[i]] })) ?? [{ name: inst.name, color: inst.color, rings }];
  };
  const groups = floors.map((floor) => ({
    name: floors.length > 1 ? (floor.building === 'parking' ? 'Gedung Parkir' : 'Rumah Sakit') : '',
    items: floor.installations.filter((inst) => SECTION_SHAPES[inst.id]).flatMap(parts).map((part) => {
      number += 1;
      return { ...part, opacity: 0.5, number: String(number), mark: markOf(part.rings) };
    }),
  }));
  const zones = groups.flatMap((g) => g.items);
  const points = zones.flatMap((zone) => zone.rings.flat());
  const [xs, ys] = [points.map((p) => p[0]), points.map((p) => p[1])];
  const frame = [Math.min(...xs) - margin, Math.min(...ys) - margin, Math.max(...xs) + margin, Math.max(...ys) + margin];
  return { sheet: { ...sheetOfFloor(floorId), frame }, groups, zones };
}

const area = (ring) => Math.abs(ring.reduce((sum, [x, y], i) => {
  const [u, v] = ring[(i + 1) % ring.length];
  return sum + x * v - u * y;
}, 0) / 2);

/** A place well inside the largest ring: the middle of its widest stretch on a few level cuts. */
function markOf(rings) {
  const ring = rings.reduce((a, b) => (area(b) > area(a) ? b : a));
  const ys = ring.map((p) => p[1]);
  const [low, high] = [Math.min(...ys), Math.max(...ys)];
  let best = { score: -1 };
  for (let i = 1; i < 16; i += 1) {
    const y = low + ((high - low) * i) / 16;
    const cuts = ring.flatMap(([x0, y0], j) => {
      const [x1, y1] = ring[(j + 1) % ring.length];
      return (y0 > y) === (y1 > y) ? [] : [x0 + ((y - y0) * (x1 - x0)) / (y1 - y0)];
    }).sort((a, b) => a - b);
    for (let j = 0; j + 1 < cuts.length; j += 2) {
      const wide = Math.min(cuts[j + 1] - cuts[j], 130);
      const score = wide * (1 - Math.abs(i / 16 - 0.5) * 0.6);
      if (score > best.score) best = { score, at: [(cuts[j] + cuts[j + 1]) / 2, y] };
    }
  }
  return best.at;
}
