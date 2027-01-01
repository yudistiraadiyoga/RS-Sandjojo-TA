/**
 * Tempat dua gedung bertemu. Jembatan ke Gedung FK mengikuti model SketchUp: lantai 1, 3, dan 5 tertutup, lantai 2
 * dan 4 berupa taman. Jembatan parkir dari denah DWG RS.
 * `at` adalah titik temu dalam meter pada sumbu model, [x ke timur, z ke selatan]; dua titik bila kedua gedung berjauhan,
 * yang pertama milik lantai pertama pada `floors`.
 * `part` adalah model jembatannya di public/interior, yang tidak ada pada model lantai karena DWG menggambarnya lain.
 * `whole` berarti kedua denah satu lantai yang menerus, jadi sebelahnya tampil utuh: jalur mobil Semi-Basement lewat tanpa dinding.
 */
export const BRIDGES = [
  { floors: ['SB', 'PSB'], at: [[-7.55, -0.9]], whole: true },
  { floors: ['L1', 'F1'], at: [[22.2, 38.4]] },
  { floors: ['L2', 'F2'], at: [[25.9, 31.4], [25.9, 56.6]], part: 'bridge_2', garden: true },
  { floors: ['L3', 'F3'], at: [[25.9, 31.4], [25.9, 56.6]], part: 'bridge_3' },
  { floors: ['L4', 'F4'], at: [[28.2, 31.4], [25.9, 56.6]], part: 'bridge_4', garden: true },
  { floors: ['L5', 'F5'], at: [[34.1, 31.4], [34.1, 56.6]], part: 'bridge_5' },
  { floors: ['L2', 'P2'], at: [[-7.86, -23]] },
  { floors: ['L3', 'P3'], at: [[-7.86, -23]] },
  { floors: ['L4', 'P4'], at: [[-7.86, -23]] },
];

/**
 * Yang dihilangkan dari model lantai supaya cocok dengan jembatan itu: jembatan versi DWG, dan dinding di pintu masuknya.
 * Setiap kotak [x dari, x sampai, z dari, z sampai] pada sumbu yang sama.
 */
const CUTS = {
  L2: [[24.45, 27.35, 30.95, 31.6]],
  L3: [[25, 27.2, 30.9, 31.7]],
  L4: [[24.5, 31.95, 31.1, 31.5], [20, 40, 31.45, 60]],
  L5: [[38.55, 39.95, 27.05, 27.6]],
  L6: [[31, 36, 31.42, 60]],
  F2: [[24.2, 27.8, 20, 56.55], [24.75, 27.3, 56.5, 57.1]],
  F3: [[24.75, 27.3, 56.4, 57.05]],
  F4: [[27.4, 32.4, 20, 55.5], [24.75, 27.3, 56.4, 57.05]],
  F5: [[32.95, 35.6, 56.4, 57.05]],
  F6: [[31.8, 35.4, 20, 54.4]],
};

/** Penutup dinding di lantai 6, tempat jembatan versi DWG dulu menempel. */
const CLOSED = { L6: 'bridge_l6', F6: 'bridge_f6' };

/** @returns {{ part: string | undefined, cuts: number[][] }} how the model of a floor is changed where a bridge lands */
export const bridgeworkOf = (floorId) => ({
  part: CLOSED[floorId] ?? BRIDGES.find((b) => b.part && b.floors.includes(floorId))?.part,
  cuts: CUTS[floorId] ?? [],
});

/**
 * The plants and people of a garden bridge are listed with both floors it joins. Shown beside the other one, a floor keeps
 * only what stands on its own side of the bridge.
 * @returns {(z: number) => boolean} whether something at `z`, on the axes of the site, belongs to `floorId` seen from `at`
 */
export function standsOn(floorId, at) {
  const shared = BRIDGES.some((b) => b.garden && b.floors.includes(floorId) && b.at.some(([x, z]) => x === at[0] && z === at[1]));
  if (!shared) return () => true;
  return floorId.startsWith('F') ? (z) => z >= at[1] : (z) => z <= at[1];
}

const PLACES = { F: (b) => (b.garden ? 'Gedung FK, jembatan taman' : 'Gedung FK, jembatan tertutup'), P: (b) => (b.whole ? 'Gedung Parkir, jalur mobil' : 'Gedung Parkir, jembatan') };

/** Lantai yang tersambung, untuk halaman Konsep: dulu ke Gedung FK, lalu ke Gedung Parkir. */
export const CONNECTIONS = ['F', 'P'].flatMap((to) => BRIDGES.filter(({ floors }) => floors[1].startsWith(to)).map((b) => ({ floors: b.floors, place: PLACES[to](b) })));

/** @returns {{ id: string, here: number[], at: number[], whole: boolean }[]} the floors that `floorId` runs on into, where the way there starts, and where it arrives */
export const neighboursOf = (floorId) =>
  BRIDGES.filter(({ floors }) => floors.includes(floorId)).map(({ floors, at, whole = false }) => {
    const own = floors.indexOf(floorId);
    return { id: floors[1 - own], here: at[own] ?? at[0], at: at[1 - own] ?? at[0], whole };
  });
