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

/** Orang yang berdiri di [x, z], di luar jalur kendaraan dan jalur jalan kaki. */
export const people = [
  [47.5, -34.6], [49.2, -33.9], [55.6, -33.8], [56.4, -34.4], [36, -34.2], [31.2, -34.6], [12.6, -34.4], [62.2, 3],
  [3.3, 15], [3.2, 24.4], [3.2, 25.2], [18, 9], [-14.6, 39.6], [-20, -45.4], [-24, -33.8], [30, 57.6], [34, 58.6], [27.4, 63.4],
];

/**
 * Lalu lintas. Arah dan jalur mengikuti tapak: lajur kiri, masuk dari jalur lambat ke drop-off lobi,
 * dan ambulans dari Jl. Perkebunan ke kanopi UGD. Jumlah dan jadwalnya hanya indikatif.
 * Seluruh jadwal berulang tiap `period` detik; `speed` dalam meter per detik.
 */
export const traffic = {
  period: 120,
  routes: {
    'Subeno ke barat daya': { path: [[430, -67.6], [-430, -67.6]], speed: 11 },
    'Subeno ke timur laut': { path: [[-430, -72.8], [430, -72.8]], speed: 11.4 },
    'Subeno ke barat daya, motor': { path: [[430, -66.1], [-430, -66.1]], speed: 12.6 },
    'Subeno ke timur laut, motor': { path: [[-430, -74.2], [430, -74.2]], speed: 13 },
    'Perkebunan ke Subeno': { path: [[73.7, 330], [73.7, -67.6], [-430, -67.6]], speed: 10, corner: 5.5, radius: 8 },
    'Subeno ke Perkebunan': { path: [[-430, -72.8], [82.8, -72.8], [82.8, 330]], speed: 10.4, corner: 5.5, radius: 8 },
    // Mengitari Blok Timur lewat University Access Road dan Boulevard Kawasan.
    'University Access Road': {
      path: [[40, -50], [-11, -50], [-11, 90], [73.7, 90], [73.7, -50]], speed: 8.6, corner: 4.6, radius: 7, loop: true, period: 60,
    },
    'Drop-off lobi': {
      path: [[430, -67.6], [80, -67.6], [70, -50], [51.5, -50], [51.5, -38.4], [-4, -38.4], [-4, -50], [-35.5, -50], [-35.5, -67.6], [-430, -67.6]],
      speed: 11, corner: 4.4, radius: 6, stops: [{ at: [47, -38.4], wait: 6 }],
    },
    'Halaman parkir': {
      path: [[430, -67.6], [80, -67.6], [70, -50], [-50.5, -50], [-50.5, -37.6], [-23, -37.6], [-23, -50], [-35.5, -50.6], [-35.5, -67.6], [-430, -67.6]],
      speed: 11, corner: 4.4, radius: 5,
    },
    'Ambulans ke UGD': {
      path: [[73.7, 330], [73.7, 29.6], [60, 29.6], [60, -34.6], [73.7, -34.6], [73.7, -67.6], [-430, -67.6]],
      speed: 12, corner: 4.6, radius: 6, stops: [{ at: [60, 13], wait: 12 }],
    },
  },
  /** [jenis, rute, detik mulai]. Diatur agar tidak ada kendaraan yang bertumpuk di persimpangan. */
  trips: [
    ['ambulans', 'Ambulans ke UGD', 0],
    ['mobil', 'Drop-off lobi', 14.8],
    ['mobil', 'Drop-off lobi', 54.8],
    ['mobil', 'Drop-off lobi', 94.8],
    ['mobil', 'Halaman parkir', 44.4],
    ['mobil', 'Halaman parkir', 104.4],
    ['motor', 'Halaman parkir', 13.2],
    ['mobil', 'University Access Road', 30.6],
    ['mobil', 'University Access Road', 48.1],
    ['mobil', 'University Access Road', 10.6],
    ['motor', 'University Access Road', 58],
    ['motor', 'University Access Road', 27],
    ['mobil', 'Perkebunan ke Subeno', 89.3],
    ['mobil', 'Perkebunan ke Subeno', 8.8],
    ['mobil', 'Perkebunan ke Subeno', 49.3],
    ['motor', 'Perkebunan ke Subeno', 35.9],
    ['motor', 'Perkebunan ke Subeno', 95.4],
    ['mobil', 'Subeno ke Perkebunan', 118.4],
    ['mobil', 'Subeno ke Perkebunan', 38.4],
    ['mobil', 'Subeno ke Perkebunan', 78.4],
    ['motor', 'Subeno ke Perkebunan', 79.8],
    ['motor', 'Subeno ke Perkebunan', 19.8],
    ['mobil', 'Subeno ke barat daya', 88.8],
    ['mobil', 'Subeno ke barat daya', 112.8],
    ['mobil', 'Subeno ke barat daya', 12.8],
    ['mobil', 'Subeno ke barat daya', 40.8],
    ['mobil', 'Subeno ke barat daya', 64.8],
    ['mobil', 'Subeno ke timur laut', 77.9],
    ['mobil', 'Subeno ke timur laut', 101.4],
    ['mobil', 'Subeno ke timur laut', 4.4],
    ['mobil', 'Subeno ke timur laut', 19.4],
    ['mobil', 'Subeno ke timur laut', 44.4],
    ['mobil', 'Subeno ke timur laut', 61.4],
    ['motor', 'Subeno ke barat daya, motor', 3.06],
    ['motor', 'Subeno ke barat daya, motor', 8.56],
    ['motor', 'Subeno ke barat daya, motor', 33.06],
    ['motor', 'Subeno ke barat daya, motor', 40.06],
    ['motor', 'Subeno ke barat daya, motor', 82.56],
    ['motor', 'Subeno ke timur laut, motor', 115.44],
    ['motor', 'Subeno ke timur laut, motor', 18.94],
    ['motor', 'Subeno ke timur laut, motor', 37.94],
    ['motor', 'Subeno ke timur laut, motor', 71.44],
    ['motor', 'Subeno ke timur laut, motor', 91.44],
  ],
};

