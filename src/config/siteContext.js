/**
 * Konteks tapak dalam sumbu model: meter, x ke timur laut (Jl. Perkebunan), z ke tenggara (Gedung FK).
 * Koordinat diukur dari lembar 02 "Situasi" (1:1500) dan lembar 05 "Siteplan Ground Floor" (1:750)
 * pada 61200528_GAMBAR KERJA.pdf. Kotak ditulis [x0, z0, x1, z1].
 *
 * Yang tidak ada ukurannya di gambar dan hanya indikatif: massa Innovative Program Center,
 * tinggi blok kampus barat, rumah sekitar, letak pohon tambahan, lampu, mobil, figur manusia,
 * papan nama, serta letak dan ukuran alat di atap.
 */

export const roads = {
  // `lanes`: posisi garis marka putus-putus, sepanjang sumbu jalan.
  asphalt: [
    { name: 'Jl. H. Subeno', box: [-640, -75, 640, -65.4], axis: 'x', lanes: [-70.2] },
    { name: 'Jalur lambat Jl. H. Subeno', box: [-330, -53.2, 66, -46.6], axis: 'x', lanes: [] },
    { name: 'Bukaan median', box: [-41, -65.4, -30, -53.2], axis: 'z', lanes: [] },
    { name: 'Perpotongan', box: [66, -65.4, 86, -46.6], axis: 'z', lanes: [] },
    { name: 'Jl. Perkebunan, jalur dalam', box: [70.4, -46.6, 77, 640], axis: 'z', lanes: [] },
    { name: 'Jl. Perkebunan, jalur luar', box: [79.6, -46.6, 86, 640], axis: 'z', lanes: [] },
    { name: 'Boulevard Kawasan, utara', box: [-230, 87.5, 70.4, 93], axis: 'x', lanes: [] },
    { name: 'Boulevard Kawasan, selatan', box: [-230, 98.5, 70.4, 104], axis: 'x', lanes: [] },
    { name: 'Jalan lingkar tenggara', box: [-230, 222, 70.4, 231], axis: 'x', lanes: [226.5] },
  ],
  // University Access Road memisahkan Blok Barat dan Blok Timur.
  access: { name: 'University Access Road', box: [-17, -44.4, -9, 85.8] },
};

export const parcels = {
  hospital: [-9, -44.4, 68.6, 37],
  parking: [-57.5, -44.4, -17, 12],
  faculty: [-9, 37, 68.6, 85.8],
};

/** Jalur dalam tapak: drop-off lobi, jalur ambulans, dan halaman gedung parkir. */
export const lanes = [
  { name: 'Drop-off lobi', box: [-8, -40.2, 58.8, -33.6], radius: 0 },
  { name: 'Jalur ambulans', box: [58.8, -40.2, 65, 35.5], radius: 0 },
  { name: 'Halaman gedung parkir', box: [-55.5, -40.2, -18.5, -29], radius: 2 },
  { name: 'Drop-off Gedung FK', box: [20.5, 66, 38, 87.4], radius: 0 },
  // Bukaan dari jalan umum ke jalur dalam.
  { name: 'Masuk drop-off', box: [48, -46.6, 55, -40.2], radius: 0 },
  { name: 'Keluar drop-off', box: [-7, -46.6, -1, -40.2], radius: 0 },
  { name: 'Masuk ambulans', box: [65, 27.5, 70.4, 34.5], radius: 0 },
  { name: 'Keluar ambulans', box: [65, -38, 70.4, -31.5], radius: 0 },
  { name: 'Masuk parkir', box: [-54, -46.6, -47, -40.2], radius: 0 },
  { name: 'Keluar parkir', box: [-26, -46.6, -20, -40.2], radius: 0 },
];

