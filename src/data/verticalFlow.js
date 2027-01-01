/**
 * Lift, eskalator, tangga, dan ramp untuk diagram sirkulasi vertikal. Letak dan ukuran ruangnya dari denah S-17 s/d S-19 dan L-02 s/d
 * L-12, jumlah, muatan, dan lantai layanan dari jadwal lift pada lembar P-07. Kotak ditulis [x0, z0, x1, z1] dalam meter.
 */

/** Tinggi lantai yang dilayani. Nama pendeknya dipakai pada `from` dan `to`. */
export const FLOW_LEVELS = [
  ['B', -7.4], ['SB', -3.2], ['GF', 0.8], ['1', 7], ['2', 11.2], ['3', 15.4], ['4', 19.6], ['5', 23.8], ['6', 28], ['7', 32.2], ['Atap', 36.4],
];

export const verticalRoutes = [
  {
    id: 'pengunjung',
    label: 'Pengunjung',
    color: 0x2e7d8c,
    text: 'Lift L1 gedung parkir (GF s/d 6), lift L4 (B s/d 7), dan eskalator GF ke lantai 1',
    lifts: [
      { name: 'L1, lift parkir pengunjung', size: '1.000 kg, 15 orang', from: 'GF', to: '6', boxes: [[-39.08, -30.82, -35.89, -28.25], [-39.08, -28.0, -35.89, -25.42]] },
      { name: 'L4, lift pengunjung', size: '1.350 kg, 20 orang', from: 'B', to: '7', boxes: [[28.37, -18.82, 31.67, -16.2], [28.37, -15.95, 31.67, -13.32]] },
    ],
    // Foot in the lobby at the corner, head at the edge of the opening on the first floor.
    escalators: [
      { name: 'Eskalator, 2 unit', z: [-26.29, -24.74], foot: 45.1, head: 31.7, way: 1 },
      { name: 'Eskalator, 2 unit', z: [-29.24, -27.69], foot: 45.1, head: 31.7, way: -1 },
    ],
  },
  {
    id: 'pasien',
    label: 'Pasien dan medik',
    color: 0xb9553f,
    text: 'Lift L5 (B s/d 7)',
    lifts: [{ name: 'L5, lift medik (pasien)', size: '1.600 kg, 21 orang', from: 'B', to: '7', boxes: [[28.92, 0.03, 32.11, 2.58], [28.92, -2.77, 32.11, -0.22]] }],
  },
  {
    id: 'staf',
    label: 'Staf dan dokter',
    color: 0x5668a3,
    text: 'Lift L2 (SB s/d 7)',
    lifts: [{ name: 'L2, lift staf dan dokter', size: '1.000 kg, 15 orang', from: 'SB', to: '7', boxes: [[-50.43, 4.73, -47.63, 8.18]] }],
  },
  {
    id: 'servis',
    label: 'Servis',
    color: 0x8a6d3f,
    text: 'Lift L3, juga lift kebakaran (B s/d 7)',
    lifts: [{ name: 'L3, lift servis, juga lift kebakaran', size: '1.600 kg, 21 orang', from: 'B', to: '7', boxes: [[24.97, -15.14, 28.07, -12.84]] }],
  },
  {
    id: 'infeksius',
    label: 'Infeksius',
    color: 0xc98a1c,
    text: 'Lift L6, juga lift kebakaran (B s/d 7)',
    lifts: [{ name: 'L6, lift infeksius, juga lift kebakaran', size: '1.600 kg, 21 orang', from: 'B', to: '7', boxes: [[53.02, 28.23, 56.07, 30.61]] }],
  },
  {
    id: 'eksekutif',
    label: 'Eksekutif',
    color: 0x8a5490,
    text: 'Lift L7 (SB s/d 3)',
    lifts: [{ name: 'L7, lift eksekutif', size: '1.000 kg, 15 orang', from: 'SB', to: '3', boxes: [[-3.08, -30.57, -0.73, -27.57]] }],
  },
  {
    id: 'tangga',
    label: 'Tangga darurat',
    color: 0x3f8a5b,
    text: 'T1 (GF s/d 6), T2 (SB s/d atap), T3 dan T4 (B s/d atap), T5 (B s/d 3)',
    stairs: [
      { name: 'Tangga darurat T1', from: 'GF', to: '6', box: [-42.53, -31.32, -39.33, -26.92] },
      { name: 'Tangga darurat T2', from: 'SB', to: 'Atap', box: [-47.08, 3.63, -43.88, 8.18] },
      { name: 'Tangga darurat T3', from: 'B', to: 'Atap', box: [23.02, -19.09, 28.02, -15.39] },
      { name: 'Tangga darurat T4', from: 'B', to: 'Atap', box: [40.92, 27.43, 46.62, 30.58] },
      { name: 'Tangga darurat T5', from: 'B', to: '3', box: [-3.03, -18.57, 0.07, -13.42] },
    ],
  },
  {
    id: 'ramp',
    label: 'Ramp kendaraan',
    color: 0x66767e,
    text: 'Ramp masuk ke semi basement, ramp ke basement, dan ramp split level gedung parkir',
    // [x, y, z] of the two sides at every bend, from the lower end up
    ramps: [
      ...[[-3.2, 0.8], [3.9, 7], [9.1, 11.2], [13.3, 15.4], [17.5, 19.6]].map(([low, high]) => ({
        name: 'Ramp gedung parkir', sides: [[[-51.38, low, -3.5], [-43.88, low, -3.5]], [[-51.38, high, -14.5], [-43.88, high, -14.5]]],
      })),
      ...[[0.8, 3.9], [7, 9.1], [11.2, 13.3], [15.4, 17.5]].map(([low, high]) => ({
        name: 'Ramp gedung parkir', sides: [[[-27.08, low, -14.5], [-19.78, low, -14.5]], [[-27.08, high, -3.5], [-19.78, high, -3.5]]],
      })),
      { name: 'Ramp semi basement ke basement', sides: [[[35.1, -7.4, 19.33], [35.1, -7.4, 26.61]], [[26.87, -4.75, 19.33], [26.87, -4.75, 26.61]], [[24.1, -3.2, 19.33], [24.1, -3.2, 26.61]]] },
      { name: 'Ramp masuk ke semi basement', sides: [[[0.9, -3.2, -25], [8.1, -3.2, -25]], [[0.9, -2.93, -26.44], [8.1, -2.93, -26.44]], [[0.9, -1.49, -33.4], [8.1, -1.49, -33.4]]] },
    ],
  },
];
