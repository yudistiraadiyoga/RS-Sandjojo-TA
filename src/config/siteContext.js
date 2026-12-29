/**
 * Konteks tapak dalam sumbu model: meter, x ke timur laut (Jl. Perkebunan), z ke tenggara (Gedung FK).
 * Koordinat diukur dari lembar 02 "Situasi" (1:1500) dan lembar 05 "Siteplan Ground Floor" (1:750)
 * pada 61200528_GAMBAR KERJA.pdf. Kotak ditulis [x0, z0, x1, z1].
 *
 * Jalan umum, median, jalur kampus, plaza, taman, dan halaman RS ada di masterPlan.js, langsung dari DWG.
 *
 * Yang tidak ada ukurannya di gambar dan hanya indikatif: tinggi blok kampus, massa sekitar, trek dan garis lapangan,
 * letak pohon tambahan, lampu, lalu lintas, figur manusia, dan papan nama.
 */

/** Kapling RS dan gedung parkir. */
export const parcels = {
  hospital: [-9, -44.4, 68.6, 36],
  parking: [-54.8, -44.4, -16.9, 9.5],
};

/** Kapling Gedung FK, digambar terpisah oleh facultyLot. */
export const facultyParcel = [-9.3, 36, 68.6, 84.3];

/** Ramp kendaraan ke Semi Basement, di celah lantai dasar sisi barat laut. Kemiringannya indikatif. */
export const basementRamp = { box: [0.94, -35.4, 8.14, -20], from: 0.16, to: -3 };

/** Taman di antara RS dan Gedung FK ("Garden" pada lembar Situasi). */
export const greens = [
  { name: 'Garden Courtyard barat', box: [-7, 13, 2.4, 36], radius: 1.2 },
  { name: 'Garden Courtyard timur', box: [5.2, 2.6, 14.8, 22], radius: 1.2 },
  { name: 'Garden Courtyard selatan', box: [5.2, 25, 14.8, 36], radius: 1.2 },
];

/**
 * Lapangan di tengah kawasan: lapangan bola yang dilingkari trek lari, di blok 68 x 102 m dari Master Plan.
 * `ring` mulai dari sudut barat laut, searah jarum jam; `bands` diukur dari sisi utara.
 *
 * Ukuran trek dari World Athletics Track and Field Facilities Manual, Figure 8.3.6c (Standard Short Track):
 * jari-jari tepi dalam 17,205 m dan enam lintasan 1 m. Bagian lurus dihitung agar garis lari lintasan 1 tepat 200 m.
 * Kemiringan tikungan 10 derajat tidak digambar. Lapangan bola 56 x 30 m adalah yang muat di dalamnya dengan jarak
 * aman 1,2 m ke trek; Master Plan hanya menggambar dua gawang, jadi garisnya indikatif.
 */
export const field = {
  ring: [[-90.1, 21.4], [-22.1, 20.9], [-21.4, 122.9], [-89.4, 123.4]],
  bands: [0, 14.2, 37.3, 62.3, 85.4, 102],
  track: { center: [34, 51], radius: 17.205, straight: 45.022, lanes: 6, lane: 1 },
  pitch: { width: 30, length: 56, circle: 5, area: [18, 8], goalArea: [9, 3], spot: 6, goal: [5, 2] },
};

/**
 * `campus`: tinggi blok kampus, berurutan dengan `buildings` di masterPlan.js. Tingginya tidak digambar sehingga hanya indikatif.
 * `center`: Innovative Program Center. Master Plan hanya menulis namanya, jadi bentuk, tinggi, dan garis lantainya
 * (`storeys`, tinggi lantai di atas dasar) diambil dari model SketchUp arsitek, diletakkan mengikuti Gedung FK.
 */
export const masses = {
  campus: [15, 13, 14, 14],
  center: [
    {
      ring: [[-3.1, 112.9], [-4.5, 169.7], [52.4, 170.7], [53.7, 115]],
      holes: [[[13, 153.6], [13.7, 130.2], [36.6, 130.8], [35.9, 154.3]]],
      height: 25.2,
      storeys: [7, 12.6, 16.8, 21],
    },
    { ring: [[35.2, 170.7], [35, 181.2], [2.1, 180.2], [1.7, 194.4], [51.7, 195.8], [52.4, 170.7]], height: 12.6, storeys: [7] },
  ],
};

