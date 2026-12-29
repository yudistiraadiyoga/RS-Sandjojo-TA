/**
 * Konteks tapak dalam sumbu model: meter, x ke timur laut (Jl. Perkebunan), z ke tenggara (Gedung FK).
 * Koordinat diukur dari lembar 02 "Situasi" (1:1500) dan lembar 05 "Siteplan Ground Floor" (1:750)
 * pada 61200528_GAMBAR KERJA.pdf. Kotak ditulis [x0, z0, x1, z1].
 *
 * Bentuk kawasan di luar itu (jalur kampus, plaza, taman, Boulevard) ada di masterPlan.js.
 *
 * Yang tidak ada ukurannya di gambar dan hanya indikatif: tinggi blok kampus, massa sekitar, garis lapangan,
 * letak pohon tambahan, lampu, lalu lintas, figur manusia, dan papan nama.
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
    { name: 'Jalan lingkar tenggara', box: [-230, 222, 70.4, 231], axis: 'x', lanes: [226.5] },
  ],
};

/** Bidang perkerasan: kapling RS dan parkir, University Access Road, jalur kampus, dan Boulevard Kawasan. */
export const parcels = {
  hospital: [-9, -44.4, 68.6, 36],
  parking: [-54.8, -44.4, -16.9, 9.5],
  access: [-16.9, -44.4, -9, 9.5],
  campus: [-236, 9.5, -9, 214],
  boulevard: [-9, 84.3, 68.6, 214],
};

/** Jalur dalam tapak: arah panah dan bukaan ke jalan umum mengikuti Master Plan. */
export const lanes = [
  { name: 'Drop-off lobi', box: [-54, -40.4, 58.9, -35.4], radius: 0 },
  { name: 'Jalur ambulans', box: [58.8, -40.4, 65.2, 35.6], radius: 0 },
  { name: 'Teluk ambulans', box: [65, 2.6, 68.4, 14.2], radius: 0 },
  { name: 'Halaman gedung parkir', box: [-54, -34.9, -18.4, -29], radius: 2 },
  // Bukaan dari jalan umum ke jalur dalam.
  { name: 'Masuk dari Jl. H. Subeno', box: [23.5, -46.6, 28.5, -40.3], radius: 0 },
  { name: 'Keluar ke Jl. H. Subeno', box: [29.6, -46.6, 34.8, -40.3], radius: 0 },
  { name: 'Keluar parkir ke Jl. H. Subeno', box: [-52, -46.6, -47, -40.3], radius: 0 },
  { name: 'Masuk ambulans', box: [65, 30.6, 70.4, 36], radius: 0 },
  { name: 'Drop-off dari Jl. Perkebunan', ring: [[70.4, -17.6], [70.4, -8.4], [46.8, -34.9], [54.6, -34.9]] },
];

/** Ramp kendaraan ke Semi Basement, di celah lantai dasar sisi barat laut. Kemiringannya indikatif. */
export const basementRamp = { box: [0.94, -35.4, 8.14, -20], from: 0.16, to: -3 };

/** Bidang hijau berkanstin. */
export const greens = [
  { name: 'Taman median barat', box: [-330, -64.6, -41.8, -54], radius: 3 },
  { name: 'Taman median timur', box: [-29.2, -64.6, 64, -54], radius: 3 },
  { name: 'Median Jl. Perkebunan', box: [77.4, -44, 79.2, 82], radius: 0.8 },
  { name: 'Median Jl. Perkebunan selatan', box: [77.4, 92, 79.2, 330], radius: 0.8 },
  { name: 'Jalur tanam barat laut', box: [-8, -44, 22.6, -41], radius: 1.4 },
  { name: 'Jalur tanam sudut utara', box: [35.8, -44, 68, -41], radius: 1.4 },
  { name: 'Jalur tanam timur laut', box: [65.9, -39.5, 68.3, -19], radius: 1.1 },
  { name: 'Jalur tanam ambulans utara', box: [65.9, -12.5, 68.3, 1.6], radius: 1.1 },
  { name: 'Jalur tanam ambulans selatan', box: [65.9, 15, 68.3, 29.4], radius: 1.1 },
  { name: 'Jalur tanam tirai sirip', box: [8.6, -35.5, 44.6, -33.8], radius: 0.6 },
  { name: 'Jalur tanam UGD', box: [58.5, -18.4, 60.1, -2.1], radius: 0.6 },
  { name: 'Pulau sudut lobi', box: [57.9, -34.9, 60.9, -31.2], radius: 1.4 },
  { name: 'Jalur tanam parkir', box: [-45.8, -44, -18, -41], radius: 1.4 },
  { name: 'Garden Courtyard barat', box: [-7, 13, 2.4, 36], radius: 1.2 },
  { name: 'Garden Courtyard timur', box: [5.2, 2.6, 14.8, 22], radius: 1.2 },
  { name: 'Garden Courtyard selatan', box: [5.2, 25, 14.8, 36], radius: 1.2 },
];

