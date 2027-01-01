/**
 * Empat garis potongan gambar kerja, dalam meter pada sumbu tapak: x ke timur, z ke selatan.
 * `toward` sisi tempat kamera berdiri, `view.turn` dan `view.height` arah kamera dalam derajat dari depan bidang potong.
 * `marks` adalah kolom penanda lantai di tepi bangunan: `at` letaknya sepanjang garis potong, `rows` kode dan elevasi.
 */
const RS = [['RF', 36.4], ['LT 7', 32.2], ['LT 6', 28], ['LT 5', 23.8], ['LT 4', 19.6], ['LT 3', 15.4], ['LT 2', 11.2], ['LT 1', 7], ['GF', 0.8]];
const BASEMENT = [['SB', -3.2], ['B1', -7.4]];
const FK = [['LT 6', 28], ['LT 5', 23.8], ['LT 4', 19.6], ['LT 3', 15.4], ['LT 2', 11.2], ['LT 1', 7], ['GF', 0.8]];
const PARKING_SOUTH = { title: 'Parkir selatan', rows: [['4F', 17.5], ['3F', 13.3], ['2F', 9.1], ['1F', 3.9], ['GF', 0.8]] };
const PARKING_NORTH = { title: 'Parkir utara', rows: [['4F', 19.6], ['3F', 15.4], ['2F', 11.2], ['1F', 7], ['GF', 0.8]] };

export const sections = {
  A: {
    file: '/section/A.glb', axis: 'z', at: -26.52, toward: -1,
    view: { turn: -20, height: 15, reach: 172, target: [5, 11, -20] },
    title: 'Potongan A-A',
    note: 'Memanjang melalui gedung parkir, lobi, poliklinik, semi basement, dan basement.',
    marks: [{ title: 'Rumah sakit', at: 61, rows: [...RS.slice(3), ...BASEMENT] }, { ...PARKING_NORTH, at: -55 }],
  },
  B: {
    file: '/section/B.glb', axis: 'z', at: 2.22, toward: -1,
    view: { turn: 20, height: 15, reach: 172, target: [5, 11, 8] },
    title: 'Potongan B-B',
    note: 'Memanjang melalui gedung parkir, hall, dan ruang rumah sakit sampai lantai atap.',
    marks: [{ title: 'Rumah sakit', at: 62, rows: [...RS, ...BASEMENT] }, { ...PARKING_SOUTH, at: -55 }],
  },
  C: {
    file: '/section/C.glb', axis: 'x', at: -24.73, toward: 1,
    view: { turn: -20, height: 12, reach: 130, narrow: 0.72, target: [-28, 14, -12] },
    title: 'Potongan C-C',
    note: 'Melalui gedung parkir split-level. Sisi selatan dan utara berselisih setengah tingkat dan dihubungkan ramp.',
    marks: [{ ...PARKING_SOUTH, at: 11.5 }, { ...PARKING_NORTH, at: -35 }],
  },
  D: {
    file: '/section/D.glb', axis: 'x', at: 26.91, toward: 1,
    view: { turn: -20, height: 15, reach: 176, target: [18, 11, 20] },
    title: 'Potongan D-D',
    note: 'Melintang melalui rumah sakit, taman lantai dasar, jembatan penghubung, dan Gedung FK.',
    marks: [{ title: 'Gedung FK', at: 77, rows: FK }, { title: 'Rumah sakit', at: -35, rows: RS }],
  },
};