export const signs = [
  { text: 'LOBI', background: '#5c5a56', at: [52.3, 5.1, -25.46], turn: 2.24, width: 4.2 },
];

/** Orang yang berdiri di [x, z, tinggi pijakan], di luar jalur kendaraan dan jalur jalan kaki. */
export const people = [
  [36, -32.7], [31.2, -32.4], [12.6, -32.9], [24.4, -32.5], [58, 3],
  [3.3, 15], [3.2, 24.4], [3.2, 25.2], [15, 9], [-14.6, 39.6], [-20, -46.4], [-20, -33.8],
  [51.6, -29.7, 0.8], [52.3, -29.1, 0.8], [56.6, -23.1, 0.8], [58, -21.9, 0.8], [47.2, -32.8, 0.8],
];

/** Jalur jalan lingkar dari Master Plan: `west` dan `east` di jalur luar (mobil, motor), `inner` di sisi kampus. */
const ringRoad = {
  west: [
    [430, -67.7], [119.9, -67.7], [45.9, -68.3], [-117.9, -68.5], [-129.3, -68], [-144.5, -65.4], [-154, -62.8], [-162.5, -59.6],
    [-183.7, -49.1], [-189.6, -45.1], [-197.2, -39.1], [-205.3, -31.2], [-214.1, -21.2], [-224.1, -6.4], [-228.6, 1.9], [-235, 17.3],
    [-238, 30.7], [-239.9, 41.8], [-241.3, 73.4], [-240.9, 103.2], [-241.6, 122.2], [-248.6, 145.6], [-254.8, 160.9], [-259.7, 170.6],
  ],
  westBike: [
    [430, -67], [119.9, -67], [45.9, -67.6], [-117.9, -67.8], [-129.2, -67.3], [-144.3, -64.7], [-153.7, -62.2], [-162.2, -59],
    [-183.4, -48.5], [-189.2, -44.6], [-196.8, -38.6], [-204.8, -30.7], [-213.6, -20.8], [-223.5, -6.1], [-228, 2.2], [-234.3, 17.5],
    [-237.3, 30.8], [-239.2, 41.9], [-240.6, 73.4], [-240.2, 103.2], [-240.9, 122.3], [-247.9, 145.8], [-254.2, 161.2], [-259.4, 171.6],
  ],
  east: [
    [-261.3, 164.9], [-258.4, 159.2], [-252.4, 144.3], [-245.6, 121.7], [-244.9, 103.2], [-245.3, 73.3], [-243.9, 41.5], [-241.9, 29.9],
    [-238.8, 16.1], [-232.2, 0], [-227.4, -8.6], [-217.2, -23.7], [-208.3, -33.9], [-200, -42], [-192, -48.3], [-185.6, -52.6],
    [-164.1, -63.2], [-155.1, -66.7], [-145.3, -69.3], [-129.9, -72], [-118.1, -72.5], [45.9, -72.3], [119.9, -71.7], [430, -71.7],
  ],
  eastBike: [
    [-261.6, 163.9], [-259.1, 158.9], [-253, 144.1], [-246.3, 121.6], [-245.6, 103.2], [-246, 73.2], [-244.6, 41.5], [-242.6, 29.7],
    [-239.5, 15.8], [-232.8, -0.3], [-228, -9], [-217.8, -24.2], [-208.8, -34.4], [-200.5, -42.5], [-192.5, -48.9], [-185.9, -53.3],
    [-164.5, -63.9], [-155.3, -67.3], [-145.4, -70], [-130, -72.7], [-118.1, -73.2], [45.9, -73], [119.9, -72.4], [430, -72.4],
  ],
  inner: [
    [-125.4, -51.5], [-139.8, -48.8], [-157.5, -44], [-177.1, -33.7], [-189.7, -23], [-200, -12.9], [-213.3, 7.4], [-217.3, 17.1],
    [-221.7, 30.5], [-223.3, 42.6], [-224.6, 60.8], [-224.6, 119.2], [-222, 139.3], [-213.9, 162.4], [-206.6, 174.6], [-199.7, 184.6],
    [-183.4, 200.1], [-171, 207.7], [-152.9, 217.2], [-137.4, 221.1], [-123.3, 223.8], [-120.5, 223.9], [-84.7, 221.6], [-46.8, 220.2],
  ],
};