/**
 * Lapangan di tengah kawasan: bidang rumput 68 x 102 m dan batas jalurnya dari Master Plan, dengan trek lari 200 m,
 * 6 lintasan, di tengahnya. `ring` mulai dari sudut barat laut, searah jarum jam; `bands` diukur dari sisi utara.
 *
 * Ukuran trek dari World Athletics Track and Field Facilities Manual, Figure 8.3.6c (Standard Short Track):
 * jari-jari tepi dalam 17,205 m, lintasan 1 m, dan lintasan lurus 60 m selebar 1,22 m di tengahnya. Bagian lurus
 * dihitung agar garis lari lintasan 1 tepat 200 m. Kemiringan tikungan 10 derajat tidak digambar.
 */
export const field = {
  ring: [[-90.1, 21.4], [-22.1, 20.9], [-21.4, 122.9], [-89.4, 123.4]],
  bands: [0, 14.2, 37.3, 62.3, 85.4, 102],
  track: { center: [34, 51], radius: 17.205, straight: 45.022, lanes: 6, lane: 1 },
  sprint: { lanes: 8, lane: 1.22, start: 3, length: 60, stop: 12 },
};

/** Tinggi blok kampus, berurutan dengan `buildings` di masterPlan.js. Tingginya tidak digambar sehingga hanya indikatif. */
export const masses = { campus: [15, 13, 14, 14] };

export const signs = [
  { text: 'LOBI', background: '#5c5a56', at: [52.3, 5.1, -25.46], turn: 2.24, width: 4.2 },
];

