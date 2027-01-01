/**
 * Tempat dua gedung bertemu, dari denah jembatan pada DWG Gedung FK dan DWG RS.
 * `at` adalah titik temu kedua denah dalam meter pada sumbu model: [x ke timur, z ke selatan].
 * `level` adalah tinggi jembatan terhadap lantai masing-masing denah. Denah F6 berpatokan pada koridor belakang tribun, +30,16 m.
 * `whole` berarti kedua denah satu lantai yang menerus, jadi sebelahnya tampil utuh: jalur mobil Semi-Basement lewat tanpa dinding.
 */
export const BRIDGES = [
  { floors: ['SB', 'PSB'], at: [-7.55, -0.9], whole: true },
  { floors: ['L1', 'F1'], at: [22.2, 38.4] },
  { floors: ['L2', 'F2'], at: [26, 31.4] },
  { floors: ['L4', 'F4'], at: [29.9, 43.2] },
  { floors: ['L6', 'F6'], at: [33.6, 38], level: [0, -2.16] },
  { floors: ['L2', 'P2'], at: [-7.86, -23] },
  { floors: ['L3', 'P3'], at: [-7.86, -23] },
  { floors: ['L4', 'P4'], at: [-7.86, -23] },
];

/**
 * Jembatan ke Gedung FK pada model SketchUp terbaru, yang dipakai model eksterior. `garden` jembatan taman yang terbuka.
 * Denah pada DWG menggambar jembatannya di lantai 1, 2, 4, dan 6 (daftar di atas, dipakai interior); ubah di sini bila sudah dipastikan.
 */
const FK_BRIDGES = [['L1', 'F1'], ['L2', 'F2', 'garden'], ['L3', 'F3'], ['L4', 'F4', 'garden'], ['L5', 'F5']];

/** Lantai yang tersambung, untuk halaman Konsep. */
export const CONNECTIONS = [
  ...FK_BRIDGES.map(([hospital, faculty, garden]) => ({ floors: [hospital, faculty], place: garden ? 'Gedung FK, jembatan taman' : 'Gedung FK, jembatan tertutup' })),
  ...BRIDGES.filter(({ floors }) => floors[1].startsWith('P')).map(({ floors, whole }) => ({ floors, place: whole ? 'Gedung Parkir, jalur mobil' : 'Gedung Parkir, jembatan' })),
];

/** @returns {{ id: string, at: number[], rise: number, whole: boolean }[]} the floors that `floorId` runs on into, and how much higher they lie */
export const neighboursOf = (floorId) =>
  BRIDGES.filter(({ floors }) => floors.includes(floorId)).map(({ floors, at, level = [0, 0], whole = false }) => {
    const here = floors.indexOf(floorId);
    return { id: floors[1 - here], at, rise: level[here] - level[1 - here], whole };
  });