/** Orang yang berjalan bolak-balik di `path` pada ketinggian `y` meter. */
export const walks = [
  { name: 'Trotoar Jl. H. Subeno', y: 0.13, path: [[0.5, -45.4], [46.5, -45.4]], people: ['pengunjung', 'pengunjung', 'koas', 'pengunjung'] },
  { name: 'Trotoar depan parkir', y: 0.13, path: [[-45, -45.4], [-27.5, -45.4]], people: ['pengunjung', 'pengunjung'] },
  { name: 'Trotoar seberang', y: 0.13, path: [[-90, -76.2], [110, -76.2]], people: ['pengunjung', 'pengunjung', 'pengunjung', 'pengunjung'] },
  { name: 'Trotoar Jl. Perkebunan', y: 0.13, path: [[68.95, -30], [68.95, 26]], people: ['pengunjung', 'koas', 'pengunjung'] },
  { name: 'Trotoar FK', y: 0.13, path: [[68.95, 36], [68.95, 84]], people: ['koas', 'koas', 'pengunjung'] },
  { name: 'Drop-off lobi', y: 0.17, path: [[10, -32.7], [48, -32.9], [51, -30.6]], people: ['pengunjung', 'pengunjung', 'medis', 'pengunjung'] },
  { name: 'Teras UGD', y: 0.17, path: [[57.9, 5], [57.9, 21]], people: ['medis', 'medis'] },
  { name: 'Sisi University Access Road', y: 0.13, path: [[-8.4, -30], [-8.4, 34]], people: ['koas', 'pengunjung', 'koas'] },
  { name: 'Garden Courtyard', y: 0.13, path: [[4.6, 2], [4.6, 23.4], [16.4, 23.5]], people: ['pengunjung', 'medis', 'pengunjung'] },
  { name: 'Selasar ke Gedung FK', y: 0.13, path: [[16.4, 4], [16.4, 43], [19.6, 47], [19.6, 57.5], [30, 60]], people: ['koas', 'koas', 'medis', 'koas'] },
  { name: 'Roof Garden lantai 5 timur', y: 24.46, path: [[-5.5, -21.6], [43, -21.6]], people: ['pengunjung', 'medis', 'pengunjung'] },
  { name: 'Roof Garden lantai 5 barat', y: 24.46, path: [[-54.5, -21.6], [-23.5, -21.6]], people: ['pengunjung', 'pengunjung'] },
  { name: 'Sky Garden lantai 6', y: 28.96, path: [[-4, -3.4], [33.5, -3.4]], people: ['pengunjung', 'medis'] },
  { name: 'Taman lantai 2', y: 12.16, path: [[-5.5, 1.7], [17, 1.7]], people: ['medis', 'pengunjung'] },
];
