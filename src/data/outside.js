/**
 * Bagian luar yang menyatu dengan model lantai: Garden GF dan Working Space, ramp merah, roof garden, dan rooftop, langsung
 * dari model SketchUp. Modelnya ada di public/interior/<id>_luar.glb; tanaman, perabot, dan orangnya di <id>.json.
 * `picture` berarti alasnya berupa gambar, <id>_luar.webp. `lawns` adalah hamparan rumput model lama yang digantikan,
 * sebagai kotak [x dari, x sampai, z dari, z sampai] dalam meter pada sumbu model; di dalam `cleared` semua lantai lamanya
 * diganti, termasuk jalur pejalan kaki. `alone` berarti bagian ini menggantikan
 * seluruh dinding dan lantai model lama.
 */
const OUTSIDE = {
  GF: { picture: true, lawns: [[-9.5, 16.5, -13.5, 33]], cleared: [[-9.5, 16.1, -4.6, 33], [-9.5, 8.1, -12.6, -4.6]] },
  L1: {},
  L2: { picture: true, lawns: [[-4.5, 24.5, 0.5, 31.5]] },
  L3: { picture: true, lawns: [[-4.5, 24.5, -4.8, 7.5]] },
  L4: { picture: true, lawns: [[24, 32.5, 3, 45]] },
  L5: { picture: true, lawns: [[-7.1, 31.7, 4.1, 7.5]] },
  L6: { picture: true, lawns: [[-7.1, 31.7, 4.1, 7.5]] },
  L7: { picture: true },
  RF: { picture: true },
  FR: { picture: true, alone: true },
  PG: {},
  P1: {},
  P2: {},
  P3: {},
  P4: {},
};

/** @returns {{ picture?: boolean, lawns?: number[][], cleared?: number[][], alone?: boolean } | null} what the model of a floor shows outside its walls */
export const outsideOf = (floorId) => OUTSIDE[floorId] ?? null;