/**
 * Lalu lintas. Arah dan jalur mengikuti tapak: lajur kiri, masuk dari jalur lambat ke drop-off lobi,
 * dan ambulans dari Jl. Perkebunan ke kanopi UGD. Median Jl. H. Subeno menerus di depan RS, jadi kendaraan dari
 * dan ke Jl. Perkebunan memakai jalur dalam. Jumlah dan jadwalnya hanya indikatif.
 * Seluruh jadwal berulang tiap `period` detik; `speed` dalam meter per detik.
 */
const fromSouth = [[77.6, 330], [77.4, 252], [71.4, 235], [71.4, 219], [73.6, 206], [73.7, 100]];
export const traffic = {
  period: 120,
  routes: {
    'Subeno ke barat daya': { path: ringRoad.west, speed: 11 },
    'Subeno ke timur laut': { path: ringRoad.east, speed: 11.4 },
    'Subeno ke barat daya, motor': { path: ringRoad.westBike, speed: 12.6 },
    'Subeno ke timur laut, motor': { path: ringRoad.eastBike, speed: 13 },
    'Perkebunan ke Subeno': { path: [...fromSouth, [73.7, -51.4], ...ringRoad.inner], speed: 10, corner: 5.5, radius: 8 },
    'Subeno ke Perkebunan': {
      path: [[430, -53.5], [118, -53.5], [82.8, -51.8], [82.8, 100], [82.2, 204], [75.3, 219], [75.3, 235], [83, 252], [83.6, 330]], speed: 10.4, corner: 5.5, radius: 8,
    },
    'Halaman FK': {
      path: [...fromSouth, [73.7, 87.6], [62.5, 87.6], [62.5, 39.6], [73.7, 39.6], [73.7, -51.4], ...ringRoad.inner], speed: 10, corner: 4.4, radius: 5,
    },
    'Drop-off lobi': {
      path: [...fromSouth, [73.7, -8.1], [51, -36.6], [32.4, -37.9], [32.4, -51.4], ...ringRoad.inner],
      speed: 10, corner: 4.2, radius: 5, stops: [{ at: [57, -29.1], wait: 6 }],
    },
    'Halaman parkir': {
      path: [[430, -53.5], [118, -53.5], [70, -51.4], [26, -51.4], [26, -38], [-50.4, -37.4], [-50.4, -51.4], ...ringRoad.inner],
      speed: 11, corner: 4.4, radius: 5,
    },
    'Ambulans ke UGD': {
      path: [...fromSouth, [73.7, 33.4], [62.6, 33.4], [62.6, 19], [61, 14], [61, 5], [62.6, 0], [62.3, -38], [32.4, -37.9], [32.4, -51.4], ...ringRoad.inner],
      speed: 12, corner: 4.6, radius: 5.5, stops: [{ at: [61, 9.6], wait: 12 }],
    },
  },
  /** [jenis, rute, detik mulai]. Diatur agar tidak ada kendaraan yang bertumpuk di persimpangan. */
  trips: [
    ['ambulans', 'Ambulans ke UGD', 0],
    ['mobil', 'Drop-off lobi', 111],
    ['mobil', 'Drop-off lobi', 30],
    ['mobil', 'Drop-off lobi', 85],
    ['mobil', 'Halaman parkir', 62],
    ['mobil', 'Halaman parkir', 29.2],
    ['motor', 'Halaman parkir', 93.1],
    ['mobil', 'Halaman FK', 57.9],
    ['motor', 'Halaman FK', 74],
    ['mobil', 'Perkebunan ke Subeno', 89.3],
    ['mobil', 'Perkebunan ke Subeno', 8.8],
    ['motor', 'Perkebunan ke Subeno', 37.3],
    ['motor', 'Perkebunan ke Subeno', 97.5],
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
  { name: 'Trotoar Jl. H. Subeno', y: 0.13, path: [[0.5, -46.8], [46.5, -46.8]], people: ['pengunjung', 'pengunjung', 'koas', 'pengunjung'] },
  { name: 'Trotoar depan parkir', y: 0.13, path: [[-45, -46.8], [-27.5, -46.8]], people: ['pengunjung', 'pengunjung'] },
  { name: 'Trotoar seberang', y: 0.13, path: [[-90, -75.3], [58, -75.6]], people: ['pengunjung', 'pengunjung', 'pengunjung', 'pengunjung'] },
  { name: 'Trotoar Jl. Perkebunan', y: 0.13, path: [[69.4, -30], [69.4, 26]], people: ['pengunjung', 'koas', 'pengunjung'] },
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