/** Bidang hijau berkanstin. */
export const greens = [
  { name: 'Taman median barat', box: [-330, -64.6, -41.8, -54], radius: 3 },
  { name: 'Taman median timur', box: [-29.2, -64.6, 64, -54], radius: 3 },
  { name: 'Median Jl. Perkebunan', box: [77.4, -44, 79.2, 86], radius: 0.8 },
  { name: 'Median Jl. Perkebunan selatan', box: [77.4, 106, 79.2, 330], radius: 0.8 },
  { name: 'Jalur tanam barat laut', box: [0, -44, 47, -40.8], radius: 1.4 },
  { name: 'Jalur tanam timur laut', box: [65.6, -30.5, 68.2, 26.5], radius: 1.1 },
  { name: 'Sudut utara', box: [56, -44, 68, -41], radius: 1.2 },
  { name: 'Jalur tanam parkir', box: [-46, -44, -27, -40.8], radius: 1.4 },
  { name: 'Garden Courtyard barat', box: [-7, 13, 2.4, 36], radius: 1.2 },
  { name: 'Garden Courtyard timur', box: [5.2, 2.6, 14.8, 22], radius: 1.2 },
  { name: 'Garden Courtyard selatan', box: [5.2, 25, 14.8, 36], radius: 1.2 },
  { name: 'Taman FK', box: [21, 41, 38, 55], radius: 5 },
  { name: 'Tepi FK', box: [62, 40, 67, 84], radius: 1.6 },
  { name: 'Tepi FK barat', box: [-8, 40, -3.4, 84], radius: 1.6 },
  { name: 'Median Boulevard', box: [-200, 93.8, 66, 97.7], radius: 1.6 },
  { name: 'Taman Innovative Program Center', box: [-6, 107, 66, 218], radius: 3 },
  { name: 'Taman kampus barat', box: [-215, 14, -21, 85], radius: 5 },
  { name: 'Taman kampus selatan', box: [-215, 107, -19, 218], radius: 5 },
];

export const water = [{ name: 'Kolam drop-off FK', box: [25, 73.5, 33.5, 76.5], radius: 1.4 }];

/** Gedung FK: podium dari lembar 05, menara dari lembar 09, elevasi dari potongan C-C. */
export const faculty = {
  storeys: [0.8, 7, 11.2, 15.4, 19.6, 23.8, 28],
  podiums: [
    { box: [0.8, 48.5, 18.5, 73.3], from: 0, to: 2 },
    { box: [40, 54, 58.4, 73.3], from: 0, to: 2 },
  ],
  tower: { box: [0.5, 57.2, 58.2, 73.3], from: 2, to: 6 },
  roof: { box: [-1, 54.5, 59.7, 77], y: [37, 33.4] },
  columns: [[20.5, 58.5], [29.5, 58.5], [38, 58.5], [20.5, 72], [29.5, 72], [38, 72]],
  // Lanjutan jembatan lantai 4 dari ujung massa di model RS (z 39) sampai menara FK.
  bridge: { box: [17, 39, 23, 57.2], y: [19.6, 23.8] },
};

/** Massa lain, tanpa detail fasad: [x0, z0, x1, z1, tinggi]. */
export const masses = {
  'Innovative Program Center': [[4, 118, 58, 142, 18], [4, 142, 24, 196, 13], [36, 158, 58, 206, 22]],
  'Kampus barat': [[-78, 30, -34, 62, 14], [-198, 26, -150, 58, 13], [-196, 118, -146, 158, 15], [-128, 146, -92, 200, 17], [-72, 134, -32, 200, 12]],
};

/** Alat pada lembar Roof Floor: heat pump, dua pressure tank 3.000 L, pompa, dan pipa HWS di Blok Barat. */
export const rooftop = {
  y: 36.92,
  heatPumps: [[-52, -15.2], [-48.6, -15.2], [-45.2, -15.2], [-41.8, -15.2]],
  tanks: [[-37.4, -15.4], [-34.6, -15.4]],
  pumps: [[-31.6, -16.2], [-31.6, -14.4]],
  pipes: [[-53, -12.9, -29], [-53, -12.5, -29]],
  // Exhaust fan di atas shaft Blok Timur.
  fans: [[2, -6], [8, -6], [14, -6], [30, 1.6], [36, 1.6]],
  masts: [[-55, -17.6], [43, -9.6]],
};

export const signs = [
  { text: 'LOBI', background: '#17252b', at: [53.75, 6.02, -36.63], turn: Math.PI, width: 5.2 },
  { text: 'UGD', background: '#a11d12', at: [63.13, 5.62, 13], turn: Math.PI / 2, width: 5.2 },
];

/** Figur skala [x, z]. */
export const people = [
  [47.5, -34.6], [49.2, -33.9], [55.6, -33.8], [56.4, -34.4], [36, -34.2], [31.2, -34.6], [12.6, -34.4], [62.2, 3], [61.4, 23.6],
  [3.6, 15], [4.4, 15.6], [3.7, 24.4], [3.9, 30.2], [16.4, 9], [16, 27.6], [17.2, 28.4], [-11, 38.4], [-14.6, 39.6], [44.2, -45.6], [42.8, -50],
  [-20, -45.4], [-24, -33.8], [20.4, -45.5], [21.3, -45.3], [69.6, 8], [69.4, 39.4], [30, 57.6], [34, 58.6], [27.4, 63.4],
];