/** Orang yang berdiri di [x, z, tinggi pijakan], di luar jalur kendaraan dan jalur jalan kaki. */
export const people = [
  [36, -32.7], [31.2, -32.4], [12.6, -32.9], [24.4, -32.5], [58, 3],
  [3.3, 15], [3.2, 24.4], [3.2, 25.2], [15, 9], [-14.6, 39.6], [-20, -45.4], [-24, -33.8],
  [51.6, -29.7, 0.8], [52.3, -29.1, 0.8], [56.6, -23.1, 0.8], [58, -21.9, 0.8], [47.2, -32.8, 0.8],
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
    'Halaman FK': {
      path: [[73.7, 330], [73.7, 87.6], [62.5, 87.6], [62.5, 39.6], [73.7, 39.6], [73.7, -67.6], [-430, -67.6]], speed: 10, corner: 4.4, radius: 5,
    },
    'Drop-off lobi': {
      path: [[73.7, 330], [73.7, -9.6], [49.1, -37.6], [32.2, -37.6], [32.2, -50], [-326, -50]],
      speed: 10, corner: 4.2, radius: 5, stops: [{ at: [55.2, -30.6], wait: 6 }],
    },
    'Halaman parkir': {
      path: [[430, -67.6], [80, -67.6], [70, -50], [26, -50], [26, -37.6], [-49.5, -37.6], [-49.5, -50], [-326, -50]],
      speed: 11, corner: 4.4, radius: 5,
    },
    'Ambulans ke UGD': {
      path: [[73.7, 330], [73.7, 33.4], [62.4, 33.4], [62.4, -37.6], [32.2, -37.6], [32.2, -50], [-326, -50]],
      speed: 12, corner: 4.6, radius: 5.5, stops: [{ at: [62.4, 13], wait: 12 }],
    },
  },
  /** [jenis, rute, detik mulai]. Diatur agar tidak ada kendaraan yang bertumpuk di persimpangan. */
  trips: [
    ['ambulans', 'Ambulans ke UGD', 0],
    ['mobil', 'Drop-off lobi', 111],
    ['mobil', 'Drop-off lobi', 36.5],
    ['mobil', 'Drop-off lobi', 85],
    ['mobil', 'Halaman parkir', 62],
    ['mobil', 'Halaman parkir', 35],
    ['motor', 'Halaman parkir', 94.5],
    ['mobil', 'Halaman FK', 54],
    ['motor', 'Halaman FK', 74],
    ['mobil', 'Perkebunan ke Subeno', 89.3],
    ['mobil', 'Perkebunan ke Subeno', 8.8],
    ['motor', 'Perkebunan ke Subeno', 35.9],
    ['motor', 'Perkebunan ke Subeno', 95.4],
    ['mobil', 'Subeno ke Perkebunan', 118.4],
    ['mobil', 'Subeno ke Perkebunan', 38.4],
    ['mobil', 'Subeno ke Perkebunan', 78.4],
    ['motor', 'Subeno ke Perkebunan', 79.8],
    ['motor', 'Subeno ke Perkebunan', 19.8],
    ['mobil', 'Subeno ke barat daya', 88.8],
    ['mobil', 'Subeno ke barat daya', 12.8],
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
  { name: 'Trotoar FK', y: 0.13, path: [[68.95, 44], [68.95, 82]], people: ['koas', 'koas', 'pengunjung'] },
  { name: 'Drop-off lobi', y: 0.13, path: [[10, -32.6], [44.6, -32.6]], people: ['pengunjung', 'medis'] },
  { name: 'Undakan lobi', y: 0.8, path: [[48.4, -31.9], [57.8, -20.4]], people: ['pengunjung', 'pengunjung', 'medis', 'pengunjung'] },
  { name: 'Teras UGD', y: 0.17, path: [[57.9, 5], [57.9, 21]], people: ['medis', 'medis'] },
  { name: 'Sisi University Access Road', y: 0.13, path: [[-12.9, -32], [-12.9, 34], [-13.8, 62], [-12.6, 96]], people: ['koas', 'pengunjung', 'koas', 'pengunjung', 'koas', 'medis'] },
  { name: 'Boulevard Kawasan', y: 0.13, path: [[-14, 95], [4, 95.4], [27, 95.2], [56, 94.6]], people: ['koas', 'koas', 'pengunjung', 'pengunjung'] },
  { name: 'Jalur kampus utara', y: 0.13, path: [[-18, 14.8], [-140, 15.6]], people: ['koas', 'koas', 'pengunjung', 'koas'] },
  { name: 'Garden Courtyard', y: 0.13, path: [[4.6, 2], [4.6, 23.4], [15, 23.5]], people: ['pengunjung', 'medis', 'pengunjung'] },
  { name: 'Selasar ke Gedung FK', y: 0.13, path: [[15.4, 24], [15.4, 33.4], [20.4, 35.4]], people: ['koas', 'koas', 'medis', 'koas'] },
  { name: 'Taman lantai 2', y: 11.24, path: [[-2, 3.2], [20.2, 3.2], [20.2, 29]], people: ['medis', 'pengunjung', 'pengunjung'] },
  { name: 'Teras lantai 3', y: 15.44, path: [[-2, -1.6], [22, -1.6]], people: ['medis', 'pengunjung'] },
  { name: 'Taman lantai 4 ke Gedung FK', y: 19.64, path: [[29.9, 10], [29.9, 54]], people: ['koas', 'koas', 'medis', 'pengunjung', 'koas'] },
  { name: 'Roof Garden lantai 5 timur', y: 23.84, path: [[-5.5, -22.4], [34, -22.4]], people: ['pengunjung', 'medis', 'pengunjung'] },
  { name: 'Roof Garden lantai 5 barat', y: 23.84, path: [[-23.1, -28.4], [-23.1, -15]], people: ['pengunjung', 'pengunjung'] },
  { name: 'Taman lantai 6', y: 28.04, path: [[-5.4, 3.2], [27, 3.2]], people: ['pengunjung', 'medis'] },
  { name: 'Teras lantai 7', y: 32.24, path: [[-42, -27.4], [-29, -27.4]], people: ['pengunjung', 'medis'] },
];
