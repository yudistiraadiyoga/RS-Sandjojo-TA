/**
 * Tempat dua gedung bertemu lewat jembatan, dari denah jembatan pada DWG Gedung FK dan DWG RS.
 * `at` adalah titik temu kedua denah dalam meter pada sumbu model: [x ke timur, z ke selatan].
 * `level` adalah tinggi jembatan terhadap lantai masing-masing denah. Denah F6 berpatokan pada koridor belakang tribun, +30,16 m.
 */
export const BRIDGES = [
  { floors: ['L1', 'F1'], at: [22.2, 38.4] },
  { floors: ['L2', 'F2'], at: [26, 31.4] },
  { floors: ['L4', 'F4'], at: [29.9, 43.2] },
  { floors: ['L6', 'F6'], at: [33.6, 38], level: [0, -2.16] },
  { floors: ['L2', 'P2'], at: [-7.86, -23] },
  { floors: ['L3', 'P3'], at: [-7.86, -23] },
  { floors: ['L4', 'P4'], at: [-7.86, -23] },
];

/** @returns {{ id: string, at: number[], rise: number }[]} the floors that `floorId` runs on into, and how much higher they lie */
export const neighboursOf = (floorId) =>
  BRIDGES.filter(({ floors }) => floors.includes(floorId)).map(({ floors, at, level = [0, 0] }) => {
    const here = floors.indexOf(floorId);
    return { id: floors[1 - here], at, rise: level[here] - level[1 - here] };
  });
